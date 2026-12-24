import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { loadRuntimeConfig } from '../config.js';
import type { DatabaseService } from '../database.service.js';
import type { EvidenceValidator } from './evidence-validator.js';
import type { McfRuntimeRepository, McfMissionRecord } from './mcf-runtime.repository.js';
import type { PermissionEngine } from './permission-engine.js';
import type { SkillRegistryLoader } from './skill-registry.loader.js';
import type { CockpitMcpTransport } from './cockpit-mcp.transport.js';

export interface BrowserIdentity {
  accountId: string;
  sessionId: string;
}
export interface BrowserAction {
  grantToken: string;
  actionId: string;
  toolName: string;
  arguments: Record<string, unknown>;
}
interface Grant {
  id: string;
  accountId: string;
  sessionId: string;
  missionId: string;
  instanceId: string;
  origins: string[];
  expiresAt: number;
}
const tools = new Set([
  'cockpit_health',
  'cockpit_state',
  'cockpit_text',
  'cockpit_interactive',
  'cockpit_accessibility',
  'cockpit_navigate',
  'cockpit_click',
  'cockpit_find_click',
  'cockpit_type',
  'cockpit_action',
  'cockpit_capture',
]);
const mutations = new Set([
  'cockpit_navigate',
  'cockpit_click',
  'cockpit_find_click',
  'cockpit_type',
  'cockpit_action',
  'cockpit_capture',
]);
const credentials = /password|senha|otp|2fa|token|secret|credit.?card|cart[aã]o|cvv|pin|captcha/iu;
const highRisk =
  /excluir|apagar|deletar|delete|comprar|pagar|purchase|transferir|publicar|publish|merge|deploy/iu;
const hash = (value: string): string => createHash('sha256').update(value).digest('hex');

function normalizedOrigin(value: string): string {
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    )
  ) {
    throw new Error('invalid authorized origin');
  }
  return url.origin;
}

function validateAction(
  name: string,
  input: Record<string, unknown>,
  origins: string[],
): Record<string, unknown> {
  if (!tools.has(name) || !input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('unsupported MCP tool');
  }
  const args: Record<string, unknown> = name === 'cockpit_health' ? {} : { pane: 'workspace' };
  const read = (key: string, limit: number): string => {
    const value = input[key];
    if (typeof value !== 'string' || !value.trim() || value.length > limit) {
      throw new Error('invalid action argument');
    }
    return value;
  };
  let keys = ['pane'];
  if (name === 'cockpit_navigate') {
    const url = new URL(read('url', 2048));
    if (!origins.includes(url.origin) || url.username || url.password) {
      throw new Error('navigation origin not in mission scope');
    }
    args.url = url.href;
    keys = ['pane', 'url'];
  } else if (name === 'cockpit_click') {
    const selector = read('selector', 1000);
    if (credentials.test(selector) || highRisk.test(selector))
      throw new Error('sensitive click requires a gate');
    args.selector = selector;
    keys = ['pane', 'selector'];
  } else if (name === 'cockpit_find_click') {
    const text = read('text', 240);
    if (credentials.test(text) || highRisk.test(text))
      throw new Error('sensitive click requires a gate');
    args.text = text;
    keys = ['pane', 'text'];
  } else if (name === 'cockpit_type') {
    const selector = read('selector', 1000);
    if (credentials.test(selector)) throw new Error('credentials require a gate');
    args.selector = selector;
    args.text = read('text', 16000);
    keys = ['pane', 'selector', 'text'];
  } else if (name === 'cockpit_action') {
    const action = read('action', 20);
    if (!['back', 'forward', 'reload', 'stop'].includes(action))
      throw new Error('invalid navigation action');
    args.action = action;
    keys = ['pane', 'action'];
  }
  if (
    Object.keys(input).some(
      (k) => !keys.includes(k) || (k === 'pane' && input.pane !== 'workspace'),
    )
  ) {
    throw new Error('unexpected browser action arguments');
  }
  return args;
}

export class BrowserMissionAuthorizationService {
  private readonly grants = new Map<string, Grant>();

