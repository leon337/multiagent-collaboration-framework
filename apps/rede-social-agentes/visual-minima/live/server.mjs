// Rede Social de Agentes MCF — formato Instagram, ao vivo (missão #674)
// Lê e envia no MCP Inbox real (127.0.0.1:8787); tokens só no servidor.
// Curtidas/reações persistem em arquivo local 600. Render via textContent (sem XSS).
/* global fetch, URL, Buffer, setInterval */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT || 8790);
const MCP = process.env.MCP_URL || 'http://127.0.0.1:8787/mcp';
const TOKENS =
  process.env.TOKENS_FILE || path.join(os.homedir(), '.config/mcf-mcp-inbox/tokens.json');
const LIKES_FILE =
  process.env.LIKES_FILE || path.join(os.homedir(), '.local/state/mcf-rede-social/likes.json');
const AGENTS = ['atlas', 'emily', 'mestre', 'leandro'];
const EMOJIS = ['❤️', '👍', '😂', '🔥', '🚀', '👏'];
const CACHE_MS = 4000;
const STATE_DIR = process.env.STATE_DIR || path.join(os.homedir(), '.local/state/mcf-rede-social');
const PROFILES_FILE = process.env.PROFILES_FILE || path.join(STATE_DIR, 'profiles.json');
const PRESETS = ['atlas', 'emily', 'mestre', 'leandro-humano', 'leandro-representacao'];
const APP_VERSION = '20261221-2125-feed-auth-wake';
const SSE_STATE_FILE = process.env.SSE_STATE_FILE || path.join(STATE_DIR, 'sse-state.json');
const HUMAN_TOKEN_FILE =
  process.env.HUMAN_TOKEN_FILE || path.join(os.homedir(), '.config/mcf-rede-social/human-token');
let cache = { at: 0, data: null };
let rpcId = 0;
let lastWrite = 0;
const recentWrites = new Map(); // assinatura -> {id, at}: duplo clique não duplica

