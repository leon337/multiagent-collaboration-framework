// Real-stack harness: MissionRuntimeService / SkillExecutor / ExternalActionDispatcher /
// McfBrowserBridgeAdapter with the DEFAULT NodeBrowserBridgeRunner (real CLI -> real Unix socket ->
// real broker inside the Native Messaging host -> real Brave extension). No fake transport.
// Skipped unless launched by apps/mcf-browser-bridge/scripts/e2e-runtime-brave.cjs, which provides
// MCF_REAL_BRIDGE_SOCKET_DIR (disposable) and MCF_REAL_BRIDGE_PHASE=live|after-stop.
// The external-action ledger and mission repository are in-memory (no Postgres); see review doc limits.
import { randomUUID } from 'node:crypto';

import type { McfToolReceipt } from '@rsa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_URL ??= 'postgresql://mcf-test:mcf-test@127.0.0.1:5432/mcf_test';
process.env.MCF_RECEIPT_SECRET ??= 'test-only-real-bridge-harness-receipt-secret-01';

import { AdapterRegistry } from './adapter-registry.js';
import { EvidenceValidator } from './evidence-validator.js';
import { ExternalActionDispatcher } from './external-action-dispatcher.js';
import type { ExternalActionLedger } from './external-action-ledger.js';
import { McfBrowserBridgeAdapter } from './mcf-browser-bridge.adapter.js';
import type {
  McfEventRecord,
  McfMissionRecord,
  McfPhaseRecord,
  McfRuntimeRepository,
  PersistMcfExecutionInput,
} from './mcf-runtime.repository.js';
import { MissionRuntimeService } from './mission-runtime.service.js';
import { PermissionEngine } from './permission-engine.js';
import { SkillExecutor } from './skill-executor.js';
import { SkillRegistryLoader } from './skill-registry.loader.js';

const socketDir = process.env.MCF_REAL_BRIDGE_SOCKET_DIR;
const phase = process.env.MCF_REAL_BRIDGE_PHASE;

class InMemoryRepository implements McfRuntimeRepository {
  mission: McfMissionRecord | null = null;
  phase: McfPhaseRecord | null = null;
  events: McfEventRecord[] = [];
  persisted: PersistMcfExecutionInput | null = null;
  async createMission(input: Parameters<McfRuntimeRepository['createMission']>[0]) {
    this.mission = input.mission;
    this.events.push({ ...input.event });
    return input.mission;
  }
  async findMission(id: string) {
    return this.mission?.id === id ? this.mission : null;
  }
  async findPhase(missionId: string, phaseId: string) {
    return this.phase?.missionId === missionId && this.phase.id === phaseId ? this.phase : null;
  }
  async persistExecution(input: PersistMcfExecutionInput) {
    if (!this.mission || this.mission.id !== input.missionId) throw new Error('mission missing');
    this.persisted = input;
    this.phase = input.phase;
    this.events.push(...input.events.map((e) => ({ ...e })));
    this.mission = {
      ...this.mission,
      state: input.missionState,
      currentPhaseId: input.phase.id,
      currentAgentId: input.nextAgentId,
      version: this.mission.version + 1,
      updatedAt: input.phase.updatedAt,
    };
    return { mission: this.mission, phase: input.phase };
  }
  async completePendingPhase(): Promise<never> {
    throw new Error('not used');
  }
  async listEvents(missionId: string) {
    return this.events.filter((e) => e.missionId === missionId);
  }
}

class InMemoryLedger {
  calls: string[] = [];
  receipt: McfToolReceipt | null = null;
  failure: { code: string; message: string } | null = null;
  async reserve() {
    this.calls.push('reserve');
    return 'attempt-real-bridge-0001';
  }
  async recordExecuting() {
    this.calls.push('executing');
  }
  async recordExecuted(_a: string, r: McfToolReceipt) {
    this.calls.push('executed');
    this.receipt = r;
  }
  async recordEvidenceValidated() {
    this.calls.push('evidence-validated');
  }
  async recordEvidenceRejected() {
    this.calls.push('evidence-rejected');
  }
  async recordFailed(_a: string, f: { code: string; message: string }) {
    this.calls.push('failed');
    this.failure = f;
  }
  async recordUnknown() {
    throw new Error('unexpected UNKNOWN');
  }
  async recordReconciliationPrepared() {}
}

function stack() {
  const evidence = new EvidenceValidator();
  // Default runner on purpose: real child process + real socket.
  const adapter = new McfBrowserBridgeAdapter(
    { enabled: true, socketDir: socketDir ?? '' },
    undefined,
    evidence,
  );
  const ledger = new InMemoryLedger();
  const dispatcher = new ExternalActionDispatcher(
    new AdapterRegistry([adapter]),
    ledger as unknown as ExternalActionLedger,
  );
  const registry = new SkillRegistryLoader();
  const executor = new SkillExecutor(registry, new PermissionEngine(), evidence, dispatcher);
  const repository = new InMemoryRepository();
  const service = new MissionRuntimeService(repository, executor, registry, evidence);
  return { executor, service, repository, ledger };
}

