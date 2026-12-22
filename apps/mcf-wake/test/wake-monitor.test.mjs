import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WakeMonitor } from '../wake-monitor.mjs';

function harness({ messages = [], budgetPerHour = 30, ...opts } = {}) {
  const wakes = [];
  let heartbeats = 0;
  let clock = 1_000_000;
  const monitor = new WakeMonitor({
    agentId: 'atlas',
    poll: async () => messages,
    wake: async (p) => wakes.push(p),
    heartbeat: async () => { heartbeats += 1; },
    now: () => clock,
    budgetPerHour,
    ...opts,
  });
  return { monitor, wakes, advance: (ms) => { clock += ms; }, heartbeats: () => heartbeats };
}

test('janela ociosa: zero wake, presenca mantida pelo script leve', async () => {
  const h = harness({ messages: [] });
  assert.equal((await h.monitor.tick()).action, 'idle');
  assert.equal((await h.monitor.tick()).action, 'idle');
  assert.equal(h.wakes.length, 0);
  assert.equal(h.heartbeats(), 2);
});

test('mensagem nova acorda somente o destinatario, uma vez, payload minimo', async () => {
  const h = harness({ messages: [
    { id: 'm1', para: 'atlas', state: 'queued', body: 'segredo nao vai' },
    { id: 'm2', para: 'emily', state: 'queued', body: 'outra' },
  ] });
  const r = await h.monitor.tick();
  assert.equal(r.action, 'woke');
  assert.deepEqual(h.wakes, [{ agentId: 'atlas', messageIds: ['m1'], count: 1 }]);
  assert.equal(JSON.stringify(h.wakes).includes('segredo'), false);
  // dedupe: mesma mensagem nao acorda de novo
  assert.equal((await h.monitor.tick()).action, 'idle');
  assert.equal(h.wakes.length, 1);
});

test('orcamento estourado adia sem perder a mensagem', async () => {
  const msgs = [{ id: 'm1', para: 'atlas', state: 'queued' }];
  const h = harness({ messages: msgs, budgetPerHour: 1 });
  assert.equal((await h.monitor.tick()).action, 'woke');
  msgs.push({ id: 'm2', para: 'atlas', state: 'queued' });
  assert.equal((await h.monitor.tick()).action, 'deferred');
  h.advance(3_600_001);
  const r = await h.monitor.tick();
  assert.equal(r.action, 'woke');
  assert.deepEqual(r.messageIds, ['m2']);
});

test('erro de poll: backoff exponencial, sem wake', async () => {
  let calls = 0;
  const monitor = new WakeMonitor({
    agentId: 'atlas',
    poll: async () => { calls += 1; throw new Error('rede fora'); },
    wake: async () => { throw new Error('nao devia acordar'); },
    now: () => 0,
    baseBackoffMs: 5_000,
  });
  const r = await monitor.tick();
  assert.equal(r.action, 'error');
  assert.equal(r.retryInMs, 5_000);
  assert.equal((await monitor.tick()).action, 'backoff');
  assert.equal(calls, 1);
});

test('estado exportado restaura dedupe apos restart', async () => {
  const msgs = [{ id: 'm1', para: 'atlas', state: 'queued' }];
  const a = harness({ messages: msgs });
  await a.monitor.tick();
  const b = harness({ messages: msgs });
  b.monitor.importState(a.monitor.exportState());
  assert.equal((await b.monitor.tick()).action, 'idle');
  assert.equal(b.wakes.length, 0);
});

// Regressoes das 4 ressalvas da Emily (auditoria 2026-12-21 18:17).

test('ressalva 1: id duplicado no mesmo poll acorda uma vez, count 1', async () => {
  const h = harness({ messages: [
    { id: 'a', para: 'atlas', state: 'queued' },
    { id: 'a', para: 'atlas', state: 'queued' },
  ] });
  const r = await h.monitor.tick();
  assert.equal(r.action, 'woke');
  assert.deepEqual(h.wakes, [{ agentId: 'atlas', messageIds: ['a'], count: 1 }]);
  assert.equal(h.monitor.metrics.deduped, 1);
});

test('ressalva 2: deferred arma nextPollAt, ticks seguintes nao repollam', async () => {
  const msgs = [{ id: 'm1', para: 'atlas', state: 'queued' }];
  const h = harness({ messages: msgs, budgetPerHour: 1 });
  assert.equal((await h.monitor.tick()).action, 'woke');
  msgs.push({ id: 'm2', para: 'atlas', state: 'queued' });
  const d = await h.monitor.tick();
  assert.equal(d.action, 'deferred');
  assert.equal(d.retryInMs, 5_000);
  const polls = h.monitor.metrics.polls;
  for (let i = 0; i < 5; i += 1) assert.equal((await h.monitor.tick()).action, 'backoff');
  assert.equal(h.monitor.metrics.polls, polls); // sem poll repetido
  assert.equal(h.monitor.metrics.deferred, 1); // sem inflar deferred
  h.advance(3_600_001);
  const r = await h.monitor.tick();
  assert.equal(r.action, 'woke');
  assert.deepEqual(r.messageIds, ['m2']); // mensagem nao se perdeu
});

test('ressalva 3: contrato de estados pendentes queued/delivered_unacked/accepted', async () => {
  const h = harness({ messages: [
    { id: 'q', para: 'atlas', state: 'queued' },
    { id: 'd', para: 'atlas', state: 'delivered_unacked' },
    { id: 'a', para: 'atlas', state: 'accepted' },
    { id: 'w', para: 'atlas', state: 'working' },
    { id: 'c', para: 'atlas', state: 'completed' },
    { id: 'x', para: 'atlas' },
  ] });
  const r = await h.monitor.tick();
  assert.equal(r.action, 'woke');
  assert.deepEqual(r.messageIds, ['q', 'd', 'a']);
});

test('ressalva 4: seen tem cap/TTL e importState valida o estado', async () => {
  const h = harness({ messages: [], seenCap: 3, seenTtlMs: 10_000 });
  const now = 1_000_000;
  const huge = Array.from({ length: 100_000 }, (_, i) => ({ id: `id-${i}`, at: now }));
  const summary = h.monitor.importState({
    seen: [...huge, { id: '', at: now }, { id: 'futuro', at: now + 1 }, 42, null,
      { id: 'expirado', at: now - 10_000 }],
    wakeTimes: [now, 'lixo', now + 1],
  });
  assert.equal(h.monitor.seen.size, 3); // cap, mantem as mais recentes
  assert.deepEqual([...h.monitor.seen.keys()], ['id-99997', 'id-99998', 'id-99999']);
  assert.ok(summary.dropped > 99_000);
  assert.equal(h.monitor.wakeTimes.length, 1);
  // TTL: apos expirar, id antigo volta a poder acordar
  const msgs = [{ id: 'id-99999', para: 'atlas', state: 'queued' }];
  const h2 = harness({ messages: msgs, seenTtlMs: 10_000 });
  h2.monitor.importState({ seen: [{ id: 'id-99999', at: now }] });
  assert.equal((await h2.monitor.tick()).action, 'idle');
  h2.advance(10_001);
  assert.equal((await h2.monitor.tick()).action, 'woke');
  // estado malformado nao quebra nem aceita lixo
  const bad = h.monitor.importState({ seen: 'nao-array', wakeTimes: 7 });
  assert.equal(bad.seen, 0);
  assert.equal(bad.wakeTimes, 0);
});
