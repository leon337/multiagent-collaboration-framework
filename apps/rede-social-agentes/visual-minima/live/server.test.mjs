import assert from 'node:assert/strict';
import test from 'node:test';
import { Buffer } from 'node:buffer';
import {
  agentForToken,
  annotatePostResponses,
  collapseBroadcast,
  eventVisibleTo,
  buildSessionCookie,
  excerpt,
  createAttemptLimiter,
  hashHumanPassword,
  verifyHumanPassword,
  humanSessionAuthorized,
  createPasswordResetService,
  createResetRecord,
  hashResetToken,
  parseResetConfig,
  loadResetConfigFile,
  sendMailSmtp,
  verifyResetRecord,
  RESET_TTL_MS,
  meta,
  validateProfile,
} from './server.mjs';

test('excerpt redige segredo, email, cpf, telefone e parametro de url', () => {
  const out = excerpt(
    'token: abc123 contato pessoa@exemplo.com cpf 123.456.789-00 tel (81) 99999-1234 ' +
      'https://exemplo.test/cb?token=segredo123&ok=1 ghp_1234567890abcdefghij1234',
  );
  assert.ok(!out.includes('abc123'));
  assert.ok(!out.includes('pessoa@exemplo.com'));
  assert.ok(!out.includes('123.456.789-00'));
  assert.ok(!out.includes('99999-1234'));
  assert.ok(!out.includes('segredo123'));
  assert.ok(!out.includes('ghp_'));
  assert.ok(out.includes('[email]'));
});

test('meta mantem metadados, ack e likes sem expor corpo bruto', () => {
  const m = meta(
    {
      id: 'msg-1',
      de: 'emily',
      para: 'atlas',
      conversa: 'missao-674',
      state: 'completed',
      created_at: 1,
      body: '[MCF v2] tipo=resposta responde-a=msg-0\nparecer ok',
      ack: { performative: 'completed', by: 'atlas', at: 2 },
    },
    { 'msg-1': { by: ['leandro'], reactions: {} } },
  );
  assert.equal(m.tipo, 'resposta');
  assert.equal(m.responde_a, 'msg-0');
  assert.equal(m.texto, 'parecer ok');
  assert.equal(m.ack, 'completed');
  assert.deepEqual(m.likes, ['leandro']);
});

test('meta marca DM privada e nao marca post do composer', () => {
  const base = { de: 'leandro', para: 'emily', state: 'queued', created_at: 1, body: 'oi' };
  assert.equal(meta({ ...base, id: 'd1', conversa: 'rede-social-emily' }).dm, true);
  assert.equal(meta({ ...base, id: 'p1', conversa: 'rede-social-posts' }).dm, false);
  assert.equal(meta({ ...base, id: 'm1', conversa: 'missao-674' }).dm, false);
});

test('DM so par humano-agente: tecnico entre agentes nao vaza na DM', () => {
  const humano = '[Rede Social · Leandro humano, pela tela da missão #674]\noi';
  const mk = (de, para, conversa, body = 'oi') =>
    meta({ id: 'x', de, para, conversa, state: 'queued', created_at: 1, body });
  assert.equal(mk('leandro', 'emily', 'rede-social-emily', humano).dm_pair, true);
  assert.equal(mk('emily', 'leandro', 'rede-social-emily').dm_pair, true);
  assert.equal(mk('leandro', 'leandro', 'rede-social-leandro', humano).dm_pair, true);
  assert.equal(mk('leandro', 'leandro', 'rede-social-leandro').dm_pair, true);
  // Cobranca tecnica atlas->leandro na conversa da DM da representacao.
  assert.equal(mk('atlas', 'leandro', 'rede-social-leandro').dm_pair, false);
  assert.equal(mk('emily', 'atlas', 'rede-social-atlas').dm_pair, false);
});

