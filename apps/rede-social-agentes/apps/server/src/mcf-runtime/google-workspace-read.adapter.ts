import { lstat, readFile } from 'node:fs/promises';
import type { McfToolReceipt } from '@rsa/contracts';

import type { EvidenceValidator } from './evidence-validator.js';
import {
  ExternalActionAdapterError,
  type ExternalActionAdapter,
  type ExternalActionRequest,
} from './external-action.contracts.js';
import {
  GOOGLE_WORKSPACE_ADAPTER,
  GOOGLE_WORKSPACE_PROVIDER,
  googleWorkspaceReadTarget,
  isGoogleWorkspaceRead,
} from './google-workspace-read.contract.js';

type FetchLike = (url: string, options?: RequestInit) => Promise<Response>;

export interface GoogleWorkspaceBridgeConfig {
  enabled: boolean;
  url: string;
  tokenFile: string;
  timeoutMs: number;
}

const BRIDGE_MAX_RESPONSE_BYTES = 131_072;
const BRIDGE_MAX_RESULTS = 25;

function error(
  code: ConstructorParameters<typeof ExternalActionAdapterError>[0],
  message: string,
  retryable = false,
  statusCode: number | null = null,
): never {
  throw new ExternalActionAdapterError(code, message, retryable, statusCode);
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function configuredUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return error('INVALID_CONTEXT', 'Google Bridge URL must be a loopback HTTP origin');
  }
  if (
    url.protocol !== 'http:' ||
    url.hostname !== '127.0.0.1' ||
    url.port.length === 0 ||
    !/^\d+$/u.test(url.port) ||
    Number(url.port) < 1 ||
    Number(url.port) > 65_535 ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    url.origin + '/' !== url.href
  ) {
    return error('INVALID_CONTEXT', 'Google Bridge URL must be a loopback HTTP origin');
  }
  return url.origin;
}

async function readPrivateBearer(filename: string): Promise<string> {
  let metadata;
  try {
    metadata = await lstat(filename);
  } catch {
    return error('AUTHENTICATION_REQUIRED', 'Google Bridge local bearer unavailable');
  }
  if (!metadata.isFile() || (metadata.mode & 0o077) !== 0 || metadata.isSymbolicLink()) {
    return error('AUTHENTICATION_REQUIRED', 'Google Bridge bearer permissions are unsafe');
  }
  let token;
  try {
    token = (await readFile(filename, 'utf8')).trim();
  } catch {
    return error('AUTHENTICATION_REQUIRED', 'Google Bridge local bearer unavailable');
  }
  if (!/^[0-9a-f]{64}$/u.test(token)) {
    return error('AUTHENTICATION_REQUIRED', 'Google Bridge bearer is invalid');
  }
  return token;
}

async function limitedJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) return error('INVALID_RESPONSE', 'Google Bridge response body missing');
  const parts: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > BRIDGE_MAX_RESPONSE_BYTES) {
        return error('INVALID_RESPONSE', 'Google Bridge response size exceeded');
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const text = Buffer.concat(parts.map((chunk) => Buffer.from(chunk))).toString('utf8');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return error('INVALID_RESPONSE', 'Google Bridge returned invalid JSON');
  }
}

function validateBridgeResult(
  operation: string,
  payload: unknown,
): { traceId: string; count: number; oauthConnected?: boolean } {
  const envelope = record(payload);
  const traceId = envelope?.trace_id;
  if (
    typeof traceId !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu.test(traceId) ||
    envelope?.operation !== operation
  ) {
    return error('INVALID_RESPONSE', 'Google Bridge trace or operation mismatch');
  }
  const result = record(envelope.result);
  if (!result) return error('INVALID_RESPONSE', 'Google Bridge result is malformed');
  if (operation === 'google.status') {
    if (typeof result.oauthConnected !== 'boolean') {
      return error('INVALID_RESPONSE', 'Google Bridge readiness is malformed');
    }
    return { traceId, count: 0, oauthConnected: result.oauthConnected };
  }
  const key =
    operation === 'google.gmail.search'
      ? 'messages'
      : operation === 'google.drive.search'
        ? 'files'
        : 'events';
  const items = result[key];
  if (
    !Array.isArray(items) ||
    items.length > BRIDGE_MAX_RESULTS ||
    !items.every((v) => record(v))
  ) {
    return error('INVALID_RESPONSE', 'Google Bridge read summary is malformed');
  }
  return { traceId, count: items.length };
}