const tool = {
  provider: 'mcf-browser-bridge',
  operation: 'read-local-fixture',
  resource: 'mcf-synthetic-fixture',
};
const inputs = () => ({
  authorizedScope: true,
  target_url: 'file:///[LOCAL_FIXTURE]',
  interaction_goal: 'read-local-fixture',
});
const literalContext = {
  missionId: 'MCF-BROWSER-BRIDGE-001',
  phaseId: 'PHASE-04',
  expectedMissionVersion: 1,
};

const saved: Record<string, string | undefined> = {};
const flags = [
  'MCF_BROWSER_BRIDGE_SKILL_ENABLED',
  'MCF_BROWSER_BRIDGE_ENABLED',
  'MCF_BROWSER_BRIDGE_SAME_HOST',
  'NODE_ENV',
];

describe.skipIf(!socketDir || !['live', 'after-stop'].includes(phase ?? ''))(
  'real runtime + real broker/Brave (' + phase + ')',
  () => {
    beforeAll(() => {
      for (const k of flags) saved[k] = process.env[k];
      process.env.MCF_BROWSER_BRIDGE_SKILL_ENABLED = 'true';
      process.env.MCF_BROWSER_BRIDGE_ENABLED = 'true';
      process.env.MCF_BROWSER_BRIDGE_SAME_HOST = 'true';
      process.env.NODE_ENV = 'test';
    });
    afterAll(() => {
      for (const k of flags) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    });

    // Conditional registration (not skipIf): each phase collects only its own tests, so skipped must be 0.
    if (phase === 'live')
      describe('live (opt-in active; popup driven by test automation)', () => {
        it('F-1 fixed: real MissionRuntimeService path (runtime UUID mission/phase) EXECUTES and yields a valid receipt bound to those ids', async () => {
          const { service, ledger, repository } = stack();
          const mission = await service.createMission({
            contract: {
              title: 'Browser bridge real runtime harness',
              objective: 'Ler fixture sintética local via bridge.',
              expectedOutcome: 'Receipt validado',
              scope: ['MCF-WEB-INTERACT'],
              outOfScope: ['sites reais', 'contas'],
              acceptanceCriteria: ['receipt valid'],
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
            inputs: inputs(),
            tool,
          });
          expect(result.evidenceStatus).toBe('VALID');
          expect(result.phaseState).toBe('COMPLETED');
          const m = result.receipt?.metadata as Record<string, unknown>;
          expect(m).toMatchObject({
            missionId: mission.id,
            phaseId,
            missionVersion: 1,
            title: 'Fixture sintética MCF',
            origin: 'file://',
            untrusted: true,
          });
          for (const key of ['text', 'url', 'token', 'content']) expect(m).not.toHaveProperty(key);
          expect(ledger.calls).toEqual(['reserve', 'executed', 'evidence-validated']);
          expect(repository.persisted?.receipt?.receiptId).toBe(result.receipt?.receiptId);
          expect(repository.persisted?.externalAttemptId).toBe('attempt-real-bridge-0001');
        });

        it('SkillExecutor + real dispatcher + real adapter + real broker/Brave: EXECUTED and evidence VALID with literal ids', async () => {
          const { executor, ledger } = stack();
          const outcome = await executor.execute({
            skillId: 'MCF-WEB-INTERACT',
            agentId: 'Mestre',
            inputs: inputs(),
            tool,
            executionContext: literalContext,
          });
          expect(outcome.externalAction).toMatchObject({
            status: 'EXECUTED',
            adapterId: 'mcf-browser-bridge-fixture-candidate-v2',
          });
          expect(outcome.evidenceStatus).toBe('VALID');
          expect(outcome.phaseState).toBe('COMPLETED');
          const m = outcome.receipt?.metadata as Record<string, unknown>;
          expect(m.title).toBe('Fixture sintética MCF');
          expect(m.origin).toBe('file://');
          expect(m.untrusted).toBe(true);
          expect(m.missionId).toBe('MCF-BROWSER-BRIDGE-001');
          expect(m.consentRef).toMatch(/^[0-9a-f]{8}-/);
          for (const key of ['text', 'url', 'token', 'content']) expect(m).not.toHaveProperty(key);
          expect(ledger.calls).toEqual(['reserve', 'executed', 'evidence-validated']);
        });
      });

    if (phase === 'after-stop')
      describe('after STOP (grant revoked)', () => {
        it('real runtime path is denied with no retry and no receipt', async () => {
          const { executor, ledger } = stack();
          const outcome = await executor.execute({
            skillId: 'MCF-WEB-INTERACT',
            agentId: 'Mestre',
            inputs: inputs(),
            tool,
            executionContext: literalContext,
          });
          expect(outcome.receipt).toBeNull();
          expect(outcome.evidenceStatus).toBe('INVALID');
          expect(outcome.phaseState).toBe('RECOVERING');
          expect(outcome.externalAction).toMatchObject({ status: 'FAILED', retryable: false });
          expect(ledger.calls).toEqual(['reserve', 'failed']);
        });
      });
  },
);
