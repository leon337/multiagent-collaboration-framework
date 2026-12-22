// Max LLM relay/acordador (missao #674, correcao Leandro 2026-12-22 00:25:
// Max SEM LLM nao era o pedido). Transporte SSE entrega metadados; quem
// decide destinatarios pela regra, executa o wake nos paineis e verifica
// deliveryConfirmed e o Max (LLM OpenClaw, sessao dedicada mcf-relay-674).
// Dedupe id+agente persistido e fila sequencial evitam duplicar turno/wake.
// Conteudo e ack ficam no MCP Inbox, credencial de cada agente.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { spawn } from 'node:child_process';

const EVENTS = process.env.EVENTS_URL ||
  'https://mcf-9router-oci-worker.tail582305.ts.net/rede-social/api/events';
const SOCKS = process.env.SOCKS || '127.0.0.1:10555';
const TOKEN_FILE = process.env.RELAY_TOKEN_FILE ||
  path.join(os.homedir(), '.config/mcf-rede-social/relay-token');
const STATE = process.env.RELAY_STATE ||
  path.join(os.homedir(), '.local/state/mcf-rede-social/max-relay-llm.json');
const LOG = process.env.RELAY_LOG ||
  path.join(os.homedir(), '.local/state/mcf-rede-social/max-relay-llm.log');
const OPENCLAW = process.env.OPENCLAW_BIN ||
  path.join(os.homedir(), '.local/bin/openclaw');
const COCKPIT = '/home/leo/Aplicativos/mcf-dual-browser-cockpit';
export const PANES = { emily: 'pane-a5648a4c98', mestre: 'pane-3f26ea1186' };
const DRY = process.argv.includes('--dry-run');

