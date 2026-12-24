import { createHmac } from 'node:crypto';

import { loadRuntimeConfig } from '../config.js';
import { canonicalizeProvider, canonicalizeToolValue } from './permission-engine.js';
import {
  ExternalActionAdapterError,
  type ExternalActionRequest,
} from './external-action.contracts.js';

export const GOOGLE_WORKSPACE_SKILL = 'MCF-GOOGLE-WORKSPACE-READ';
export const GOOGLE_WORKSPACE_PROVIDER = 'google-bridge';
export const GOOGLE_WORKSPACE_RESOURCE = 'google-workspace';
export const GOOGLE_WORKSPACE_ADAPTER = 'google-workspace-read-v1';

export const GOOGLE_WORKSPACE_OPERATIONS = {
  'get-status': 'google.status',
  'search-gmail': 'google.gmail.search',
  'search-drive': 'google.drive.search',
  'list-calendar': 'google.calendar.events',
} as const;

export type GoogleWorkspaceOperation = keyof typeof GOOGLE_WORKSPACE_OPERATIONS;

export interface WorkspaceReadTarget {
  operation: GoogleWorkspaceOperation;
  bridgeOperation: (typeof GOOGLE_WORKSPACE_OPERATIONS)[GoogleWorkspaceOperation];
  args: { query?: string; limit?: number };
  requestBinding: string;
}

function invalid(): never {
  throw new ExternalActionAdapterError(
    'INVALID_CONTEXT',
    'Invalid scoped Google Workspace read request',
    false,
  );
}

function isReadOperation(value: string): value is GoogleWorkspaceOperation {
  return Object.hasOwn(GOOGLE_WORKSPACE_OPERATIONS, value);
}

export function isGoogleWorkspaceRead(request: ExternalActionRequest): boolean {
  const operation = canonicalizeToolValue(request.tool.operation);
  return (
    request.skill.skillId === GOOGLE_WORKSPACE_SKILL &&
    canonicalizeProvider(request.tool.provider) === GOOGLE_WORKSPACE_PROVIDER &&
    canonicalizeToolValue(request.tool.resource) === GOOGLE_WORKSPACE_RESOURCE &&
    isReadOperation(operation)
  );
}

export function googleWorkspaceReadTarget(request: ExternalActionRequest): WorkspaceReadTarget {
  if (!isGoogleWorkspaceRead(request) || request.skill.permissionProfile !== 'READ_ONLY') {
    return invalid();
  }
  const operation = canonicalizeToolValue(request.tool.operation) as GoogleWorkspaceOperation;
  const allowed = new Set(['idempotency_key']);
  const needsQuery = operation === 'search-gmail' || operation === 'search-drive';
  if (needsQuery) {
    allowed.add('query');
    allowed.add('limit');
  } else if (operation === 'list-calendar') {
    allowed.add('limit');
  }

  if (Object.keys(request.inputs).some((key) => !allowed.has(key))) return invalid();
  const query = request.inputs.query;
  const limit = request.inputs.limit;
  if (needsQuery && (typeof query !== 'string' || !query.trim() || query.length > 200)) {
    return invalid();
  }
  if (
    limit !== undefined &&
    (!Number.isInteger(limit) || Number(limit) < 1 || Number(limit) > 25)
  ) {
    return invalid();
  }

  const args: WorkspaceReadTarget['args'] = {};
  if (needsQuery) args.query = query as string;
  if (operation !== 'get-status') args.limit = (limit as number | undefined) ?? 10;

  // A keyed proof binds query and limit without storing the raw Google search text in receipts.
  const requestBinding = createHmac('sha256', loadRuntimeConfig().MCF_RECEIPT_SECRET)
    .update(JSON.stringify({ operation, args }))
    .digest('hex');

  return {
    operation,
    bridgeOperation: GOOGLE_WORKSPACE_OPERATIONS[operation],
    args,
    requestBinding,
  };
}
