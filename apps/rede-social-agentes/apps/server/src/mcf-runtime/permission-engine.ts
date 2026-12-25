import { Injectable } from '@nestjs/common';
import type { McfSkillDefinition } from '@rsa/contracts';

import { HumanDelegationGuard } from './human-delegation-guard.js';
import { McfPermissionDeniedError } from './mcf-runtime.errors.js';

export interface McfToolRequest {
  provider: string;
  operation: string;
  resource: string;
}

function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function canonicalizeToolValue(value: string): string {
  return fold(value).trim().toLowerCase().replaceAll('_', '-').replaceAll(' ', '-');
}

export function canonicalizeProvider(value: string): string {
  const normalized = canonicalizeToolValue(value);
  return normalized === 'github-actions' ? 'github' : normalized;
}

function operationMatches(operation: string, allowedPrefixes: string[]): boolean {
  const normalized = canonicalizeToolValue(operation);
  return allowedPrefixes.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}-`),
  );
}

function isProductionTarget(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const normalized = canonicalizeToolValue(value);
  return normalized.includes('production') || normalized.includes('producao');
}

function isExplicitReadOnlyScopedOperation(skillId: string, operation: string): boolean {
  return skillId === 'MCF-RUN-TESTS' && canonicalizeToolValue(operation) === 'query-ci';
}

const canonicalGitHubRepositoryResource =
  /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/u;

function isCanonicalGitHubRepositoryResource(value: string): boolean {
  return value === value.trim() && canonicalGitHubRepositoryResource.test(value);
}

function assertLocalAgentTeamBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (provider !== 'local-agent-runtime') return;
  if (
    skillId !== 'MCF-EXECUTE-LOCAL-TEAM' ||
    operation !== 'execute-agent-team' ||
    resource !== 'mcf-agent-runtime'
  ) {
    throw new McfPermissionDeniedError(
      'local-agent-runtime is restricted to MCF-EXECUTE-LOCAL-TEAM/execute-agent-team',
    );
  }
}

function assertCodeBuddyImplementationBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (provider !== 'codebuddy') return;
  if (skillId !== 'MCF-IMPLEMENT-CHANGE') {
    throw new McfPermissionDeniedError('CodeBuddy execution is restricted to MCF-IMPLEMENT-CHANGE');
  }
  if (operation !== 'implement-change') {
    throw new McfPermissionDeniedError('CodeBuddy permits only implement-change');
  }
  if (!isCanonicalGitHubRepositoryResource(resource)) {
    throw new McfPermissionDeniedError('CodeBuddy requires a canonical owner/repository resource');
  }
}

const githubPrCollaborationOperations = new Set([
  'comment-pr',
  'review-pr-comment',
  'update-pr-text-metadata',
]);

function isGitHubPrCollaborationOperation(operation: string): boolean {
  return githubPrCollaborationOperations.has(canonicalizeToolValue(operation));
}

function isGitHubStagingDeployOperation(operation: string): boolean {
  return canonicalizeToolValue(operation) === 'deploy-staging';
}

function requiresCanonicalGitHubRepository(
  skillId: string,
  provider: string,
  operation: string,
): boolean {
  if (provider !== 'github') return false;
  if (skillId === 'MCF-RUN-TESTS' && canonicalizeToolValue(operation) === 'query-ci') return true;
  if (skillId === 'MCF-DEPLOY-VALIDATE' && isGitHubStagingDeployOperation(operation)) return true;
  if (skillId !== 'MCF-GIT-PR-RELEASE') return false;
  return (
    canonicalizeToolValue(operation) === 'create-branch-pr' ||
    isGitHubPrCollaborationOperation(operation)
  );
}

function isProtectedBranchWrite(operation: string, inputs: Record<string, unknown>): boolean {
  if (canonicalizeToolValue(operation) !== 'create-branch-pr') return false;
  const branchRef = inputs.branch_ref;
  if (typeof branchRef !== 'string') return false;
  const normalized = canonicalizeToolValue(branchRef.replace(/^refs\/heads\//u, ''));
  return normalized === 'main' || normalized === 'master';
}

function assertPrCollaborationInputs(operation: string, inputs: Record<string, unknown>): void {
  if (!isGitHubPrCollaborationOperation(operation)) return;
  const forbiddenKeys = [
    'state',
    'base',
    'base_branch',
    'maintainer_can_modify',
    'merge',
    'merge_method',
    'review_event',
    'event',
  ];
  const forbidden = forbiddenKeys.find((key) => inputs[key] !== undefined);
  if (forbidden) {
    throw new McfPermissionDeniedError(
      `${forbidden} is forbidden for controlled PR collaboration writes`,
    );
  }
}

function assertStagingDeployInputs(
  skillId: string,
  provider: string,
  operation: string,
  inputs: Record<string, unknown>,
): void {
  if (!isGitHubStagingDeployOperation(operation)) return;
  if (skillId !== 'MCF-DEPLOY-VALIDATE' || provider !== 'github') {
    throw new McfPermissionDeniedError(
      'deploy-staging is restricted to MCF-DEPLOY-VALIDATE using GitHub Actions control plane',
    );
  }
  if (canonicalizeToolValue(String(inputs.target_environment ?? '')) !== 'staging') {
    throw new McfPermissionDeniedError('deploy-staging is restricted to staging in Gate D');
  }
}

function assertAstryxDiscoveryBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (provider !== 'mcf-astryx-cli') return;
  if (
    skillId !== 'MCF-ASTRYX-COMPONENT-DISCOVERY' ||
    resource !== 'astryx-design-system' ||
    ![
      'list-components',
      'read-component-docs',
      'list-templates',
      'read-template-source',
      'read-template-skeleton',
      'draft-template-scaffold',
    ].includes(operation)
  ) {
    throw new McfPermissionDeniedError(
      'Astryx CLI is restricted to allowlisted component/template discovery and disposable scaffold proposals',
    );
  }
}

function assertSecurityReviewBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (skillId !== 'MCF-SECURITY-REVIEW') return;
  if (provider !== 'internal') {
    throw new McfPermissionDeniedError(
      'MCF-SECURITY-REVIEW is restricted to the internal provider in Lot 4C',
    );
  }
  if (operation !== 'inspect-security-review') {
    throw new McfPermissionDeniedError(
      'MCF-SECURITY-REVIEW permits only inspect-security-review in Lot 4C',
    );
  }
  if (resource !== 'mcf-agent-runtime') {
    throw new McfPermissionDeniedError(
      'MCF-SECURITY-REVIEW is restricted to mcf-agent-runtime in Lot 4C',
    );
  }
}

const debugIncidentForbiddenInputs = new Set([
  'external-write',
  'github-write',
  'github-provider-write',
  'environment-mutation',
  'deploy',
  'production-action',
  'destructive-fix',
  'destructive-fix-without-backup',
  'secret-access',
  'public-action',
  'blind-retry',
]);

function requestsForbiddenDebugAction(inputs: Record<string, unknown>): string | null {
  for (const [rawKey, value] of Object.entries(inputs)) {
    const key = canonicalizeToolValue(rawKey);
    if (!debugIncidentForbiddenInputs.has(key)) continue;
    if (value === undefined || value === null || value === false) continue;
    return key;
  }
  return null;
}

function assertDebugIncidentBoundary(
  skill: McfSkillDefinition,
  provider: string,
  operation: string,
  resource: string,
  inputs: Record<string, unknown>,
): void {
  if (skill.skillId !== 'MCF-DEBUG-INCIDENT') return;
  if (skill.permissionProfile !== 'SCOPED_WRITE') {
    throw new McfPermissionDeniedError(
      'MCF-DEBUG-INCIDENT must preserve the canonical SCOPED_WRITE permission profile',
    );
  }
  if (provider !== 'internal') {
    throw new McfPermissionDeniedError(
      'MCF-DEBUG-INCIDENT is restricted to the internal provider in Lot 4D',
    );
  }
  if (operation !== 'inspect-debug-incident') {
    throw new McfPermissionDeniedError(
      'MCF-DEBUG-INCIDENT permits only inspect-debug-incident in Lot 4D',
    );
  }
  if (resource !== 'mcf-agent-runtime') {
    throw new McfPermissionDeniedError(
      'MCF-DEBUG-INCIDENT is restricted to mcf-agent-runtime in Lot 4D',
    );
  }
  const forbiddenInput = requestsForbiddenDebugAction(inputs);
  if (forbiddenInput) {
    throw new McfPermissionDeniedError(
      `MCF-DEBUG-INCIDENT forbids ${forbiddenInput} in the Lot 4D internal-only boundary`,
    );
  }
}

const closePhaseForbiddenInputs = new Set([
  'external-write',
  'github-write',
  'github-provider-write',
  'environment-mutation',
  'deploy',
  'production-action',
  'destructive-action',
  'secret-access',
  'public-action',
  'human-as-technical-operator',
]);

function requestsForbiddenClosePhaseAction(inputs: Record<string, unknown>): string | null {
  for (const [rawKey, value] of Object.entries(inputs)) {
    const key = canonicalizeToolValue(rawKey);
    if (!closePhaseForbiddenInputs.has(key)) continue;
    if (value === undefined || value === null || value === false) continue;
    return key;
  }
  return null;
}

function assertClosePhaseBoundary(
  skill: McfSkillDefinition,
  provider: string,
  operation: string,
  resource: string,
  inputs: Record<string, unknown>,
): void {
  if (skill.skillId !== 'MCF-CLOSE-PHASE') return;
  if (skill.permissionProfile !== 'SCOPED_WRITE') {
    throw new McfPermissionDeniedError(
      'MCF-CLOSE-PHASE must preserve the canonical SCOPED_WRITE permission profile',
    );
  }
  if (provider !== 'internal') {
    throw new McfPermissionDeniedError(
      'MCF-CLOSE-PHASE is restricted to the internal provider in Lot 4E',
    );
  }
  if (operation !== 'close-phase') {
    throw new McfPermissionDeniedError('MCF-CLOSE-PHASE permits only close-phase in Lot 4E');
  }
  if (resource !== 'mcf-agent-runtime') {
    throw new McfPermissionDeniedError(
      'MCF-CLOSE-PHASE is restricted to mcf-agent-runtime in Lot 4E',
    );
  }
  const forbiddenInput = requestsForbiddenClosePhaseAction(inputs);
  if (forbiddenInput) {
    throw new McfPermissionDeniedError(
      `MCF-CLOSE-PHASE forbids ${forbiddenInput} in the Lot 4E internal-only boundary`,
    );
  }
}

const dualBrowserForbiddenInputs = new Set([
  'credential-capture',
  'secret-access',
  'access-control-bypass',
  'physical-pointer',
  'coordinate-click',
  'human-as-technical-operator',
]);

function assertDualBrowserBoundary(
  skill: McfSkillDefinition,
  provider: string,
  operation: string,
  resource: string,
  inputs: Record<string, unknown>,
): void {
  if (skill.skillId !== 'MCF-OPERATE-DUAL-BROWSER') return;
  if (skill.permissionProfile !== 'SCOPED_WRITE') {
    throw new McfPermissionDeniedError('MCF-OPERATE-DUAL-BROWSER must preserve SCOPED_WRITE');
  }
  if (
    provider !== 'internal' ||
    operation !== 'operate-dual-browser' ||
    resource !== 'mcf-dual-browser-cockpit'
  ) {
    throw new McfPermissionDeniedError(
      'MCF-OPERATE-DUAL-BROWSER is restricted to internal/operate-dual-browser/mcf-dual-browser-cockpit',
    );
  }
  if (inputs.authorizedScope !== true) {
    throw new McfPermissionDeniedError('MCF-OPERATE-DUAL-BROWSER requires authorizedScope=true');
  }
  for (const [rawKey, value] of Object.entries(inputs)) {
    const key = canonicalizeToolValue(rawKey);
    if (
      dualBrowserForbiddenInputs.has(key) &&
      value !== false &&
      value !== null &&
      value !== undefined
    ) {
      throw new McfPermissionDeniedError('MCF-OPERATE-DUAL-BROWSER forbids ' + key);
    }
  }
}

function assertVisualDesktopAuditBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (skillId !== 'MCF-AUDIT-VISUAL-DESKTOP') return;
  if (!['sentinelx', 'remote-desktop-commander'].includes(provider)) {
    throw new McfPermissionDeniedError(
      'MCF-AUDIT-VISUAL-DESKTOP requires an authorized desktop adapter',
    );
  }
  if (operation !== 'audit-desktop-visual') {
    throw new McfPermissionDeniedError(
      'MCF-AUDIT-VISUAL-DESKTOP permits only audit-desktop-visual',
    );
  }
  if (resource !== 'authorized-desktop-session') {
    throw new McfPermissionDeniedError(
      'MCF-AUDIT-VISUAL-DESKTOP is restricted to authorized-desktop-session',
    );
  }
}

function assertCodeBuddyBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  const identifiesCodeBuddy = provider === 'codebuddy' || operation === 'implement-change';
  if (!identifiesCodeBuddy) return;
  if (
    skillId !== 'MCF-IMPLEMENT-CHANGE' ||
    provider !== 'codebuddy' ||
    operation !== 'implement-change'
  ) {
    throw new McfPermissionDeniedError(
      'CodeBuddy execution is restricted to MCF-IMPLEMENT-CHANGE/implement-change',
    );
  }
  if (!isCanonicalGitHubRepositoryResource(resource)) {
    throw new McfPermissionDeniedError(
      'CodeBuddy execution requires a canonical repository resource',
    );
  }
}

function assertMcfContextAnalysisBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
): void {
  if (
    provider !== 'mcf-context' &&
    skillId !== 'MCF-CAPABILITY-GAP-ANALYSIS' &&
    skillId !== 'MCF-PROJECT-BOOTSTRAP'
  )
    return;

  const allowed =
    (skillId === 'MCF-CAPABILITY-GAP-ANALYSIS' &&
      provider === 'mcf-context' &&
      resource === 'capability-registry' &&
      operation === 'analyze-gaps') ||
    (skillId === 'MCF-PROJECT-BOOTSTRAP' &&
      provider === 'mcf-context' &&
      resource === 'project-bootstrap' &&
      operation === 'build-plan');
  if (!allowed) {
    throw new McfPermissionDeniedError(
      'MCF context analysis permits only read-only capability gap and bootstrap plan operations',
    );
  }
}

function assertGoogleBridgeBoundary(
  skillId: string,
  provider: string,
  operation: string,
  resource: string,
  inputs: Record<string, unknown>,
): void {
  if (
    provider !== 'mcf-google-bridge' &&
    skillId !== 'MCF-GOOGLE-CLOUD-READ' &&
    skillId !== 'MCF-GOOGLE-CLOUD-PROVISION'
  )
    return;

  if (provider !== 'mcf-google-bridge' || resource !== 'google-cloud') {
    throw new McfPermissionDeniedError(
      'Google Cloud actions require the local MCF Google Bridge resource',
    );
  }

  if (skillId === 'MCF-GOOGLE-CLOUD-READ') {
    if (!['status', 'list-projects'].includes(operation)) {
      throw new McfPermissionDeniedError(
        'Google Bridge read skill permits only status and list-projects',
      );
    }
    return;
  }

  if (skillId !== 'MCF-GOOGLE-CLOUD-PROVISION') {
    throw new McfPermissionDeniedError(
      'Google Bridge provisioning requires its dedicated MCF skill',
    );
  }

  const allowedOperations = new Set([
    'create-project',
    'enable-maps-apis',
    'create-maps-key',
    'inspect-maps-key',
  ]);
  if (!allowedOperations.has(operation)) {
    throw new McfPermissionDeniedError('Google Cloud provisioning operation is not allowlisted');
  }

  const projectId = inputs.projectId;
  const missionId = inputs.missionId;
  if (
    typeof projectId !== 'string' ||
    !/^mcf-[a-z][a-z0-9-]{3,24}[a-z0-9]$/u.test(projectId) ||
    inputs.approvedProjectId !== projectId ||
    typeof missionId !== 'string' ||
    !/^[a-z][a-z0-9-]{2,39}$/u.test(missionId)
  ) {
    throw new McfPermissionDeniedError(
      'Google Cloud provisioning requires the exact approved MCF project and mission scope',
    );
  }

  if (
    inputs.humanGateApproved !== true ||
    inputs.authorizedScope !== true ||
    inputs.sensitiveAuthorization !== true ||
    inputs.cloudAccountVerified !== true ||
    inputs.cloudTermsAccepted !== true
  ) {
    throw new McfPermissionDeniedError(
      'Google Cloud provisioning requires explicit human, account, terms and scoped authorization',
    );
  }

  if (inputs.billingEnabled === true || inputs.enableBilling === true) {
    throw new McfPermissionDeniedError(
      'Google Cloud billing changes are outside the provisioning skill boundary',
    );
  }

  if (operation === 'create-project') {
    const displayName = inputs.displayName;
    if (typeof displayName !== 'string' || displayName.length < 4 || displayName.length > 30) {
      throw new McfPermissionDeniedError('Google Cloud project display name is invalid');
    }
  }
}

const readOperations = ['read', 'get', 'list', 'search', 'inspect', 'status', 'fetch'];
const proposalOperations = [
  ...readOperations,
  'draft',
  'plan',
  'design',
  'create-contract',
  'execute-agent-team',
];
const destructiveOperations = [
  'delete',
  'drop',
  'truncate',
  'destroy',
  'charge',
  'publish',
  'release-public',
  'deploy-production',
  'rotate-secret',
  'expose-secret',
  'force-push',
  'merge',
];

@Injectable()
export class PermissionEngine {
  private readonly humanDelegation = new HumanDelegationGuard();

  assertAllowed(
    skill: McfSkillDefinition,
    agentId: string,
    tool: McfToolRequest,
    inputs: Record<string, unknown>,
  ): void {
    this.humanDelegation.assertAllowed(agentId, inputs);

    if (!skill.ownerAgents.includes(agentId)) {
      throw new McfPermissionDeniedError(`agent ${agentId} is not an owner of ${skill.skillId}`);
    }

    const provider = canonicalizeProvider(tool.provider);
    const allowedProviders = new Set(skill.allowedTools.map(canonicalizeProvider));
    const forbidden = new Set(skill.forbiddenTools.map(canonicalizeToolValue));
    const operation = canonicalizeToolValue(tool.operation);
    const resource = canonicalizeToolValue(tool.resource);

    if (provider !== 'internal' && !allowedProviders.has(provider)) {
      throw new McfPermissionDeniedError(
        `provider ${tool.provider} is not allowed by ${skill.skillId}`,
      );
    }

    if (forbidden.has(provider) || forbidden.has(operation)) {
      throw new McfPermissionDeniedError(
        `tool or operation is explicitly forbidden by ${skill.skillId}`,
      );
    }

    assertSecurityReviewBoundary(skill.skillId, provider, operation, resource);
    assertDebugIncidentBoundary(skill, provider, operation, resource, inputs);
    assertClosePhaseBoundary(skill, provider, operation, resource, inputs);
    assertDualBrowserBoundary(skill, provider, operation, resource, inputs);
    assertVisualDesktopAuditBoundary(skill.skillId, provider, operation, resource);
    assertCodeBuddyBoundary(skill.skillId, provider, operation, tool.resource);
    assertCodeBuddyImplementationBoundary(skill.skillId, provider, operation, tool.resource);
    assertLocalAgentTeamBoundary(skill.skillId, provider, operation, resource);
    assertGoogleBridgeBoundary(skill.skillId, provider, operation, resource, inputs);
    assertMcfContextAnalysisBoundary(skill.skillId, provider, operation, resource);
    assertAstryxDiscoveryBoundary(skill.skillId, provider, operation, resource);

    if (operation === 'query-ci' && skill.skillId !== 'MCF-RUN-TESTS') {
      throw new McfPermissionDeniedError('query-ci is restricted to MCF-RUN-TESTS');
    }

    if (operation === 'create-branch-pr') {
      if (skill.skillId !== 'MCF-GIT-PR-RELEASE' || provider !== 'github') {
        throw new McfPermissionDeniedError(
          'create-branch-pr is restricted to MCF-GIT-PR-RELEASE using GitHub',
        );
      }
      if (isProtectedBranchWrite(operation, inputs)) {
        throw new McfPermissionDeniedError(
          'create-branch-pr cannot target main or master as branch_ref',
        );
      }
    }

    if (isGitHubPrCollaborationOperation(operation)) {
      if (skill.skillId !== 'MCF-GIT-PR-RELEASE' || provider !== 'github') {
        throw new McfPermissionDeniedError(
          'PR collaboration writes are restricted to MCF-GIT-PR-RELEASE using GitHub',
        );
      }
      assertPrCollaborationInputs(operation, inputs);
    }

    assertStagingDeployInputs(skill.skillId, provider, operation, inputs);

    if (
      requiresCanonicalGitHubRepository(skill.skillId, provider, operation) &&
      !isCanonicalGitHubRepositoryResource(tool.resource)
    ) {
      throw new McfPermissionDeniedError(
        operation === 'query-ci'
          ? 'GitHub CI query requires a canonical owner/repository resource'
          : 'GitHub write requires a canonical owner/repository resource',
      );
    }

    if (
      operationMatches(operation, destructiveOperations) ||
      destructiveOperations.some((candidate) => resource.includes(candidate))
    ) {
      throw new McfPermissionDeniedError('destructive or public action requires a human gate');
    }

    if (
      skill.skillId === 'MCF-DEPLOY-VALIDATE' &&
      (isProductionTarget(inputs.target_environment) || resource.includes('production')) &&
      inputs.humanGateApproved !== true
    ) {
      throw new McfPermissionDeniedError('production deployment requires humanGateApproved=true');
    }

    if (
      provider === 'github' &&
      resource.endsWith('/main') &&
      operationMatches(operation, ['write', 'update', 'push', 'commit'])
    ) {
      throw new McfPermissionDeniedError('direct writes to main are forbidden');
    }

    switch (skill.permissionProfile) {
      case 'READ_ONLY':
        if (!operationMatches(operation, readOperations)) {
          throw new McfPermissionDeniedError('READ_ONLY permits only read operations');
        }
        break;
      case 'READ_AND_PROPOSE':
        if (!operationMatches(operation, proposalOperations)) {
          throw new McfPermissionDeniedError(
            'READ_AND_PROPOSE permits reads and non-persistent proposals only',
          );
        }
        break;
      case 'SCOPED_WRITE':
        if (
          !isExplicitReadOnlyScopedOperation(skill.skillId, operation) &&
          inputs.authorizedScope !== true &&
          provider !== 'internal'
        ) {
          throw new McfPermissionDeniedError('SCOPED_WRITE requires inputs.authorizedScope=true');
        }
        break;
      case 'SENSITIVE_CONTROLLED':
        if (inputs.sensitiveAuthorization !== true) {
          throw new McfPermissionDeniedError(
            'SENSITIVE_CONTROLLED requires explicit sensitive authorization',
          );
        }
        break;
      case 'HUMAN_GATE':
        if (inputs.humanGateApproved !== true) {
          throw new McfPermissionDeniedError('HUMAN_GATE requires humanGateApproved=true');
        }
        break;
      default: {
        const exhaustive: never = skill.permissionProfile;
        throw new McfPermissionDeniedError(`unknown permission profile: ${String(exhaustive)}`);
      }
    }
  }
}