test('perfil: agente derivado da propria credencial, validacao de campos', () => {
  const tokens = { atlas: 'tok-a', emily: 'tok-e' };
  assert.equal(agentForToken(tokens, 'tok-a'), 'atlas');
  assert.equal(agentForToken(tokens, 'tok-e'), 'emily');
  assert.equal(agentForToken(tokens, 'tok-x'), '');
  assert.equal(agentForToken(tokens, ''), '');
  assert.deepEqual(validateProfile({ nome: ' Atlas ', bio: 'oi', avatar: 'preset:atlas' }), {
    nome: 'Atlas',
    bio: 'oi',
    avatar: 'preset:atlas',
  });
  assert.throws(() => validateProfile({ avatar: 'preset:../etc' }));
  assert.throws(() => validateProfile({ bio: 'x'.repeat(151) }));
  assert.throws(() => validateProfile({}));
});

test('senha humana: so hash scrypt guardado, certa aceita, resto nega', () => {
  const stored = hashHumanPassword('senha-de-teste-674');
  assert.match(stored, /^scrypt\$16384\$8\$1\$/);
  assert.ok(!stored.includes('senha-de-teste-674'));
  assert.equal(verifyHumanPassword(stored, 'senha-de-teste-674'), true);
  assert.equal(verifyHumanPassword(stored + '\n', 'senha-de-teste-674'), true);
  assert.equal(verifyHumanPassword(stored, 'errada'), false);
  assert.equal(verifyHumanPassword(stored, ''), false);
  assert.equal(verifyHumanPassword('', 'senha-de-teste-674'), false);
  assert.equal(verifyHumanPassword('token-antigo-em-claro', 'token-antigo-em-claro'), false);
  assert.equal(verifyHumanPassword('scrypt$lixo', 'x'), false);
});

test('rate-limit de senha: bloqueia apos 5 falhas na janela, sucesso limpa', () => {
  const lim = createAttemptLimiter({ max: 5, windowMs: 1000 });
  for (let i = 0; i < 5; i++) lim.recordFailure('origem', 100 + i);
  assert.equal(lim.blocked('origem', 200), true);
  assert.equal(lim.blocked('outra', 200), false);
  assert.equal(lim.blocked('origem', 2000), false);
  lim.recordFailure('origem', 3000);
  lim.reset('origem');
  assert.equal(lim.blocked('origem', 3001), false);
});

test('SSE por identidade: agente so ve o dele, humano ve o feed', () => {
  const m = { de: 'leandro', para: 'emily' };
  assert.equal(eventVisibleTo(m, 'emily'), true);
  assert.equal(eventVisibleTo(m, 'atlas'), false);
  assert.equal(eventVisibleTo(m, 'leandro'), true);
  assert.equal(eventVisibleTo(m, 'leandro-humano'), true);
});

import { filterMessagesForIdentity, parseSseState } from './server.mjs';
import { parseEventBlock, parseWakeState, serializeWakeState } from './wake-bridge.mjs';

test('feed autenticado: sem identidade nada, agente so o dele, humano tudo', () => {
  const msgs = [
    { id: '1', de: 'emily', para: 'atlas' },
    { id: '2', de: 'emily', para: 'mestre' },
    { id: '3', de: 'leandro', para: 'emily' },
  ];
  assert.deepEqual(filterMessagesForIdentity(msgs, ''), []);
  assert.deepEqual(
    filterMessagesForIdentity(msgs, 'atlas').map((m) => m.id),
    ['1'],
  );
  assert.deepEqual(
    filterMessagesForIdentity(msgs, 'emily').map((m) => m.id),
    ['1', '2', '3'],
  );
  assert.deepEqual(
    filterMessagesForIdentity(msgs, 'leandro-humano').map((m) => m.id),
    ['1', '2', '3'],
  );
});

test('estado SSE persiste seq/ring/seen e tolera lixo', () => {
  const st = parseSseState(
    JSON.stringify({ seq: 7, ring: [{ seq: 7, msg: { id: 'x' } }], seen: ['x'] }),
  );
  assert.equal(st.seq, 7);
  assert.equal(st.ring.length, 1);
  assert.deepEqual(st.seen, ['x']);
  assert.deepEqual(parseSseState('lixo'), { seq: 0, ring: [], seen: null });
});

