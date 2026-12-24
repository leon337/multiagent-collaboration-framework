import { homedir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { AdapterRegistry } from './adapter-registry.js';
import { EvidenceValidator } from './evidence-validator.js';
import { ExternalActionDispatcher } from './external-action-dispatcher.js';
import type { ExternalActionLedger } from './external-action-ledger.js';
import { GoogleWorkspaceReadAdapter } from './google-workspace-read.adapter.js';
import { PermissionEngine } from './permission-engine.js';
import { SkillExecutor } from './skill-executor.js';
import { SkillRegistryLoader } from './skill-registry.loader.js';

/**
 * Manual opt-in only: uses the already-authorized local Google Bridge, not
 * Google API secrets. Never prints or snapshots private provider payloads.
 * The ledger here is in memory; no durable mission or production writes.
 */
describe.skipIf(process.env.MCF_GOOGLE_BRIDGE_LIVE_SMOKE !== '1')(
  'MCF Google Workspace live read-only smoke (explicit opt-in)',
  () => {
    it('executes real Gmail/Drive/Calendar lookups through governed SkillExecutor', async () => {
      process.env.DATABASE_URL = 'postgresql://rsa:rsa@127.0.0.1:5432/rsa';
      process.env.MCF_RECEIPT_SECRET = 'mcf-google-live-smoke-test-only-secret-0000001';
      const evidence = new EvidenceValidator();
      const adapter = new GoogleWorkspaceReadAdapter(evidence, {
        enabled: true,
        url: 'http://127.0.0.1:8755',
        tokenFile: join(homedir(), '.config', 'mcf-google-bridge', 'http-token'),
        timeoutMs: 12_000,
      });
      const recorded: string[] = [];
      const ledger = {
        reserve: async () => {
          recorded.push('reserved');
          return 'live-memory-attempt';
        },
        recordExecuted: async () => {
          recorded.push('executed');
        },
        recordEvidenceValidated: async () => {
          recorded.push('validated');
        },
        recordFailed: async () => {
          recorded.push('failed');
        },
      } as unknown as ExternalActionLedger;
      const executor = new SkillExecutor(
        new SkillRegistryLoader(),
        new PermissionEngine(),
        evidence,
        new ExternalActionDispatcher(new AdapterRegistry([adapter]), ledger),
      );

      const tests = [
        ['get-status', {}],
        ['search-gmail', { query: 'newer_than:7d', limit: 1 }],
        ['search-drive', { query: 'trashed = false', limit: 1 }],
        ['list-calendar', { limit: 1 }],
      ] as const;
      for (const [operation, inputs] of tests) {
        const result = await executor.execute({
          skillId: 'MCF-GOOGLE-WORKSPACE-READ',
          agentId: 'Mestre',
          inputs,
          tool: { provider: 'google-bridge', operation, resource: 'google-workspace' },
          executionContext: {
            missionId: 'mcf-capability-live-smoke',
            phaseId: 'phase-' + operation,
            expectedMissionVersion: 1,
          },
        });
        expect(result.externalAction?.status).toBe('EXECUTED');
        expect(result.evidenceStatus).toBe('VALID');
        expect(result.receipt?.metadata.readOnly).toBe(true);
        expect(result.receipt?.metadata.resultCount).toBeTypeOf('number');
      }
      expect(recorded).toEqual(
        Array.from({ length: 4 }, () => ['reserved', 'executed', 'validated']).flat(),
      );
    });
  },
);
