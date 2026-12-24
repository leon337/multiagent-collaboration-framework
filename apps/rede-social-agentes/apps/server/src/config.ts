import { isAbsolute, parse as parsePath } from 'node:path';

import { z } from 'zod';

import { parseRegistrationAllowlist } from './identity/registration-policy.js';

const booleanEnvironmentValue = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

function parseAllowedOrigins(value: string): string[] {
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
    .map((origin) => {
      const parsed = new URL(origin);
      if (parsed.origin !== origin || parsed.username || parsed.password) {
        throw new Error(
          'ALLOWED_ORIGINS entries must be exact origins without paths or credentials.',
        );
      }
      return parsed.origin;
    });

  return [...new Set(origins)];
}

const runtimeConfigSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    DATABASE_URL: z
      .string()
      .regex(/^postgres(?:ql)?:\/\//u, 'DATABASE_URL must use the PostgreSQL protocol.'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    TRUST_PROXY: booleanEnvironmentValue,
    BODY_LIMIT_BYTES: z.coerce.number().int().min(16_384).max(2_097_152).default(262_144),
    RATE_LIMIT_KEY_SECRET: z.string().min(32).default('development-only-rate-limit-secret'),
    MCF_RECEIPT_SECRET: z.string().min(32).default('development-only-mcf-receipt-secret-0001'),
    MCF_RUNTIME_TOKEN: z.string().min(32).default('development-only-mcf-runtime-token-0001'),
    MCF_MISSION_CONTROL_TOKEN: z
      .string()
      .min(32)
      .default('development-only-mission-control-token-0001'),
    ALLOWED_ORIGINS: z.string().default('http://127.0.0.1:5173'),
    REGISTRATION_ALLOWLIST: z.string().default(''),
    RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID: z.string().uuid().optional(),
    MCF_CODEBUDDY_EXECUTOR_ENABLED: booleanEnvironmentValue,
    MCF_CODEBUDDY_BINARY: z.string().min(1).default('codebuddy'),
    MCF_CODEBUDDY_WORKSPACE_ROOT: z.string().default(''),
    MCF_CODEBUDDY_MODEL: z.string().min(1).default('cx/gpt-5.6-sol'),
    MCF_CODEBUDDY_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(600_000).default(300_000),
    MCF_LOCAL_AGENT_TEAM_ENABLED: booleanEnvironmentValue,
    MCF_LOCAL_AGENT_TEAM_TIMEOUT_MS: z.coerce.number().int().min(500).max(120_000).default(10_000),
    MCF_LOCAL_AGENT_TEAM_MAX_PARALLELISM: z.coerce.number().int().min(1).max(8).default(4),
    MCF_GOOGLE_BRIDGE_ENABLED: booleanEnvironmentValue,
    MCF_GOOGLE_BRIDGE_URL: z.string().default('http://127.0.0.1:8755'),
    MCF_GOOGLE_BRIDGE_TOKEN_FILE: z.string().default(''),
    MCF_GOOGLE_BRIDGE_TIMEOUT_MS: z.coerce.number().int().min(500).max(15_000).default(7_500),
  })
  .superRefine((config, context) => {
    if (config.MCF_GOOGLE_BRIDGE_ENABLED) {
      // The first phase supports only a co-located, loopback-only bridge.
      if (config.NODE_ENV === 'production') {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_GOOGLE_BRIDGE_ENABLED'],
          message:
            'Google Bridge central runtime is pilot-only until independent production authorization.',
        });
      }
      try {
        const url = new URL(config.MCF_GOOGLE_BRIDGE_URL);
        if (
          url.protocol !== 'http:' ||
          url.hostname !== '127.0.0.1' ||
          !url.port ||
          url.origin + '/' !== url.href ||
          url.username ||
          url.password
        )
          throw new Error('Not an exact loopback origin');
      } catch {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_GOOGLE_BRIDGE_URL'],
          message: 'Google Bridge URL must be an exact http://127.0.0.1:PORT origin.',
        });
      }
      if (
        config.MCF_GOOGLE_BRIDGE_TOKEN_FILE.length > 0 &&
        (!isAbsolute(config.MCF_GOOGLE_BRIDGE_TOKEN_FILE) ||
          config.MCF_GOOGLE_BRIDGE_TOKEN_FILE ===
            parsePath(config.MCF_GOOGLE_BRIDGE_TOKEN_FILE).root)
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_GOOGLE_BRIDGE_TOKEN_FILE'],
          message: 'Google Bridge token file must be an absolute non-root path.',
        });
      }
    }
    if (config.MCF_LOCAL_AGENT_TEAM_ENABLED && config.NODE_ENV === 'production') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MCF_LOCAL_AGENT_TEAM_ENABLED'],
        message: 'Local agent team executor cannot be enabled in production.',
      });
    }
    if (config.MCF_CODEBUDDY_EXECUTOR_ENABLED) {
      const workspaceRoot = config.MCF_CODEBUDDY_WORKSPACE_ROOT.trim();
      if (config.NODE_ENV === 'production') {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_CODEBUDDY_EXECUTOR_ENABLED'],
          message: 'CodeBuddy executor cannot be enabled in production.',
        });
      }
      if (
        !workspaceRoot ||
        !isAbsolute(workspaceRoot) ||
        workspaceRoot === parsePath(workspaceRoot).root
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_CODEBUDDY_WORKSPACE_ROOT'],
          message: 'CodeBuddy workspace root must be an absolute non-root path when enabled.',
        });
      }
    }
    const insecureProductionSecrets: Array<[string, string, string]> = [
      ['RATE_LIMIT_KEY_SECRET', config.RATE_LIMIT_KEY_SECRET, 'development-only-rate-limit-secret'],
      ['MCF_RECEIPT_SECRET', config.MCF_RECEIPT_SECRET, 'development-only-mcf-receipt-secret-0001'],
      ['MCF_RUNTIME_TOKEN', config.MCF_RUNTIME_TOKEN, 'development-only-mcf-runtime-token-0001'],
      [
        'MCF_MISSION_CONTROL_TOKEN',
        config.MCF_MISSION_CONTROL_TOKEN,
        'development-only-mission-control-token-0001',
      ],
    ];

    if (config.NODE_ENV === 'production') {
      for (const [name, value, insecureDefault] of insecureProductionSecrets) {
        if (value === insecureDefault) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [name],
            message: `${name} must be explicitly configured in production.`,
          });
        }
      }

      const distinctSecrets = new Set([
        config.RATE_LIMIT_KEY_SECRET,
        config.MCF_RECEIPT_SECRET,
        config.MCF_RUNTIME_TOKEN,
        config.MCF_MISSION_CONTROL_TOKEN,
      ]);
      if (distinctSecrets.size !== 4) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MCF_MISSION_CONTROL_TOKEN'],
          message: 'Mission Control, runtime, receipt and rate-limit secrets must be distinct.',
        });
      }

      if (!config.RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID'],
          message:
            'RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID must bind the reserved human authority in production.',
        });
      }

      const registrationAllowlist = parseRegistrationAllowlist(config.REGISTRATION_ALLOWLIST);
      if (registrationAllowlist.length === 0) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['REGISTRATION_ALLOWLIST'],
          message:
            'REGISTRATION_ALLOWLIST must declare at least one controlled pilot invitation in production.',
        });
      }
      for (const email of registrationAllowlist) {
        const parsedEmail = z.string().email().max(320).safeParse(email);
        if (!parsedEmail.success) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['REGISTRATION_ALLOWLIST'],
            message: 'REGISTRATION_ALLOWLIST entries must be valid email addresses.',
          });
          break;
        }
      }
    }

    try {
      const allowedOrigins = parseAllowedOrigins(config.ALLOWED_ORIGINS);
      if (config.NODE_ENV === 'production' && allowedOrigins.length === 0) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ALLOWED_ORIGINS'],
          message: 'ALLOWED_ORIGINS must declare at least one public web origin in production.',
        });
      }
      if (
        config.NODE_ENV === 'production' &&
        allowedOrigins.some((origin) => !origin.startsWith('https://'))
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ALLOWED_ORIGINS'],
          message: 'ALLOWED_ORIGINS must use HTTPS in production.',
        });
      }
    } catch (error) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ALLOWED_ORIGINS'],
        message: error instanceof Error ? error.message : 'ALLOWED_ORIGINS is invalid.',
      });
    }
  });

type ParsedRuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export type RuntimeConfig = Omit<
  ParsedRuntimeConfig,
  'ALLOWED_ORIGINS' | 'REGISTRATION_ALLOWLIST'
> & {
  ALLOWED_ORIGINS: string[];
  REGISTRATION_ALLOWLIST: string[];
};

export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const parsed = runtimeConfigSchema.parse(env);
  return {
    ...parsed,
    ALLOWED_ORIGINS: parseAllowedOrigins(parsed.ALLOWED_ORIGINS),
    REGISTRATION_ALLOWLIST: parseRegistrationAllowlist(parsed.REGISTRATION_ALLOWLIST),
  };
}