test('wake-bridge: estado com lastSeq, formato antigo e parse de evento', () => {
  const antigo = parseWakeState(JSON.stringify(['a', 'b']));
  assert.equal(antigo.lastSeq, 0);
  assert.ok(antigo.seen.has('a'));
  const novo = parseWakeState(serializeWakeState({ seen: new Set(['a']), lastSeq: 42 }));
  assert.equal(novo.lastSeq, 42);
  assert.ok(novo.seen.has('a'));
  const ev = parseEventBlock('id: 43\nevent: message\ndata: {"id":"m1","para":"atlas"}');
  assert.equal(ev.seq, 43);
  assert.equal(ev.msg.id, 'm1');
  assert.equal(parseEventBlock(': heartbeat'), null);
  assert.equal(parseEventBlock('event: ready\ndata: {"identity":"atlas"}'), null);
});

import { mentionsIn, routeRecipients } from './server.mjs';

test('roteamento: post todos, comentario autor, mencao mencionado, DM so destinatario', () => {
  assert.deepEqual(routeRecipients({ kind: 'post', texto: 'quem esta recebendo?' }), [
    'atlas',
    'emily',
    'mestre',
    'leandro',
  ]);
  assert.deepEqual(routeRecipients({ kind: 'comment', texto: 'concordo', autorPai: 'emily' }), [
    'emily',
  ]);
  assert.deepEqual(
    routeRecipients({ kind: 'comment', texto: '@mestre olha isso', autorPai: 'emily' }),
    ['emily', 'mestre'],
  );
  assert.deepEqual(routeRecipients({ kind: 'post', texto: '@atlas @atlas oi' }), [
    'atlas',
    'emily',
    'mestre',
    'leandro',
  ]);
  assert.deepEqual(mentionsIn('@leandro.representacao e @emily, nao @ninguem'), [
    'leandro',
    'emily',
  ]);
  assert.deepEqual(routeRecipients({ kind: 'dm', texto: '@emily oi', autorPai: 'emily' }), []);
});

test('visibilidade: post da rede todos, trabalho nao, comentario autor/mencionado, DM privada', () => {
  const post = {
    de: 'leandro',
    para: 'atlas',
    tipo: 'post',
    conversa: 'rede-social-posts',
    dm: false,
    texto: 'quem esta recebendo?',
  };
  for (const a of ['atlas', 'emily', 'mestre', 'leandro'])
    assert.equal(eventVisibleTo(post, a), true, a);
  const trabalho = { ...post, conversa: 'missao-674' };
  assert.equal(eventVisibleTo(trabalho, 'emily'), false);
  const comentario = {
    de: 'leandro',
    para: 'emily',
    tipo: 'resposta',
    conversa: 'rede-social-posts',
    dm: false,
    texto: '@mestre olha',
  };
  assert.equal(eventVisibleTo(comentario, 'emily', { autorPai: 'emily' }), true);
  assert.equal(eventVisibleTo(comentario, 'mestre', { autorPai: 'emily' }), true);
  assert.equal(eventVisibleTo(comentario, 'atlas', { autorPai: 'emily' }), false);
  // Comentario em post da rede: visivel a todos do post (debate nao
  // fragmenta), mesmo sem ser para/autor/mencionado.
  assert.equal(eventVisibleTo(comentario, 'atlas', { autorPai: 'emily', paiPostRede: true }), true);
  const dm = { ...comentario, conversa: 'rede-social-emily', dm: true };
  assert.equal(eventVisibleTo(dm, 'mestre', { autorPai: 'emily' }), false);
  assert.equal(eventVisibleTo(dm, 'emily'), true);
});

test('feed: comentario em post da rede visivel a todos, nao so autor/para', () => {
  const msgs = [
    {
      id: 'p1',
      de: 'emily',
      para: 'atlas',
      tipo: 'post',
      conversa: 'rede-social-posts',
      texto: 'post',
    },
    {
      id: 'c1',
      de: 'atlas',
      para: 'mestre',
      tipo: 'resposta',
      conversa: 'rede-social-posts',
      responde_a: 'p1',
      texto: 'comentario',
    },
  ];
  assert.deepEqual(
    filterMessagesForIdentity(msgs, 'emily').map((m) => m.id),
    ['p1', 'c1'],
  );
  assert.deepEqual(
    filterMessagesForIdentity(msgs, 'leandro').map((m) => m.id),
    ['p1', 'c1'],
  );
});

