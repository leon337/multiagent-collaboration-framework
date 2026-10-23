import { randomUUID } from 'node:crypto';

import type { McfSkillDefinition } from '@rsa/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EvidenceValidator } from './evidence-validator.js';
import type { ExternalActionRequest } from './external-action.contracts.js';
import { McfBrowserBridgeAdapter, type CanonicalBinding } from './mcf-browser-bridge.adapter.js';
import { isBridgeIdentityPair } from './mcf-browser-bridge.identity.js';

beforeEach(() => {
  process.env.DATABASE_URL = 'postgresql://rsa:rsa@127.0.0.1:5432/rsa';
  process.env.MCF_RECEIPT_SECRET = 'test-only-mcf-receipt-secret-0000000001';
});

const skill: McfSkillDefinition = {
  skillId: 'MCF-WEB-INTERACT',
  name: 'Fixture candidate',
  version: '0.1.0',
  purpose: 'Test only',
  ownerAgents: ['Mestre', 'Rafael'],
  requiredInputs: ['target_url', 'interaction_goal', 'authorizedScope'],
  allowedTools: ['mcf-browser-bridge'],
  forbiddenTools: ['credential_capture'],
  permissionProfile: 'SCOPED_WRITE',
  executionSteps: [],
  requiredEvidence: [],
  acceptanceCriteria: [],
  failureModes: [],
  fallback: 'Blocked',
  handoffTo: 'Beatriz',
};
const summary = {
  title: 'Synthetic',
  url: 'file:///[LOCAL_FIXTURE]',
  text: 'Fixture',
  truncated: false,
  visited: 1,
  untrusted: true,
};
function request(missionId: string, phaseId: string): ExternalActionRequest {
  return {
    skill,
    agentId: 'Mestre',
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
    context: { missionId, phaseId, expectedMissionVersion: 3 },
  };
}
// Real broker routing builds the envelope; only the local transport is substituted.
async function runner(
  patch: (v: Record<string, unknown> & { canonical: Record<string, unknown> }) => unknown = (v) =>
    v,
) {
  const { routeAgentResult } = (await import(
    new URL('../../../../../mcf-browser-bridge/host/agent-broker.js', import.meta.url).href
  )) as { routeAgentResult(r: unknown, s: unknown): never };
  return {
    run: vi.fn(async (_dir: string, canonical: CanonicalBinding) => {
      const now = Date.now(),
        consentRef = randomUUID();
      const envelope = routeAgentResult(
        {
          type: 'agent_read_result',
          protocolVersion: 2,
          canonical,
          actionId: canonical.actionId,
          consentRef,
          summary,
        },
        {
          grant: { ref: consentRef, expiresAt: now + 60000 },
          pending: { id: canonical.actionId, canonical, deadline: now + 4000 },
          now,
        },
      );
      return JSON.stringify(patch(envelope));
    }),
  };
}
const adapterWith = (r: Awaited<ReturnType<typeof runner>>, e = new EvidenceValidator()) =>
  new McfBrowserBridgeAdapter({ enabled: true, socketDir: '/tmp/mcf-fixture-test' }, r, e);

const legacy = ['MCF-BROWSER-BRIDGE-001', 'PHASE-04'] as const;
const uuids = [randomUUID(), randomUUID()] as const;
const matrix: Array<[string, unknown, unknown, boolean]> = [
  ['legacy pair', legacy[0], legacy[1], true],
  ['strict uuid pair', uuids[0], uuids[1], true],
  ['mixed legacy mission + uuid phase', legacy[0], uuids[1], false],
  ['mixed uuid mission + legacy phase', uuids[0], legacy[1], false],
  ['legacy mission + PHASE-03', legacy[0], 'PHASE-03', false],
  ['uppercase uuid', uuids[0].toUpperCase(), uuids[1], false],
  ['uuid v1 shape', '6ba7b810-9dad-11d1-80b4-00c04fd430c8', uuids[1], false],
  ['uuid with suffix', uuids[0] + 'x', uuids[1], false],
  ['empty', '', '', false],
  ['non-string', 7, null, false],
];

