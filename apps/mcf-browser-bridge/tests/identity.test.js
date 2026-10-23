import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { validCanonical, sameCanonical, validAgentRead, validAgentMessage, validIdentityPair } from '../extension/agent-contract.js';
import { routeAgentResult } from '../host/agent-broker.js';

const L = ['MCF-BROWSER-BRIDGE-001', 'PHASE-04'];
const U = () => [randomUUID(), randomUUID()];
const canon = (m, p) => ({ missionId: m, phaseId: p, actionId: randomUUID(), missionVersion: 2 });
const summary = { title: 't', url: 'file:///[LOCAL_FIXTURE]', text: 'x', truncated: false, visited: 1, untrusted: true };
const read = c => ({ protocolVersion: 2, canonical: c, missionId: c.missionId, phaseId: c.phaseId, actionId: c.actionId, action: 'read-summary', token: 'a'.repeat(64), expiresAt: Date.now() + 4500, timeoutMs: 4500 });

test('legacy and strict UUID identity pairs validate; mixed or malformed pairs do not', () => {
  const [um, up] = U();
  assert.ok(validIdentityPair(...L)); assert.ok(validIdentityPair(um, up));
  for (const [m, p] of [[L[0], up], [um, L[1]], [L[0], 'PHASE-03'], [um.toUpperCase(), up], [um + 'x', up], ['', ''], [1, 2]]) assert.equal(validIdentityPair(m, p), false);
  assert.ok(validCanonical(canon(...L))); assert.ok(validCanonical(canon(um, up)));
  assert.equal(validCanonical(canon(L[0], up)), false);
});

test('v2 read request and worker message preserve identity for both pairs, reject mismatched top-level ids', () => {
  const [um, up] = U();
  for (const c of [canon(...L), canon(um, up)]) {
    assert.equal(validAgentRead(read(c)), true);
    assert.equal(validAgentRead({ ...read(c), missionId: randomUUID() }), false);
    assert.equal(validAgentRead({ ...read(c), phaseId: 'PHASE-03' }), false);
  }
  assert.equal(validAgentRead({ ...read(canon(um, up)), missionId: L[0] }), false);
});

test('broker routes a correlated result for a UUID pair and rejects any divergent canonical field', () => {
  const [um, up] = U(), c = canon(um, up), now = Date.now(), ref = randomUUID();
  const state = { grant: { ref, expiresAt: now + 60000 }, pending: { id: c.actionId, canonical: c, deadline: now + 4000 }, now };
  const msg = canonical => ({ type: 'agent_read_result', protocolVersion: 2, canonical, actionId: c.actionId, consentRef: ref, summary });
  const out = routeAgentResult(msg(c), state);
  assert.equal(out.status, 'VALIDATED'); assert.deepEqual(out.canonical, c);
  for (const patch of [{ missionId: randomUUID() }, { phaseId: randomUUID() }, { missionId: L[0], phaseId: L[1] }, { missionVersion: 9 }, { missionId: L[0] }])
    assert.throws(() => routeAgentResult(msg({ ...c, ...patch }), state), /INVALID_CANONICAL_RESULT/);
  assert.equal(sameCanonical(c, { ...c, phaseId: randomUUID() }), false);
});
