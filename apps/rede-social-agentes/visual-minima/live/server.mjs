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
const APP_VERSION = '20261222-reset-email-feed-paginacao-674';
// Max (OpenClaw) relay deterministico: identidade propria, so metadados SSE
// (id/de/para/conversa/tipo/destinatarios, sem texto), feed negado. Ele
// acorda o painel do destinatario; conteudo e ack seguem no MCP Inbox.
export const RELAY_IDENTITY = 'max-relay';
const RELAY_TOKEN_FILE =
  process.env.RELAY_TOKEN_FILE || path.join(os.homedir(), '.config/mcf-rede-social/relay-token');
const SSE_STATE_FILE = process.env.SSE_STATE_FILE || path.join(STATE_DIR, 'sse-state.json');
// Acesso humano por SENHA (ordem Leandro 2026-12-22, missao #674): o
// servidor guarda SO o hash scrypt da senha, em arquivo 600 fora do repo.
// Sem hash configurado, acesso humano nega (fail-closed, sem fallback
// para token nem senha padrao). Provisionar: set-human-password.mjs lendo
// a senha de stdin (cofre/local seguro), nunca argv/chat/MCP/GitHub.
const HUMAN_PASSWORD_HASH_FILE =
  process.env.HUMAN_PASSWORD_HASH_FILE ||
  path.join(os.homedir(), '.config/mcf-rede-social/human-password-hash');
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
  // DM e SO conversa Leandro humano <-> agente. Coordenacao tecnica que
  // caiu numa conversa rede-social-<agente> (ex.: atlas->leandro em
  // rede-social-leandro cobrando a representacao) nao e DM do Leandro e
  // nao pode vazar na tela de mensagens dele.
  const dmAgent = dm ? m.conversa.slice('rede-social-'.length) : '';
  const dm_pair =
    dm &&
    ((autor === 'leandro-humano' && m.para === dmAgent) ||
      (m.de === dmAgent && m.para === 'leandro'));
  return {
    id: m.id,
    de: m.de,
    autor,
    para: m.para,
    conversa: m.conversa,
    dm,
    dm_pair,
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
// (chave inclui a conversa: nunca mistura destinos). Texto curto agrupa
// so em janela de 2 min (fan-out do post e simultaneo; repeticao legitima
// depois disso continua post separado). Texto vazio nao agrupa.
export function collapseBroadcast(messages) {
  const groups = [];
  const byKey = new Map();
  for (const m of messages) {
    if (!m.texto) {
      groups.push(m);
      continue;
    }
    const WINDOW = m.texto.length < 12 ? 2 * 60 * 1000 : 30 * 60 * 1000;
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

// Aba Missoes real: projecao das conversas missao-* do MCP Inbox (nao lista
// fixa). Cada missao: total, pendentes, agentes, ultima atividade e link da
// issue quando a conversa nomeia o numero.
export function missionsFrom(messages) {
  const by = new Map();
  for (const m of messages) {
    const hit = /^missao-(\d+)$/.exec(m.conversa || '');
    if (!hit) continue;
    const id = hit[1];
    const cur = by.get(id) || {
      id,
      conversa: m.conversa,
      total: 0,
      pendentes: 0,
      agentes: [],
      ultima_atividade: 0,
      ultimo_texto: '',
      ultimo_de: '',
      url: 'https://github.com/leon337/multiagent-collaboration-framework/issues/' + id,
    };
    cur.total++;
    if (['queued', 'accepted', 'delivered_unacked', 'working', 'input_required'].includes(m.state))
      cur.pendentes++;
    for (const a of [m.de, m.para]) if (a && !cur.agentes.includes(a)) cur.agentes.push(a);
    if ((m.created_at || 0) >= cur.ultima_atividade) {
      cur.ultima_atividade = m.created_at || 0;
      cur.ultimo_texto = String(m.texto || '').slice(0, 200);
      cur.ultimo_de = m.de || '';
    }
    by.set(id, cur);
  }
  return [...by.values()].sort((a, b) => b.ultima_atividade - a.ultima_atividade);
}
// Notificacoes: mencao ao dono da identidade e gate/decisao pendente
// (input_required ou texto pedindo gate/autorizacao/aprovacao ainda nao
// concluido). DM de outro agente nao vira notificacao de mencao.
export function notificationsFor(messages, identity) {
  const alvo = identity === 'leandro-humano' ? 'leandro' : identity;
  if (!AGENTS.includes(alvo)) return [];
  const out = [];
  for (const m of messages) {
    if (m.de === alvo) continue;
    const mencao = mentionsIn(m.texto).includes(alvo);
    const gate =
      m.state === 'input_required' ||
      (['queued', 'accepted'].includes(m.state) &&
        /\b(gate|autoriza\w*|aprova\w*|decis\w+)\b/i.test(m.texto || ''));
    if (!mencao && !gate) continue;
    out.push({
      id: m.id,
      tipo: mencao ? 'mencao' : 'gate',
      de: m.de,
      para: m.para,
      conversa: m.conversa,
      state: m.state,
      created_at: m.created_at,
      texto: String(m.texto || '').slice(0, 200),
    });
  }
  return out.sort((a, b) => (b.created_at || 0) - (a.created_at || 0)).slice(0, 50);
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
    messages: annotatePostResponses(
      collapseBroadcast(
        [...msgs.values()]
          .sort((a, b) => b.created_at - a.created_at)
          .map((m) => meta(m, likes))
          .filter((m) => m.texto),
      ),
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
async function sendAsLeandro({ para, conversa, texto, respondeA, throttle = true }) {
  if (!AGENTS.includes(para)) throw new Error('destinatario invalido');
  if (!/^[\w-]{1,64}$/.test(conversa)) throw new Error('conversa invalida');
  const now = Date.now();
  // Uma mensagem, um destino: reenvio idêntico (duplo clique/retry) em 15s
  // devolve a mesma mensagem, sem criar cópia para o mesmo destinatário.
  const sig = para + '|' + conversa + '|' + (respondeA || '') + '|' + texto;
  const prev = recentWrites.get(sig);
  if (prev && now - prev.at < 15000) return { id: prev.id, queued: 'queued', duplicate: true };
  if (throttle && now - lastWrite < 1000) throw new Error('aguarde um segundo');
  if (throttle) lastWrite = now;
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

// Roteamento social (correcao Leandro 2026-12-21 23:07): post acorda
// TODOS os agentes, comentario acorda o AUTOR do post pai, mencao @agente
// acorda o mencionado, DM acorda SO o destinatario. Antes /api/post ia
// para=atlas e so o Atlas acordava. A escrita da tela faz fan-out no MCP
// (uma copia por destinatario, mesma conversa/texto: collapseBroadcast
// agrupa num post unico no feed) e a visibilidade SSE/feed segue a mesma
// regra para mensagem de agente, sem broadcast de trabalho fora da rede.
export function mentionsIn(texto) {
  const out = [];
  const re = /@(atlas|emily|mestre|leandro)(?:\.(?:mcf|representacao))?\b/gi;
  for (const m of String(texto || '').matchAll(re)) {
    const a = m[1].toLowerCase();
    if (!out.includes(a)) out.push(a);
  }
  return out;
}
export function routeRecipients({ kind, texto = '', autorPai = '' }) {
  if (kind === 'dm') return [];
  const out = [];
  const add = (a) => {
    if (AGENTS.includes(a) && !out.includes(a)) out.push(a);
  };
  if (kind === 'post') for (const a of AGENTS) add(a);
  if (kind === 'comment') add(autorPai);
  for (const a of mentionsIn(texto)) add(a);
  return out;
}
async function sendRouted({ kind, conversa, texto, respondeA = '', autorPai = '' }) {
  const destinatarios = routeRecipients({ kind, texto, autorPai });
  if (!destinatarios.length) throw new Error('sem destinatario para rotear');
  const sent = [];
  const falhas = [];
  for (const [i, para] of destinatarios.entries()) {
    try {
      const r = await sendAsLeandro({
        para,
        conversa,
        texto,
        respondeA,
        throttle: i === 0,
      });
      sent.push({ para, ...r });
    } catch (e) {
      falhas.push({ para, erro: String(e.message || e) });
    }
  }
  if (!sent.length) throw new Error('falha ao entregar: ' + falhas.map((f) => f.para).join(','));
  return {
    id: sent[0].id,
    ids: sent.map((x) => x.id),
    destinatarios: sent.map((x) => x.para),
    ...(falhas.length ? { falhas } : {}),
    queued: sent[0].queued,
    duplicate: sent.every((x) => x.duplicate),
  };
}

// Comparacao timing-safe de segredo interno (relay). NAO e login humano.
export function secretEquals(configured, presented) {
  if (!configured || !presented) return false;
  const a = Buffer.from(String(configured).trim());
  const b = Buffer.from(String(presented).trim());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Senha humana: scrypt (N=16384,r=8,p=1), salt aleatorio 16B, hash 64B.
// Formato guardado: scrypt$N$r$p$saltB64$hashB64 (so hash, nunca a senha).
export function hashHumanPassword(password, salt = crypto.randomBytes(16)) {
  const derived = crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
  return ['scrypt', 16384, 8, 1, salt.toString('base64'), derived.toString('base64')].join('$');
}
export function verifyHumanPassword(storedHash, presented) {
  try {
    if (!storedHash || !presented) return false;
    const [scheme, n, r, p, saltB64, hashB64] = String(storedHash).trim().split('$');
    if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
    const expected = Buffer.from(hashB64, 'base64');
    if (!expected.length) return false;
    const derived = crypto.scryptSync(
      String(presented),
      Buffer.from(saltB64, 'base64'),
      expected.length,
      {
        N: Number(n),
        r: Number(r),
        p: Number(p),
      },
    );
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false; /* hash malformado: nega (fail-closed) */
  }
}
// Rate-limit de tentativas de senha: max falhas por janela, por origem.
export function createAttemptLimiter({ max = 5, windowMs = 5 * 60 * 1000 } = {}) {
  const attempts = new Map();
  const fresh = (key, now) => (attempts.get(key) || []).filter((t) => now - t < windowMs);
  return {
    blocked(key, now = Date.now()) {
      return fresh(key, now).length >= max;
    },
    recordFailure(key, now = Date.now()) {
      attempts.set(key, [...fresh(key, now), now]);
    },
    reset(key) {
      attempts.delete(key);
    },
  };
}
const passwordAttempts = createAttemptLimiter();
// Sessao humana httpOnly: a tela troca a SENHA uma vez em POST /api/session
// e recebe cookie httpOnly SameSite=Strict com HMAC do hash guardado
// (nunca a senha); JS nao le nem guarda credencial. Sem header de token:
// sessao e a unica via humana apos o login por senha. Trocar a senha
// (novo hash) revoga as sessoes anteriores.
export const SESSION_COOKIE = 'mcf-human-session';
export function sessionValueFor(configured) {
  return crypto
    .createHmac('sha256', String(configured).trim())
    .update('mcf-human-session-v1')
    .digest('hex');
}
export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
export function humanSessionAuthorized(configured, cookieHeader) {
  if (!configured || !String(configured).trim()) return false;
  const presented = parseCookies(cookieHeader)[SESSION_COOKIE] || '';
  const a = Buffer.from(sessionValueFor(configured));
  const b = Buffer.from(presented);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function buildSessionCookie(configured, { path: cookiePath = '/', secure = false } = {}) {
  return (
    `${SESSION_COOKIE}=${sessionValueFor(configured)}; HttpOnly; SameSite=Strict; ` +
    `Path=${cookiePath}; Max-Age=${30 * 24 * 3600}` +
    (secure ? '; Secure' : '')
  );
}
function humanRequestAuthorized(req, configuredHash) {
  return humanSessionAuthorized(configuredHash, req.headers.cookie || '');
}
function configuredHumanPasswordHash() {
  try {
    return fs.readFileSync(HUMAN_PASSWORD_HASH_FILE, 'utf8');
  } catch {
    return ''; /* sem hash: acesso humano nega (fail-closed) */
  }
}
function requireHuman(req, res) {
  const configured = configuredHumanPasswordHash();
  if (!configured.trim()) {
    json(res, 503, { error: 'escrita humana desativada: autenticacao nao configurada' });
    return false;
  }
  if (!humanRequestAuthorized(req, configured)) {
    json(res, 401, { error: 'autenticacao humana necessaria' });
    return false;
  }
  return true;
}
// Redefinicao de senha por e-mail (criterio Leandro 2026-12-22, #674):
// token aleatorio forte de uso unico, expiracao curta, servidor guarda SO
// o hash sha256 do token em arquivo 600 fora do repo. E-mail de destino e
// SMTP vivem em config 600 no servidor (nunca repo/chat/publico); sem
// config, fail-closed com resposta generica. Confirmar grava so hash
// scrypt da nova senha, invalida o token e as sessoes (novo hash muda o
// HMAC da sessao).
export const RESET_TTL_MS = 15 * 60 * 1000;
const RESET_CONFIG_FILE =
  process.env.PASSWORD_RESET_CONFIG_FILE ||
  path.join(os.homedir(), '.config/mcf-rede-social/password-reset.json');
const RESET_TOKEN_FILE =
  process.env.PASSWORD_RESET_TOKEN_FILE ||
  path.join(os.homedir(), '.config/mcf-rede-social/password-reset-token.json');
export function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
export function createResetRecord(now = Date.now(), random = crypto.randomBytes) {
  const token = random(32).toString('base64url');
  return {
    token,
    record: { hash: hashResetToken(token), expiresAt: now + RESET_TTL_MS, usedAt: null },
  };
}
export function verifyResetRecord(record, token, now = Date.now()) {
  try {
    if (!record || !token || record.usedAt || now >= Number(record.expiresAt)) return false;
    const a = Buffer.from(String(record.hash || ''));
    const b = Buffer.from(hashResetToken(token));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
const hasControl = (v) =>
  [...String(v)].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);
export function parseResetConfig(raw) {
  try {
    const c = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const smtp = c?.smtp || {};
    if (!c?.to || !c?.from || !c?.publicBaseUrl || !smtp.host || !smtp.port) return null;
    const to = String(c.to);
    const from = String(c.from);
    const host = String(smtp.host);
    const user = smtp.user ? String(smtp.user) : '';
    const pass = smtp.pass ? String(smtp.pass) : '';
    // Injecao de header/comando SMTP a partir da config: CR/LF/controle e
    // espacos/<> em endereco e host sao recusados (fail-closed).
    if ([to, from, host, user, pass].some(hasControl)) return null;
    if (/[\s<>]/.test(to) || /[\s<>]/.test(from) || /[\s/]/.test(host)) return null;
    if (!/^[^@\s]+@[^@\s]+$/.test(to) || !/^[^@\s]+@[^@\s]+$/.test(from)) return null;
    const port = Number(smtp.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    // Link com token so sai https (http so localhost de teste declarado).
    const base = new URL(String(c.publicBaseUrl));
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
    if (base.protocol !== 'https:' && !(base.protocol === 'http:' && local)) return null;
    if (base.username || base.password || base.search || base.hash) return null;
    const secure = Boolean(smtp.secure);
    const starttls = smtp.starttls !== false;
    // Texto claro so com opt-in inseguro explicito e nomeado; sem ele,
    // sem TLS direto e sem STARTTLS a config nem carrega.
    const allowInsecurePlaintext = smtp.allowInsecurePlaintext === true;
    if (!secure && !starttls && !allowInsecurePlaintext) return null;
    return {
      to,
      from,
      publicBaseUrl: base.toString().replace(/\/$/, ''),
      smtp: { host, port, secure, starttls, allowInsecurePlaintext, user, pass },
    };
  } catch {
    return null;
  }
}
export function loadResetConfigFile(file) {
  try {
    // Config com credencial SMTP: modo mais aberto que 600 nao carrega.
    if (fs.statSync(file).mode & 0o077) return null;
    return parseResetConfig(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}
export function buildResetEmail(config, token) {
  const link = `${config.publicBaseUrl}/#reset=${encodeURIComponent(token)}`;
  return {
    to: config.to,
    from: config.from,
    subject: 'Redefinir senha da Rede Social de Agentes',
    text:
      'Pedido de redefinicao de senha da Rede Social de Agentes.\n\n' +
      `Link de uso unico (expira em 15 minutos): ${link}\n\n` +
      'Se nao foi voce, ignore este e-mail; a senha atual nao muda.\n',
  };
}
function writeFile600(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.tmp-${crypto.randomBytes(8).toString('hex')}`;
  fs.writeFileSync(tmp, content, { mode: 0o600, flag: 'wx' });
  fs.renameSync(tmp, file);
  fs.chmodSync(file, 0o600);
}
// Transporte SMTP minimo (sem dependencia): TLS direto ou STARTTLS,
// AUTH LOGIN quando configurado. Injetavel nos testes via sendMail.
export async function sendMailSmtp(config, mail) {
  // Defesa em profundidade: header/comando nunca carrega CR/LF.
  if ([mail.to, mail.from, mail.subject].some((v) => hasControl(v) || /[<>]/.test(String(v))))
    throw new Error('smtp header invalido');
  const net = await import('node:net');
  const tls = await import('node:tls');
  const { smtp } = config;
  let socket = smtp.secure
    ? tls.connect(smtp.port, smtp.host, { servername: smtp.host })
    : net.connect(smtp.port, smtp.host);
  socket.setTimeout(15000);
  let buffer = '';
  const lines = [];
  let waiter = null;
  const onData = (d) => {
    buffer += d.toString('utf8');
    let i;
    while ((i = buffer.indexOf('\r\n')) >= 0) {
      lines.push(buffer.slice(0, i));
      buffer = buffer.slice(i + 2);
    }
    if (waiter) waiter();
  };
  socket.on('data', onData);
  const readReply = () =>
    new Promise((resolve, reject) => {
      const check = () => {
        const done = lines.findIndex((l) => /^\d{3} /.test(l));
        if (done >= 0) {
          const reply = lines.splice(0, done + 1);
          waiter = null;
          resolve(reply);
        }
      };
      waiter = check;
      socket.once('error', reject);
      socket.once('timeout', () => reject(new Error('smtp timeout')));
      check();
    });
  const cmd = async (line, ok = /^[23]/) => {
    socket.write(line + '\r\n');
    const reply = await readReply();
    if (!ok.test(reply[reply.length - 1])) throw new Error('smtp recusou comando');
    return reply;
  };
  try {
    await readReply();
    let ehlo = await cmd('EHLO mcf-rede-social');
    let tlsActive = Boolean(smtp.secure);
    if (!smtp.secure && smtp.starttls) {
      // Fail-closed (reprovacao Emily #683): STARTTLS requerido sem
      // anuncio/upgrade aborta ANTES de AUTH/MAIL/DATA. Nunca credencial
      // nem link de reset em texto claro por downgrade.
      if (!ehlo.some((l) => /STARTTLS/i.test(l)))
        throw new Error('smtp STARTTLS requerido nao anunciado');
      await cmd('STARTTLS');
      socket.removeListener('data', onData);
      socket = tls.connect({ socket, servername: smtp.host });
      socket.setTimeout(15000);
      socket.on('data', onData);
      await new Promise((resolve, reject) => {
        socket.once('secureConnect', resolve);
        socket.once('error', reject);
      });
      if (!socket.authorized) throw new Error('smtp certificado nao autorizado');
      tlsActive = true;
      ehlo = await cmd('EHLO mcf-rede-social');
    }
    if (!tlsActive && smtp.allowInsecurePlaintext !== true)
      throw new Error('smtp sem TLS recusado');
    if (smtp.user) {
      await cmd('AUTH LOGIN', /^334/);
      await cmd(Buffer.from(smtp.user).toString('base64'), /^334/);
      await cmd(Buffer.from(smtp.pass).toString('base64'));
    }
    await cmd(`MAIL FROM:<${mail.from}>`);
    await cmd(`RCPT TO:<${mail.to}>`);
    await cmd('DATA', /^354/);
    const body = [
      `From: ${mail.from}`,
      `To: ${mail.to}`,
      `Subject: ${mail.subject}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      mail.text.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..'),
      '.',
    ].join('\r\n');
    await cmd(body);
    await cmd('QUIT').catch(() => {});
  } finally {
    socket.destroy();
  }
}
export function createPasswordResetService(deps) {
  const now = deps.now || Date.now;
  const requestOrigin = createAttemptLimiter({ max: 3, windowMs: 15 * 60 * 1000 });
  const requestGlobal = createAttemptLimiter({ max: 10, windowMs: 60 * 60 * 1000 });
  const confirmOrigin = createAttemptLimiter({ max: 5, windowMs: 5 * 60 * 1000 });
  const confirmGlobal = createAttemptLimiter({ max: 20, windowMs: 15 * 60 * 1000 });
  let pendingSend = Promise.resolve();
  return {
    // Testes/prova aguardam o envio destacado terminar.
    settled: () => pendingSend,
    // Resposta sempre generica: nao revela config, e-mail nem rate-limit.
    async request(origin) {
      const generic = { ok: true };
      if (requestOrigin.blocked(origin, now()) || requestGlobal.blocked('global', now()))
        return generic;
      requestOrigin.recordFailure(origin, now());
      requestGlobal.recordFailure('global', now());
      const config = deps.loadConfig();
      if (!config) return generic; // fail-closed sem config 600
      const { token, record } = createResetRecord(now(), deps.random);
      deps.writeRecord(record); // invalida token anterior (um so ativo)
      // Responde antes do SMTP: latencia nao revela config/falha. Falha
      // limpa o record so se ele ainda for este (pedido novo nao e apagado).
      pendingSend = Promise.resolve()
        .then(() => deps.sendMail(config, buildResetEmail(config, token)))
        .catch(() => {
          if (deps.readRecord()?.hash === record.hash) deps.writeRecord(null);
        });
      return generic;
    },
    async confirm(origin, token, password) {
      if (confirmOrigin.blocked(origin, now()) || confirmGlobal.blocked('global', now()))
        return { ok: false };
      if (!password || String(password).length < 6) return { ok: false };
      const record = deps.readRecord();
      if (!verifyResetRecord(record, token, now())) {
        confirmOrigin.recordFailure(origin, now());
        confirmGlobal.recordFailure('global', now());
        return { ok: false };
      }
      deps.writePasswordHash(hashHumanPassword(String(password)));
      deps.writeRecord(null); // uso unico; novo hash revoga sessoes
      confirmOrigin.reset(origin);
      return { ok: true };
    },
  };
}
const passwordReset = createPasswordResetService({
  loadConfig: () => loadResetConfigFile(RESET_CONFIG_FILE),
  readRecord() {
    try {
      return JSON.parse(fs.readFileSync(RESET_TOKEN_FILE, 'utf8'));
    } catch {
      return null;
    }
  },
  writeRecord(record) {
    if (record) writeFile600(RESET_TOKEN_FILE, JSON.stringify(record) + '\n');
    else fs.rmSync(RESET_TOKEN_FILE, { force: true });
  },
  writePasswordHash(hash) {
    writeFile600(HUMAN_PASSWORD_HASH_FILE, hash + '\n');
  },
  sendMail: sendMailSmtp,
});
// Tempo real: SSE privado por identidade. Agente (token MCP proprio) so
// recebe eventos destinados a ele ou dele; humano autenticado recebe o feed.
// Banco/MCP continua fonte da verdade; SSE e a campainha, sem broadcast.
export function eventVisibleTo(m, identity, ctx = {}) {
  if (identity === RELAY_IDENTITY) return true; // so metadado SSE, sem texto
  if (identity === 'leandro-humano') return true;
  if (!AGENTS.includes(identity)) return false;
  if (m.para === identity || m.de === identity) return true;
  if (m.dm) return false; // DM: so destinatario/remetente, mencao nao expande
  // Post da rede social e para todos; post de trabalho fora dela, nao.
  if (m.tipo === 'post' && m.conversa === 'rede-social-posts') return true;
  // Comentario num post da rede e visivel a todos os destinatarios do post
  // (debate nao fragmenta: antes a Emily comentava para=leandro e so o
  // Leandro via, o Atlas comentava para=leandro e a Emily nao via - na tela
  // parecia que so um tinha respondido). Visibilidade nao e wake: quem
  // acorda segue destinatariosFor (autor do post + mencionado).
  if (
    (m.tipo === 'comentario' || m.tipo === 'resposta') &&
    m.conversa === 'rede-social-posts' &&
    ctx.paiPostRede
  )
    return true;
  if (ctx.autorPai === identity) return true; // comentario acorda o autor
  const mencoes = ctx.mencoes || mentionsIn(m.texto);
  return mencoes.includes(identity);
}
// Quem acorda com esta mensagem (vai no evento SSE, so metadado): o
// cliente wake filtra por esta lista, nao so por para — post de agente
// para=atlas acorda emily/mestre/leandro tambem.
export function destinatariosFor(m, ctx = {}) {
  if (m.dm) return [m.para];
  if (m.tipo === 'post' && m.conversa === 'rede-social-posts') return [...AGENTS];
  const out = [];
  const add = (a) => {
    if (AGENTS.includes(a) && !out.includes(a)) out.push(a);
  };
  add(m.para);
  add(ctx.autorPai);
  for (const a of ctx.mencoes || mentionsIn(m.texto)) add(a);
  return out;
}
function parentIndex(messages) {
  const byId = new Map();
  for (const m of messages) for (const id of m.ids || [m.id]) byId.set(id, m);
  return byId;
}
function visibilityCtx(m, byId) {
  const pai = m.responde_a ? byId.get(m.responde_a) : null;
  return {
    autorPai: pai ? pai.de : '',
    paiPostRede: !!pai && pai.tipo === 'post' && pai.conversa === 'rede-social-posts',
    mencoes: mentionsIn(m.texto),
  };
}
// Post da rede acorda todos e todos respondem (correcao Leandro 2026-12-21
// 23:36: so a Emily tinha respondido na tela). O feed nomeia quem ja
// comentou e quem ainda falta, por agente, em vez de um ack generico da
// primeira copia. Leandro humano e representacao sao autores distintos:
// post do humano espera tambem a representacao (agente leandro).
export function annotatePostResponses(messages) {
  const agentOf = (autor) => (autor === 'leandro-representacao' ? 'leandro' : autor);
  for (const post of messages) {
    if (post.tipo !== 'post' || post.conversa !== 'rede-social-posts') continue;
    const ids = new Set(post.ids || [post.id]);
    const responderam = [];
    for (const m of messages) {
      if (!m.responde_a || !ids.has(m.responde_a)) continue;
      if (m.tipo !== 'comentario' && m.tipo !== 'resposta') continue;
      // Resposta na DM nao e comentario no post: so conta na conversa do post.
      if (m.conversa !== 'rede-social-posts') continue;
      const a = agentOf(m.autor || m.de);
      if (a !== agentOf(post.autor || post.de) && !responderam.includes(a)) responderam.push(a);
    }
    post.responderam = responderam;
    post.aguardando_resposta = AGENTS.filter(
      (a) => a !== agentOf(post.autor || post.de) && !responderam.includes(a),
    );
  }
  return messages;
}
// Leitura tambem e autenticada (ressalva Emily 2026-12-21): /api/feed sem
// credencial nao entrega excerpt de conversa/DM nenhuma. Humano autenticado
// ve o feed inteiro; agente (token MCP proprio) so ve mensagens de/para ele,
// mesma regra do SSE. A pagina HTML e so a casca, sem dado.
// Paginacao do feed (criterio Leandro 2026-12-22): cursor estavel por
// (created_at,id) imutavel, ordem desc consistente. Post novo entrando
// durante a rolagem fica antes do cursor: nao duplica nem pula item.
// limit com teto; cursor invalido = erro nomeado (400 na rota).
export const FEED_PAGE_DEFAULT = 30;
export const FEED_PAGE_MAX = 100;
export function encodeFeedCursor(m) {
  return Buffer.from(JSON.stringify({ t: m.created_at || 0, id: String(m.id) })).toString(
    'base64url',
  );
}
export function decodeFeedCursor(cursor) {
  try {
    const j = JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
    if (!Number.isFinite(j.t) || typeof j.id !== 'string' || !j.id) throw new Error('x');
    return j;
  } catch {
    throw new Error('cursor invalido');
  }
}
export function paginateMessages(messages, { limit, cursor } = {}) {
  const lim = Math.min(FEED_PAGE_MAX, Math.max(1, Math.floor(Number(limit)) || FEED_PAGE_DEFAULT));
  const sorted = [...messages].sort(
    (a, b) => (b.created_at || 0) - (a.created_at || 0) || String(b.id).localeCompare(String(a.id)),
  );
  let rest = sorted;
  if (cursor) {
    const c = decodeFeedCursor(cursor);
    rest = sorted.filter(
      (m) =>
        (m.created_at || 0) < c.t ||
        ((m.created_at || 0) === c.t && String(m.id).localeCompare(c.id) < 0),
    );
  }
  const page = rest.slice(0, lim);
  const hasMore = rest.length > lim;
  return {
    messages: page,
    page: {
      limit: lim,
      total: sorted.length,
      has_more: hasMore,
      next_cursor: hasMore && page.length ? encodeFeedCursor(page[page.length - 1]) : null,
    },
  };
}
export function filterMessagesForIdentity(messages, identity) {
  if (!identity || identity === RELAY_IDENTITY) return []; // relay nao le feed
  const byId = parentIndex(messages);
  return messages.filter((m) => eventVisibleTo(m, identity, visibilityCtx(m, byId)));
}
function identityForRequest(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try {
    const agent = agentForToken(JSON.parse(fs.readFileSync(TOKENS, 'utf8')), token);
    if (agent) return agent;
  } catch {
    /* sem arquivo de tokens: tenta humano, senao 401 */
  }
  try {
    const relay = fs.readFileSync(RELAY_TOKEN_FILE, 'utf8');
    if (secretEquals(relay, token)) return RELAY_IDENTITY;
  } catch {
    /* sem token relay: identidade relay desligada (fail-closed) */
  }
  if (humanRequestAuthorized(req, configuredHumanPasswordHash())) return 'leandro-humano';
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
      const byId = parentIndex(data.messages);
      for (const m of [...data.messages].reverse()) {
        if (sseSeen.has(m.id)) continue;
        const vis = visibilityCtx(m, byId);
        const ev = {
          seq: ++sseSeq,
          msg: {
            id: m.id,
            de: m.de,
            autor: m.autor,
            para: m.para,
            conversa: m.conversa,
            dm: m.dm,
            tipo: m.tipo,
            responde_a: m.responde_a,
            state: m.state,
            created_at: m.created_at,
            destinatarios: destinatariosFor(m, vis),
          },
          // So p/ decidir quem acorda no replay; nunca vai no evento.
          vis,
        };
        sseRing.push(ev);
        if (sseRing.length > 200) sseRing.shift();
        for (const c of sseClients)
          if (eventVisibleTo(ev.msg, c.identity, ev.vis))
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
        if ((ev.seq > last || last > sseSeq) && eventVisibleTo(ev.msg, identity, ev.vis || {}))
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
      if (identity === RELAY_IDENTITY) {
        json(res, 403, { error: 'relay so recebe metadados SSE, nao le feed' });
        return;
      }
      const data = await feed();
      const all = filterMessagesForIdentity(data.messages, identity);
      let paged;
      try {
        paged = paginateMessages(all, {
          limit: url.searchParams.get('limit'),
          cursor: url.searchParams.get('cursor') || '',
        });
      } catch (e) {
        json(res, 400, { error: e.message });
        return;
      }
      json(res, 200, {
        ...data,
        identity,
        messages: paged.messages,
        page: paged.page,
        missions: missionsFrom(all),
        notifications: notificationsFor(all, identity),
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/session')) {
      const configured = configuredHumanPasswordHash();
      if (!configured.trim()) {
        json(res, 503, { error: 'autenticacao humana nao configurada' });
        return;
      }
      const origin = req.socket?.remoteAddress || 'desconhecida';
      if (passwordAttempts.blocked(origin)) {
        json(res, 429, { error: 'muitas tentativas, aguarde e tente de novo' });
        return;
      }
      const b = await readBody(req).catch(() => ({}));
      const presented = b.password || b.senha || '';
      if (!verifyHumanPassword(configured, presented)) {
        passwordAttempts.recordFailure(origin);
        json(res, 401, { error: 'senha invalida' });
        return;
      }
      passwordAttempts.reset(origin);
      const prefix = url.pathname.slice(0, -'/api/session'.length) || '/';
      const secure =
        req.headers['x-forwarded-proto'] === 'https' ||
        String(req.headers.host || '').endsWith('.ts.net');
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'set-cookie': buildSessionCookie(configured, { path: prefix, secure }),
      });
      res.end(JSON.stringify({ ok: true, sessao: 'httpOnly' }));
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/password-reset/request')) {
      await readBody(req).catch(() => ({}));
      await passwordReset.request(req.socket?.remoteAddress || 'desconhecida');
      json(res, 200, {
        ok: true,
        message: 'Se o e-mail estiver configurado, o link de redefinicao foi enviado.',
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/password-reset/confirm')) {
      const b = await readBody(req).catch(() => ({}));
      const out = await passwordReset.confirm(
        req.socket?.remoteAddress || 'desconhecida',
        b.token || '',
        b.password || b.senha || '',
      );
      if (!out.ok) {
        json(res, 400, { error: 'link invalido ou expirado' });
        return;
      }
      const prefix = url.pathname.slice(0, -'/api/password-reset/confirm'.length) || '/';
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'set-cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=${prefix}; Max-Age=0`,
      });
      res.end(JSON.stringify({ ok: true }));
    } else if (req.method === 'DELETE' && url.pathname.endsWith('/api/session')) {
      const prefix = url.pathname.slice(0, -'/api/session'.length) || '/';
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'set-cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=${prefix}; Max-Age=0`,
      });
      res.end(JSON.stringify({ ok: true }));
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
      // Post do perfil do Leandro: acorda TODOS os agentes (fan-out MCP,
      // conversa rede-social-posts), identificado como Leandro humano.
      json(res, 200, {
        ok: true,
        ...(await sendRouted({
          kind: 'post',
          conversa: 'rede-social-posts',
          texto: cleanText(b.texto),
        })),
      });
    } else if (req.method === 'POST' && url.pathname.endsWith('/api/comment')) {
      if (!requireHuman(req, res)) return;
      const b = await readBody(req);
      const parent = String(b.parent_id || '');
      if (!/^[\w-]{1,128}$/.test(parent)) throw new Error('post invalido');
      // Comentario acorda o AUTOR do post pai (derivado no servidor pelo
      // responde-a, nao pelo corpo) + mencionados. Pai fora do feed atual:
      // cai para o para declarado validado.
      const texto = cleanText(b.texto);
      const data = await feed();
      const pai = parentIndex(data.messages).get(parent);
      const autorPai = pai ? pai.de : String(b.para || '');
      json(res, 200, {
        ok: true,
        ...(await sendRouted({
          kind: 'comment',
          conversa: pai ? pai.conversa : String(b.conversa || 'missao-674'),
          texto,
          respondeA: parent,
          autorPai,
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
