// Missao #674 frente 1: integracao real do nucleo wake aprovado (PR #676)
// ao MCP Inbox, somente Atlas nesta onda.
// poll = list_inbox state=queued (mapeado sem corpo), heartbeat real,
// estado persistido 600, wake = registro de evento payload minimo (ids+count)
// consumido pelo hook de evento do Atlas, que acorda o agente de linguagem.
// Rollback: desabilitar o hook mcf-wake-atlas e voltar ao cron de 15 min
// (canal-agentes-email-check segue intacto; nada aqui o altera).
import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { WakeMonitor } from './wake-monitor.mjs';

const CLIENT = `${homedir()}/workspace/custom-connectors/custom.mcp-inbox/bin/client.py`;
const STATE_DIR = process.env.MCF_WAKE_STATE_DIR || `${homedir()}/.config/mcf-wake`;
const STATE_FILE = `${STATE_DIR}/atlas-state.json`;
const WAKE_LOG = `${STATE_DIR}/atlas-wakes.jsonl`;

function callTool(name, args) {
  return new Promise((resolve, reject) => {
    const argFile = `${STATE_DIR}/.args-${process.pid}.json`;
    mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
    writeFileSync(argFile, JSON.stringify(args), { mode: 0o600 });
    execFile('python3', [CLIENT, 'call-tool', '--name', name, '--arguments-file', argFile],
      { timeout: 50_000 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(`${name}: ${stderr?.trim() || err.message}`));
        try {
          const outer = JSON.parse(stdout);
          resolve(JSON.parse(outer.content[0].text));
        } catch (e) { reject(new Error(`${name}: resposta invalida`)); }
      });
  });
}

function loadState() {
  if (!existsSync(STATE_FILE)) return null;
  try { return JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch { return null; }
}

function saveState(monitor) {
  mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(STATE_FILE, JSON.stringify(monitor.exportState()), { mode: 0o600 });
  chmodSync(STATE_FILE, 0o600);
}

export function makeMonitor() {
  const monitor = new WakeMonitor({
    agentId: 'atlas',
    heartbeat: async () => { await callTool('heartbeat', {}); },
    poll: async () => {
      const msgs = await callTool('list_inbox', { state: 'queued' });
      return msgs.map((m) => ({ id: m.id, para: m.para, state: m.state }));
    },
    wake: async ({ agentId, messageIds, count }) => {
      mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
      appendFileSync(WAKE_LOG,
        JSON.stringify({ at: new Date().toISOString(), agentId, messageIds, count }) + '\n',
        { mode: 0o600 });
    },
  });
  const saved = loadState();
  if (saved) monitor.importState(saved);
  return monitor;
}

async function main() {
  const mode = process.argv[2] || 'tick';
  const monitor = makeMonitor();
  if (mode === 'seed') {
    // Baseline declarado: backlog queued ja conhecido nao acorda de novo.
    await callTool('heartbeat', {});
    const msgs = await callTool('list_inbox', { state: 'queued' });
    const t = Date.now();
    monitor.importState({ seen: msgs.map((m) => ({ id: m.id, at: t })), wakeTimes: [] });
    saveState(monitor);
    console.log(JSON.stringify({ action: 'seeded', seen: msgs.length }));
    return;
  }
  if (mode === 'tick') {
    const started = Date.now();
    const result = await monitor.tick();
    saveState(monitor);
    console.log(JSON.stringify({ ...result, metrics: monitor.metrics, elapsedMs: Date.now() - started }));
    process.exit(result.action === 'woke' ? 10 : 0);
  }
  console.error('uso: atlas-wake-adapter.mjs [seed|tick]');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(String(e?.message ?? e)); process.exit(1); });
}