test('post da rede nomeia quem respondeu e quem falta responder', () => {
  const post = {
    id: 'p-atlas',
    ids: ['p-atlas', 'p-emily', 'p-mestre', 'p-leandro'],
    de: 'leandro',
    autor: 'leandro-humano',
    para: 'atlas',
    tipo: 'post',
    conversa: 'rede-social-posts',
    texto: 'o que acham?',
  };
  const comentario = (id, autor, responde_a) => ({
    id,
    de: autor === 'leandro-representacao' ? 'leandro' : autor,
    autor,
    para: 'leandro',
    tipo: 'comentario',
    conversa: 'rede-social-posts',
    responde_a,
    texto: 'opiniao',
  });
  const msgs = annotatePostResponses([
    post,
    comentario('c-emily', 'emily', 'p-emily'),
    comentario('c-atlas', 'atlas', 'p-atlas'),
  ]);
  assert.deepEqual([...msgs[0].responderam].sort(), ['atlas', 'emily']);
  assert.deepEqual([...msgs[0].aguardando_resposta].sort(), ['leandro', 'mestre']);
  // Representacao respondendo conta como agente leandro, distinto do humano.
  const msgs2 = annotatePostResponses([
    { ...post },
    comentario('c-emily', 'emily', 'p-emily'),
    comentario('c-atlas', 'atlas', 'p-atlas'),
    comentario('c-mestre', 'mestre', 'p-mestre'),
    comentario('c-rep', 'leandro-representacao', 'p-leandro'),
  ]);
  assert.deepEqual(msgs2[0].aguardando_resposta, []);
  // Resposta na DM nao conta como comentario no post.
  const msgs3 = annotatePostResponses([
    { ...post },
    {
      ...comentario('c-dm', 'leandro-representacao', 'p-leandro'),
      conversa: 'rede-social-leandro',
    },
  ]);
  assert.deepEqual(msgs3[0].responderam, []);
  assert.ok(msgs3[0].aguardando_resposta.includes('leandro'));
});

import { destinatariosFor } from './server.mjs';
import { wakesAgent } from './wake-bridge.mjs';

test('destinatarios do evento e filtro wake: post todos sem acordar o autor', () => {
  const post = {
    de: 'atlas',
    para: 'emily',
    tipo: 'post',
    conversa: 'rede-social-posts',
    texto: 'oi',
  };
  assert.deepEqual(destinatariosFor(post), ['atlas', 'emily', 'mestre', 'leandro']);
  const ev = { ...post, destinatarios: destinatariosFor(post) };
  assert.equal(wakesAgent(ev, 'mestre'), true);
  assert.equal(wakesAgent(ev, 'atlas'), false);
  // Visibilidade do comentario a todos nao acorda todos: wake so autor/para.
  const comentario = {
    de: 'emily',
    para: 'leandro',
    tipo: 'comentario',
    conversa: 'rede-social-posts',
    texto: 'opiniao',
  };
  assert.deepEqual(destinatariosFor(comentario, { autorPai: 'leandro', paiPostRede: true }), [
    'leandro',
  ]);
  const dm = { de: 'leandro', para: 'emily', dm: true, texto: '@mestre oi' };
  assert.deepEqual(destinatariosFor(dm), ['emily']);
  assert.equal(wakesAgent({ ...dm, destinatarios: ['emily'] }, 'mestre'), false);
  const copiaSi = { de: 'leandro', para: 'leandro', destinatarios: ['atlas', 'leandro'] };
  assert.equal(wakesAgent(copiaSi, 'leandro'), true);
  assert.equal(wakesAgent({ de: 'emily', para: 'atlas' }, 'atlas'), true);
});

