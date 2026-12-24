import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { AdapterRegistry } from './adapter-registry.js';
import { EvidenceValidator } from './evidence-validator.js';
import { ExternalActionDispatcher } from './external-action-dispatcher.js';
import type { ExternalActionLedger } from './external-action-ledger.js';
import type { ExternalActionRequest } from './external-action.contracts.js';
import { GoogleWorkspaceReadAdapter } from './google-workspace-read.adapter.js';
import { GOOGLE_WORKSPACE_ADAPTER } from './google-workspace-read.contract.js';
import { PermissionEngine } from './permission-engine.js';
import { SkillExecutor } from './skill-executor.js';
import { SkillRegistryLoader } from './skill-registry.loader.js';

const mission = {
  missionId: 'mission-google-001',
  phaseId: 'phase-google-001',
  expectedMissionVersion: 3,
};
const scope = {
  provider: 'google-bridge',
  operation: 'search-gmail',
  resource: 'google-workspace',
};

beforeEach(() => {
  process.env.DATABASE_URL = 'postgresql://rsa:rsa@127.0.0.1:5432/rsa';
  process.env.MCF_RECEIPT_SECRET = 'mcf-google-read-e2e-secret-000000000001';
});

async function withBridge<T>(
  callback: (setup: {
    url: string;
    tokenFile: string;
    calls: Array<{ operation: string; args: Record<string, unknown> }>;
    evidence: EvidenceValidator;
    executor: SkillExecutor;
    adapter: GoogleWorkspaceReadAdapter;
    events: string[];
  }) => Promise<T>,
  variant: 'ok' | 'unauthorized' | 'malformed' = 'ok',
): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'mcf-google-capability-'));
  const tokenFile = join(dir, 'http-token');
  const secret = 'a'.repeat(64);
  await writeFile(tokenFile, secret + '\n', { mode: 0o600 });
  const calls: Array<{ operation: string; args: Record<string, unknown> }> = [];
  const server: Server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      operation: string;
      args: Record<string, unknown>;
    };
    calls.push(body);
    if (
      req.url !== '/v1/execute' ||
      req.method !== 'POST' ||
      req.headers.authorization !== 'Bearer ' + secret
    ) {
      res.writeHead(401);
      res.end('{}');
      return;
    }
    if (variant === 'unauthorized') {
      res.writeHead(401);
      res.end('{}');
      return;
    }
    if (variant === 'malformed') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({ operation: 'google.gmail.send', trace_id: randomUUID(), result: {} }),
      );
      return;
    }
    const result =
      body.operation === 'google.status'
        ? { oauthConnected: true }
        : body.operation === 'google.gmail.search'
          ? { messages: [{ id: 'private-email-id', threadId: 'private-thread-id' }] }
          : body.operation === 'google.drive.search'
            ? { files: [{ id: 'private-file-id', name: 'PRIVATE_FILENAME' }] }
            : { events: [{ id: 'private-event', summary: 'PRIVATE_EVENT_DESCRIPTION' }] };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ operation: body.operation, trace_id: randomUUID(), result }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('missing mock port');
  const evidence = new EvidenceValidator();
  const adapter = new GoogleWorkspaceReadAdapter(evidence, {
    enabled: true,
    url: 'http://127.0.0.1:' + address.port,
    tokenFile,
    timeoutMs: 3000,
  });
  const events: string[] = [];
  const ledger = {
    reserve: async (request: ExternalActionRequest) => {
      if (!request.context) throw Error('mission required');
      events.push('ledger.reserve');
      return 'test-attempt-1';
    },
    recordExecuted: async () => {
      events.push('ledger.executed');
    },
    recordFailed: async () => {
      events.push('ledger.failed');
    },
    recordEvidenceValidated: async () => {
      events.push('ledger.validated');
    },
    recordEvidenceRejected: async () => {
      events.push('ledger.rejected');
    },
  } as unknown as ExternalActionLedger;
  const executor = new SkillExecutor(
    new SkillRegistryLoader(),
    new PermissionEngine(),
    evidence,
    new ExternalActionDispatcher(new AdapterRegistry([adapter]), ledger),
  );
  try {
    return await callback({
      url: 'http://127.0.0.1:' + address.port,
      tokenFile,
      calls,
      evidence,
      executor,
      adapter,
      events,
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
}

const execute = (
  executor: SkillExecutor,
  operation: string,
  inputs: Record<string, unknown>,
  agentId = 'Mestre',
) =>
  executor.execute({
    skillId: 'MCF-GOOGLE-WORKSPACE-READ',
    agentId,
    inputs,
    tool: { ...scope, operation },
    executionContext: mission,
  });

describe('MCF Google Workspace read-only through SkillExecutor + Dispatcher + Ledger', () => {
  it('loads the canonical skill and binds permissions to Mestre and Miriam', async () => {
    const skill = await new SkillRegistryLoader().load('MCF-GOOGLE-WORKSPACE-READ');
    expect(skill.permissionProfile).toBe('READ_ONLY');
    expect(skill.ownerAgents).toEqual(['Mestre', 'Miriam']);
    expect(skill.allowedTools).toEqual(['Google_Bridge']);
    expect(() =>
      new PermissionEngine().assertAllowed(skill, 'Mestre', scope, {
        query: 'newer_than:7d',
        limit: 1,
      }),
    ).not.toThrow();
    expect(() =>
      new PermissionEngine().assertAllowed(skill, 'Outro', scope, {
        query: 'newer_than:7d',
      }),
    ).toThrow(/not an owner/u);
    for (const operation of ['send-gmail', 'create-calendar', 'delete-drive', 'generate']) {
      expect(() =>
        new PermissionEngine().assertAllowed(
          skill,
          'Mestre',
          { ...scope, operation },
          {
            query: 'hello',
            authorizedScope: true,
            humanGateApproved: true,
          },
        ),
      ).toThrow();
    }
    expect(() =>
      new PermissionEngine().assertAllowed(
        skill,
        'Mestre',
        {
          ...scope,
          resource: 'different-account',
        },
        { query: 'ok' },
      ),
    ).toThrow();
  });

  it('executes all read-only operations with no personal data in durable receipts', async () => {
    await withBridge(async ({ executor, calls, events, evidence }) => {
      const examples = [
        ['search-gmail', { query: 'newer_than:7d', limit: 1 }, 'google.gmail.search'],
        ['search-drive', { query: 'trashed = false', limit: 1 }, 'google.drive.search'],
        ['list-calendar', { limit: 1 }, 'google.calendar.events'],
        ['get-status', {}, 'google.status'],
      ] as const;
      for (const [operation, inputs, expectedBridgeOperation] of examples) {
        const result = await execute(executor, operation, inputs);
        expect(result.externalAction).toMatchObject({
          adapterId: GOOGLE_WORKSPACE_ADAPTER,
          status: 'EXECUTED',
        });
        expect(result.evidenceStatus).toBe('VALID');
        expect(result.phaseState).toBe('COMPLETED');
        expect(result.receipt?.metadata).toMatchObject({
          readOnly: true,
          bridgeOperation: expectedBridgeOperation,
          missionId: mission.missionId,
          phaseId: mission.phaseId,
          expectedMissionVersion: 3,
        });
        const serialized = JSON.stringify(result.receipt);
        expect(serialized).not.toContain('private-email-id');
        expect(serialized).not.toContain('PRIVATE_FILENAME');
        expect(serialized).not.toContain('PRIVATE_EVENT_DESCRIPTION');
        expect(serialized).not.toContain('newer_than:7d');
        evidence.verifyForSkill(
          result.receipt!,
          { ...scope, operation },
          await new SkillRegistryLoader().load('MCF-GOOGLE-WORKSPACE-READ'),
          inputs,
          { agentId: 'Mestre', executionContext: mission },
        );
      }
      expect(calls.map((call) => call.operation)).toEqual(examples.map((row) => row[2]));
      expect(events).toEqual([
        'ledger.reserve',
        'ledger.executed',
        'ledger.validated',
        'ledger.reserve',
        'ledger.executed',
        'ledger.validated',
        'ledger.reserve',
        'ledger.executed',
        'ledger.validated',
        'ledger.reserve',
        'ledger.executed',
        'ledger.validated',
      ]);
    });
  });

  it('rejects a receipt replayed for another query or mission phase', async () => {
    await withBridge(async ({ executor, evidence }) => {
      const result = await execute(executor, 'search-gmail', { query: 'newer_than:7d', limit: 1 });
      const skill = await new SkillRegistryLoader().load('MCF-GOOGLE-WORKSPACE-READ');
      expect(() =>
        evidence.verifyForSkill(
          result.receipt!,
          { ...scope },
          skill,
          {
            query: 'subject:Secret',
            limit: 1,
          },
          { agentId: 'Mestre', executionContext: mission },
        ),
      ).toThrow();
      expect(() =>
        evidence.verifyForSkill(
          result.receipt!,
          { ...scope },
          skill,
          {
            query: 'newer_than:7d',
            limit: 1,
          },
          { agentId: 'Mestre', executionContext: { ...mission, phaseId: 'other' } },
        ),
      ).toThrow();
      const forged = {
        ...result.receipt!,
        metadata: { ...result.receipt!.metadata, oauthConnected: true },
      };
      expect(() => evidence.verify(forged, { ...scope })).toThrow(/signature/u);
    });
  });

  it('fails closed on authorization failures without leaking provider response', async () => {
    await withBridge(async ({ executor, events }) => {
      const result = await execute(executor, 'search-gmail', { query: 'newer_than:7d' });
      expect(result.externalAction).toMatchObject({
        status: 'FAILED',
        failureCode: 'AUTHENTICATION_REQUIRED',
      });
      expect(result.evidenceStatus).toBe('INVALID');
      expect(result.receipt).toBeNull();
      expect(events).toEqual(['ledger.reserve', 'ledger.failed']);
    }, 'unauthorized');
  });

  it('rejects malformed response and unsupported operation without emitting a trusted receipt', async () => {
    await withBridge(async ({ executor, calls }) => {
      const malformed = await execute(executor, 'search-gmail', { query: 'newer_than:7d' });
      expect(malformed.externalAction).toMatchObject({ failureCode: 'INVALID_RESPONSE' });
      const priorCalls = calls.length;
      await expect(execute(executor, 'send-gmail', { query: 'x' })).rejects.toThrow();
      expect(calls).toHaveLength(priorCalls);
    }, 'malformed');
  });

  it('does not dispatch when adapter disabled and refuses non-loopback configuration', async () => {
    await withBridge(async ({ evidence, tokenFile }) => {
      const skill = await new SkillRegistryLoader().load('MCF-GOOGLE-WORKSPACE-READ');
      const request: ExternalActionRequest = {
        skill,
        agentId: 'Mestre',
        tool: scope,
        inputs: { query: 'hi' },
        context: mission,
      };
      const disabled = new GoogleWorkspaceReadAdapter(evidence, {
        enabled: false,
        url: 'http://127.0.0.1:8755',
        tokenFile,
        timeoutMs: 3000,
      });
      await expect(disabled.execute(request)).rejects.toMatchObject({ code: 'UNSUPPORTED_TARGET' });
      const unsafe = new GoogleWorkspaceReadAdapter(evidence, {
        enabled: true,
        url: 'http://example.com:80',
        tokenFile,
        timeoutMs: 3000,
      });
      await expect(unsafe.execute(request)).rejects.toMatchObject({ code: 'INVALID_CONTEXT' });
      const mode = await readFile(tokenFile, 'utf8');
      expect(mode.trim()).toHaveLength(64);
    });
  });
});