describe('F-1 bridge identity pair', () => {
  it.each(matrix)('%s', async (_n, m, p, ok) => {
    expect(isBridgeIdentityPair(m, p)).toBe(ok);
    // Parity with the JS contract used by CLI/broker/worker.
    const { validIdentityPair } = (await import(
      new URL('../../../../../mcf-browser-bridge/extension/agent-contract.js', import.meta.url).href
    )) as { validIdentityPair(m: unknown, p: unknown): boolean };
    expect(validIdentityPair(m, p)).toBe(ok);
  });

  it.each([
    ['legacy', legacy[0], legacy[1]],
    ['uuid', uuids[0], uuids[1]],
  ])('%s context mints and verifies a receipt bound to request.context', async (_n, m, p) => {
    const evidence = new EvidenceValidator(),
      r = request(m, p),
      run = await runner();
    const receipt = await adapterWith(run, evidence).execute(r);
    expect(run.run).toHaveBeenCalledWith(
      '/tmp/mcf-fixture-test',
      expect.objectContaining({ missionId: m, phaseId: p, missionVersion: 3 }),
    );
    expect(receipt.metadata).toMatchObject({ missionId: m, phaseId: p, missionVersion: 3 });
    expect(() =>
      evidence.verifyForSkill(receipt, r.tool, r.skill, r.inputs, {
        agentId: r.agentId,
        executionContext: r.context,
      }),
    ).not.toThrow();
  });

  it.each(matrix.filter((row) => !row[3]).map((row) => [row[0], row[1], row[2]] as const))(
    'adapter rejects %s before running',
    async (_n, m, p) => {
      const run = await runner();
      await expect(
        adapterWith(run).execute(request(m as string, p as string)),
      ).rejects.toMatchObject({ code: 'INVALID_CONTEXT' });
      expect(run.run).not.toHaveBeenCalled();
    },
  );

  it('adapter denies an envelope whose identity diverges from request.context (uuid vs legacy swap, other uuid)', async () => {
    for (const swap of [
      { missionId: legacy[0], phaseId: legacy[1] },
      { missionId: randomUUID(), phaseId: uuids[1] },
      { phaseId: randomUUID() },
    ]) {
      const run = await runner((v) => ({ ...v, canonical: { ...v.canonical, ...swap } }));
      await expect(adapterWith(run).execute(request(uuids[0], uuids[1]))).rejects.toMatchObject({
        code: 'INVALID_RESPONSE',
      });
    }
  });

  it('EvidenceValidator rejects a validly signed receipt whose identity differs from the trusted executionContext', async () => {
    const evidence = new EvidenceValidator(),
      r = request(uuids[0], uuids[1]);
    const receipt = await adapterWith(await runner(), evidence).execute(r);
    const trusted = (ctx: ExternalActionRequest['context']) => () =>
      evidence.verifyForSkill(receipt, r.tool, r.skill, r.inputs, {
        agentId: r.agentId,
        executionContext: ctx,
      });
    expect(trusted(r.context)).not.toThrow();
    expect(trusted({ ...r.context!, missionId: randomUUID() })).toThrow();
    expect(trusted({ ...r.context!, phaseId: randomUUID() })).toThrow();
    expect(trusted({ ...r.context!, expectedMissionVersion: 4 })).toThrow();
    expect(trusted({ ...r.context!, missionId: legacy[0] })).toThrow(); // mixed pair
    const forged = evidence.createTrustedReceipt({
      ...receipt,
      metadata: { ...receipt.metadata, missionId: legacy[0] },
    });
    expect(() =>
      evidence.verifyForSkill(forged, r.tool, r.skill, r.inputs, {
        agentId: r.agentId,
        executionContext: r.context,
      }),
    ).toThrow();
  });
});