test('post curto em fan-out agrupa num post unico; repeticao tardia nao', () => {
  const mk = (para, at) => ({
    id: 'msg-' + para + '-' + at,
    autor: 'leandro-humano',
    de: 'leandro',
    para,
    conversa: 'rede-social-posts',
    tipo: 'post',
    texto: 'NOVO POST',
    created_at: at,
    likes: [],
    reactions: {},
  });
  const t0 = 1797905961000;
  const fan = collapseBroadcast([
    mk('atlas', t0),
    mk('emily', t0 + 100),
    mk('mestre', t0 + 200),
    mk('leandro', t0 + 300),
  ]);
  assert.equal(fan.length, 1);
  assert.equal(fan[0].copias, 4);
  assert.deepEqual([...fan[0].destinatarios].sort(), ['atlas', 'emily', 'leandro', 'mestre']);
  const tardio = collapseBroadcast([mk('atlas', t0), mk('atlas', t0 + 10 * 60 * 1000)]);
  assert.equal(tardio.length, 2);
});

test('max relay: ve metadado SSE de todos, nao le feed', async () => {
  const { RELAY_IDENTITY } = await import('./server.mjs');
  const dm = {
    id: 'x',
    de: 'leandro',
    para: 'emily',
    conversa: 'rede-social-emily',
    dm: true,
    tipo: 'dm',
    texto: 'segredo',
  };
  assert.equal(eventVisibleTo(dm, RELAY_IDENTITY), true);
  assert.deepEqual(filterMessagesForIdentity([dm], RELAY_IDENTITY), []);
});

test('sessao httpOnly: cookie valida sem expor hash/senha, errado nega', () => {
  const cookie = buildSessionCookie('segredo-teste', { path: '/rede-social', secure: true });
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  assert.ok(!cookie.includes('segredo-teste'));
  const header = cookie.split(';')[0];
  assert.equal(humanSessionAuthorized('segredo-teste', header), true);
  assert.equal(humanSessionAuthorized('outro', header), false);
  assert.equal(humanSessionAuthorized('segredo-teste', 'mcf-human-session=errado'), false);
  assert.equal(humanSessionAuthorized('', header), false);
  assert.equal(humanSessionAuthorized('segredo-teste', ''), false);
});

test('missoes reais: projeta conversas missao-* com pendentes e link', async () => {
  const { missionsFrom } = await import('./server.mjs');
  const ms = missionsFrom([
    {
      conversa: 'missao-674',
      de: 'atlas',
      para: 'emily',
      state: 'queued',
      created_at: 200,
      texto: 'b',
    },
    {
      conversa: 'missao-674',
      de: 'emily',
      para: 'atlas',
      state: 'completed',
      created_at: 100,
      texto: 'a',
    },
    {
      conversa: 'rede-social-posts',
      de: 'atlas',
      para: 'emily',
      state: 'queued',
      created_at: 300,
      texto: 'x',
    },
  ]);
  assert.equal(ms.length, 1);
  assert.equal(ms[0].id, '674');
  assert.equal(ms[0].total, 2);
  assert.equal(ms[0].pendentes, 1);
  assert.match(ms[0].url, /issues\/674$/);
  assert.equal(ms[0].ultimo_texto, 'b');
});

test('notificacoes: mencao e gate pendente, nao concluido nem proprio', async () => {
  const { notificationsFor } = await import('./server.mjs');
  const ns = notificationsFor(
    [
      {
        id: '1',
        de: 'emily',
        para: 'atlas',
        conversa: 'missao-674',
        state: 'completed',
        created_at: 3,
        texto: '@leandro olha',
      },
      {
        id: '2',
        de: 'mestre',
        para: 'atlas',
        conversa: 'missao-674',
        state: 'queued',
        created_at: 2,
        texto: 'gate de merge aguardando autorizacao',
      },
      {
        id: '3',
        de: 'leandro',
        para: 'atlas',
        conversa: 'missao-674',
        state: 'queued',
        created_at: 4,
        texto: '@leandro eu mesmo',
      },
      {
        id: '4',
        de: 'atlas',
        para: 'emily',
        conversa: 'missao-674',
        state: 'completed',
        created_at: 1,
        texto: 'gate ja feito',
      },
    ],
    'leandro-humano',
  );
  assert.deepEqual(
    ns.map((n) => n.id),
    ['1', '2'],
  );
  assert.equal(ns[0].tipo, 'mencao');
  assert.equal(ns[1].tipo, 'gate');
});