  constructor(
    private readonly repository: McfRuntimeRepository,
    private readonly db: DatabaseService,
    private readonly permission: PermissionEngine,
    private readonly registry: SkillRegistryLoader,
    private readonly evidence: EvidenceValidator,
    private readonly transport: CockpitMcpTransport,
    private readonly reserved: string | undefined = loadRuntimeConfig()
      .RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID,
  ) {}

  private async mission(id: string): Promise<McfMissionRecord> {
    const mission = await this.repository.findMission(id);
    if (!mission || !['PLANNED', 'EXECUTING'].includes(mission.state)) {
      throw new Error('mission not found or closed');
    }
    return mission;
  }

  private async event(
    mission: McfMissionRecord,
    kind: string,
    key: string,
    payload: Record<string, unknown>,
  ) {
    const sql =
      'insert into "mcf_events" ("id","mission_id","phase_id","agent_id","event_type","payload","idempotency_key","occurred_at") values ($1,$2,$3,$4,$5,$6::jsonb,$7,now()) on conflict ("idempotency_key") do nothing returning "id"';
    const result = await this.db.query<{ id: string }>(sql, [
      randomUUID(),
      mission.id,
      mission.currentPhaseId,
      'Mestre',
      kind,
      JSON.stringify(payload),
      key,
    ]);
    return result.rows.length === 1;
  }

