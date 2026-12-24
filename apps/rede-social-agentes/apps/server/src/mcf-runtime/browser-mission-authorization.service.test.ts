import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { BrowserMissionController } from './browser-mission.controller.js';
import { McfRuntimeTokenGuard } from './runtime-token.guard.js';
import { SessionAuthGuard } from '../identity/session-auth.guard.js';

import type { DatabaseService } from '../database.service.js';
import type { EvidenceValidator } from './evidence-validator.js';
import type { McfRuntimeRepository } from './mcf-runtime.repository.js';
import { PermissionEngine } from './permission-engine.js';
import type { SkillRegistryLoader } from './skill-registry.loader.js';
import type { CockpitMcpTransport } from './cockpit-mcp.transport.js';
import { BrowserMissionAuthorizationService } from './browser-mission-authorization.service.js';

const leandro = {
  accountId: '11111111-1111-4111-8111-111111111111',
  sessionId: 'session-verified',
};
const mission = {
  id: 'MISSION-TEST-1',
  state: 'EXECUTING',
  currentPhaseId: 'PHASE-A',
  contract: { objective: 'Navigate authorized documentation and collect findings.' },
};

const grantRequest = {
  missionId: mission.id,
  instanceId: 'notebook-team2',
  allowedOrigins: ['https://example.com'],
};

function fixture() {
  const events: Array<{ kind: string; key: string; payload: Record<string, unknown> }> = [];
  const keys = new Set<string>();
  const database = {
    query: vi.fn(async (_sql: string, args: unknown[]) => {
      const key = args[6] as string;
      if (keys.has(key)) return { rows: [] };
      keys.add(key);
      const payload = JSON.parse(args[5] as string) as Record<string, unknown>;
      events.push({ kind: args[4] as string, key, payload });
      return { rows: [{ id: args[0] }] };
    }),
  };
  const repository = {
    findMission: vi.fn(async (id: string) => (id === mission.id ? mission : null)),
  };
  const skill = {
    skillId: 'MCF-OPERATE-DUAL-BROWSER',
    version: '1.0.0',
    ownerAgents: ['Mestre'],
    permissionProfile: 'SCOPED_WRITE',
    allowedTools: ['Remote_Desktop_Commander', 'MCF_Dual_Browser_Cockpit'],
    forbiddenTools: ['credential_capture', 'secret_exposure'],
  };
  const skills = { load: vi.fn(async () => skill) };
  const evidence = {
    createTrustedReceipt: vi.fn((data: Record<string, unknown>) => ({
      ...data,
      signature: 'test-signature',
      receiptId: 'receipt-test',
    })),
  };
  const transport = {
    call: vi.fn(async (_instance: string, name: string, args: Record<string, unknown>) => {
      if (name === 'cockpit_state')
        return { ok: true, state: { url: 'https://example.com/docs', pane: 'workspace' } };
      return { ok: true, name, args };
    }),
  };
  const service = new BrowserMissionAuthorizationService(
    repository as unknown as McfRuntimeRepository,
    database as unknown as DatabaseService,
    new PermissionEngine(),
    skills as unknown as SkillRegistryLoader,
    evidence as unknown as EvidenceValidator,
    transport as CockpitMcpTransport,
    leandro.accountId,
  );
  return { service, events, database, repository, transport };
}