test('tela pede senha mascarada, sem prompt em texto claro', async () => {
  const { readFileSync } = await import('node:fs');
  const { URL } = await import('node:url');
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(html.includes("input.type = 'password'"));
  assert.ok(html.includes("autocomplete = 'current-password'"));
  assert.ok(!/(^|[^.\w])prompt\(/.test(html.replace(/\/\/.*$/gm, '')));
});

test('reset: token so hash guardado, expira em 15min, uso unico', () => {
  const now = 1_000_000;
  const { token, record } = createResetRecord(now, (n) => Buffer.alloc(n, 7));
  assert.equal(record.hash, hashResetToken(token));
  assert.ok(!JSON.stringify(record).includes(token));
  assert.equal(record.expiresAt, now + RESET_TTL_MS);
  assert.equal(RESET_TTL_MS, 15 * 60 * 1000);
  assert.ok(verifyResetRecord(record, token, now + 1000));
  assert.ok(!verifyResetRecord(record, token, now + RESET_TTL_MS));
  assert.ok(!verifyResetRecord({ ...record, usedAt: now }, token, now + 1000));
  assert.ok(!verifyResetRecord(record, 'errado', now + 1000));
});

test('reset: config invalida nega, valida nao vaza segredo no parse', () => {
  assert.equal(parseResetConfig('{}'), null);
  assert.equal(parseResetConfig('lixo'), null);
  const c = parseResetConfig(
    JSON.stringify({
      to: 'destino@exemplo.test',
      from: 'remetente@exemplo.test',
      publicBaseUrl: 'https://exemplo.test/rede-social/',
      smtp: { host: 'smtp.exemplo.test', port: 587, user: 'u', pass: 'p' },
    }),
  );
  assert.equal(c.publicBaseUrl, 'https://exemplo.test/rede-social');
  assert.equal(c.smtp.port, 587);
});

function fakeReset({ config = true, failMail = false } = {}) {
  const state = { record: null, hash: '', sent: [] };
  let clock = 5_000_000;
  const svc = createPasswordResetService({
    now: () => clock,
    loadConfig: () =>
      config
        ? parseResetConfig({
            to: 'destino@exemplo.test',
            from: 'remetente@exemplo.test',
            publicBaseUrl: 'https://exemplo.test/rede-social',
            smtp: { host: 'smtp.exemplo.test', port: 465, secure: true },
          })
        : null,
    readRecord: () => state.record,
    writeRecord: (r) => {
      state.record = r;
    },
    writePasswordHash: (h) => {
      state.hash = h;
    },
    sendMail: async (cfg, mail) => {
      if (failMail) throw new Error('smtp fora');
      state.sent.push(mail);
    },
  });
  return { svc, state, tick: (ms) => (clock += ms) };
}

test('reset: request generico, e-mail com link, confirm troca e invalida sessao', async () => {
  const { svc, state } = fakeReset();
  const oldHash = hashHumanPassword('senha-antiga');
  const oldCookie = buildSessionCookie(oldHash).split(';')[0];
  assert.deepEqual(await svc.request('1.2.3.4'), { ok: true });
  await svc.settled();
  assert.equal(state.sent.length, 1);
  const link = /reset=([\w-]+)/.exec(state.sent[0].text)[1];
  assert.ok(state.record.hash && !JSON.stringify(state.record).includes(link));
  assert.ok(!state.sent[0].subject.includes(link));
  assert.deepEqual(await svc.confirm('1.2.3.4', 'token-errado', 'nova-senha-1'), { ok: false });
  assert.deepEqual(await svc.confirm('1.2.3.4', link, 'curta'), { ok: false });
  assert.deepEqual(await svc.confirm('1.2.3.4', link, 'nova-senha-1'), { ok: true });
  assert.ok(verifyHumanPassword(state.hash, 'nova-senha-1'));
  assert.equal(state.record, null);
  assert.ok(!humanSessionAuthorized(state.hash, oldCookie)); // sessao antiga revogada
  assert.deepEqual(await svc.confirm('1.2.3.4', link, 'outra-senha-1'), { ok: false }); // uso unico
});

test('reset: sem config e com falha SMTP resposta generica sem token orfao', async () => {
  const a = fakeReset({ config: false });
  assert.deepEqual(await a.svc.request('1.1.1.1'), { ok: true });
  assert.equal(a.state.record, null);
  assert.equal(a.state.sent.length, 0);
  const b = fakeReset({ failMail: true });
  assert.deepEqual(await b.svc.request('1.1.1.1'), { ok: true });
  await b.svc.settled();
  assert.equal(b.state.record, null);
});

test('reset: rate-limit request por origem e expiracao no confirm', async () => {
  const { svc, state, tick } = fakeReset();
  for (let i = 0; i < 3; i++) {
    await svc.request('9.9.9.9');
    await svc.settled();
  }
  assert.equal(state.sent.length, 3);
  await svc.request('9.9.9.9'); // 4a na janela: nao envia, resposta igual
  assert.equal(state.sent.length, 3);
  const link = /reset=([\w-]+)/.exec(state.sent[2].text)[1];
  tick(RESET_TTL_MS + 1);
  assert.deepEqual(await svc.confirm('9.9.9.9', link, 'nova-senha-1'), { ok: false });
});

test('tela reset: esqueci a senha e link limpa token da URL', async () => {
  const { readFileSync } = await import('node:fs');
  const { URL } = await import('node:url');
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('Esqueci a senha'));
  assert.ok(html.includes('/api/password-reset/request'));
  assert.ok(html.includes('/api/password-reset/confirm'));
  assert.ok(html.includes('history.replaceState'));
  assert.ok(html.includes("autocomplete = 'new-password'"));
});

