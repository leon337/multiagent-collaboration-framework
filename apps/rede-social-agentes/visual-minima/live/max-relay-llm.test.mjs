import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseDecision,
  signWake,
  validateDecision,
  verifyWakeSig,
  wakeTargets,
} from './max-relay-llm.mjs';

const post = {
  id: 'msg-1',
  de: 'leandro',
  para: 'atlas',
  tipo: 'post',
  conversa: 'rede-social-posts',
  destinatarios: ['atlas', 'emily', 'mestre', 'leandro'],
};
const dm = {
  id: 'msg-2',
  de: 'leandro',
  para: 'emily',
  tipo: 'dm',
  dm: true,
  conversa: 'rede-social-emily',
  destinatarios: ['emily'],
};

test('regra: post acorda emily+mestre no painel, nunca o autor', () => {
  assert.deepEqual(wakeTargets(post), ['emily', 'mestre']);
  assert.deepEqual(wakeTargets({ ...post, de: 'emily' }), ['mestre']);
  assert.deepEqual(wakeTargets(dm), ['emily']);
});

test('validador aprova decisao exatamente na regra', () => {
  const v = validateDecision({ acordar: ['mestre', 'emily'] }, post, ['emily', 'mestre']);
  assert.equal(v.ok, true);
});

test('validador barra LLM ampliando DM', () => {
  const v = validateDecision({ acordar: ['emily', 'mestre'] }, dm, ['emily']);
  assert.equal(v.ok, false);
  assert.match(v.motivo, /ampliaria DM/);
});

test('validador barra acordar autor, alvo sem painel, omissao e duplicado', () => {
  assert.equal(
    validateDecision({ acordar: ['emily'] }, { ...post, de: 'emily' }, ['mestre']).ok,
    false,
  );
  assert.equal(
    validateDecision({ acordar: ['atlas', 'emily', 'mestre'] }, post, ['emily', 'mestre']).ok,
    false,
  );
  assert.equal(validateDecision({ acordar: ['emily'] }, post, ['emily', 'mestre']).ok, false);
  assert.equal(
    validateDecision({ acordar: ['emily', 'emily', 'mestre'] }, post, ['emily', 'mestre']).ok,
    false,
  );
  assert.equal(validateDecision(null, post, ['emily', 'mestre']).ok, false);
  assert.equal(validateDecision({ acordar: 'emily' }, post, ['emily']).ok, false);
});

test('parseDecision extrai JSON final e rejeita texto sem decisao', () => {
  assert.deepEqual(parseDecision('pensando...\n{"acordar":["emily"],"motivo":"dm"}'), {
    acordar: ['emily'],
    motivo: 'dm',
  });
  assert.equal(parseDecision('sem json aqui'), null);
});

test('sender Max: assinatura da credencial verifica (positivo)', () => {
  const sig = signWake('emily', post, 'credencial-relay-teste');
  assert.equal(typeof sig, 'string');
  assert.equal(sig.length, 64);
  assert.equal(verifyWakeSig('emily', post, 'credencial-relay-teste', sig), true);
});

test('sender Max forjado e barrado (negativo)', () => {
  const sig = signWake('emily', post, 'credencial-relay-teste');
  // sig de outro destinatario, outra credencial, sig adulterada, ausente
  assert.equal(verifyWakeSig('mestre', post, 'credencial-relay-teste', sig), false);
  assert.equal(verifyWakeSig('emily', post, 'credencial-forjada', sig), false);
  assert.equal(verifyWakeSig('emily', post, 'credencial-relay-teste', '0'.repeat(64)), false);
  assert.equal(verifyWakeSig('emily', post, 'credencial-relay-teste', ''), false);
  assert.equal(verifyWakeSig('emily', post, 'credencial-relay-teste', null), false);
  // sem credencial nao assina (fail-closed)
  assert.equal(signWake('emily', post, ''), null);
  assert.equal(signWake('emily', post, null), null);
  assert.equal(verifyWakeSig('emily', post, '', sig), false);
});
