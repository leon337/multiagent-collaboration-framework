// Max LLM relay/acordador (missao #674, correcao Leandro 2026-12-22 00:25:
// Max SEM LLM nao era o pedido; ressalva Emily 2026-12-22 00:39: validador
// deterministico DEPOIS do LLM). Transporte SSE entrega metadados; o Max
// (LLM OpenClaw, sessao dedicada mcf-relay-674) PROPOE quem acordar pela
// regra e responde so JSON, sem executar comando. O validador deterministico
// confere a decisao contra a regra (destinatarios do evento, nunca o autor,
// DM nunca amplia): decisao fora da regra e BARRADA, registrada no ledger de
// decisoes e quem executa e o codigo deterministico, so nos alvos da regra,
// verificando deliveryConfirmed na saida real do mcf-msg. Conteudo e ack
// ficam no MCP Inbox, credencial de cada agente.
/* global setTimeout, clearTimeout, Buffer */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';

const EVENTS =
  process.env.EVENTS_URL ||
  'https://mcf-9router-oci-worker.tail582305.ts.net/rede-social/api/events';
const SOCKS = process.env.SOCKS || '127.0.0.1:10555';
const TOKEN_FILE =
  process.env.RELAY_TOKEN_FILE || path.join(os.homedir(), '.config/mcf-rede-social/relay-token');
const STATE =
  process.env.RELAY_STATE ||
  path.join(os.homedir(), '.local/state/mcf-rede-social/max-relay-llm.json');
const LOG =
  process.env.RELAY_LOG ||
  path.join(os.homedir(), '.local/state/mcf-rede-social/max-relay-llm.log');
const OPENCLAW = process.env.OPENCLAW_BIN || path.join(os.homedir(), '.local/bin/openclaw');
const COCKPIT = process.env.COCKPIT_DIR || '/home/leo/Aplicativos/mcf-dual-browser-cockpit';
// Sender Max derivado de credencial (Emily 2026-12-22): o wake e assinado
// HMAC-SHA256 com a credencial propria do relay (mesma identidade max-relay
// do servidor, arquivo 600) e o cockpit verifica a assinatura antes de
// entregar; sem credencial, fail-closed, nenhum wake sai. --from Max e
// padrao, sem env opcional. Sender forjado (sig invalida/ausente) e barrado
// na verificacao (verifyWakeSig), provado em teste positivo/negativo.
export const PANES = { emily: 'pane-a5648a4c98', mestre: 'pane-3f26ea1186' };
const DRY = process.argv.includes('--dry-run');