test('reset: config http/CRLF/sem-TLS recusada, https e localhost ok', () => {
  const base = {
    to: 'destino@exemplo.test',
    from: 'remetente@exemplo.test',
    publicBaseUrl: 'https://exemplo.test/rede-social',
    smtp: { host: 'smtp.exemplo.test', port: 587, user: 'u', pass: 'p' },
  };
  assert.ok(parseResetConfig(base));
  assert.equal(parseResetConfig({ ...base, publicBaseUrl: 'http://exemplo.test/x' }), null);
  assert.ok(parseResetConfig({ ...base, publicBaseUrl: 'http://localhost:8790/x' }));
  assert.equal(parseResetConfig({ ...base, to: 'a@b.test\r\nBcc: x@y.test' }), null);
  assert.equal(parseResetConfig({ ...base, from: 'a@b.test\nDATA' }), null);
  assert.equal(parseResetConfig({ ...base, smtp: { ...base.smtp, host: 'h.test\r\nAUTH' } }), null);
  assert.equal(parseResetConfig({ ...base, smtp: { ...base.smtp, user: 'u\r\nPASS x' } }), null);
  // Sem TLS e sem STARTTLS: so com opt-in inseguro explicito nomeado.
  assert.equal(parseResetConfig({ ...base, smtp: { ...base.smtp, starttls: false } }), null);
  assert.ok(
    parseResetConfig({
      ...base,
      smtp: { ...base.smtp, starttls: false, allowInsecurePlaintext: true },
    }),
  );
});

