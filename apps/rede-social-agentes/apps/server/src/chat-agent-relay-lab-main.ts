import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseService } from './database.service.js';
import { McfRuntimeModule } from './mcf-runtime/mcf-runtime.module.js';
import { MissionRuntimeService } from './mcf-runtime/mission-runtime.service.js';
import { PostgresMcfRuntimeRepository } from './mcf-runtime/postgres-mcf-runtime.repository.js';
import { OrderedMcfRuntimeRepository } from './mcf-runtime/ordered-mcf-runtime.repository.js';
import { SkillRegistryLoader } from './mcf-runtime/skill-registry.loader.js';
import { SkillExecutor } from './mcf-runtime/skill-executor.js';
import { PermissionEngine } from './mcf-runtime/permission-engine.js';
import { EvidenceValidator } from './mcf-runtime/evidence-validator.js';
import { ExternalActionDispatcher } from './mcf-runtime/external-action-dispatcher.js';
import { AdapterRegistry } from './mcf-runtime/adapter-registry.js';
import { CanonicalExternalActionLedger } from './mcf-runtime/canonical-external-action-ledger.js';
import { workerRoles, type RelayConfig } from './mcf-runtime/chat-agent-relay.contracts.js';
import { loadChatRelayConfig } from './mcf-runtime/chat-agent-relay.config.js';

@Module({ imports: [McfRuntimeModule] })
class RelayLabModule {}
async function main() {
  if (process.env.NODE_ENV !== 'test' || process.env.MCF_CHAT_RELAY_ENABLED !== 'true')
    throw Error('LAB_DISABLED');
  const root = process.env.MCF_CHAT_RELAY_LAB_ROOT ?? '';
  if (
    !/^\/tmp\/mcf-relay-lab-[A-Za-z0-9_-]+$/.test(root) ||
    realpathSync(root) !== root ||
    (statSync(root).mode & 0o077) !== 0
  )
    throw Error('LAB_ROOT_INVALID');
  const database = new DatabaseService();
  try {
    const identity = await database.query<{ data: string; name: string; username: string }>(
      "select current_setting('data_directory') as data,current_database() as name,session_user as username",
    );
    const id = identity.rows[0];
    if (
      id?.data !== join(root, 'data') ||
      id.name !== 'mcf_relay_lab' ||
      id.username !== 'mcf_relay_lab'
    )
      throw Error('LAB_DATABASE_IDENTITY_INVALID');
    if (process.argv[2] === '--seed') {
      const setup = JSON.parse(readFileSync(process.argv[3] ?? '', 'utf8')) as {
        workspaceRoots: RelayConfig['workspaceRoots'];
        url: string;
      };
      const url = new URL(setup.url);
      if (
        url.protocol !== 'http:' ||
        url.hostname !== '127.0.0.1' ||
        !url.port ||
        url.pathname !== '/v1/mcf/chat-relay/command' ||
        url.search ||
        url.hash ||
        url.username ||
        url.password
      )
        throw Error('LAB_URL_INVALID');
      const registry = new SkillRegistryLoader(),
        evidence = new EvidenceValidator();
      const repository = new OrderedMcfRuntimeRepository(
        database,
        new PostgresMcfRuntimeRepository(database),
      );
      const executor = new SkillExecutor(
        registry,
        new PermissionEngine(),
        evidence,
        new ExternalActionDispatcher(
          new AdapterRegistry([]),
          new CanonicalExternalActionLedger(database),
        ),
      );
      const runtime = new MissionRuntimeService(repository, executor, registry, evidence);
      const mission = await runtime.createMission({
        contract: {
          title: 'CHAT agent relay laboratory',
          objective:
            'Coordinate three active CHAT sessions through the governed local delivery transport.',
          expectedOutcome:
            'Bounded authenticated deliveries and attributable untrusted submissions.',
          scope: ['local delivery laboratory'],
          outOfScope: [
            'production',
            'paid APIs',
            'personal services',
            'automatic external actions',
          ],
          acceptanceCriteria: [
            'three distinct operational channels',
            'no duplicate execution by delivery transport',
            'explicit acceptance and stop',
          ],
          riskClass: 'B',
          selectedAgents: ['Mestre', 'Gabriel', 'Ricardo', 'Renato'],
          selectedSkills: ['MCF-TRACE-MISSION'],
          sourceOfTruth: ['docs/superpowers/specs/2026-10-23-chat-agent-relay-design.md'],
        },
      });
      const config: RelayConfig = {
        runId: randomUUID(),
        missionId: mission.id,
        expiresAt: new Date(Date.now() + 6 * 3600000).toISOString(),
        leaseMs: 180000,
        maxLeaseMs: 900000,
        workspaceRoots: setup.workspaceRoots,
        roleAgents: { implementation: 'Gabriel', review: 'Ricardo', validation: 'Renato' },
        credentials: {
          coordinator: randomBytes(32).toString('hex'),
          implementation: randomBytes(32).toString('hex'),
          review: randomBytes(32).toString('hex'),
          validation: randomBytes(32).toString('hex'),
        },
      };
      const dir = join(root, 'session');
      mkdirSync(dir, { mode: 0o700 });
      chmodSync(dir, 0o700);
      writeFileSync(join(dir, 'server.json'), JSON.stringify(config), { mode: 0o600, flag: 'wx' });
      for (const role of ['coordinator', ...workerRoles] as const) {
        writeFileSync(
          join(dir, role + '.json'),
          JSON.stringify({
            url: setup.url,
            token: config.credentials[role],
            role,
            runId: config.runId,
            expiresAt: config.expiresAt,
          }),
          { mode: 0o600, flag: 'wx' },
        );
      }
      writeFileSync(
        join(dir, 'public.json'),
        JSON.stringify({
          runId: config.runId,
          missionId: mission.id,
          expiresAt: config.expiresAt,
          workspaceRoots: config.workspaceRoots,
        }),
        { mode: 0o600, flag: 'wx' },
      );
      process.stdout.write(
        JSON.stringify({
          status: 'SEEDED',
          runId: config.runId,
          missionId: mission.id,
          sessionDir: dir,
        }) + '\n',
      );
      return;
    }
  } finally {
    await database.onModuleDestroy();
  }
  const config = loadChatRelayConfig();
  if (!config) throw Error('LAB_DISABLED');
  const port = Number(process.env.PORT);
  if (!Number.isInteger(port) || port <= 1024 || port > 65535) throw Error('LAB_PORT_INVALID');
  const app = await NestFactory.create<NestFastifyApplication>(
    RelayLabModule,
    new FastifyAdapter({ bodyLimit: 32768, trustProxy: false }),
    { logger: false },
  );
  app.enableShutdownHooks();
  await app.listen(port, '127.0.0.1');
  process.stdout.write(
    JSON.stringify({
      status: 'READY',
      runId: config.runId,
      port,
      loopback: true,
      mode: 'TEST_ONLY',
    }) + '\n',
  );
}
main().catch(() => {
  process.stderr.write(JSON.stringify({ code: 'CHAT_RELAY_LAB_FAILED' }) + '\n');
  process.exitCode = 1;
});