/**
 * Read-only bridge adapter: the durable receipt carries counts and a keyed query
 * proof, never Gmail IDs, Drive filenames, event summaries, or raw Google data.
 */
export class GoogleWorkspaceReadAdapter implements ExternalActionAdapter {
  readonly adapterId = GOOGLE_WORKSPACE_ADAPTER;

  constructor(
    private readonly evidence: EvidenceValidator,
    private readonly config: GoogleWorkspaceBridgeConfig,
    private readonly fetchClient: FetchLike = fetch,
  ) {}

  supports(request: ExternalActionRequest): boolean {
    return isGoogleWorkspaceRead(request);
  }

  async execute(request: ExternalActionRequest): Promise<McfToolReceipt> {
    if (!this.config.enabled) {
      return error('UNSUPPORTED_TARGET', 'Google Bridge capability is disabled');
    }
    const target = googleWorkspaceReadTarget(request);
    const context = request.context;
    if (
      !context ||
      !context.missionId?.trim() ||
      !context.phaseId?.trim() ||
      !Number.isInteger(context.expectedMissionVersion) ||
      context.expectedMissionVersion < 1
    ) {
      return error('INVALID_CONTEXT', 'Google Workspace read requires a governed mission context');
    }
    const url = configuredUrl(this.config.url);
    if (
      !Number.isInteger(this.config.timeoutMs) ||
      this.config.timeoutMs < 500 ||
      this.config.timeoutMs > 15_000
    ) {
      return error('INVALID_CONTEXT', 'Invalid Google Bridge timeout');
    }

    const token = await readPrivateBearer(this.config.tokenFile);
    let response: Response;
    try {
      response = await this.fetchClient(url + '/v1/execute', {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({ operation: target.bridgeOperation, args: target.args }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch {
      return error('NETWORK_FAILURE', 'Google Bridge local request failed', false);
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return error(
          'AUTHENTICATION_REQUIRED',
          'Google Bridge authorization denied',
          false,
          response.status,
        );
      }
      if (response.status === 429)
        return error('RATE_LIMITED', 'Google Bridge rate limited', false, 429);
      return error(
        response.status === 404 ? 'UNSUPPORTED_TARGET' : 'ADAPTER_FAILURE',
        'Google Bridge returned an unsuccessful status',
        false,
        response.status,
      );
    }
    const result = validateBridgeResult(target.bridgeOperation, await limitedJson(response));
    const metadata: Record<string, unknown> = {
      adapterId: this.adapterId,
      readOnly: true,
      skillId: request.skill.skillId,
      skillVersion: request.skill.version,
      agentId: request.agentId,
      missionId: context.missionId,
      phaseId: context.phaseId,
      expectedMissionVersion: context.expectedMissionVersion,
      bridgeOperation: target.bridgeOperation,
      bridgeTraceId: result.traceId,
      requestBinding: target.requestBinding,
      resultCount: result.count,
      ...(target.operation === 'get-status' ? { oauthConnected: result.oauthConnected } : {}),
    };
    return this.evidence.createTrustedReceipt({
      provider: GOOGLE_WORKSPACE_PROVIDER,
      operation: target.operation,
      resource: request.tool.resource,
      externalId: result.traceId,
      commitSha: null,
      status: 'SUCCEEDED',
      observedAt: new Date().toISOString(),
      metadata,
    });
  }
}
