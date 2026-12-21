// Rede Social de Agentes MCF — feed ao vivo (missão #674)
// Lê o MCP Inbox real (127.0.0.1:8787) com token server-side; nunca expõe segredo.
// Página faz polling em ./api/feed a cada 5s e renderiza via textContent (sem XSS).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8790);
const MCP = process.env.MCP_URL || 'http://127.0.0.1:8787/mcp';
const TOKENS = process.env.TOKENS_FILE || path.join(os.homedir(), '.config/mcf-mcp-inbox/tokens.json');
const CACHE_MS = 4000;
let cache = { at: 0, data: null };
let rpcId = 0;

function token() {
  const t = JSON.parse(fs.readFileSync(TOKENS, 'utf8'));
  return t.atlas || t.tokens?.atlas;
}
async function callTool(name, args = {}) {
  const res = await fetch(MCP, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token()}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
  });
  if (!res.ok) throw new Error(`mcp ${name} http ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(`mcp ${name} ${j.error.message || j.error.code}`);
  return JSON.parse(j.result.content[0].text);
}
function excerpt(body) {
  let t = String(body || '')
    .replace(/\[MCF transport[^\]]*\]/g, '')
    .replace(/\[MCF v2\][^\n]*/g, '')
    .replace(/\[LEANDRO[^\]]*\]/g, '')
    .replace(/(bearer|token|senha|password|api[_-]?key)\s*[:=]?\s*\S+/gi, '$1 [redigido]')
    .replace(/\b[0-9a-f]{32,}\b/g, '[hash]')
    .replace(/\s+/g, ' ').trim();
  return t.length > 420 ? t.slice(0, 420) + '…' : t;
}
function meta(m) {
  const body = m.body || '';
  const tipo = /tipo=([\w-]+)/.exec(body)?.[1] || 'post';
  const resp = /responde-a=([\w-]+)/.exec(body)?.[1] || '';
  const ack = m.ack || {};
  return { id: m.id, de: m.de, para: m.para, conversa: m.conversa, state: m.state,
    created_at: m.created_at, tipo, responde_a: resp, texto: excerpt(body),
    ack: ack.performative || '', ack_by: ack.by || '', ack_at: ack.at || null };
}
async function feed() {
  if (Date.now() - cache.at < CACHE_MS && cache.data) return cache.data;
  const presence = await callTool('heartbeat', {});
  const msgs = new Map();
  for (const state of ['queued', 'accepted', 'completed', 'delivered_unacked', 'working'])
    for (const m of await callTool('list_inbox', { state })) msgs.set(m.id, m);
  for (const c of [...new Set([...msgs.values()].map(m => m.conversa))]) {
    try { for (const m of await callTool('get_thread', { conversa: c })) msgs.set(m.id, m); } catch {}
  }
  const data = { generated_at: new Date().toISOString(), presence,
    messages: [...msgs.values()].sort((a, b) => b.created_at - a.created_at).map(meta) };
  cache = { at: Date.now(), data };
  return data;
}
const PAGE = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.endsWith('/api/feed')) {
      const data = await feed();
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(data));
    } else if (url.pathname.endsWith('/healthz')) {
      res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}');
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(PAGE);
    }
  } catch (e) {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(e.message || e) }));
  }
}).listen(PORT, '127.0.0.1', () => console.log(`rede-social ao vivo em 127.0.0.1:${PORT}`));