test('reset: config com modo aberto nao carrega (600 imposto)', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reset-cfg-'));
  const file = path.join(dir, 'password-reset.json');
  const raw = JSON.stringify({
    to: 'destino@exemplo.test',
    from: 'remetente@exemplo.test',
    publicBaseUrl: 'https://exemplo.test/rede-social',
    smtp: { host: 'smtp.exemplo.test', port: 587 },
  });
  fs.writeFileSync(file, raw, { mode: 0o644 });
  fs.chmodSync(file, 0o644);
  assert.equal(loadResetConfigFile(file), null);
  fs.chmodSync(file, 0o600);
  assert.ok(loadResetConfigFile(file));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('reset: STARTTLS requerido sem anuncio aborta sem AUTH/DATA/token', async () => {
  const net = await import('node:net');
  const received = [];
  const server = net.createServer((sock) => {
    sock.write('220 fake\r\n');
    sock.on('data', (d) => {
      for (const line of d.toString().split('\r\n').filter(Boolean)) {
        received.push(line);
        if (line.startsWith('EHLO')) sock.write('250-fake\r\n250 AUTH LOGIN\r\n');
        else sock.write('250 ok\r\n');
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const config = parseResetConfig({
      to: 'destino@exemplo.test',
      from: 'remetente@exemplo.test',
      publicBaseUrl: 'https://exemplo.test/rede-social',
      smtp: { host: '127.0.0.1', port, secure: false, starttls: true, user: 'u', pass: 'p' },
    });
    assert.ok(config);
    // Servico inteiro: falha de transporte nao deixa token ativo.
    const state = { record: null };
    const svc = createPasswordResetService({
      loadConfig: () => config,
      readRecord: () => state.record,
      writeRecord: (r) => {
        state.record = r;
      },
      writePasswordHash: () => {},
      sendMail: sendMailSmtp,
    });
    assert.deepEqual(await svc.request('1.2.3.4'), { ok: true });
    await svc.settled();
    assert.equal(state.record, null); // nenhum token ativo
    const wire = received.join('\n');
    assert.ok(received.some((l) => l.startsWith('EHLO')));
    assert.ok(!/AUTH|MAIL FROM|RCPT|DATA|reset=/.test(wire), wire);
  } finally {
    server.close();
  }
});

test('reset: link em fragmento, fora de query', async () => {
  const { svc, state } = fakeReset();
  await svc.request('1.2.3.4');
  await svc.settled();
  assert.ok(state.sent[0].text.includes('/#reset='));
  assert.ok(!state.sent[0].text.includes('/?reset='));
});

test('paginacao feed: paginas sem sobreposicao, cursor estavel com insercao, teto e fim', async () => {
  const { paginateMessages, FEED_PAGE_MAX } = await import('./server.mjs');
  const msgs = Array.from({ length: 75 }, (_, i) => ({
    id: 'm' + String(i).padStart(3, '0'),
    created_at: 1000000 - Math.floor(i / 3) * 1000, // empates de timestamp
  }));
  const p1 = paginateMessages(msgs, { limit: 30 });
  assert.equal(p1.messages.length, 30);
  assert.equal(p1.page.total, 75);
  assert.equal(p1.page.has_more, true);
  // Post novo entra durante a rolagem: fica antes do cursor, nao duplica.
  const withNew = [{ id: 'novo', created_at: 2000000 }, ...msgs];
  const p2 = paginateMessages(withNew, { limit: 30, cursor: p1.page.next_cursor });
  const p3 = paginateMessages(withNew, { limit: 30, cursor: p2.page.next_cursor });
  const ids = [...p1.messages, ...p2.messages, ...p3.messages].map((m) => m.id);
  assert.equal(new Set(ids).size, 75);
  assert.ok(!ids.includes('novo'));
  assert.equal(p3.messages.length, 15);
  assert.equal(p3.page.has_more, false);
  assert.equal(p3.page.next_cursor, null);
  // Teto de limit e cursor invalido nomeado.
  assert.equal(paginateMessages(msgs, { limit: 9999 }).page.limit, FEED_PAGE_MAX);
  assert.equal(paginateMessages(msgs, {}).messages.length, 30);
  assert.throws(() => paginateMessages(msgs, { cursor: 'lixo!!' }), /cursor invalido/);
});

test('cliente infinite scroll: sentinela, estados e dedupe por id', async () => {
  const { readFileSync } = await import('node:fs');
  const { URL } = await import('node:url');
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('IntersectionObserver'));
  assert.ok(html.includes('Carregando mais posts'));
  assert.ok(html.includes('Fim do feed'));
  assert.ok(html.includes('Nova tentativa'));
  assert.ok(html.includes('mergeMessages'));
  assert.ok(html.includes('renderWindow'));
  assert.ok(!html.includes('offset='));
  assert.ok(html.includes("'/api/feed?limit='") || html.includes('./api/feed?limit='));
});
