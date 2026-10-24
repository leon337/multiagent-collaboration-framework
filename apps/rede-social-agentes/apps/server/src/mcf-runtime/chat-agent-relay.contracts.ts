import { z } from 'zod';
export const workerRoles = ['implementation', 'review', 'validation'] as const;
export const relayRoles = ['coordinator', ...workerRoles] as const;
export type RelayRole = (typeof relayRoles)[number];
const worker = z.enum(workerRoles);
const sha = z.string().regex(/^[a-f0-9]{40}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const safePath = z
  .string()
  .min(1)
  .max(512)
  .refine(
    (p) =>
      !p.startsWith('/') &&
      !p.includes('\\') &&
      !p.split('/').some((x) => !x || x === '.' || x === '..' || x === '.git') &&
      ![...p].some((c) => c.charCodeAt(0) < 32),
  );
const lease = {
  taskId: z.string().uuid(),
  version: z.number().int().positive(),
  leaseToken: digest,
};
export const relayResultSchema = z
  .object({
    summary: z.string().trim().min(1).max(8000),
    commitSha: sha.nullable(),
    artifacts: z.array(z.object({ path: safePath, digest }).strict()).max(30),
    checks: z
      .array(
        z
          .object({
            command: z.string().min(1).max(500),
            exitCode: z.number().int().min(0).max(255),
          })
          .strict(),
      )
      .max(30),
  })
  .strict();
export const relayCommandSchema = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('enqueue'),
      taskId: z.string().uuid(),
      phaseId: z.string().uuid(),
      recipient: worker,
      baseSha: sha,
      objective: z.string().trim().min(5).max(4000),
      allowedPaths: z.array(safePath).min(1).max(30),
      dependsOn: z.array(z.string().uuid()).max(20),
    })
    .strict(),
  z.object({ op: z.literal('claim') }).strict(),
  z.object({ op: z.literal('status') }).strict(),
  z
    .object({ op: z.literal('heartbeat'), ...lease, progress: z.string().trim().min(1).max(1000) })
    .strict(),
  z.object({ op: z.literal('submit'), ...lease, result: relayResultSchema }).strict(),
  z
    .object({ op: z.literal('block'), ...lease, reason: z.string().trim().min(5).max(2000) })
    .strict(),
  z
    .object({
      op: z.literal('accept'),
      taskId: z.string().uuid(),
      version: z.number().int().positive(),
      resultDigest: digest,
    })
    .strict(),
  z
    .object({
      op: z.literal('requeue'),
      taskId: z.string().uuid(),
      version: z.number().int().positive(),
      reconciliationNote: z.string().trim().min(20).max(2000),
    })
    .strict(),
  z.object({ op: z.literal('control'), mode: z.enum(['RUNNING', 'PAUSED', 'STOPPED']) }).strict(),
]);
export type RelayCommand = z.infer<typeof relayCommandSchema>;
export const relayConfigSchema = z
  .object({
    runId: z.string().uuid(),
    missionId: z.string().uuid(),
    expiresAt: z.string().datetime({ offset: true }),
    leaseMs: z.number().int().min(1000).max(300000),
    maxLeaseMs: z.number().int().min(1000).max(1800000),
    workspaceRoots: z
      .object({ implementation: z.string(), review: z.string(), validation: z.string() })
      .strict(),
    roleAgents: z
      .object({
        implementation: z.literal('Gabriel'),
        review: z.literal('Ricardo'),
        validation: z.literal('Renato'),
      })
      .strict(),
    credentials: z
      .object({ coordinator: digest, implementation: digest, review: digest, validation: digest })
      .strict(),
  })
  .strict()
  .refine((c) => c.maxLeaseMs >= c.leaseMs && new Set(Object.values(c.credentials)).size === 4);
export type RelayConfig = z.infer<typeof relayConfigSchema>;
export class RelayError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
  }
}
