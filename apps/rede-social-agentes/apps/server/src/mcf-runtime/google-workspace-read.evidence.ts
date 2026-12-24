import type { McfSkillDefinition, McfToolReceipt } from '@rsa/contracts';

import type { EvidenceVerificationContext } from './evidence-validator.js';
import type { McfToolRequest } from './permission-engine.js';
import { McfEvidenceRejectedError } from './mcf-runtime.errors.js';
import {
  GOOGLE_WORKSPACE_ADAPTER,
  GOOGLE_WORKSPACE_PROVIDER,
  GOOGLE_WORKSPACE_SKILL,
  googleWorkspaceReadTarget,
} from './google-workspace-read.contract.js';

function reject(): never {
  throw new McfEvidenceRejectedError('Google Workspace read receipt has invalid context or scope');
}

export function verifyGoogleWorkspaceReadEvidence(
  receipt: McfToolReceipt,
  skill: McfSkillDefinition,
  tool: McfToolRequest,
  inputs: Readonly<Record<string, unknown>>,
  current?: EvidenceVerificationContext,
): void {
  const context = current?.executionContext;
  if (
    skill.skillId !== GOOGLE_WORKSPACE_SKILL ||
    skill.permissionProfile !== 'READ_ONLY' ||
    receipt.provider !== GOOGLE_WORKSPACE_PROVIDER ||
    !context ||
    !current?.agentId ||
    !context.missionId?.trim() ||
    !context.phaseId?.trim() ||
    !Number.isInteger(context.expectedMissionVersion) ||
    context.expectedMissionVersion < 1
  ) {
    reject();
  }

  let target;
  try {
    target = googleWorkspaceReadTarget({
      skill,
      agentId: current.agentId,
      tool,
      inputs: { ...inputs },
      context,
    });
  } catch {
    return reject();
  }

  const metadata = receipt.metadata;
  const baseKeys = [
    'adapterId',
    'readOnly',
    'skillId',
    'skillVersion',
    'agentId',
    'missionId',
    'phaseId',
    'expectedMissionVersion',
    'bridgeOperation',
    'bridgeTraceId',
    'requestBinding',
    'resultCount',
  ];
  const expectedKeys =
    target.operation === 'get-status' ? [...baseKeys, 'oauthConnected'] : baseKeys;
  if (
    Object.keys(metadata).length !== expectedKeys.length ||
    Object.keys(metadata).some((key) => !expectedKeys.includes(key)) ||
    metadata.adapterId !== GOOGLE_WORKSPACE_ADAPTER ||
    metadata.readOnly !== true ||
    metadata.skillId !== skill.skillId ||
    metadata.skillVersion !== skill.version ||
    metadata.agentId !== current.agentId ||
    metadata.missionId !== context.missionId ||
    metadata.phaseId !== context.phaseId ||
    metadata.expectedMissionVersion !== context.expectedMissionVersion ||
    metadata.bridgeOperation !== target.bridgeOperation ||
    metadata.requestBinding !== target.requestBinding ||
    metadata.bridgeTraceId !== receipt.externalId ||
    typeof receipt.externalId !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu.test(
      receipt.externalId,
    ) ||
    receipt.commitSha !== null ||
    receipt.status !== 'SUCCEEDED' ||
    !Number.isInteger(metadata.resultCount) ||
    (metadata.resultCount as number) < 0 ||
    (metadata.resultCount as number) > 25 ||
    (target.operation === 'get-status' &&
      (metadata.resultCount !== 0 || typeof metadata.oauthConnected !== 'boolean'))
  ) {
    reject();
  }
}
