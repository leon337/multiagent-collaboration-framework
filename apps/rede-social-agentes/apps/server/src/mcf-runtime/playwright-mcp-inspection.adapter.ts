import { readFile, access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import type { McfToolReceipt } from '@rsa/contracts';

import type { EvidenceValidator } from './evidence-validator.js';
import type { ExternalActionAdapter, ExternalActionRequest } from './external-action.contracts.js';
import { canonicalizeProvider, canonicalizeToolValue } from './permission-engine.js';

export const PLAYWRIGHT_MCP_INSPECTION_SKILL = 'MCF-INSPECT-PLAYWRIGHT-MCP';
export const PLAYWRIGHT_MCP_INSPECTION_PROVIDER = 'playwright-mcp';
export const PLAYWRIGHT_MCP_INSPECTION_OPERATION = 'inspect-bridge';
export const PLAYWRIGHT_MCP_INSPECTION_RESOURCE = 'local-staging';

export interface PlaywrightMcpStagingInspection {
  packageDetected: boolean;
  packageVersion: string | null;
}

export type PlaywrightMcpStagingInspector = () => Promise<PlaywrightMcpStagingInspection>;

/**
 * Inspect only the local npm staging manifest/CLI.
 * NEVER start a browser, attach to CDP, accept a URL, or use the Cockpit token.
 */
export const inspectPlaywrightMcpStaging: PlaywrightMcpStagingInspector = async () => {
  const base = process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR
    || join(homedir(), '.local', 'share', 'mcf-agent-bridge', 'playwright-staging');
  const pkg = join(base, 'node_modules', '@playwright', 'mcp');
  try {
    const [raw] = await Promise.all([readFile(join(pkg, 'package.json'), 'utf8'), access(join(pkg, 'cli.js'))]);
    const data: unknown = JSON.parse(raw);
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const manifest = data as Record<string, unknown>;
      if (manifest.name === '@playwright/mcp' && typeof manifest.version === 'string'
        && /^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/u.test(manifest.version)) {
        return { packageDetected: true, packageVersion: manifest.version };
      }
    }
  } catch {
    // Missing, unreadable or malformed staging manifests are unverified.
  }
  return { packageDetected: false, packageVersion: null };
};

/**
 * Canonical ExternalActionDispatcher adapter: one exact READ_ONLY operation.
 * Navigation is intentionally absent, regardless of optional input flags.
 */
export class PlaywrightMcpInspectionAdapter implements ExternalActionAdapter {
  readonly adapterId = 'playwright-mcp-inspection-read-v1';

  constructor(
    private readonly evidence: EvidenceValidator,
    private readonly inspector: PlaywrightMcpStagingInspector = inspectPlaywrightMcpStaging,
  ) {}

  supports(request: ExternalActionRequest): boolean {
    return request.skill.skillId === PLAYWRIGHT_MCP_INSPECTION_SKILL
      && canonicalizeProvider(request.tool.provider) === PLAYWRIGHT_MCP_INSPECTION_PROVIDER
      && canonicalizeToolValue(request.tool.operation) === PLAYWRIGHT_MCP_INSPECTION_OPERATION
      && canonicalizeToolValue(request.tool.resource) === PLAYWRIGHT_MCP_INSPECTION_RESOURCE;
  }

  async execute(request: ExternalActionRequest): Promise<McfToolReceipt> {
    if (!this.supports(request)) {
      throw new Error('playwright_mcp_inspection_scope_mismatch');
    }

    const state = await this.inspector();
    return this.evidence.createTrustedReceipt({
      provider: PLAYWRIGHT_MCP_INSPECTION_PROVIDER,
      operation: PLAYWRIGHT_MCP_INSPECTION_OPERATION,
      resource: PLAYWRIGHT_MCP_INSPECTION_RESOURCE,
      externalId: null,
      commitSha: null,
      status: 'SUCCEEDED',
      observedAt: new Date().toISOString(),
      metadata: {
        schema: 'mcf-playwright-mcp-staging-inspection/v1',
        packageName: '@playwright/mcp',
        packageDetected: state.packageDetected,
        packageVersion: state.packageDetected ? state.packageVersion : null,
        inspectionMode: 'MANIFEST_ONLY',
        browserStarted: false,
        cockpitAttached: false,
        executionEnabled: false,
        mutationEnabled: false,
        effects: 'none',
      },
    });
  }
}
