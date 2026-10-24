import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { realpathSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { DatabaseRow, DatabaseTransaction } from '@rsa/database';
import type { DatabaseService } from '../database.service.js';
import {
  RelayError,
  relayConfigSchema,
  relayCommandSchema,
  relayRoles,
  type RelayConfig,
  type RelayRole,
  type RelayCommand,
} from './chat-agent-relay.contracts.js';

interface RunRow extends DatabaseRow {
  id: string;
  control_state: string;
  config_digest: string;
}
interface MissionRow extends DatabaseRow {
  state: string;
  version: number;
  contract: { selectedAgents?: string[] };
}
interface TaskRow extends DatabaseRow {
  id: string;
  run_id: string;
  phase_id: string;
  recipient: string;
  mission_version: number;
  version: number;
  state: string;
  spec: Record<string, unknown>;
  spec_digest: string;
  dependencies: string[];
  lease_hash: string | null;
  lease_expires_at: Date | null;
  hard_deadline: Date | null;
  result: unknown;
  result_digest: string | null;
  progress: string | null;
}
function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + stable((value as Record<string, unknown>)[k]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
function equal(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
}
function publicTask(t: TaskRow): Record<string, unknown> {
  return {
    id: t.id,
    phaseId: t.phase_id,
    recipient: t.recipient,
    version: t.version,
    state: t.state,
    expectedMissionVersion: t.mission_version,
    ...t.spec,
    dependencies: t.dependencies,
    leaseExpiresAt: t.lease_expires_at?.toISOString() ?? null,
    result: t.result,
    resultDigest: t.result_digest,
    progress: t.progress,
    untrustedSubmission: true,
    phaseBinding: 'RESERVED_NOT_EXECUTED',
  };
}
export class ChatAgentRelayService {
  private readonly config: RelayConfig | null;
  constructor(
    private readonly database: DatabaseService,
    config: RelayConfig | null,
  ) {
    if (config === null) {
      this.config = null;
      return;
    }
    const parsed = relayConfigSchema.safeParse(config);
    if (!parsed.success) throw new RelayError(503, 'RELAY_CONFIGURATION_INVALID');
    this.config = parsed.data;
    for (const root of Object.values(this.config.workspaceRoots)) {
      if (!isAbsolute(root) || realpathSync(root) !== root || !statSync(root).isDirectory())
        throw new RelayError(503, 'RELAY_WORKSPACE_INVALID');
    }
  }
  private ready(): RelayConfig {
    const c = this.config;
    if (process.env.MCF_CHAT_RELAY_ENABLED !== 'true' || process.env.NODE_ENV !== 'test' || !c)
      throw new RelayError(503, 'RELAY_DISABLED');
    const ttl = Date.parse(c.expiresAt) - Date.now();
    if (ttl <= 0 || ttl > 86400000) throw new RelayError(503, 'RELAY_SESSION_EXPIRED');
    return c;
  }
  authorize(token: string): RelayRole {
    const c = this.ready();
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
      throw new RelayError(401, 'RELAY_UNAUTHORIZED');
    let role: RelayRole | null = null;
    for (const r of relayRoles) if (equal(c.credentials[r], token)) role = r;
    if (!role) throw new RelayError(401, 'RELAY_UNAUTHORIZED');
    return role;
  }
  private async mission(tx: DatabaseTransaction, c: RelayConfig): Promise<MissionRow> {
    const q = await tx.query<MissionRow>(
      'select state,version,contract from mcf_missions where id=$1 for share',
      [c.missionId],
    );
    const m = q.rows[0];
    if (!m) throw new RelayError(404, 'RELAY_MISSION_NOT_FOUND');
    if (['CANCELLED', 'COMPLETED'].includes(m.state))
      throw new RelayError(409, 'RELAY_MISSION_TERMINAL');
    if (!Object.values(c.roleAgents).every((a) => m.contract.selectedAgents?.includes(a)))
      throw new RelayError(403, 'RELAY_AGENT_OUTSIDE_MISSION');
    return m;
  }
  private async run(tx: DatabaseTransaction, c: RelayConfig): Promise<RunRow> {
    const digest = hash(stable(c));
    await tx.query(
      'insert into mcf_chat_relay_runs(id,mission_id,config_digest) values($1,$2,$3) on conflict(id) do nothing',
      [c.runId, c.missionId, digest],
    );
    const q = await tx.query<RunRow>(
      'select id,control_state,config_digest from mcf_chat_relay_runs where id=$1 and mission_id=$2 for update',
      [c.runId, c.missionId],
    );
    const run = q.rows[0];
    if (!run || run.config_digest !== digest)
      throw new RelayError(409, 'RELAY_SESSION_BINDING_CHANGED');
    return run;
  }
  async initialize(): Promise<void> {
    const c = this.ready();
    await this.database.transaction(async (tx) => {
      await this.mission(tx, c);
      await this.run(tx, c);
    });
  }
  private async audit(
    tx: DatabaseTransaction,
    c: RelayConfig,
    role: RelayRole,
    op: string,
    id: string | null,
    metadata: unknown = {},
  ): Promise<void> {
    await tx.query(
      'insert into mcf_chat_relay_audit(run_id,task_id,actor,operation,metadata) values($1,$2,$3,$4,$5::jsonb)',
      [c.runId, id, role, op, JSON.stringify(metadata)],
    );
  }
  private async task(tx: DatabaseTransaction, c: RelayConfig, id: string): Promise<TaskRow> {
    const q = await tx.query<TaskRow>(
      'select * from mcf_chat_relay_tasks where id=$1 and run_id=$2 for update',
      [id, c.runId],
    );
    if (!q.rows[0]) throw new RelayError(404, 'RELAY_TASK_NOT_FOUND');
    return q.rows[0];
  }
  private leased(
    t: TaskRow,
    role: RelayRole,
    input: { version: number; leaseToken: string },
    now: Date,
    allowSubmitted = false,
  ): void {
    if (t.recipient !== role) throw new RelayError(403, 'RELAY_RECIPIENT_MISMATCH');
    if (t.version !== input.version) throw new RelayError(409, 'RELAY_STALE_VERSION');
    if (!t.lease_hash || !equal(t.lease_hash, hash(input.leaseToken)))
      throw new RelayError(403, 'RELAY_LEASE_INVALID');
    if (allowSubmitted && t.state === 'SUBMITTED') return;
    if (t.state !== 'LEASED' || !t.lease_expires_at || t.lease_expires_at <= now)
      throw new RelayError(409, 'RELAY_LEASE_EXPIRED');
  }
  async command(role: RelayRole, input: unknown): Promise<Record<string, unknown>> {
    const c = this.ready();
    if (!relayRoles.includes(role)) throw new RelayError(403, 'RELAY_ROLE_INVALID');
    let parsed: ReturnType<typeof relayCommandSchema.safeParse>;
    try {
      if (Buffer.byteLength(JSON.stringify(input)) > 32768) throw new Error();
      parsed = relayCommandSchema.safeParse(input);
    } catch {
      throw new RelayError(400, 'RELAY_COMMAND_INVALID');
    }
    if (!parsed.success) throw new RelayError(400, 'RELAY_COMMAND_INVALID');
    const cmd: RelayCommand = parsed.data;
    const coord = ['enqueue', 'accept', 'requeue', 'control'].includes(cmd.op);
    if (coord && role !== 'coordinator') throw new RelayError(403, 'RELAY_COORDINATOR_REQUIRED');
    if (['claim', 'heartbeat', 'submit', 'block'].includes(cmd.op) && role === 'coordinator')
      throw new RelayError(403, 'RELAY_WORKER_REQUIRED');
    return this.database.transaction(async (tx) => {
      await tx.query("set local lock_timeout='3s'");
      const m = await this.mission(tx, c),
        run = await this.run(tx, c);
      const clock = await tx.query<{ now: Date }>('select clock_timestamp() as now');
      const now = clock.rows[0]!.now;
      await tx.query(
        "update mcf_chat_relay_tasks set state='BLOCKED_EXPIRED',progress='LEASE_EXPIRED_RECONCILIATION_REQUIRED',updated_at=$2 where run_id=$1 and state='LEASED' and lease_expires_at<=$2",
        [c.runId, now],
      );
      await tx.query(
        "update mcf_chat_relay_tasks set state='BLOCKED_STALE',progress='CANONICAL_MISSION_VERSION_CHANGED',updated_at=$3 where run_id=$1 and state in ('READY','LEASED') and mission_version<>$2",
        [c.runId, m.version, now],
      );
      if (cmd.op === 'status') {
        const q = await tx.query<TaskRow>(
          "select * from mcf_chat_relay_tasks where run_id=$1 and ($2='coordinator' or recipient=$2) order by created_at,id",
          [c.runId, role],
        );
        return {
          runId: c.runId,
          missionId: c.missionId,
          canonicalMission: { state: m.state, version: m.version },
          mode: run.control_state,
          tasks: q.rows.map(publicTask),
          untrustedSubmission: true,
        };
      }
      if (run.control_state === 'STOPPED') throw new RelayError(409, 'RELAY_STOPPED');
      if (cmd.op === 'control') {
        await tx.query('update mcf_chat_relay_runs set control_state=$2 where id=$1', [
          c.runId,
          cmd.mode,
        ]);
        if (cmd.mode === 'STOPPED')
          await tx.query(
            "update mcf_chat_relay_tasks set state='BLOCKED_EXPIRED',progress='CHANNEL_STOPPED',updated_at=$2 where run_id=$1 and state='LEASED'",
            [c.runId, now],
          );
        await this.audit(tx, c, role, 'control', null, { mode: cmd.mode });
        return { mode: cmd.mode };
      }
      if (cmd.op === 'enqueue') {
        if (
          new Set(cmd.dependsOn).size !== cmd.dependsOn.length ||
          cmd.dependsOn.includes(cmd.taskId)
        )
          throw new RelayError(400, 'RELAY_DEPENDENCIES_INVALID');
        const deps = await tx.query(
          'select id from mcf_chat_relay_tasks where run_id=$1 and id=any($2::uuid[])',
          [c.runId, cmd.dependsOn],
        );
        if (deps.rows.length !== cmd.dependsOn.length)
          throw new RelayError(409, 'RELAY_DEPENDENCY_MISSING');
        const spec = {
          baseSha: cmd.baseSha,
          objective: cmd.objective,
          allowedPaths: cmd.allowedPaths,
          workspaceRoot: c.workspaceRoots[cmd.recipient],
          agentId: c.roleAgents[cmd.recipient],
        };
        const fingerprint = hash(
          stable({ ...cmd, missionVersion: m.version, workspaceRoot: spec.workspaceRoot }),
        );
        const old = await tx.query<TaskRow>('select * from mcf_chat_relay_tasks where id=$1', [
          cmd.taskId,
        ]);
        if (old.rows[0]) {
          if (old.rows[0].run_id !== c.runId || old.rows[0].spec_digest !== fingerprint)
            throw new RelayError(409, 'RELAY_TASK_CONFLICT');
          return { task: publicTask(old.rows[0]) };
        }
        const count = await tx.query<{ count: string }>(
          'select count(*)::text as count from mcf_chat_relay_tasks where run_id=$1',
          [c.runId],
        );
        if (Number(count.rows[0]!.count) >= 200)
          throw new RelayError(409, 'RELAY_CAPACITY_REACHED');
        const existsPhase = await tx.query('select id from mcf_phases where id=$1', [cmd.phaseId]);
        if (existsPhase.rows.length) throw new RelayError(409, 'RELAY_PHASE_ALREADY_EXECUTED');
        const q = await tx.query<TaskRow>(
          'insert into mcf_chat_relay_tasks(id,run_id,phase_id,recipient,mission_version,spec,spec_digest,dependencies) values($1,$2,$3,$4,$5,$6::jsonb,$7,$8::uuid[]) returning *',
          [
            cmd.taskId,
            c.runId,
            cmd.phaseId,
            cmd.recipient,
            m.version,
            JSON.stringify(spec),
            fingerprint,
            cmd.dependsOn,
          ],
        );
        await this.audit(tx, c, role, 'enqueue', cmd.taskId, { specDigest: fingerprint });
        return { task: publicTask(q.rows[0]!) };
      }
      if (cmd.op === 'claim') {
        if (run.control_state !== 'RUNNING') return { task: null, reason: 'PAUSED' };
        const active = await tx.query(
          "select id from mcf_chat_relay_tasks where run_id=$1 and recipient=$2 and state='LEASED'",
          [c.runId, role],
        );
        if (active.rows.length) return { task: null, reason: 'ALREADY_LEASED' };
        const q = await tx.query<TaskRow>(
          "select * from mcf_chat_relay_tasks t where run_id=$1 and recipient=$2 and state='READY' and not exists(select 1 from unnest(t.dependencies) d(id) left join mcf_chat_relay_tasks p on p.id=d.id and p.run_id=t.run_id where p.state is distinct from 'ACCEPTED') order by created_at,id limit 1 for update",
          [c.runId, role],
        );
        const t = q.rows[0];
        if (!t) return { task: null, reason: 'NO_READY_TASK' };
        const token = randomBytes(32).toString('hex'),
          expires = new Date(Math.min(now.getTime() + c.leaseMs, Date.parse(c.expiresAt))),
          hard = new Date(Math.min(now.getTime() + c.maxLeaseMs, Date.parse(c.expiresAt)));
        const updated = await tx.query<TaskRow>(
          "update mcf_chat_relay_tasks set state='LEASED',lease_hash=$2,lease_expires_at=$3,hard_deadline=$4,updated_at=$5 where id=$1 returning *",
          [t.id, hash(token), expires, hard, now],
        );
        const deps = await tx.query<TaskRow>(
          'select * from mcf_chat_relay_tasks where run_id=$1 and id=any($2::uuid[]) order by created_at,id',
          [c.runId, t.dependencies],
        );
        await this.audit(tx, c, role, 'claim', t.id, {
          version: t.version,
          leaseExpiresAt: expires.toISOString(),
        });
        return {
          task: {
            ...publicTask(updated.rows[0]!),
            leaseToken: token,
            dependencyResults: deps.rows.map(publicTask),
          },
        };
      }
      const t = await this.task(tx, c, cmd.taskId);
      if (t.version !== cmd.version) throw new RelayError(409, 'RELAY_STALE_VERSION');
      if (cmd.op === 'accept') {
        if (t.state === 'ACCEPTED' && t.result_digest === cmd.resultDigest)
          return { state: 'ACCEPTED', resultDigest: t.result_digest };
        if (t.state !== 'SUBMITTED' || t.result_digest !== cmd.resultDigest)
          throw new RelayError(409, 'RELAY_SUBMISSION_CHANGED');
        await tx.query(
          "update mcf_chat_relay_tasks set state='ACCEPTED',updated_at=$2 where id=$1",
          [t.id, now],
        );
        await this.audit(tx, c, role, 'accept', t.id, {
          version: t.version,
          resultDigest: t.result_digest,
        });
        return { state: 'ACCEPTED', resultDigest: t.result_digest };
      }
      if (cmd.op === 'requeue') {
        if (
          !['BLOCKED_EXPIRED', 'BLOCKED_STALE', 'BLOCKED_REPORTED', 'SUBMITTED'].includes(t.state)
        )
          throw new RelayError(409, 'RELAY_RECONCILIATION_NOT_ALLOWED');
        await tx.query(
          "update mcf_chat_relay_tasks set version=version+1,mission_version=$2,state='READY',lease_hash=null,lease_expires_at=null,hard_deadline=null,result=null,result_digest=null,progress=null,updated_at=$3 where id=$1",
          [t.id, m.version, now],
        );
        await this.audit(tx, c, role, 'requeue', t.id, {
          previousVersion: t.version,
          reconciliationNote: cmd.reconciliationNote,
        });
        return { state: 'READY', version: t.version + 1 };
      }
      this.leased(t, role, cmd, now, cmd.op === 'submit');
      if (t.mission_version !== m.version)
        throw new RelayError(409, 'RELAY_MISSION_VERSION_CHANGED');
      if (cmd.op === 'heartbeat') {
        const expires = new Date(
          Math.min(now.getTime() + c.leaseMs, t.hard_deadline!.getTime(), Date.parse(c.expiresAt)),
        );
        await tx.query(
          'update mcf_chat_relay_tasks set lease_expires_at=$2,progress=$3,updated_at=$4 where id=$1',
          [t.id, expires, cmd.progress, now],
        );
        await this.audit(tx, c, role, 'heartbeat', t.id, { version: t.version });
        return { state: 'LEASED', leaseExpiresAt: expires.toISOString() };
      }
      if (cmd.op === 'block') {
        await tx.query(
          "update mcf_chat_relay_tasks set state='BLOCKED_REPORTED',progress=$2,updated_at=$3 where id=$1",
          [t.id, cmd.reason, now],
        );
        await this.audit(tx, c, role, 'block', t.id, { version: t.version, reason: cmd.reason });
        return { state: 'BLOCKED_REPORTED' };
      }
      if (cmd.op === 'submit') {
        const paths = t.spec.allowedPaths as string[];
        if (
          cmd.result.artifacts.some(
            (a) => !paths.some((p) => a.path === p || a.path.startsWith(p + '/')),
          )
        )
          throw new RelayError(400, 'RELAY_ARTIFACT_OUTSIDE_SCOPE');
        const digest = hash(stable(cmd.result));
        if (t.state === 'SUBMITTED') {
          if (t.result_digest !== digest) throw new RelayError(409, 'RELAY_SUBMISSION_CHANGED');
          return { state: 'SUBMITTED', resultDigest: digest };
        }
        await tx.query(
          "update mcf_chat_relay_tasks set state='SUBMITTED',result=$2::jsonb,result_digest=$3,updated_at=$4 where id=$1",
          [t.id, JSON.stringify(cmd.result), digest, now],
        );
        await this.audit(tx, c, role, 'submit', t.id, { version: t.version, resultDigest: digest });
        return { state: 'SUBMITTED', resultDigest: digest };
      }
      throw new RelayError(400, 'RELAY_COMMAND_INVALID');
    });
  }
}