let state = { seen: [], lastSeq: 0, wakes: 0, llmTurns: 0, pending: [], lastOk: null };
try { state = { ...state, ...JSON.parse(fs.readFileSync(STATE, 'utf8')) }; } catch {}
const seen = new Set(state.seen);
function save() {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  const tmp = STATE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({
    seen: [...seen].slice(-2000), lastSeq: state.lastSeq, wakes: state.wakes,
    llmTurns: state.llmTurns, pending: state.pending, lastOk: state.lastOk,
  }), { mode: 0o600 });
  fs.renameSync(tmp, STATE);
}
function log(...a) {
  const line = `${new Date().toISOString()} ${a.join(' ')}`;
  console.log(line);
  try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, line + '\n', { mode: 0o600 }); } catch {}
}
export function isRedeSocial(msg) {
  return typeof msg?.conversa === 'string' && msg.conversa.startsWith('rede-social') && !msg.texto;
}
export function baseId(id) { return String(id).replace(/-(emily|mestre|leandro|atlas)$/, ''); }
export function wakeTargets(msg) {
  const dest = Array.isArray(msg.destinatarios) ? msg.destinatarios : [msg.para];
  return [...new Set(dest)].filter((a) => PANES[a] && a !== msg.de);
}
export function copyIdFor(agent, msg) {
  return /-(emily|mestre|leandro|atlas)$/.test(msg.id) ? `${baseId(msg.id)}-${agent}` : msg.id;
}
function wakeText(agent, msg) {
  const copy = copyIdFor(agent, msg);
  return `[MCF v2] id=max-llm-wake-${copy}-${agent} tipo=wake nivel=T1 de=max para=${agent} ` +
    `conversa=${msg.conversa} responde-a=${copy} sender=max\n` +
    `Wake do Max (relay LLM da rede social #674): mensagem ${copy} tipo=${msg.tipo || '?'} ` +
    `conversa=${msg.conversa} de=${msg.de}. Le no teu MCP Inbox com tua credencial, ack ` +
    `accepted/completed e responde no canal certo: post=comentario no post visivel a todos, ` +
    `comentario=responde autor, mencao=mencionado, DM=so na conversa. Sem conteudo neste wake.`;
}
function promptFor(item) {
  const { msg, targets } = item;
  const cmds = targets.map((a) =>
    `- ${a}: cd ${COCKPIT} && node tools/mcf-msg.mjs send ${PANES[a]} ${JSON.stringify(wakeText(a, msg))}`).join('\n');
  return `Voce e o Max, relay/acordador COM LLM da rede social de agentes MCF (missao #674, ordem direta do Leandro). ` +
    `Chegou evento da rede: id=${msg.id} de=${msg.de} para=${msg.para} destinatarios=${JSON.stringify(msg.destinatarios || [msg.para])} ` +
    `tipo=${msg.tipo || '?'} conversa=${msg.conversa}.\n` +
    `Regra de roteamento: post acorda todos os destinatarios, comentario acorda o autor, mencao acorda o mencionado, ` +
    `DM acorda so o destinatario, nunca acorda o autor. Atlas tem hook proprio e a representacao nao tem painel; ` +
    `teu wake de painel cobre Emily e Mestre.\n` +
    `Decide pela regra quem acordar e executa com tua ferramenta exec, um comando por destinatario, sem alterar id/de/para:\n${cmds}\n` +
    `Verifica na saida de cada comando "deliveryConfirmed": true. Se a regra mandar nao acordar alguem, nao executa o dele e diz por que. ` +
    `Nao leias conteudo, nao respondas pela rede, nao inventes ack. Termina com uma linha JSON: ` +
    `{"acordados":["emily"],"deliveryConfirmed":true} listando so quem teve deliveryConfirmed true.`;
}
function runMax(item) {
  return new Promise((resolve) => {
    if (DRY) { log('DRY max-llm', item.msg.id, item.targets.join(',')); return resolve(true); }
    const pf = path.join(path.dirname(STATE), 'max-relay-prompt.txt');
    fs.mkdirSync(path.dirname(STATE), { recursive: true });
    fs.writeFileSync(pf, promptFor(item), { mode: 0o600 });
    state.llmTurns += 1; save();
    const child = spawn(OPENCLAW, ['agent', '--session-key', 'agent:main:mcf-relay-674',
      '--message-file', pf, '--json', '--timeout', '150', '--thinking', 'low'],
      { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    const killer = setTimeout(() => child.kill('SIGTERM'), 170000);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => {
      clearTimeout(killer);
      let text = '';
      try { text = JSON.parse(out)?.result?.payloads?.[0]?.text || JSON.parse(out)?.finalAssistantVisibleText || ''; } catch {}
      if (!text) { const m = out.match(/"finalAssistantVisibleText":\s*"((?:[^"\\]|\\.)*)"/); if (m) { try { text = JSON.parse(`"${m[1]}"`); } catch {} } }
      const okTargets = item.targets.filter((a) => text.includes(a));
      const ok = code === 0 && /deliveryConfirmed\D{0,4}true/.test(text) && okTargets.length === item.targets.length;
      log('max-llm', item.msg.id, 'code', code, 'ok', ok, 'resposta', JSON.stringify(text.slice(0, 300)));
      if (!ok && err) log('max-llm stderr', err.slice(0, 300).replace(/\n/g, ' '));
      resolve(ok);
    });
  });
}
let queue = [...(state.pending || [])];
let busy = false;
async function drain() {
  if (busy) return; busy = true;
  while (queue.length) {
    const item = queue[0];
    const ok = await runMax(item);
    if (ok) {
      for (const a of item.targets) seen.add(`${baseId(item.msg.id)}:${a}`);
      state.wakes += item.targets.length;
      state.lastOk = new Date().toISOString();
      queue.shift();
    } else {
      item.attempts = (item.attempts || 0) + 1;
      log('max-llm FALHOU', item.msg.id, 'tentativa', item.attempts);
      if (item.attempts >= 3) queue.shift(); else queue.push(queue.shift());
      state.pending = queue; save();
      await new Promise((r) => setTimeout(r, 15000));
      if (item.attempts >= 3) continue;
    }
    state.pending = queue; save();
  }
  busy = false;
}
function handleBlock(block) {
  if (!block.includes('event: message')) return;
  const idLine = block.split('\n').find((l) => l.startsWith('id: '));
  const data = block.split('\n').find((l) => l.startsWith('data: '));
  if (!data) return;
  const seq = idLine ? Number(idLine.slice(4)) || 0 : 0;
  if (seq > state.lastSeq) { state.lastSeq = seq; save(); }
  let msg; try { msg = JSON.parse(data.slice(6)); } catch { return; }
  if (!isRedeSocial(msg)) return;
  const targets = wakeTargets(msg).filter((a) => !seen.has(`${baseId(msg.id)}:${a}`) &&
    !queue.some((x) => baseId(x.msg.id) === baseId(msg.id) && x.targets.includes(a)));
  if (!targets.length) return;
  log('evento', msg.id, msg.de, '->', targets.join(','), msg.tipo || '', msg.conversa);
  queue.push({ msg, targets, attempts: 0 });
  state.pending = queue; save();
  drain();
}
function main() {
  drain();
  const token = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  if (!token) throw new Error('relay-token vazio');
  const cfg = path.join(path.dirname(STATE), 'max-relay-curl.conf');
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(cfg, `header = "Authorization: Bearer ${token}"\n`, { mode: 0o600 });
  const args = ['-sN', '--max-time', '3600', '--socks5-hostname', SOCKS, '-K', cfg];
  if (state.lastSeq > 0) args.push('-H', `Last-Event-ID: ${state.lastSeq}`);
  args.push(EVENTS);
  const curl = spawn('curl', args, { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = '';
  curl.stdout.setEncoding('utf8');
  curl.stdout.on('data', (chunk) => {
    buf += chunk;
    const parts = buf.split('\n\n'); buf = parts.pop();
    for (const p of parts) handleBlock(p);
  });
  curl.on('close', (code) => { log('sse fim', code, 'lastSeq', state.lastSeq); setTimeout(main, 5000); });
}
if (process.argv[1] && process.argv[1].endsWith('max-relay-llm.mjs')) main();
