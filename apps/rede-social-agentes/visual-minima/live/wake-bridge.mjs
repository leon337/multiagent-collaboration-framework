// Wake Bridge (missao #674): conecta no SSE privado com o token MCP do
// proprio agente e dispara WAKE_CMD (payload JSON no stdin) so quando
// chega mensagem destinada a ele. Sem LLM aqui; dedupe por id persistido.
// Uso: AGENT=atlas AGENT_TOKEN=... EVENTS_URL=https://.../rede-social/api/events WAKE_CMD='...' node wake-bridge.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';
const AGENT = process.env.AGENT || '';
const TOKEN = process.env.AGENT_TOKEN || '';
const URL_EVENTS = process.env.EVENTS_URL || '';
const WAKE_CMD = process.env.WAKE_CMD || '';
if (!AGENT || !TOKEN || !URL_EVENTS || !WAKE_CMD) {
  console.error('AGENT, AGENT_TOKEN, EVENTS_URL e WAKE_CMD sao obrigatorios');
  process.exit(2);
}
const STATE = process.env.WAKE_STATE || path.join(os.homedir(), `.local/state/mcf-rede-social/wake-${AGENT}.json`);
let seen = new Set();
try { seen = new Set(JSON.parse(fs.readFileSync(STATE, 'utf8'))); } catch { seen = new Set(); }
function save() {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify([...seen].slice(-500)), { mode: 0o600 });
}
let backoff = 1000;
for (;;) {
  try {
    const r = await fetch(URL_EVENTS, { headers: { authorization: `Bearer ${TOKEN}` } });
    if (!r.ok || !r.body) throw new Error('events http ' + r.status);
    backoff = 1000;
    const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split('\n\n'); buf = parts.pop();
      for (const part of parts) {
        const line = part.split('\n').find(l => l.startsWith('data: '));
        if (!part.includes('event: message') || !line) continue;
        const msg = JSON.parse(line.slice(6));
        if (msg.para !== AGENT || seen.has(msg.id)) continue;
        seen.add(msg.id); save();
        const child = spawn(WAKE_CMD, { shell: true, stdio: ['pipe', 'inherit', 'inherit'] });
        child.stdin.end(JSON.stringify(msg));
      }
    }
  } catch (e) {
    console.error('wake-bridge', AGENT, String(e.message || e), 'retry em', backoff);
    await new Promise(r => setTimeout(r, backoff));
    backoff = Math.min(backoff * 2, 60000);
  }
}
