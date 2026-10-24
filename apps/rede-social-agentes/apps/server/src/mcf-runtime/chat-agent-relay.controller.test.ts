import 'reflect-metadata';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseService } from '../database.service.js';
import { ChatAgentRelayService } from './chat-agent-relay.service.js';
import { ChatAgentRelayController } from './chat-agent-relay.controller.js';
import type { RelayConfig } from './chat-agent-relay.contracts.js';

@Module({})
class TestModule {}
describe('CHAT relay HTTP admission', () => {
  let app: NestFastifyApplication, db: DatabaseService, config: RelayConfig, root: string;
  const previous = process.env.MCF_CHAT_RELAY_ENABLED;
  beforeAll(async () => {
    process.env.MCF_CHAT_RELAY_ENABLED = 'true';
    db = new DatabaseService();
    root = mkdtempSync(join(tmpdir(), 'mcf-relay-http-'));
    const dirs = {
      implementation: join(root, 'implementation'),
      review: join(root, 'review'),
      validation: join(root, 'validation'),
    };
    for (const d of Object.values(dirs)) mkdirSync(d);
    config = {
      runId: randomUUID(),
      missionId: randomUUID(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      leaseMs: 30000,
      maxLeaseMs: 120000,
      workspaceRoots: dirs,
      roleAgents: { implementation: 'Gabriel', review: 'Ricardo', validation: 'Renato' },
      credentials: {
        coordinator: randomBytes(32).toString('hex'),
        implementation: randomBytes(32).toString('hex'),
        review: randomBytes(32).toString('hex'),
        validation: randomBytes(32).toString('hex'),
      },
    };
    await db.query(
      "insert into mcf_missions(id,contract,state,version) values($1,$2::jsonb,'PLANNED',1)",
      [
        config.missionId,
        JSON.stringify({ selectedAgents: ['Mestre', 'Gabriel', 'Ricardo', 'Renato'] }),
      ],
    );
    app = await NestFactory.create<NestFastifyApplication>(
      {
        module: TestModule,
        controllers: [ChatAgentRelayController],
        providers: [
          { provide: ChatAgentRelayService, useValue: new ChatAgentRelayService(db, config) },
        ],
      },
      new FastifyAdapter({ bodyLimit: 32768 }),
      { logger: false },
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(async () => {
    await app.close();
    await db.query('delete from mcf_missions where id=$1', [config.missionId]);
    await db.onModuleDestroy();
    rmSync(root, { recursive: true, force: true });
    if (previous === undefined) delete process.env.MCF_CHAT_RELAY_ENABLED;
    else process.env.MCF_CHAT_RELAY_ENABLED = previous;
  });
  async function request(
    headers: Record<string, string> = {},
    payload: unknown = { op: 'status' },
    remoteAddress = '127.0.0.1',
  ) {
    return app.inject({
      method: 'POST',
      url: '/v1/mcf/chat-relay/command',
      remoteAddress,
      headers: {
        host: '127.0.0.1:3333',
        'content-type': 'application/json',
        authorization: 'Bearer ' + config.credentials.coordinator,
        ...headers,
      },
      payload: JSON.stringify(payload),
    });
  }
  it('uses the real service and returns cache-protected canonical references', async () => {
    const res = await request();
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.json()).toMatchObject({
      missionId: config.missionId,
      canonicalMission: { state: 'PLANNED', version: 1 },
      tasks: [],
    });
    expect(res.body).not.toContain(config.credentials.coordinator);
  });
  it.each(['https://example.test', 'null', ''])(
    'rejects any browser Origin header: %s',
    async (origin) => {
      expect((await request({ origin })).statusCode).toBe(403);
    },
  );
  it('rejects remote callers even with spoofed proxy headers', async () => {
    expect(
      (await request({ 'x-forwarded-for': '127.0.0.1' }, undefined, '198.51.100.10')).statusCode,
    ).toBe(403);
  });
  it.each(['example.test', '127.0.0.1.attacker.test', 'localhost:3333'])(
    'rejects Host %s',
    async (host) => {
      expect((await request({ host })).statusCode).toBe(403);
    },
  );
  it.each(['', 'Bearer wrong', 'Bearer ' + '0'.repeat(64)])(
    'rejects invalid authorization',
    async (authorization) => {
      expect((await request({ authorization })).statusCode).toBe(401);
    },
  );
  it('rejects role escalation and schema injection', async () => {
    const body = { op: 'control', mode: 'STOPPED' };
    expect(
      (await request({ authorization: 'Bearer ' + config.credentials.review }, body)).statusCode,
    ).toBe(403);
    expect((await request({}, { op: 'status', execute: 'touch /tmp/outside' })).statusCode).toBe(
      400,
    );
  });
  it('fails closed when disabled or in production', async () => {
    delete process.env.MCF_CHAT_RELAY_ENABLED;
    expect((await request()).statusCode).toBe(503);
    process.env.MCF_CHAT_RELAY_ENABLED = 'true';
    const old = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect((await request()).statusCode).toBe(503);
    } finally {
      process.env.NODE_ENV = old;
    }
  });
  it('bounds request bodies', async () => {
    expect((await request({}, { op: 'status', padding: 'x'.repeat(33000) })).statusCode).toBe(413);
  });
});