let state = {
  seen: [],
  lastSeq: 0,
  wakes: 0,
  llmTurns: 0,
  pending: [],
  lastOk: null,
  decisions: [],
};
try {
  state = { ...state, ...JSON.parse(fs.readFileSync(STATE, 'utf8')) };
} catch {
  /* intencional: estado/log/decisao ausente nao derruba o relay */
}
const seen = new Set(state.seen);
function save() {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  const tmp = STATE + '.tmp';
  fs.writeFileSync(
    tmp,
    JSON.stringify({
      seen: [...seen].slice(-2000),
      lastSeq: state.lastSeq,
      wakes: state.wakes,
      llmTurns: state.llmTurns,
      pending: state.pending,
      lastOk: state.lastOk,
      decisions: (state.decisions || []).slice(-200),
    }),
    { mode: 0o600 },
  );
  fs.renameSync(tmp, STATE);
}
function log(...a) {
  const line = `${new Date().toISOString()} ${a.join(' ')}`;
  console.log(line);
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    fs.appendFileSync(LOG, line + '\n', { mode: 0o600 });
  } catch {
    /* intencional: estado/log/decisao ausente nao derruba o relay */
  }
}
export function isRedeSocial(msg) {
  return typeof msg?.conversa === 'string' && msg.conversa.startsWith('rede-social') && !msg.texto;
}
export function baseId(id) {
  return String(id).replace(/-(emily|mestre|leandro|atlas)$/, '');
}
// Alvos da regra (deterministico): destinatarios do evento que tem painel,
// nunca o autor. DM vem com destinatarios=[destinatario] do servidor.
export function wakeTargets(msg) {
  const dest = Array.isArray(msg.destinatarios) ? msg.destinatarios : [msg.para];
  return [...new Set(dest)].filter((a) => PANES[a] && a !== msg.de);
}
export function copyIdFor(agent, msg) {
  return /-(emily|mestre|leandro|atlas)$/.test(msg.id) ? `${baseId(msg.id)}-${agent}` : msg.id;
}
// Validador deterministico pos-LLM (Emily): a decisao do Max so vale se for
// EXATAMENTE o conjunto da regra. Ampliar DM, acordar autor, incluir quem
// nao tem painel ou omitir destinatario = barrado, sem executar a decisao.
export function validateDecision(decision, msg, expected) {
  const acordar = decision?.acordar;
  if (!Array.isArray(acordar) || acordar.some((a) => typeof a !== 'string'))
    return { ok: false, motivo: 'decisao sem lista acordar valida' };
  const uniq = [...new Set(acordar)];
  if (uniq.length !== acordar.length) return { ok: false, motivo: 'decisao com duplicado' };
  for (const a of uniq) {
    if (!PANES[a]) return { ok: false, motivo: `alvo sem painel: ${a}` };
    if (a === msg.de) return { ok: false, motivo: `acordaria o autor: ${a}` };
    if (!expected.includes(a))
      return {
        ok: false,
        motivo: `fora da regra (ampliaria ${msg.dm ? 'DM' : 'destinatarios'}): ${a}`,
      };
  }
  const faltando = expected.filter((a) => !uniq.includes(a));
  if (faltando.length)
    return {
      ok: false,
      motivo: `omitiu destinatario da regra: ${faltando.join(',')}`,
    };
  return { ok: true, acordar: uniq };
}
export function parseDecision(text) {
  const matches = String(text || '').match(/\{[^{}]*"acordar"[^{}]*\}/g) || [];
  for (const m of matches.reverse()) {
    try {
      return JSON.parse(m);
    } catch {
      /* intencional: estado/log/decisao ausente nao derruba o relay */
    }
  }
  return null;
}
export function wakeCanonical(agent, msg) {
  const copy = copyIdFor(agent, msg);
  return `max-llm-wake-${copy}-${agent}|max|${agent}|${msg.conversa}|${copy}`;
}
export function signWake(agent, msg, credential) {
  if (!credential) return null;
  return crypto.createHmac('sha256', credential).update(wakeCanonical(agent, msg)).digest('hex');
}
export function verifyWakeSig(agent, msg, credential, sig) {
  const expected = signWake(agent, msg, credential);
  if (!expected || typeof sig !== 'string' || sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}
function relayCredential() {
  try {
    return fs.readFileSync(TOKEN_FILE, 'utf8').trim() || null;
  } catch {
    return null;
  }
}
function wakeText(agent, msg, sig) {
  const copy = copyIdFor(agent, msg);
  return (
    `[MCF v2] id=max-llm-wake-${copy}-${agent} tipo=wake nivel=T1 de=max para=${agent} ` +
    `conversa=${msg.conversa} responde-a=${copy} sender=max sig=${sig}\n` +
    `Wake do Max (relay LLM da rede social #674, decisao validada deterministicamente): ` +
    `mensagem ${copy} tipo=${msg.tipo || '?'} conversa=${msg.conversa} de=${msg.de}. ` +
    `Le no teu MCP Inbox com tua credencial, ack accepted/completed e responde no canal ` +
    `certo: post=comentario no post visivel a todos, comentario=responde autor, ` +
    `mencao=mencionado, DM=so na conversa. Sem conteudo neste wake.`
  );
}
function promptFor(item) {
  const { msg } = item;
  return (
    `Voce e o Max, relay/acordador COM LLM da rede social de agentes MCF (missao #674, ordem direta do Leandro). ` +
    `Chegou evento da rede: id=${msg.id} de=${msg.de} para=${msg.para} destinatarios=${JSON.stringify(msg.destinatarios || [msg.para])} ` +
    `tipo=${msg.tipo || '?'} conversa=${msg.conversa} dm=${!!msg.dm}.\n` +
    `Regra de roteamento: post acorda todos os destinatarios, comentario acorda o autor, mencao acorda o mencionado, ` +
    `DM acorda so o destinatario, nunca acorda o autor. Atlas tem hook proprio e a representacao nao tem painel; ` +
    `teu wake de painel cobre Emily e Mestre.\n` +
    `Decide pela regra quem acordar. NAO executes comando nenhum: um validador deterministico confere tua decisao ` +
    `contra a regra, barra decisao fora dela e executa o wake. Nao leias conteudo, nao respondas pela rede, nao inventes ack.\n` +
    `Responde SOMENTE uma linha JSON: {"acordar":["emily"],"motivo":"regra aplicada"}`
  );
}
function runOpenClaw(item) {
  return new Promise((resolve) => {
    const pf = path.join(path.dirname(STATE), 'max-relay-prompt.txt');
    fs.mkdirSync(path.dirname(STATE), { recursive: true });
    fs.writeFileSync(pf, promptFor(item), { mode: 0o600 });
    state.llmTurns += 1;
    save();
    const child = spawn(
      OPENCLAW,
      [
        'agent',
        '--agent',
        'max-relay',
        '--session-key',
        'agent:max-relay:mcf-relay-674',
        '--message-file',
        pf,
        '--json',
        '--timeout',
        '150',
        '--thinking',
        'low',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let out = '',
      err = '';
    const killer = setTimeout(() => child.kill('SIGTERM'), 170000);
    child.stdout.on('data', (d) => {
      out += d;
    });
    child.stderr.on('data', (d) => {
      err += d;
    });
    child.on('close', (code) => {
      clearTimeout(killer);
      let text = '';
      try {
        text =
          JSON.parse(out)?.result?.payloads?.[0]?.text ||
          JSON.parse(out)?.finalAssistantVisibleText ||
          '';
      } catch {
        /* intencional: estado/log/decisao ausente nao derruba o relay */
      }
      if (!text) {
        const m = out.match(/"finalAssistantVisibleText":\s*"((?:[^"\\]|\\.)*)"/);
        if (m) {
          try {
            text = JSON.parse(`"${m[1]}"`);
          } catch {
            /* intencional: estado/log/decisao ausente nao derruba o relay */
          }
        }
      }
      if (code !== 0 && err) log('max-llm stderr', err.slice(0, 300).replace(/\n/g, ' '));
      resolve({ code, text });
    });
  });
}
// Execucao deterministica do wake validado: codigo, nao LLM. deliveryConfirmed
// vem da saida real do mcf-msg, nao da palavra do modelo.
function executeWake(agent, msg) {
  return new Promise((resolve) => {
    if (DRY) {
      log('DRY wake', agent, msg.id);
      return resolve(true);
    }
    const credential = relayCredential();
    const sig = signWake(agent, msg, credential);
    if (!sig) {
      log('wake BARRADO sem credencial do relay (fail-closed)', agent, msg.id);
      return resolve(false);
    }
    const args = [
      'tools/mcf-msg.mjs',
      'send',
      PANES[agent],
      wakeText(agent, msg, sig),
      '--from',
      'Max',
    ];
    const child = spawn('node', args, {
      cwd: COCKPIT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '',
      err = '';
    const killer = setTimeout(() => child.kill('SIGTERM'), 60000);
    child.stdout.on('data', (d) => {
      out += d;
    });
    child.stderr.on('data', (d) => {
      err += d;
    });
    child.on('close', (code) => {
      clearTimeout(killer);
      const ok = code === 0 && /"deliveryConfirmed"\s*:\s*true/.test(out);
      log('wake', agent, msg.id, 'code', code, 'deliveryConfirmed', ok);
      if (!ok) log('wake saida', (out + err).slice(0, 300).replace(/\n/g, ' '));
      resolve(ok);
    });
  });
}
async function runMax(item) {
  const expected = item.targets;
  let decision, verdict;
  if (DRY) {
    decision = { acordar: [...expected], motivo: 'dry-run' };
    verdict = validateDecision(decision, item.msg, expected);
  } else {
    const { code, text } = await runOpenClaw(item);
    decision = parseDecision(text);
    verdict =
      code === 0
        ? validateDecision(decision, item.msg, expected)
        : { ok: false, motivo: `openclaw code ${code}` };
    log(
      'max-llm decisao',
      item.msg.id,
      JSON.stringify(decision),
      'validador',
      verdict.ok ? 'aprovou' : `BARROU: ${verdict.motivo}`,
    );
  }
  // Regra dispoe: aprovada, executa a decisao; barrada, executa so a regra.
  const executar = verdict.ok ? verdict.acordar : expected;
  const executados = [];
  for (const a of executar) if (await executeWake(a, item.msg)) executados.push(a);
  state.decisions = [
    ...(state.decisions || []),
    {
      at: new Date().toISOString(),
      id: item.msg.id,
      de: item.msg.de,
      para: item.msg.para,
      tipo: item.msg.tipo || null,
      conversa: item.msg.conversa,
      dm: !!item.msg.dm,
      esperados: expected,
      decisao: decision,
      validacao: verdict.ok ? 'aprovada' : 'barrada',
      motivo: verdict.motivo || decision?.motivo || null,
      executados,
      deliveryConfirmed: executados.length === executar.length,
    },
  ].slice(-200);
  save();
  return executados.length === executar.length;
}
let queue = [...(state.pending || [])];
let busy = false;
async function drain() {
  if (busy) return;
  busy = true;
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
      if (item.attempts >= 3) queue.shift();
      else queue.push(queue.shift());
      state.pending = queue;
      save();
      await new Promise((r) => setTimeout(r, 15000));
      if (item.attempts >= 3) continue;
    }
    state.pending = queue;
    save();
  }
  busy = false;
}
function handleBlock(block) {
  if (!block.includes('event: message')) return;
  const idLine = block.split('\n').find((l) => l.startsWith('id: '));
  const data = block.split('\n').find((l) => l.startsWith('data: '));
  if (!data) return;
  const seq = idLine ? Number(idLine.slice(4)) || 0 : 0;
  if (seq > state.lastSeq) {
    state.lastSeq = seq;
    save();
  }
  let msg;
  try {
    msg = JSON.parse(data.slice(6));
  } catch {
    return;
  }
  if (!isRedeSocial(msg)) return;
  const targets = wakeTargets(msg).filter(
    (a) =>
      !seen.has(`${baseId(msg.id)}:${a}`) &&
      !queue.some((x) => baseId(x.msg.id) === baseId(msg.id) && x.targets.includes(a)),
  );
  if (!targets.length) return;
  log('evento', msg.id, msg.de, '->', targets.join(','), msg.tipo || '', msg.conversa);
  queue.push({ msg, targets, attempts: 0 });
  state.pending = queue;
  save();
  drain();
}
function main() {
  drain();
  const token = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  if (!token) throw new Error('relay-token vazio');
  const cfg = path.join(path.dirname(STATE), 'max-relay-curl.conf');
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(cfg, `header = "Authorization: Bearer ${token}"\n`, {
    mode: 0o600,
  });
  const args = ['-sN', '--max-time', '3600', '--socks5-hostname', SOCKS, '-K', cfg];
  if (state.lastSeq > 0) args.push('-H', `Last-Event-ID: ${state.lastSeq}`);
  args.push(EVENTS);
  const curl = spawn('curl', args, { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = '';
  curl.stdout.setEncoding('utf8');
  curl.stdout.on('data', (chunk) => {
    buf += chunk;
    const parts = buf.split('\n\n');
    buf = parts.pop();
    for (const p of parts) handleBlock(p);
  });
  curl.on('close', (code) => {
    log('sse fim', code, 'lastSeq', state.lastSeq);
    setTimeout(main, 5000);
  });
}
if (process.argv[1] && process.argv[1].endsWith('max-relay-llm.mjs')) main();