beforeEach(() => {
  vi.stubEnv('MCF_COCKPIT_MCP_SCRIPT', '/tmp/known-mcp-script.mjs');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('browser-mission one-time authorization (runtime)', () => {
  it('refuses a forged account, invalid mission, non-HTTPS remote origin and wide grants', async () => {
    const f = fixture();
    await expect(f.service.issue({ ...leandro, accountId: 'fake' }, grantRequest)).rejects.toThrow(
      /LEANDRO/,
    );
    await expect(
      f.service.issue(leandro, { ...grantRequest, missionId: 'unknown' }),
    ).rejects.toThrow(/mission/);
    await expect(
      f.service.issue(leandro, { ...grantRequest, allowedOrigins: ['http://example.com'] }),
    ).rejects.toThrow(/origin/);
    await expect(
      f.service.issue(leandro, { ...grantRequest, durationMinutes: 9999 }),
    ).rejects.toThrow(/lifetime/);
    expect(f.events).toHaveLength(0);
  });

  it('one human grant authorizes multiple safe steps without requesting a second human approval', async () => {
    const f = fixture();
    const grant = await f.service.issue(leandro, grantRequest);
    expect(grant.grantToken.length).toBeGreaterThan(40);
    const action1 = '11111111-1111-4111-8111-111111111111';
    const action2 = '22222222-2222-4222-8222-222222222222';
    const nav = await f.service.execute(leandro, {
      grantToken: grant.grantToken,
      actionId: action1,
      toolName: 'cockpit_navigate',
      arguments: { url: 'https://example.com/docs' },
    });
    expect(nav.receipt.signature).toBe('test-signature');
    const click = await f.service.execute(leandro, {
      grantToken: grant.grantToken,
      actionId: action2,
      toolName: 'cockpit_find_click',
      arguments: { text: 'Documentation' },
    });
    expect(click.result.ok).toBe(true);
    const delegated = await f.service.executeDelegated({
      grantToken: grant.grantToken,
      actionId: '99999999-9999-4999-8999-999999999999',
      toolName: 'cockpit_state',
      arguments: {},
    });
    expect(delegated.result.ok).toBe(true);
    expect(f.events.filter((event) => event.kind === 'PERMISSION_GRANTED')).toHaveLength(1);
    expect(f.events.filter((event) => event.kind === 'EXTERNAL_ACTION_EXECUTED')).toHaveLength(3);
    expect(f.events.some((event) => JSON.stringify(event.payload).includes(grant.grantToken))).toBe(
      false,
    );
    await expect(
      f.service.execute(leandro, {
        grantToken: grant.grantToken,
        actionId: action2,
        toolName: 'cockpit_find_click',
        arguments: { text: 'Documentation' },
      }),
    ).rejects.toThrow(/already reserved/);
    expect(
      f.transport.call.mock.calls.filter((call) => call[1] === 'cockpit_find_click'),
    ).toHaveLength(1);
  });

  it('blocks sensitive actions and cross-origin navigation before hitting the adapter', async () => {
    const f = fixture();
    const grant = await f.service.issue(leandro, grantRequest);
    await expect(
      f.service.execute(leandro, {
        grantToken: grant.grantToken,
        actionId: '33333333-3333-4333-8333-333333333333',
        toolName: 'cockpit_find_click',
        arguments: { text: 'Pagar agora' },
      }),
    ).rejects.toThrow(/sensitive/);
    await expect(
      f.service.execute(leandro, {
        grantToken: grant.grantToken,
        actionId: '44444444-4444-4444-8444-444444444444',
        toolName: 'cockpit_navigate',
        arguments: { url: 'https://attacker.example/' },
      }),
    ).rejects.toThrow(/scope/);
    await expect(
      f.service.execute(leandro, {
        grantToken: grant.grantToken,
        actionId: '55555555-5555-4555-8555-555555555555',
        toolName: 'cockpit_type',
        arguments: { selector: 'input[type=password]', text: 'secret' },
      }),
    ).rejects.toThrow(/credentials/);
    expect(f.transport.call).not.toHaveBeenCalled();
  });

  it('binds authorization to the same logged-in session; revocation works', async () => {
    const f = fixture();
    const grant = await f.service.issue(leandro, grantRequest);
    await expect(
      f.service.execute(
        { ...leandro, sessionId: 'other-session' },
        {
          grantToken: grant.grantToken,
          actionId: '66666666-6666-4666-8666-666666666666',
          toolName: 'cockpit_state',
          arguments: {},
        },
      ),
    ).rejects.toThrow(/another session/);
    await f.service.revoke(leandro, grant.grantToken);
    await expect(
      f.service.execute(leandro, {
        grantToken: grant.grantToken,
        actionId: '77777777-7777-4777-8777-777777777777',
        toolName: 'cockpit_state',
        arguments: {},
      }),
    ).rejects.toThrow(/missing/);
  });

  it('marks uncertain outcomes UNKNOWN and forbids blind replay', async () => {
    const f = fixture();
    const grant = await f.service.issue(leandro, grantRequest);
    f.transport.call.mockRejectedValueOnce(new Error('network timeout'));
    const action = {
      grantToken: grant.grantToken,
      actionId: '88888888-8888-4888-8888-888888888888',
      toolName: 'cockpit_navigate',
      arguments: { url: 'https://example.com/docs' },
    };
    await expect(f.service.execute(leandro, action)).rejects.toThrow(/UNKNOWN/);
    expect(f.events.some((event) => event.payload.effect === 'UNKNOWN')).toBe(true);
    await expect(f.service.execute(leandro, action)).rejects.toThrow(/already reserved/);
  });
});

describe('HTTP authentication boundaries for browser mission', () => {
  it('requires LEANDRO session only for issuing/revoking and runtime token for delegated actions', () => {
    const guards = (name: 'authorize' | 'execute' | 'revoke') =>
      Reflect.getMetadata(GUARDS_METADATA, BrowserMissionController.prototype[name]) as unknown[];
    expect(guards('authorize')).toContain(SessionAuthGuard);
    expect(guards('revoke')).toContain(SessionAuthGuard);
    expect(guards('execute')).toContain(McfRuntimeTokenGuard);
    expect(guards('execute')).not.toContain(SessionAuthGuard);
  });
});
