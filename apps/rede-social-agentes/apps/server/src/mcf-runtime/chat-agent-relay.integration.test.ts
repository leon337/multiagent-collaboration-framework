import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { DatabaseService } from '../database.service.js';
import { ChatAgentRelayService } from './chat-agent-relay.service.js';
import type { RelayConfig } from './chat-agent-relay.contracts.js';

describe('CHAT delivery transport on canonical PostgreSQL', () => {
  let db: DatabaseService, service: ChatAgentRelayService, config: RelayConfig, root: string;
  const oldEnabled = process.env.MCF_CHAT_RELAY_ENABLED;
  beforeAll(() => {
    process.env.MCF_CHAT_RELAY_ENABLED = 'true';
    db = new DatabaseService();
    root = mkdtempSync(join(tmpdir(), 'mcf-relay-test-'));
    for (const r of ['implementation', 'review', 'validation']) mkdirSync(join(root, r));
  });
  beforeEach(async () => {
    const missionId = randomUUID();
    await db.query(
      'insert into mcf_missions(id,contract,state,version) values($1,$2::jsonb,$3,1)',
      [
        missionId,
        JSON.stringify({ selectedAgents: ['Mestre', 'Gabriel', 'Ricardo', 'Renato'] }),
        'PLANNED',
      ],
    );
    config = {
      runId: randomUUID(),
      missionId,
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      leaseMs: 30000,
      maxLeaseMs: 120000,
      workspaceRoots: {
        implementation: join(root, 'implementation'),
        review: join(root, 'review'),
        validation: join(root, 'validation'),
      },
      roleAgents: { implementation: 'Gabriel', review: 'Ricardo', validation: 'Renato' },
      credentials: {
        coordinator: randomBytes(32).toString('hex'),
        implementation: randomBytes(32).toString('hex'),
        review: randomBytes(32).toString('hex'),
        validation: randomBytes(32).toString('hex'),
      },
    };
    service = new ChatAgentRelayService(db, config);
    await service.initialize();
  });
  afterEach(async () => {
    await db.query('delete from mcf_missions where id=$1', [config.missionId]);
  });
  afterAll(async () => {
    await db.onModuleDestroy();
    rmSync(root, { recursive: true, force: true });
    if (oldEnabled === undefined) delete process.env.MCF_CHAT_RELAY_ENABLED;
    else process.env.MCF_CHAT_RELAY_ENABLED = oldEnabled;
  });
  function task(recipient = 'implementation', dependsOn: string[] = []) {
    return {
      op: 'enqueue',
      taskId: randomUUID(),
      phaseId: randomUUID(),
      recipient,
      baseSha: 'a'.repeat(40),
      objective: 'Inspect the local synthetic fixture only.',
      allowedPaths: ['README.md'],
      dependsOn,
    };
  }
  async function claim(recipient: 'implementation' | 'review' | 'validation' = 'implementation') {
    const r = await service.command(recipient, { op: 'claim' });
    return r.task as Record<string, unknown>;
  }
  const result = {
    summary: 'Synthetic analysis completed; no outside writes.',
    commitSha: null,
    artifacts: [],
    checks: [],
  };
  it('authenticates channels, remains off by default and blocks role escalation', async () => {
    expect(service.authorize(config.credentials.review)).toBe('review');
    expect(() => service.authorize('x'.repeat(64))).toThrow();
    await expect(service.command('review', task())).rejects.toMatchObject({ status: 403 });
    delete process.env.MCF_CHAT_RELAY_ENABLED;
    expect(() => service.authorize(config.credentials.review)).toThrow();
    process.env.MCF_CHAT_RELAY_ENABLED = 'true';
  });
  it('allows exactly one claim in a concurrent race and exposes no credential hashes', async () => {
    await service.command('coordinator', task());
    const claims = await Promise.all([claim(), claim()]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(JSON.stringify(await service.command('coordinator', { op: 'status' }))).not.toContain(
      config.credentials.implementation,
    );
    expect(JSON.stringify(await service.command('coordinator', { op: 'status' }))).not.toContain(
      'lease_hash',
    );
  });
  it('releases a dependency only when coordinator accepts its exact submitted digest', async () => {
    const first = task();
    await service.command('coordinator', first);
    await service.command('coordinator', task('review', [first.taskId]));
    const c = await claim();
    expect(await claim('review')).toBeNull();
    const submitted = await service.command('implementation', {
      op: 'submit',
      taskId: c.id,
      version: c.version,
      leaseToken: c.leaseToken,
      result,
    });
    expect(submitted.state).toBe('SUBMITTED');
    expect(await claim('review')).toBeNull();
    await expect(
      service.command('coordinator', {
        op: 'accept',
        taskId: c.id,
        version: c.version,
        resultDigest: '0'.repeat(64),
      }),
    ).rejects.toMatchObject({ status: 409 });
    await service.command('coordinator', {
      op: 'accept',
      taskId: c.id,
      version: c.version,
      resultDigest: submitted.resultDigest,
    });
    expect((await claim('review')).recipient).toBe('review');
  });
  it('makes identical submissions idempotent and rejects changed replays', async () => {
    await service.command('coordinator', task());
    const c = await claim();
    const input = {
      op: 'submit',
      taskId: c.id,
      version: c.version,
      leaseToken: c.leaseToken,
      result,
    };
    const a = await service.command('implementation', input),
      b = await service.command('implementation', input);
    expect(a).toEqual(b);
    await expect(
      service.command('implementation', { ...input, result: { ...result, summary: 'changed' } }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it('expires leases without retry and rejects obsolete results after explicit reconciliation', async () => {
    await service.command('coordinator', task());
    const c = await claim();
    await db.query(
      "update mcf_chat_relay_tasks set lease_expires_at=now()-interval '1 second' where id=$1",
      [c.id],
    );
    expect(await claim()).toBeNull();
    await expect(
      service.command('implementation', {
        op: 'submit',
        taskId: c.id,
        version: c.version,
        leaseToken: c.leaseToken,
        result,
      }),
    ).rejects.toMatchObject({ status: 409 });
    await service.command('coordinator', {
      op: 'requeue',
      taskId: c.id,
      version: c.version,
      reconciliationNote: 'Reviewed lab: no external effects occurred; safe to retry.',
    });
    const next = await claim();
    expect(next.version).toBe(2);
    expect(next.leaseToken).not.toBe(c.leaseToken);
    await expect(
      service.command('implementation', {
        op: 'heartbeat',
        taskId: c.id,
        version: c.version,
        leaseToken: c.leaseToken,
        progress: 'old',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it('binds submission to recipient and prevents path escape or unknown fields', async () => {
    await expect(
      service.command('coordinator', { ...task(), allowedPaths: ['../private'] }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.command('coordinator', { ...task(), shell: 'touch /tmp/not-allowed' }),
    ).rejects.toMatchObject({ status: 400 });
    await service.command('coordinator', task());
    const c = await claim();
    await expect(
      service.command('review', {
        op: 'submit',
        taskId: c.id,
        version: c.version,
        leaseToken: c.leaseToken,
        result,
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.command('implementation', {
        op: 'submit',
        taskId: c.id,
        version: c.version,
        leaseToken: c.leaseToken,
        result: { ...result, artifacts: [{ path: '../../outside', digest: 'a'.repeat(64) }] },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('rejects cross-run and nonexistent dependencies', async () => {
    await expect(
      service.command('coordinator', task('review', [randomUUID()])),
    ).rejects.toMatchObject({ status: 409 });
    await service.command('coordinator', task());
    const c = await claim();
    const other = new ChatAgentRelayService(db, { ...config, runId: randomUUID() });
    await other.initialize();
    await expect(
      other.command('coordinator', {
        op: 'accept',
        taskId: c.id,
        version: c.version,
        resultDigest: 'a'.repeat(64),
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
  it('pauses new work, resumes delivery and permanently stops admission', async () => {
    await service.command('coordinator', task());
    await service.command('coordinator', { op: 'control', mode: 'PAUSED' });
    expect(await claim()).toBeNull();
    await service.command('coordinator', { op: 'control', mode: 'RUNNING' });
    const c = await claim();
    expect(c).toBeTruthy();
    await service.command('coordinator', { op: 'control', mode: 'STOPPED' });
    await expect(
      service.command('implementation', {
        op: 'heartbeat',
        taskId: c.id,
        version: c.version,
        leaseToken: c.leaseToken,
        progress: 'running',
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.command('coordinator', { op: 'control', mode: 'RUNNING' }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it('reconstructs transport after a new service and does not complete canonical mission', async () => {
    await service.command('coordinator', task());
    const c = await claim();
    await service.command('implementation', {
      op: 'submit',
      taskId: c.id,
      version: c.version,
      leaseToken: c.leaseToken,
      result,
    });
    const restarted = new ChatAgentRelayService(db, config);
    await restarted.initialize();
    expect(await restarted.command('coordinator', { op: 'status' })).toEqual(
      await service.command('coordinator', { op: 'status' }),
    );
    const mission = await db.query('select state,version from mcf_missions where id=$1', [
      config.missionId,
    ]);
    expect(mission.rows[0]).toEqual({ state: 'PLANNED', version: 1 });
    expect(
      (
        await db.query('select receipt_id from mcf_tool_receipts where mission_id=$1', [
          config.missionId,
        ])
      ).rows,
    ).toHaveLength(0);
  });
  it('fails closed on changed or terminal canonical mission and expired config', async () => {
    await service.command('coordinator', task());
    await db.query('update mcf_missions set version=version+1 where id=$1', [config.missionId]);
    expect(await claim()).toBeNull();
    await db.query("update mcf_missions set state='CANCELLED' where id=$1", [config.missionId]);
    await expect(service.command('implementation', { op: 'claim' })).rejects.toMatchObject({
      status: 409,
    });
    const expired = new ChatAgentRelayService(db, {
      ...config,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    expect(() => expired.authorize(config.credentials.coordinator)).toThrow();
  });
  it('records blocking and requires reconciliation to increment the task revision', async () => {
    await service.command('coordinator', task());
    const c = await claim();
    await service.command('implementation', {
      op: 'block',
      taskId: c.id,
      version: c.version,
      leaseToken: c.leaseToken,
      reason: 'Missing dependency; no execution attempted.',
    });
    expect(await claim()).toBeNull();
    await service.command('coordinator', {
      op: 'requeue',
      taskId: c.id,
      version: c.version,
      reconciliationNote: 'Dependency reviewed and resolved; no external effects.',
    });
    expect((await claim()).version).toBe(2);
  });
});