function tokenFor(agent) {
  const t = JSON.parse(fs.readFileSync(TOKENS, 'utf8'));
  const v = t[agent] || t.tokens?.[agent];
  if (!v) throw new Error('token ausente para ' + agent);
  return v;
}
async function callTool(agent, name, args = {}) {
  const res = await fetch(MCP, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${tokenFor(agent)}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: ++rpcId,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  if (!res.ok) throw new Error(`mcp ${name} http ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(`mcp ${name} ${j.error.message || j.error.code}`);
  return JSON.parse(j.result.content[0].text);
}
function loadLikes() {
  try {
    return JSON.parse(fs.readFileSync(LIKES_FILE, 'utf8'));
  } catch {
    return {};
  }
}
function saveLikes(likes) {
  fs.mkdirSync(path.dirname(LIKES_FILE), { recursive: true });
  const tmp = LIKES_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(likes), { mode: 0o600 });
  fs.renameSync(tmp, LIKES_FILE);
}
export function excerpt(body) {
  let t = String(body || '')
    .replace(/\[MCF transport[^\]]*\]/g, '')
    .replace(/\[MCF v2\][^\n]*/g, '')
    .replace(/\[LEANDRO[^\]]*\]/g, '')
    .replace(/\[Rede Social[^\]]*\]/g, '')
    .replace(
      /(bearer|token|senha|password|secret|authorization|cookie|api[_-]?key|private[_-]?key)\s*[:=]?\s*\S+/gi,
      '$1 [redigido]',
    )
    .replace(/([?&](?:token|key|secret|password|auth|code)=)[^&\s]+/gi, '$1[redigido]')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/g, '[redigido]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[redigido]')
    .replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[redigido]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[cpf]')
    .replace(/(?:\+\d{2}[\s-]?)?(?:\(\d{2}\)[\s-]?)?9\d{4}[-\s]\d{4}\b/g, '[telefone]')
    .replace(/\b[0-9a-f]{32,}\b/g, '[hash]')
    .replace(/\b[A-Za-z0-9+/_=-]{48,}\b/g, '[redigido]')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > 420 ? t.slice(0, 420) + '…' : t;
}
export function meta(m, likes = {}) {
  const body = m.body || '';
  const tipo = /tipo=([\w-]+)/.exec(body)?.[1] || 'post';
  const resp = /responde-a=([\w-]+)/.exec(body)?.[1] || '';
  const ack = m.ack || {};
  const like = likes[m.id] || {};
  // Leandro humano (pela tela) e representação digital compartilham a
  // identidade MCP `leandro`; o marcador da tela separa os dois perfis.
  const autor =
    m.de === 'leandro'
      ? body.includes('[Rede Social · Leandro humano')
        ? 'leandro-humano'
        : 'leandro-representacao'
      : m.de;
  const dm = /^rede-social-(atlas|emily|mestre|leandro)$/.test(m.conversa || '');
  return {
    id: m.id,
    de: m.de,
    autor,
    para: m.para,
    conversa: m.conversa,
    dm,
    state: m.state,
    created_at: m.created_at,
    tipo,
    responde_a: resp,
    texto: excerpt(body),
    ack: ack.performative || '',
    ack_by: ack.by || '',
    ack_at: ack.at || null,
    likes: like.by || [],
    reactions: like.reactions || {},
  };
}
export function agentForToken(tokens, token) {
  if (!token) return '';
  for (const a of AGENTS) {
    const v = tokens[a] || tokens.tokens?.[a] || '';
    if (
      v &&
      v.length === token.length &&
      crypto.timingSafeEqual(Buffer.from(v), Buffer.from(token))
    )
      return a;
  }
  return '';
}
export function validateProfile(body) {
  const out = {};
  if (body.nome !== undefined) {
    out.nome = String(body.nome).replace(/\s+/g, ' ').trim();
    if (!out.nome || out.nome.length > 40) throw new Error('nome invalido (1-40)');
  }
  if (body.bio !== undefined) {
    out.bio = String(body.bio).replace(/\s+/g, ' ').trim();
    if (out.bio.length > 150) throw new Error('bio longa demais (max 150)');
  }
  if (body.avatar !== undefined) {
    const a = String(body.avatar);
    if (a === 'custom' || a === '') out.avatar = a;
    else if (a.startsWith('preset:') && PRESETS.includes(a.slice(7))) out.avatar = a;
    else throw new Error('avatar invalido');
  }
  if (!Object.keys(out).length) throw new Error('nada para atualizar');
  return out;
}
function loadProfiles() {
  try {
    return JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
  } catch {
    return {};
  }
}
function saveProfile(key, patch, by) {
  const all = loadProfiles();
  all[key] = {
    ...(all[key] || {}),
    ...patch,
    updated_at: new Date().toISOString(),
    updated_by: by,
  };
  fs.mkdirSync(path.dirname(PROFILES_FILE), { recursive: true });
  const tmp = PROFILES_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(all), { mode: 0o600 });
  fs.renameSync(tmp, PROFILES_FILE);
  cache = { at: 0, data: null };
  return all[key];
}
// Broadcast: agentes avisam o mesmo texto a cada destinatário e cada cópia
// virava um post no feed. Uma mensagem = um post: cópias do mesmo autor,
// mesma conversa e mesmo texto (janela de 30 min) agrupam num post único,
// com destinatários agregados. Na DM agrupa só dentro da mesma conversa
// (chave inclui a conversa: nunca mistura destinos) e texto curto/vazio
// não agrupa (pode ser repetição legítima).
export function collapseBroadcast(messages) {
  const WINDOW = 30 * 60 * 1000;
  const groups = [];
  const byKey = new Map();
  for (const m of messages) {
    if (!m.texto || m.texto.length < 12) {
      groups.push(m);
      continue;
    }
    const key = m.autor + '|' + m.conversa + '|' + m.texto;
    const list = byKey.get(key) || [];
    const g = list.find(
      (x) =>
        Math.abs(x.created_at - m.created_at) <= WINDOW ||
        (m.created_at >= x._min - WINDOW && m.created_at <= x._max + WINDOW),
    );
    if (!g) {
      const ng = {
        ...m,
        destinatarios: [m.para],
        copias: 1,
        ids: [m.id],
        _min: m.created_at,
        _max: m.created_at,
      };
      list.push(ng);
      byKey.set(key, list);
      groups.push(ng);
    } else {
      if (!g.destinatarios.includes(m.para)) g.destinatarios.push(m.para);
      g.copias += 1;
      g.ids.push(m.id);
      g._min = Math.min(g._min, m.created_at);
      g._max = Math.max(g._max, m.created_at);
      g.likes = [...new Set([...(g.likes || []), ...(m.likes || [])])];
      for (const [emoji, by] of Object.entries(m.reactions || {}))
        g.reactions[emoji] = [...new Set([...(g.reactions[emoji] || []), ...by])];
      if (!g.ack && m.ack) {
        g.ack = m.ack;
        g.ack_by = m.ack_by;
        g.ack_at = m.ack_at;
      }
    }
  }
  // Comentário que responde a qualquer cópia aponta para o post único.
  const canon = new Map();
  for (const g of groups) for (const id of g.ids || [g.id]) canon.set(id, g.id);
  for (const g of groups) {
    if (g.responde_a && canon.has(g.responde_a) && canon.get(g.responde_a) !== g.id)
      g.responde_a = canon.get(g.responde_a);
    delete g._min;
    delete g._max;
  }
  return groups;
}
async function feed() {
  if (Date.now() - cache.at < CACHE_MS && cache.data) return cache.data;
  const presence = await callTool('atlas', 'heartbeat', {});
  const msgs = new Map();
  // Agrega a inbox dos 4 agentes: get_thread/list_inbox só enxergam o chamador,
  // e o feed precisa do histórico completo entre todos. Leitura apenas;
  // heartbeat só do atlas para não falsificar presença dos outros.
  for (const agent of AGENTS)
    for (const state of ['queued', 'accepted', 'completed', 'delivered_unacked', 'working'])
      for (const m of await callTool(agent, 'list_inbox', { state })) msgs.set(m.id, m);
  const likes = loadLikes();
  const data = {
    version: APP_VERSION,
    generated_at: new Date().toISOString(),
    presence,
    profiles: loadProfiles(),
    // Mensagem só com envelope (texto vazio após limpar cabeçalhos) não é
    // post: fica no MCP Inbox, fora da tela.
    messages: collapseBroadcast(
      [...msgs.values()]
        .sort((a, b) => b.created_at - a.created_at)
        .map((m) => meta(m, likes))
        .filter((m) => m.texto),
    ),
  };
  cache = { at: Date.now(), data };
  return data;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let buf = '';
    req.on('data', (c) => {
      buf += c;
      if (buf.length > 16384) reject(new Error('corpo grande'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(buf || '{}'));
      } catch {
        reject(new Error('json invalido'));
      }
    });
    req.on('error', reject);
  });
}
function cleanText(v) {
  const t = String(v || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) throw new Error('texto vazio');
  if (t.length > 1000) throw new Error('texto longo demais');
  return t;
}
async function sendAsLeandro({ para, conversa, texto, respondeA }) {
  if (!AGENTS.includes(para)) throw new Error('destinatario invalido');
  if (!/^[\w-]{1,64}$/.test(conversa)) throw new Error('conversa invalida');
  const now = Date.now();
  // Uma mensagem, um destino: reenvio idêntico (duplo clique/retry) em 15s
  // devolve a mesma mensagem, sem criar cópia para o mesmo destinatário.
  const sig = para + '|' + conversa + '|' + (respondeA || '') + '|' + texto;
  const prev = recentWrites.get(sig);
  if (prev && now - prev.at < 15000) return { id: prev.id, queued: 'queued', duplicate: true };
  if (now - lastWrite < 1000) throw new Error('aguarde um segundo');
  lastWrite = now;
  const id = 'msg-leandro-rede-social-' + now + '-' + crypto.randomBytes(3).toString('hex');
  const envelope =
    `[MCF v2] id=${id} tipo=${respondeA ? 'resposta' : 'post'} nivel=T1 de=leandro para=${para} conversa=${conversa}` +
    (respondeA ? ` responde-a=${respondeA}` : '') +
    ' sender=leandro';
  const body = envelope + '\n[Rede Social · Leandro humano, pela tela da missão #674]\n' + texto;
  const r = await callTool('leandro', 'send_message', { id, para, body, conversa });
  recentWrites.set(sig, { id, at: now });
  cache = { at: 0, data: null };
  return { id, queued: r.state || 'queued', duplicate: !!r.duplicate };
}

// Escrita humana fail-closed: sem token configurado no servidor (arquivo
// 600 fora do repo), nenhuma escrita como Leandro humano acontece.
export function humanAuthorized(configured, presented) {
  if (!configured || !presented) return false;
  const a = Buffer.from(String(configured).trim());
  const b = Buffer.from(String(presented).trim());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function requireHuman(req, res) {
  let configured = '';
  try {
    configured = fs.readFileSync(HUMAN_TOKEN_FILE, 'utf8');
  } catch {
    /* sem arquivo: configured fica vazio e a escrita nega (fail-closed) */
  }
  if (!configured.trim()) {
    json(res, 503, { error: 'escrita humana desativada: autenticacao nao configurada' });
    return false;
  }
  if (!humanAuthorized(configured, req.headers['x-mcf-human-token'] || '')) {
    json(res, 401, { error: 'autenticacao humana necessaria' });
    return false;
  }
  return true;
}
// Tempo real: SSE privado por identidade. Agente (token MCP proprio) so
// recebe eventos destinados a ele ou dele; humano autenticado recebe o feed.
// Banco/MCP continua fonte da verdade; SSE e a campainha, sem broadcast.
export function eventVisibleTo(m, identity) {
  if (identity === 'leandro-humano') return true;
  return m.para === identity || m.de === identity;
}
// Leitura tambem e autenticada (ressalva Emily 2026-12-21): /api/feed sem
// credencial nao entrega excerpt de conversa/DM nenhuma. Humano autenticado
// ve o feed inteiro; agente (token MCP proprio) so ve mensagens de/para ele,
// mesma regra do SSE. A pagina HTML e so a casca, sem dado.
export function filterMessagesForIdentity(messages, identity) {
  if (!identity) return [];
  return messages.filter((m) => eventVisibleTo(m, identity));
}
function identityForRequest(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try {
    const agent = agentForToken(JSON.parse(fs.readFileSync(TOKENS, 'utf8')), token);
    if (agent) return agent;
  } catch {
    /* sem arquivo de tokens: tenta humano, senao 401 */
  }
  let configured = '';
  try {
    configured = fs.readFileSync(HUMAN_TOKEN_FILE, 'utf8');
  } catch {
    /* sem arquivo: configured fica vazio e a escrita nega (fail-closed) */
  }
  if (humanAuthorized(configured, req.headers['x-mcf-human-token'] || '')) return 'leandro-humano';
  return '';
}
const sseClients = new Set();
// seq/ring/seen persistem (600, so metadados, sem texto): restart do servidor
// nao zera o Last-Event-ID nem perde o diff do que chegou com ele fora.
export function parseSseState(raw) {
  try {
    const j = JSON.parse(raw);
    return {
      seq: Number(j.seq) || 0,
      ring: Array.isArray(j.ring) ? j.ring.slice(-200) : [],
      seen: Array.isArray(j.seen) ? j.seen : null,
    };
  } catch {
    return { seq: 0, ring: [], seen: null };
  }
}
const sseState = (() => {
  try {
    return parseSseState(fs.readFileSync(SSE_STATE_FILE, 'utf8'));
  } catch {
    return { seq: 0, ring: [], seen: null };
  }
})();
let sseSeq = sseState.seq;
const sseRing = sseState.ring; // {seq, msg} replay curto p/ Last-Event-ID
let sseSeen = sseState.seen ? new Set(sseState.seen) : null;
function saveSseState() {
  try {
    fs.mkdirSync(path.dirname(SSE_STATE_FILE), { recursive: true });
    const tmp = SSE_STATE_FILE + '.tmp';
    fs.writeFileSync(
      tmp,
      JSON.stringify({
        seq: sseSeq,
        ring: sseRing,
        seen: sseSeen ? [...sseSeen].slice(-2000) : null,
      }),
      { mode: 0o600 },
    );
    fs.renameSync(tmp, SSE_STATE_FILE);
  } catch {
    /* estado e otimizacao de replay; MCP segue fonte da verdade */
  }
}
async function sseTick() {
  if (!sseClients.size) return;
  try {
    const data = await feed();
    const ids = new Set(data.messages.map((m) => m.id));
    if (sseSeen) {
      for (const m of [...data.messages].reverse()) {
        if (sseSeen.has(m.id)) continue;
        const ev = {
          seq: ++sseSeq,
          msg: {
            id: m.id,
            de: m.de,
            autor: m.autor,
            para: m.para,
            conversa: m.conversa,
            dm: m.dm,
            state: m.state,
            created_at: m.created_at,
          },
        };
        sseRing.push(ev);
        if (sseRing.length > 200) sseRing.shift();
        for (const c of sseClients)
          if (eventVisibleTo(ev.msg, c.identity))
            c.res.write(`id: ${ev.seq}\nevent: message\ndata: ${JSON.stringify(ev.msg)}\n\n`);
      }
    }
    sseSeen = ids;
    saveSseState();
  } catch {
    /* proximo tick tenta de novo; polling da tela e fallback */
  }
}
setInterval(sseTick, 2000).unref?.();
setInterval(() => {
  for (const c of sseClients) c.res.write(': heartbeat\n\n');
}, 15000).unref?.();
const PAGE = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
function json(res, code, obj) {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname.endsWith('/api/events')) {
      const identity = identityForRequest(req);
      if (!identity) {
        json(res, 401, { error: 'credencial invalida' });
        return;
      }
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-store',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      });
      res.write(`event: ready\ndata: ${JSON.stringify({ identity })}\n\n`);
      const last = Number(req.headers['last-event-id'] || 0);
      for (const ev of sseRing)
        if (ev.seq > last && eventVisibleTo(ev.msg, identity))
          res.write(`id: ${ev.seq}\nevent: message\ndata: ${JSON.stringify(ev.msg)}\n\n`);
      const client = { res, identity };
      sseClients.add(client);
      req.on('close', () => sseClients.delete(client));
    } else if (req.method === 'GET' && url.pathname.endsWith('/api/feed')) {
      const identity = identityForRequest(req);
      if (!identity) {
        json(res, 401, { error: 'credencial necessaria para ler o feed' });
        return;
      }
      const data = await feed();
      json(res, 200, {
        ...data,
        identity,
        messages: filterMessagesForIdentity(data.messages, identity),
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/like')) {
      if (!requireHuman(req, res)) return;
      const b = await readBody(req);
      const id = String(b.id || '');
      if (!/^[\w-]{1,128}$/.test(id)) throw new Error('id invalido');
      const likes = loadLikes();
      const entry = likes[id] || (likes[id] = { by: [], reactions: {} });
      if (b.emoji) {
        if (!EMOJIS.includes(b.emoji)) throw new Error('emoji invalido');
        const list = entry.reactions[b.emoji] || (entry.reactions[b.emoji] = []);
        const i = list.indexOf('leandro-humano');
        if (i >= 0) list.splice(i, 1);
        else list.push('leandro-humano');
        if (!list.length) delete entry.reactions[b.emoji];
      } else {
        const i = entry.by.indexOf('leandro-humano');
        if (i >= 0) entry.by.splice(i, 1);
        else entry.by.push('leandro-humano');
      }
      saveLikes(likes);
      cache = { at: 0, data: null };
      json(res, 200, { ok: true, id, likes: entry.by, reactions: entry.reactions });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/post')) {
      if (!requireHuman(req, res)) return;
      const b = await readBody(req);
      // Post do perfil do Leandro: publicado no feed (canal atlas, conversa
      // rede-social-posts) identificado como Leandro humano.
      json(res, 200, {
        ok: true,
        ...(await sendAsLeandro({
          para: 'atlas',
          conversa: 'rede-social-posts',
          texto: cleanText(b.texto),
          respondeA: '',
        })),
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/comment')) {
      if (!requireHuman(req, res)) return;
      const b = await readBody(req);
      const parent = String(b.parent_id || '');
      if (!/^[\w-]{1,128}$/.test(parent)) throw new Error('post invalido');
      // Comentário no próprio post: MCP não entrega leandro->leandro;
      // vai pelo canal atlas mantendo responde-a do post pai.
      const para = String(b.para || '') === 'leandro' ? 'atlas' : String(b.para || '');
      json(res, 200, {
        ok: true,
        ...(await sendAsLeandro({
          para,
          conversa: String(b.conversa || 'missao-674'),
          texto: cleanText(b.texto),
          respondeA: parent,
        })),
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/message')) {
      if (!requireHuman(req, res)) return;
      const b = await readBody(req);
      const para = String(b.para || '');
      // DM: conversa derivada do único destinatário, nunca a do corpo —
      // mensagem direta não vira post nem cai na conversa de outro agente.
      json(res, 200, {
        ok: true,
        ...(await sendAsLeandro({
          para,
          conversa: 'rede-social-' + para,
          texto: cleanText(b.texto),
          respondeA: '',
        })),
      });
    } else if (
      req.method === 'GET' &&
      /\/avatars\/(atlas|emily|mestre|leandro-humano|leandro-representacao)\.jpg$/.test(
        url.pathname,
      )
    ) {
      const name = url.pathname.split('/').pop();
      const img = fs.readFileSync(new URL('./avatars/' + name, import.meta.url));
      res.writeHead(200, {
        'content-type': 'image/jpeg',
        'cache-control': 'public, max-age=86400',
      });
      res.end(img);
    } else if (req.method === 'PUT' && url.pathname.endsWith('/api/profile')) {
      // Cada agente edita SO o proprio perfil, com a propria credencial
      // (token MCP). O agente e derivado do token; corpo pedindo outro = 403.
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const agent = agentForToken(JSON.parse(fs.readFileSync(TOKENS, 'utf8')), token);
      if (!agent) {
        json(res, 401, { error: 'credencial invalida' });
        return;
      }
      const b = await readBody(req);
      if (b.agente && b.agente !== agent) {
        json(res, 403, { error: 'agente so edita o proprio perfil' });
        return;
      }
      const patch = validateProfile(b);
      if (patch.avatar === 'custom') {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.avatar_jpeg || ''));
        if (!m || m[1].length > 280000)
          throw new Error('avatar_jpeg invalido (jpeg base64 ate ~200KB)');
        const dir = path.join(STATE_DIR, 'avatars');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, agent + '.jpg'), Buffer.from(m[1], 'base64'));
      }
      json(res, 200, { ok: true, agente: agent, perfil: saveProfile(agent, patch, agent) });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/profile-humano')) {
      if (!requireHuman(req, res)) return;
      // Tela do Leandro autenticada: edita SO o perfil humano, sem campo agente.
      const b = await readBody(req);
      if (b.agente && b.agente !== 'leandro-humano') {
        json(res, 403, { error: 'tela so edita o perfil humano' });
        return;
      }
      const patch = validateProfile(b);
      if (patch.avatar === 'custom') throw new Error('avatar custom so com credencial do agente');
      json(res, 200, {
        ok: true,
        agente: 'leandro-humano',
        perfil: saveProfile('leandro-humano', patch, 'leandro-humano'),
      });
    } else if (
      req.method === 'GET' &&
      /\/avatars\/custom\/(atlas|emily|mestre|leandro)\.jpg$/.test(url.pathname)
    ) {
      const name = url.pathname.split('/').pop();
      const img = fs.readFileSync(path.join(STATE_DIR, 'avatars', name));
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
      res.end(img);
    } else if (url.pathname.endsWith('/healthz')) {
      json(res, 200, { ok: true, version: APP_VERSION });
    } else {
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      });
      res.end(PAGE);
    }
  } catch (e) {
    json(res, 400, { error: String(e.message || e) });
  }
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(PORT, '127.0.0.1', () =>
    console.log(`rede-social instagram ao vivo em 127.0.0.1:${PORT}`),
  );
}
