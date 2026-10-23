// Optional real PostgreSQL + real Brave transport harness; launched only by --postgres.
// No repository, ledger, runner or transport doubles. DATABASE_URL must name the disposable lab.
import { randomUUID } from 'node:crypto';
import type { DatabaseRow } from '@rsa/database';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../database.service.js';
import { AdapterRegistry } from './adapter-registry.js';
import { CanonicalExternalActionLedger } from './canonical-external-action-ledger.js';
import { EvidenceValidator } from './evidence-validator.js';
import { ExternalActionDispatcher } from './external-action-dispatcher.js';
import { McfBrowserBridgeAdapter } from './mcf-browser-bridge.adapter.js';
import { MissionRuntimeService } from './mission-runtime.service.js';
import { OrderedMcfRuntimeRepository } from './ordered-mcf-runtime.repository.js';
import { PermissionEngine } from './permission-engine.js';
import { PostgresMcfRuntimeRepository } from './postgres-mcf-runtime.repository.js';
import { SkillExecutor } from './skill-executor.js';
import { SkillRegistryLoader } from './skill-registry.loader.js';

const socketDir = process.env.MCF_REAL_BRIDGE_SOCKET_DIR;
const phase = process.env.MCF_REAL_BRIDGE_PHASE;
const enabled =
  process.env.MCF_BRIDGE_POSTGRES_DISPOSABLE === '1' &&
  Boolean(socketDir) &&
  ['live', 'after-stop'].includes(phase ?? '');
const flags = [
  'MCF_BROWSER_BRIDGE_SKILL_ENABLED',
  'MCF_BROWSER_BRIDGE_ENABLED',
  'MCF_BROWSER_BRIDGE_SAME_HOST',
  'NODE_ENV',
  'MCF_RECEIPT_SECRET',
];
const saved: Record<string, string | undefined> = {};
interface ReceiptRow extends DatabaseRow {
  receiptId: string;
  validationStatus: string;
  metadata: Record<string, unknown>;
}
interface AttemptRow extends DatabaseRow {
  attemptId: string;
  phaseId: string;
  status: string;
  receiptId: string | null;
}
interface SequenceRow extends DatabaseRow {
  id: string;
  sequence: string;
}

