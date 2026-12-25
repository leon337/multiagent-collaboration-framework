import { spawn } from 'node:child_process';

const safeWord = value => typeof value === 'string' && value.length <= 60 && /^[A-Za-z0-9_.:-]+$/.test(value) ? value : undefined;

export async function invokeDeepSeek(text, sessionId, cfg) {
  const startedAt=Date.now();
  const trace=(stage,outcome,fields={})=>{
    try { if(cfg.traceId && typeof cfg.trace==='function') cfg.trace({traceId:cfg.traceId,component:'dsh',stage,outcome,...fields}); } catch {}
  };
  if (typeof text !== 'string' || text.length < 1 || text.length > 4000) {
    trace('input_validation','failed',{errorCode:'invalid_prompt'});
    throw Error('invalid_prompt');
  }
  if (sessionId && !/^session-[a-zA-Z0-9-]{8,100}$/.test(sessionId)) {
    trace('input_validation','failed',{errorCode:'invalid_session_id'});
    throw Error('invalid_session_id');
  }
  trace('input_validation','accepted',{inputChars:text.length,profile:cfg.profile});
  const args = [...(cfg.preArgs || []), '--profile', cfg.profile, '--json'];
  if (sessionId) args.push('--session-id', sessionId);
  args.push('-');
  let child;
  try {
    child = spawn(cfg.command, args, {
      cwd: cfg.cwd,
      env: { ...process.env, DSH_TOOLS_MODE: 'native' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
  } catch(error) {
    trace('process','spawn_failed',{durationMs:Date.now()-startedAt,errorCode:safeWord(error?.code)||'spawn_error',profile:cfg.profile});
    throw error;
  }
  trace('process','started',{pid:child.pid,profile:cfg.profile,timeoutMs:cfg.timeoutMs ?? 120000});
  let output = '', traceBuffer='', streamedText='', tooLarge = false, timedOut = false;
  let stdoutBytes=0,stderrBytes=0,firstOutput=false;
  const recordStreamLine=line=>{
    if(!line.trim())return;
    let event;
    try { event=JSON.parse(line); }
    catch { trace('stream','invalid_json_line',{profile:cfg.profile}); return; }
    if(event.type==='session') trace('session','received',{eventType:'session',profile:cfg.profile});
    // Some DSH builds stream user-visible text chunks while final.text is empty.
    // Preserve those chunks as a fallback; prefer final.text whenever present.
    if(event.type==='text' && typeof event.text==='string') streamedText += event.text;
    if(event.type==='status') {
      const phase=safeWord(event.phase);
      trace('status',phase||'unknown',{eventType:'status',phase,profile:cfg.profile});
      if(phase==='turn_end') trace('turn_end',safeWord(event.reason?.kind)||'unknown',{eventType:'status',phase,profile:cfg.profile});
    }
    if(event.type==='final') trace('final','received',{eventType:'final',outputChars:typeof event.text==='string'?event.text.length:0,profile:cfg.profile});
    if(event.type==='error') trace('error_event','received',{eventType:'error',errorCode:safeWord(event.code)||safeWord(event.error?.code)||'provider_error',profile:cfg.profile});
    if(event.type==='tool_call') trace('tool_guard','blocked',{eventType:'tool_call',profile:cfg.profile});
  };
  const timeoutMs=cfg.timeoutMs ?? 120000;
  const timeout = setTimeout(() => {
    timedOut = true;
    trace('deadline','expired',{pid:child.pid,durationMs:Date.now()-startedAt,timeoutMs,profile:cfg.profile});
    child.kill('SIGKILL');
  }, timeoutMs);
  const finished = new Promise((resolve, reject) => {
    child.once('error', error=>{
      trace('process','error',{durationMs:Date.now()-startedAt,errorCode:safeWord(error?.code)||'process_error',profile:cfg.profile});
      reject(error);
    });
    child.once('close', code=>{
      trace('process','closed',{durationMs:Date.now()-startedAt,exitCode:Number.isInteger(code)&&code>=0?code:undefined,stderrBytes,profile:cfg.profile});
      resolve(code);
    });
  });
  child.stdout.on('data', chunk => {
    stdoutBytes+=chunk.length;
    output += chunk.toString('utf8');
    if(!firstOutput) {
      firstOutput=true;
      trace('stdout','first_byte',{durationMs:Date.now()-startedAt,profile:cfg.profile});
    }
    traceBuffer+=chunk.toString('utf8');
    let newline;
    while((newline=traceBuffer.indexOf('\n'))>=0) {
      const line=traceBuffer.slice(0,newline);
      traceBuffer=traceBuffer.slice(newline+1);
      recordStreamLine(line);
    }
    if(traceBuffer.length>1024*1024)traceBuffer='';
    if (output.length > 1024 * 1024) {
      tooLarge = true;
      trace('output_limit','exceeded',{pid:child.pid,durationMs:Date.now()-startedAt,profile:cfg.profile});
      child.kill('SIGKILL');
    }
  });
  child.stderr.on('data',chunk=>{stderrBytes+=chunk.length;}); // count bytes only; never persist model reasoning or credentials
  child.stdin.on('error', () => {});
  child.stdin.end(text);
  let code;
  try { code = await finished; } finally { clearTimeout(timeout); }
  if(traceBuffer.trim())recordStreamLine(traceBuffer);
  if (timedOut) throw Error('dsh_timeout');
  if (tooLarge) throw Error('dsh_output_limit');
  let id = null, answer = null, toolsSeen = false, statusError = false, finalReason = null;
  for (const line of output.split('\n')) {
    if (!line.trim()) continue;
    let event;
    try { event = JSON.parse(line); } catch { throw Error('dsh_invalid_stream'); }
    if (event.type === 'session') id = event.sessionId;
    if (event.type === 'final') answer = typeof event.text === 'string' && event.text.trim() ? event.text : null;
    if (event.type === 'error') statusError = true;
    if (event.type === 'tool_call') toolsSeen = true;
    if (event.type === 'status' && event.phase === 'turn_end') finalReason = event.reason;
  }
  if (toolsSeen) throw Error('dsh_tool_boundary_broken');
  if ((!answer || !answer.trim()) && streamedText.trim()) answer = streamedText;
  if (finalReason?.kind === 'error') {
    const errorCode = finalReason.error?.code;
    if (errorCode === 'QUOTA') throw Error('dsh_quota_exhausted');
    if (errorCode === 'INVALID_REQUEST' && /model is unavailable/i.test(finalReason.error?.message || '')) {
      throw Error('dsh_model_unavailable');
    }
    if (errorCode === 'INVALID_REQUEST') throw Error('dsh_invalid_request');
    throw Error('dsh_provider_error');
  }
  if (code !== 0 || statusError) throw Error('dsh_failed');
  if (finalReason?.kind !== 'completed') throw Error('dsh_incomplete_turn');
  if (!/^session-[a-zA-Z0-9-]{8,100}$/.test(id || '') || (sessionId && id !== sessionId)) throw Error('dsh_session_mismatch');
  if (typeof answer !== 'string' || !answer.trim()) throw Error('dsh_empty_answer');
  trace('result_validation','completed',{durationMs:Date.now()-startedAt,outputChars:answer.length,profile:cfg.profile});
  return { sessionId: id, answer: answer.slice(0, 3900) };
}
