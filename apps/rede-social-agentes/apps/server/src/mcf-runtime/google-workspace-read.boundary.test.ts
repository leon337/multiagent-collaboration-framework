import { mkdtemp, chmod, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { McfSkillDefinition } from '@rsa/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadRuntimeConfig } from '../config.js';
import { EvidenceValidator } from './evidence-validator.js';
import type { ExternalActionRequest } from './external-action.contracts.js';
import { GoogleWorkspaceReadAdapter } from './google-workspace-read.adapter.js';
import { PermissionEngine } from './permission-engine.js';

const skill: McfSkillDefinition = {
  skillId: 'MCF-GOOGLE-WORKSPACE-READ',
  name: 'Google Workspace',
  version: '0.1.0',
  purpose: 'Scoping test',
  ownerAgents: ['Mestre', 'Miriam'],
  requiredInputs: [],
  allowedTools: ['Google_Bridge'],
  forbiddenTools: ['send', 'create', 'update', 'delete'],
  permissionProfile: 'READ_ONLY',
  executionSteps: [],
  requiredEvidence: [],
  acceptanceCriteria: [],
  failureModes: [],
  fallback: 'safe',
  handoffTo: 'Mestre',
};
const request: ExternalActionRequest = {
  skill,
  agentId: 'Mestre',
  tool: { provider: 'google-bridge', operation: 'search-gmail', resource: 'google-workspace' },
  inputs: { query: 'newer_than:7d', limit: 1 },
  context: { missionId: 'm', phaseId: 'p', expectedMissionVersion: 1 },
};

beforeEach(() => {
  process.env.DATABASE_URL = 'postgresql://rsa:rsa@127.0.0.1:5432/rsa';
  process.env.MCF_RECEIPT_SECRET = 'mcf-google-read-boundary-secret-000000001';
});

describe('Google Workspace capability fail-closed policy', () => {
  it('is disabled by default and refuses a production-enable flag', () => {
    expect(
      loadRuntimeConfig({ DATABASE_URL: process.env.DATABASE_URL }).MCF_GOOGLE_BRIDGE_ENABLED,
    ).toBe(false);
    expect(() =>
      loadRuntimeConfig({
        DATABASE_URL: process.env.DATABASE_URL,
        NODE_ENV: 'production',
        MCF_GOOGLE_BRIDGE_ENABLED: 'true',
      }),
    ).toThrow(/Google Bridge central runtime is pilot-only/u);
  });

  it('rejects remote URLs, credential injection and invalid local token-file path', () => {
    for (const url of [
      'https://google.com',
      'http://127.0.0.2:8755',
      'http://localhost:8755',
      'http://127.0.0.1:8755/a',
      'http://user:password@127.0.0.1:8755',
    ]) {
      expect(() =>
        loadRuntimeConfig({
          DATABASE_URL: process.env.DATABASE_URL,
          MCF_GOOGLE_BRIDGE_ENABLED: 'true',
          MCF_GOOGLE_BRIDGE_URL: url,
        }),
      ).toThrow();
    }
    expect(() =>
      loadRuntimeConfig({
        DATABASE_URL: process.env.DATABASE_URL,
        MCF_GOOGLE_BRIDGE_ENABLED: 'true',
        MCF_GOOGLE_BRIDGE_TOKEN_FILE: './token',
      }),
    ).toThrow();
  });

  it('rejects write operations, scope expansion, and cross-skill provider reuse', () => {
    const engine = new PermissionEngine();
    for (const operation of ['send-gmail', 'update-drive', 'delete-calendar', 'list-iam']) {
      expect(() =>
        engine.assertAllowed(
          skill,
          'Mestre',
          {
            ...request.tool,
            operation,
          },
          { authorizedScope: true },
        ),
      ).toThrow();
    }
    for (const inputs of [
      { query: 'newer_than:7d', authorizedScope: true },
      { query: 'newer_than:7d', humanGateApproved: true },
      { query: 'newer_than:7d', credentials: 'secret' },
      { query: 'newer_than:7d', limit: 26 },
      { query: '' },
    ]) {
      expect(() => engine.assertAllowed(skill, 'Mestre', request.tool, inputs)).toThrow();
    }
    const otherSkill = { ...skill, skillId: 'MCF-RECOVER-CONTEXT' };
    expect(() =>
      engine.assertAllowed(otherSkill, 'Mestre', request.tool, request.inputs),
    ).toThrow();
  });

  it('refuses a world-readable bearer before connecting to a Bridge endpoint', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mcf-google-token-policy-'));
    const tokenFile = join(dir, 'token');
    const calls = vi.fn();
    try {
      await writeFile(tokenFile, 'a'.repeat(64), { mode: 0o600 });
      await chmod(tokenFile, 0o644);
      const adapter = new GoogleWorkspaceReadAdapter(
        new EvidenceValidator(),
        {
          enabled: true,
          url: 'http://127.0.0.1:8755',
          tokenFile,
          timeoutMs: 1000,
        },
        calls,
      );
      await expect(adapter.execute(request)).rejects.toMatchObject({
        code: 'AUTHENTICATION_REQUIRED',
      });
      expect(calls).not.toHaveBeenCalled();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('denies an adapter call without a mission execution context', async () => {
    const adapter = new GoogleWorkspaceReadAdapter(new EvidenceValidator(), {
      enabled: true,
      url: 'http://127.0.0.1:8755',
      tokenFile: '/unused',
      timeoutMs: 1000,
    });
    await expect(adapter.execute({ ...request, context: undefined })).rejects.toMatchObject({
      code: 'INVALID_CONTEXT',
    });
  });
});