describe.skipIf(!enabled)('real runtime + PostgreSQL + broker/Brave (' + phase + ')', () => {
  let database: DatabaseService;
  let repository: OrderedMcfRuntimeRepository;
  let service: MissionRuntimeService;
  let executeSpy: ReturnType<typeof vi.spyOn>;

  beforeAll(() => {
    // Validate before constructing a pool; never fall back to a configured application database.
    expect(process.env.NODE_ENV).not.toBe('production');
    const url = new URL(process.env.DATABASE_URL ?? '');
    expect(url.protocol).toMatch(/^postgres(ql)?:$/);
    expect(url.hostname).toBe('127.0.0.1');
    expect(url.port).toMatch(/^[0-9]+$/);
    expect(Number(url.port)).toBeGreaterThan(1024);
    expect(url.username).toBe('mcf_lab');
    expect(url.pathname).toMatch(/^\/mcf_browser_bridge_lab(?:_[a-z0-9]+)?$/);
    for (const k of flags) saved[k] = process.env[k];
    process.env.MCF_BROWSER_BRIDGE_SKILL_ENABLED = 'true';
    process.env.MCF_BROWSER_BRIDGE_ENABLED = 'true';
    process.env.MCF_BROWSER_BRIDGE_SAME_HOST = 'true';
    process.env.NODE_ENV = 'test';
    process.env.MCF_RECEIPT_SECRET ??= 'test-only-postgres-bridge-harness-receipt-secret-01';
    database = new DatabaseService();
    repository = new OrderedMcfRuntimeRepository(
      database,
      new PostgresMcfRuntimeRepository(database),
    );
    const evidence = new EvidenceValidator();
    const adapter = new McfBrowserBridgeAdapter(
      { enabled: true, socketDir: socketDir! },
      undefined,
      evidence,
    );
    executeSpy = vi.spyOn(adapter, 'execute'); // observe call count, retain the real implementation
    const dispatcher = new ExternalActionDispatcher(
      new AdapterRegistry([adapter]),
      new CanonicalExternalActionLedger(database),
    );
    const registry = new SkillRegistryLoader();
    service = new MissionRuntimeService(
      repository,
      new SkillExecutor(registry, new PermissionEngine(), evidence, dispatcher),
      registry,
      evidence,
    );
  });
  afterAll(async () => {
    if (database) await database.onModuleDestroy();
    vi.restoreAllMocks();
    for (const k of flags) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  async function runMission() {
    const mission = await service.createMission({
      contract: {
        title: 'Browser Bridge disposable PostgreSQL harness',
        objective: 'Ler fixture sintética local via bridge.',
        expectedOutcome: 'Evidência durável com vínculo ao runtime',
        scope: ['MCF-WEB-INTERACT'],
        outOfScope: ['sites reais', 'contas', 'production'],
        acceptanceCriteria: ['receipt valid', 'durable ledger'],
        riskClass: 'B',
        selectedAgents: ['Mestre', 'Beatriz'],
        selectedSkills: ['MCF-WEB-INTERACT'],
        sourceOfTruth: ['skills/registry.yaml'],
      },
    });
    const phaseId = randomUUID();
    const result = await service.executePhase(mission.id, {
      phaseId,
      skillId: 'MCF-WEB-INTERACT',
      agentId: 'Mestre',
      expectedMissionVersion: 1,
      inputs: {
        authorizedScope: true,
        target_url: 'file:///[LOCAL_FIXTURE]',
        interaction_goal: 'read-local-fixture',
      },
      tool: {
        provider: 'mcf-browser-bridge',
        operation: 'read-local-fixture',
        resource: 'mcf-synthetic-fixture',
      },
    });
    return { mission, phaseId, result };
  }
  async function rows(missionId: string) {
    const receipts = await database.query<ReceiptRow>(
      'select receipt_id as "receiptId", validation_status as "validationStatus", metadata from mcf_tool_receipts where mission_id=$1',
      [missionId],
    );
    const attempts = await database.query<AttemptRow>(
      'select attempt_id as "attemptId", phase_id as "phaseId", status, receipt_id as "receiptId" from mcf_external_action_attempts where mission_id=$1',
      [missionId],
    );
    return { receipts: receipts.rows, attempts: attempts.rows };
  }
  async function reconnect() {
    await database.onModuleDestroy();
    database = new DatabaseService();
    repository = new OrderedMcfRuntimeRepository(
      database,
      new PostgresMcfRuntimeRepository(database),
    );
  }

  if (phase === 'live')
    it('persists a valid receipt and ledger, then reloads mission, phase and ordered events after reconnect', async () => {
      const empty = await database.query<DatabaseRow>('select id from mcf_missions limit 1');
      expect(empty.rows).toHaveLength(0); // a fresh lab database, not an existing application database
      const { mission, phaseId, result } = await runMission();
      expect(result).toMatchObject({ evidenceStatus: 'VALID', phaseState: 'COMPLETED' });
      expect(result.receipt?.receiptId).toBeTruthy();
      expect(executeSpy).toHaveBeenCalledTimes(1);
      const before = await rows(mission.id);
      expect(before.receipts).toHaveLength(1);
      expect(before.receipts[0]).toMatchObject({
        receiptId: result.receipt!.receiptId,
        validationStatus: 'VALID',
        metadata: {
          missionId: mission.id,
          phaseId,
          missionVersion: 1,
          origin: 'file://',
          untrusted: true,
        },
      });
      for (const key of ['text', 'url', 'token', 'content'])
        expect(before.receipts[0]!.metadata).not.toHaveProperty(key);
      expect(before.attempts).toHaveLength(1);
      expect(before.attempts[0]).toMatchObject({
        phaseId,
        status: 'EVIDENCE_VALIDATED',
        receiptId: result.receipt!.receiptId,
      });
      const events = await repository.listEvents(mission.id);
      expect(events.map((e) => e.eventType)).toEqual(
        expect.arrayContaining([
          'MISSION_CREATED',
          'TOOL_RECEIPT_RECORDED',
          'EVIDENCE_VALIDATED',
          'PHASE_COMPLETED',
        ]),
      );
      const ordered = await database.query<SequenceRow>(
        'select id, sequence::text as sequence from mcf_events where mission_id=$1 order by mcf_events.sequence asc',
        [mission.id],
      );
      expect(events.map((e) => e.id)).toEqual(ordered.rows.map((e) => e.id));
      expect(
        ordered.rows.every(
          (row, i, all) => i === 0 || BigInt(row.sequence) > BigInt(all[i - 1]!.sequence),
        ),
      ).toBe(true);
      const loadedMission = await repository.findMission(mission.id);
      const loadedPhase = await repository.findPhase(mission.id, phaseId);
      expect(loadedMission?.version).toBe(2);
      expect(loadedPhase?.state).toBe('COMPLETED');
      await reconnect();
      expect(await rows(mission.id)).toEqual(before);
      expect(await repository.findMission(mission.id)).toEqual(loadedMission);
      expect(await repository.findPhase(mission.id, phaseId)).toEqual(loadedPhase);
      expect(await repository.listEvents(mission.id)).toEqual(events);
    });

  if (phase === 'after-stop')
    it('persists one failed attempt without receipt or automatic retry after STOP, including after reconnect', async () => {
      const { mission, phaseId, result } = await runMission();
      expect(result).toMatchObject({
        evidenceStatus: 'INVALID',
        phaseState: 'RECOVERING',
        receipt: null,
      });
      expect(executeSpy).toHaveBeenCalledTimes(1);
      const before = await rows(mission.id);
      expect(before.receipts).toHaveLength(0);
      expect(before.attempts).toHaveLength(1);
      expect(before.attempts[0]).toMatchObject({ phaseId, status: 'FAILED', receiptId: null });
      const events = await repository.listEvents(mission.id);
      expect(events.map((e) => e.eventType)).not.toContain('TOOL_RECEIPT_RECORDED');
      expect(events.map((e) => e.eventType)).not.toContain('EVIDENCE_VALIDATED');
      expect((await repository.findPhase(mission.id, phaseId))?.state).toBe('RECOVERING');
      await reconnect();
      expect(await rows(mission.id)).toEqual(before);
      expect(await repository.listEvents(mission.id)).toEqual(events);
      expect((await repository.findPhase(mission.id, phaseId))?.state).toBe('RECOVERING');
    });
});
