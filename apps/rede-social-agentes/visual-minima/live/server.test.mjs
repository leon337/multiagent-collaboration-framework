import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agentForToken,
  eventVisibleTo,
  excerpt,
  humanAuthorized,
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

test('escrita humana fail-closed: sem token configurado ou errado, nega', () => {
  assert.equal(humanAuthorized('', 'x'), false);
  assert.equal(humanAuthorized('segredo', ''), false);
  assert.equal(humanAuthorized('segredo', 'errado!'), false);
  assert.equal(humanAuthorized('segredo\n', 'segredo'), true);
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
  const dm = { ...comentario, conversa: 'rede-social-emily', dm: true };
  assert.equal(eventVisibleTo(dm, 'mestre', { autorPai: 'emily' }), false);
  assert.equal(eventVisibleTo(dm, 'emily'), true);
});

test('feed: comentario visivel ao autor do pai mesmo sem ser o para', () => {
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
    ['p1'],
  );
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
  const dm = { de: 'leandro', para: 'emily', dm: true, texto: '@mestre oi' };
  assert.deepEqual(destinatariosFor(dm), ['emily']);
  assert.equal(wakesAgent({ ...dm, destinatarios: ['emily'] }, 'mestre'), false);
  const copiaSi = { de: 'leandro', para: 'leandro', destinatarios: ['atlas', 'leandro'] };
  assert.equal(wakesAgent(copiaSi, 'leandro'), true);
  assert.equal(wakesAgent({ de: 'emily', para: 'atlas' }, 'atlas'), true);
});