  async issue(
    identity: BrowserIdentity,
    input: {
      missionId: string;
      instanceId: string;
      allowedOrigins: string[];
      durationMinutes?: number | undefined;
    },
  ) {
    if (
      !this.reserved ||
      identity.accountId !== this.reserved ||
      !identity.sessionId ||
      !process.env.MCF_COCKPIT_MCP_SCRIPT
    ) {
      throw new Error('reserved LEANDRO session and MCP script are required');
    }
    if (
      !/^[a-z0-9][a-z0-9-]{0,47}$/u.test(input.instanceId) ||
      !Array.isArray(input.allowedOrigins) ||
      input.allowedOrigins.length < 1 ||
      input.allowedOrigins.length > 12
    )
      throw new Error('invalid mission site/instance scope');
    const duration = input.durationMinutes ?? 120;
    if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
      throw new Error('invalid mission grant lifetime');
    }
    const mission = await this.mission(input.missionId);
    const origins = [...new Set(input.allowedOrigins.map(normalizedOrigin))];
    const grant: Grant = {
      id: randomUUID(),
      accountId: identity.accountId,
      sessionId: identity.sessionId,
      missionId: mission.id,
      instanceId: input.instanceId,
      origins,
      expiresAt: Date.now() + duration * 60000,
    };
    const token = randomBytes(32).toString('base64url');
    if (
      !(await this.event(mission, 'PERMISSION_GRANTED', 'browser-grant:' + grant.id, {
        kind: 'MISSION_BROWSER_SCOPED_GRANT',
        grantId: grant.id,
        instanceId: grant.instanceId,
        allowedOrigins: grant.origins,
        expiresAt: new Date(grant.expiresAt).toISOString(),
        decidedBy: 'LEANDRO',
        tokenPersisted: false,
      }))
    )
      throw new Error('authorization could not be persisted');
    this.grants.set(hash(token), grant);
    return {
      grantToken: token,
      grantId: grant.id,
      expiresAt: new Date(grant.expiresAt).toISOString(),
    };
  }

  async revoke(identity: BrowserIdentity, token: string): Promise<void> {
    const key = hash(token);
    const grant = this.grants.get(key);
    if (
      !grant ||
      identity.accountId !== grant.accountId ||
      identity.sessionId !== grant.sessionId
    ) {
      throw new Error('grant not owned by this session');
    }
    this.grants.delete(key);
    const mission = await this.repository.findMission(grant.missionId);
    if (mission)
      await this.event(mission, 'PERMISSION_DENIED', 'browser-revoke:' + grant.id, {
        kind: 'BROWSER_MISSION_GRANT_REVOKED',
        grantId: grant.id,
      });
  }

  async executeDelegated(input: BrowserAction) {
    const grant = this.grants.get(hash(input.grantToken));
    if (!grant) throw new Error('mission grant missing or revoked');
    return this.execute({ accountId: grant.accountId, sessionId: grant.sessionId }, input);
  }

  async execute(identity: BrowserIdentity, input: BrowserAction) {
    const grant = this.grants.get(hash(input.grantToken));
    if (
      !grant ||
      grant.accountId !== identity.accountId ||
      grant.sessionId !== identity.sessionId ||
      grant.expiresAt <= Date.now()
    ) {
      throw new Error('mission grant missing, expired or bound to another session');
    }
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
        input.actionId,
      )
    ) {
      throw new Error('actionId must be a unique UUID');
    }
    const mission = await this.mission(grant.missionId);
    const args = validateAction(input.toolName, input.arguments, grant.origins);
    const skill = await this.registry.load('MCF-OPERATE-DUAL-BROWSER');
    this.permission.assertAllowed(
      skill,
      'Mestre',
      {
        provider: 'internal',
        operation: 'operate-dual-browser',
        resource: 'mcf-dual-browser-cockpit',
      },
      {
        authorizedScope: true,
        interaction_goal: mission.contract.objective,
        target_surface: grant.instanceId,
      },
    );
    const mutating = mutations.has(input.toolName);
    if (mutating && input.toolName !== 'cockpit_navigate') {
      const before = await this.transport.call(grant.instanceId, 'cockpit_state', {
        pane: 'workspace',
      });
      const url = (before.state as Record<string, unknown> | undefined)?.url;
      if (typeof url !== 'string' || !grant.origins.includes(new URL(url).origin)) {
        throw new Error('browser currently outside mission scope');
      }
    }
    const key = 'browser-action:' + grant.id + ':' + input.actionId;
    if (
      !(await this.event(mission, 'EXTERNAL_ACTION_ALLOWED', key + ':start', {
        grantId: grant.id,
        actionId: input.actionId,
        tool: input.toolName,
        payloadHash: hash(JSON.stringify(args)),
        mutating,
      }))
    )
      throw new Error('action already reserved: inspect prior outcome, do not replay');

    try {
      const result = await this.transport.call(grant.instanceId, input.toolName, args);
      if (mutating) {
        const after = await this.transport.call(grant.instanceId, 'cockpit_state', {
          pane: 'workspace',
        });
        const url = (after.state as Record<string, unknown> | undefined)?.url;
        if (typeof url !== 'string' || !grant.origins.includes(new URL(url).origin)) {
          throw new Error('browser left authorized origin: effect UNKNOWN');
        }
      }
      const receipt = this.evidence.createTrustedReceipt({
        provider: 'mcf-cockpit-mcp',
        operation: input.toolName,
        resource: 'mcf-dual-browser-cockpit',
        externalId: input.actionId,
        commitSha: null,
        status: 'SUCCEEDED',
        observedAt: new Date().toISOString(),
        metadata: {
          grantId: grant.id,
          missionId: mission.id,
          actionId: input.actionId,
          instanceId: grant.instanceId,
          toolName: input.toolName,
          argsHash: hash(JSON.stringify(args)),
          resultHash: hash(JSON.stringify(result)),
          privacy: 'PRIVATE_ONLY',
        },
      });
      if (
        !(await this.event(mission, 'EXTERNAL_ACTION_EXECUTED', key + ':complete', {
          grantId: grant.id,
          actionId: input.actionId,
          receiptId: receipt.receiptId,
          signature: receipt.signature,
          confirmed: true,
        }))
      )
        throw new Error('outcome persistence failure');
      return { result, receipt, grantId: grant.id };
    } catch {
      try {
        await this.event(mission, 'EXTERNAL_ACTION_FAILED', key + ':unknown', {
          grantId: grant.id,
          actionId: input.actionId,
          effect: 'UNKNOWN',
          retryWithoutReconciliation: false,
        });
      } catch {
        /* durable pre-action event remains */
      }
      throw new Error('browser action outcome UNKNOWN: reconcile before retry');
    }
  }
}
