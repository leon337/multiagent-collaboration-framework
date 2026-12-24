import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { McfSkillDefinition } from '@rsa/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdapterRegistry } from './adapter-registry.js';
import { EvidenceValidator } from './evidence-validator.js';
import { ExternalActionDispatcher } from './external-action-dispatcher.js';
import type { ExternalActionLedger } from './external-action-ledger.js';
import type { ExternalActionRequest } from './external-action.contracts.js';
import { PermissionEngine } from './permission-engine.js';
import {
  inspectPlaywrightMcpStaging,
  PlaywrightMcpInspectionAdapter,
} from './playwright-mcp-inspection.adapter.js';

const skill: McfSkillDefinition = {
  skillId: 'MCF-INSPECT-PLAYWRIGHT-MCP',
  name: 'Inspect Playwright MCP staging',
  version: '0.1.0',
  purpose: 'Read-only staging inspection',
  ownerAgents: ['Mestre'],
  requiredInputs: [],
  allowedTools: ['playwright-mcp'],
  forbiddenTools: ['browser-navigate', 'browser-click'],
  permissionProfile: 'READ_ONLY',
  executionSteps: ['inspect-staging'],
  requiredEvidence: ['packageDetected', 'packageVersion', 'executionEnabled'],
  acceptanceCriteria: ['no_browser_spawn'],
  failureModes: ['package_missing'],
  fallback: 'Fail closed',
  handoffTo: 'Mestre',
};
const request: ExternalActionRequest = {
  skill, agentId: 'Mestre', inputs: {},
  tool: { provider: 'playwright-mcp', operation: 'inspect-bridge', resource: 'local-staging' },
};

beforeEach(() => {
  process.env.DATABASE_URL = 'postgresql://rsa:rsa@127.0.0.1:5432/rsa';
  process.env.MCF_RECEIPT_SECRET = 'test-only-mcf-receipt-secret-0000000001';
});

describe('Governed Playwright MCP staging inspection', () => {
  it('routes through canonical permission, dispatcher, ledger and signed evidence', async () => {
    const permission = new PermissionEngine();
    expect(() => permission.assertAllowed(skill, 'Mestre', request.tool, {})).not.toThrow();
    const evidence = new EvidenceValidator();
    const inspector = vi.fn(async () => ({ packageDetected: true, packageVersion: '0.0.84' }));
    const adapter = new PlaywrightMcpInspectionAdapter(evidence, inspector);
    const ledger = {
      reserve: vi.fn().mockResolvedValue('attempt-staging-1'),
      recordExecuted: vi.fn().mockResolvedValue(undefined),
      recordFailed: vi.fn().mockResolvedValue(undefined),
      recordUnknown: vi.fn().mockResolvedValue(undefined),
    };
    const dispatcher = new ExternalActionDispatcher(
      new AdapterRegistry([adapter]),
      ledger as unknown as ExternalActionLedger,
    );
    const outcome = await dispatcher.dispatch(request);
    expect(outcome.status).toBe('EXECUTED');
    if (outcome.status !== 'EXECUTED') throw new Error('inspection_not_executed');
    expect(ledger.reserve).toHaveBeenCalledTimes(1);
    expect(ledger.recordExecuted).toHaveBeenCalledWith('attempt-staging-1', outcome.receipt);
    expect(inspector).toHaveBeenCalledTimes(1);
    evidence.verifyForSkill(outcome.receipt, request.tool, skill, {});
    expect(outcome.receipt.metadata).toMatchObject({
      packageDetected: true, packageVersion: '0.0.84',
      inspectionMode: 'MANIFEST_ONLY', browserStarted: false,
      cockpitAttached: false, executionEnabled: false, mutationEnabled: false,
      effects: 'none',
    });
    expect(outcome.receipt.signature).toMatch(/^[0-9a-f]{64}$/u);
  });

  it('rejects arbitrary navigation, forged provider and non-read-only skill profile', async () => {
    const permission = new PermissionEngine();
    for (const operation of ['browser-navigate', 'browser-click', 'browser-type']) {
      expect(() => permission.assertAllowed(skill, 'Mestre',
        { ...request.tool, operation }, {})).toThrow();
    }
    expect(() => permission.assertAllowed(skill, 'Mestre',
      { ...request.tool, provider: 'internal' }, {})).toThrow();
    expect(() => permission.assertAllowed(
      { ...skill, permissionProfile: 'SCOPED_WRITE' }, 'Mestre', request.tool,
      { authorizedScope: true, humanGateApproved: true },
    )).toThrow();

    const adapter = new PlaywrightMcpInspectionAdapter(new EvidenceValidator());
    expect(adapter.supports({ ...request, tool: { ...request.tool, operation: 'browser-navigate' } })).toBe(false);
    await expect(adapter.execute({ ...request, tool: { ...request.tool, operation: 'browser-navigate' } }))
      .rejects.toThrow('scope_mismatch');
  });

  it('rejects tampered receipt even if signed by the validator', async () => {
    const evidence = new EvidenceValidator();
    const receipt = await new PlaywrightMcpInspectionAdapter(
      evidence, async () => ({ packageDetected: false, packageVersion: null }),
    ).execute(request);
    evidence.verifyForSkill(receipt, request.tool, skill);
    const forged = evidence.sign({
      ...receipt,
      metadata: { ...receipt.metadata, executionEnabled: true },
    });
    expect(() => evidence.verifyForSkill(forged, request.tool, skill)).toThrow();
  });

  it('detects and validates staging manifest without starting any browser', async () => {
    const tmp = await mkdtemp(join(tmpdir(), 'mcf-playwright-inspection-'));
    const original = process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR;
    try {
      process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR = tmp;
      expect((await inspectPlaywrightMcpStaging()).packageDetected).toBe(false);
      const pkg = join(tmp, 'node_modules', '@playwright', 'mcp');
      await mkdir(pkg, { recursive: true });
      await writeFile(join(pkg, 'cli.js'), '// fixture');
      await writeFile(join(pkg, 'package.json'), JSON.stringify({ name: '@playwright/mcp', version: '0.0.84' }));
      expect(await inspectPlaywrightMcpStaging()).toEqual({ packageDetected: true, packageVersion: '0.0.84' });
      await writeFile(join(pkg, 'package.json'), 'bad-json');
      expect((await inspectPlaywrightMcpStaging()).packageDetected).toBe(false);
    } finally {
      if (original === undefined) delete process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR;
      else process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR = original;
      await rm(tmp, { recursive: true, force: true });
    }
  });
});
