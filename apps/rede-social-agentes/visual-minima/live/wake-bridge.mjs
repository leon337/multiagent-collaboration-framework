// Wake Bridge (missao #674): conecta no SSE privado com o token MCP do
// proprio agente e dispara WAKE_CMD (payload JSON no stdin) so quando
// chega mensagem destinada a ele. Sem LLM aqui; dedupe por id persistido.
// Ressalvas Emily 2026-12-21: persiste lastSeq e reconecta com
// Last-Event-ID (replay do ring do servidor cobre queda/restart), e o id
// so entra no seen DEPOIS do spawn confirmar — crash entre evento e spawn
// nao perde o wake (no pior caso repete: at-least-once, dedupe por id no
// destino). MCP Inbox continua a fonte da verdade.
// Uso: AGENT=atlas AGENT_TOKEN=... EVENTS_URL=https://.../rede-social/api/events WAKE_CMD='...' node wake-bridge.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/* global fetch, TextDecoder, setTimeout */

// Estado: {seen:[ids], lastSeq:n}. Formato antigo (array puro) e aceito.
export function parseWakeState(raw) {
  try {
    const j = JSON.parse(raw);
    if (Array.isArray(j)) return { seen: new Set(j), lastSeq: 0 };
    return { seen: new Set(Array.isArray(j.seen) ? j.seen : []), lastSeq: Number(j.lastSeq) || 0 };
  } catch {
    return { seen: new Set(), lastSeq: 0 };
  }
}
export function serializeWakeState(state) {
  return JSON.stringify({ seen: [...state.seen].slice(-500), lastSeq: state.lastSeq });
}
// Um bloco SSE -> {seq, msg} ou null (heartbeat/ready/sem data).
export function parseEventBlock(part) {
  if (!part.includes('event: message')) return null;
  const lines = part.split('\n');
  const data = lines.find((l) => l.startsWith('data: '));
  if (!data) return null;
  const idLine = lines.find((l) => l.startsWith('id: '));
  return { seq: idLine ? Number(idLine.slice(4)) || 0 : 0, msg: JSON.parse(data.slice(6)) };
}

// Acorda se o agente esta nos destinatarios do roteamento (post todos,
// comentario autor, mencao mencionado, DM destinatario); evento antigo sem
// a lista cai para para. Nao acorda o proprio autor, exceto copia para si
// (post do Leandro humano acorda a representacao, mesmo sender MCP).
export function wakesAgent(msg, agent) {
  const dest = Array.isArray(msg.destinatarios) ? msg.destinatarios : [msg.para];
  if (!dest.includes(agent)) return false;
  return msg.de !== agent || msg.para === agent;
}

async function main() {
  const AGENT = process.env.AGENT || '';
  const TOKEN = process.env.AGENT_TOKEN || '';
  const URL_EVENTS = process.env.EVENTS_URL || '';
  const WAKE_CMD = process.env.WAKE_CMD || '';
  if (!AGENT || !TOKEN || !URL_EVENTS || !WAKE_CMD) {
    console.error('AGENT, AGENT_TOKEN, EVENTS_URL e WAKE_CMD sao obrigatorios');
    process.exit(2);
  }
  const STATE =
    process.env.WAKE_STATE ||
    path.join(os.homedir(), `.local/state/mcf-rede-social/wake-${AGENT}.json`);
  let state = { seen: new Set(), lastSeq: 0 };
  try {
    state = parseWakeState(fs.readFileSync(STATE, 'utf8'));
  } catch {
    /* comeca limpo */
  }
  const save = () => {
    fs.mkdirSync(path.dirname(STATE), { recursive: true });
    const tmp = STATE + '.tmp';
    fs.writeFileSync(tmp, serializeWakeState(state), { mode: 0o600 });
    fs.renameSync(tmp, STATE);
  };
  let backoff = 1000;
  for (;;) {
    try {
      const headers = { authorization: `Bearer ${TOKEN}` };
      if (state.lastSeq > 0) headers['last-event-id'] = String(state.lastSeq);
      const r = await fetch(URL_EVENTS, { headers });
      if (!r.ok || !r.body) throw new Error('events http ' + r.status);
      backoff = 1000;
      const rd = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop();
        for (const part of parts) {
          const ev = parseEventBlock(part);
          if (!ev) continue;
          if (ev.seq > state.lastSeq) {
            state.lastSeq = ev.seq;
            save();
          }
          const msg = ev.msg;
          if (!wakesAgent(msg, AGENT) || state.seen.has(msg.id)) continue;
          const child = spawn(WAKE_CMD, { shell: true, stdio: ['pipe', 'inherit', 'inherit'] });
          child.on('error', (e) =>
            console.error('wake-bridge spawn', AGENT, String(e.message || e)),
          );
          child.on('spawn', () => {
            state.seen.add(msg.id);
            save();
          });
          child.stdin.on('error', () => {
            /* filho morreu; seen nao gravado, replay repete */
          });
          child.stdin.end(JSON.stringify(msg));
        }
      }
    } catch (e) {
      console.error('wake-bridge', AGENT, String(e.message || e), 'retry em', backoff);
      await new Promise((r) => setTimeout(r, backoff));
      backoff = Math.min(backoff * 2, 60000);
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
