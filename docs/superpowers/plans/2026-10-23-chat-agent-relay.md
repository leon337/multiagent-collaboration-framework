# Three CHAT Relay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a local experimental transport for three active ChatGPT sessions, retaining MCF mission authority and verifiable submissions.
**Architecture:** PostgreSQL transport tables reference the existing canonical mission. A Nest controller and a private-config CLI transport bounded commands; no shell or LLM API is executed by the broker. Submissions require coordinator acceptance before fan-in, and expired leases require explicit reconciliation.
**Tech Stack:** Existing Node24/TypeScript/Nest/Fastify/PostgreSQL16/Zod/Vitest; Node built-ins CLI; no new npm dependencies.
**Spec:** docs/superpowers/specs/2026-10-23-chat-agent-relay-design.md (approved by LEANDRO in this conversation, 2026-10-23).

## Global Constraints
- disabled-by-default, loopback, fora de produção.
- Nenhum runtime, ledger de missão ou painel Mission Control paralelo.
- Servidor não executa comandos de shell recebidos como mensagem.
- Uma instrução inicial em cada CHAT é necessária; o canal não desperta por conta própria um chat encerrado nem supera cotas.
- Credencial de canal prova posse do canal, não identidade criptográfica de modelo, origem CHAT ou cognição independente.
- Sem API paga, credenciais de provedores, merge, deploy ou alteração de serviços alheios.
- Os achados P1/P2 da bridge continuam abertos; este trabalho usa worktree separado.
- NODE_ENV=test and MCF_CHAT_RELAY_ENABLED=true are mandatory for this lab adapter; runtime production behavior remains unchanged.
- No product UI is created; the existing three CHAT views are consumers, not a new Mission Control.

## Review Focus
- Session inactive: show missing/expired heartbeat, never invent an active agent.
- Same task requested concurrently: only one lease; no automatic re-execution after timeout.
- Submission is not approval: dependencies release only after coordinator accepts the exact result digest.
- Mission cancelled/version changed: fail closed before handing out work; do not copy mission execution state.
- Token/config/URL misuse: private files, origin/host/peer checks, bounded JSON, no secrets in browser/argv/log.

## File Structure and interfaces
Server files under apps/rede-social-agentes/apps/server/src/mcf-runtime/:
- chat-agent-relay.contracts.ts: strict config/command schemas, roles, RelayError.
- chat-agent-relay.service.ts: PostgreSQL transactions, auth and state transitions.
- chat-agent-relay.controller.ts: POST v1/mcf/chat-relay/command only; loopback/origin/auth/error boundaries.
- chat-agent-relay.config.ts: read one explicit private lab config, no .env lookup.
- chat-agent-relay.integration.test.ts and chat-agent-relay.controller.test.ts.
Modify mcf-runtime.module.ts only for service/controller registration; disabled mode performs no DB access.
Migration packages/database/migrations/0032_mcf_chat_agent_relay.sql adds transport run/delivery/audit tables referencing mcf_missions.
CLI ops/chat-agent-relay.mjs plus ops/chat-agent-relay.test.mjs uses private per-role config files and stdin JSON, never secrets in args.
Lab bootstrap/runner and runbook live under apps/rede-social-agentes/ops; isolated artifacts in artifacts/phases/PHASE-08-CHAT-AGENT-RELAY.

Service public interface:
RelayRole = coordinator|implementation|review|validation.
RelayConfig = {runId,missionId,expiresAt,leaseMs,maxLeaseMs,workspaceRoots:{implementation,review,validation},roleAgents:{implementation,review,validation},credentials:{coordinator,implementation,review,validation}}.
new ChatAgentRelayService(database:DatabaseService, config:RelayConfig|null).
authorize(token:string):RelayRole (checks enabled/test/config freshness before auth).
initialize():Promise<void> (existing mission+selected agents, run binding idempotent).
command(role:RelayRole, input:unknown):Promise<Record<string,unknown>>.
RelayError(status:number,code:string) carries only bounded public errors.

Commands:
enqueue{taskId,phaseId,recipient,baseSha,objective,allowedPaths,dependsOn}; workspaceRoot and missionVersion derive server-side.
claim{}; heartbeat{taskId,version,leaseToken,progress}; submit{taskId,version,leaseToken,result:{summary,commitSha,artifacts:[{path,digest}],checks:[{command,exitCode}]}};
block{taskId,version,leaseToken,reason}; status{}; accept{taskId,version,resultDigest};
requeue{taskId,version,reconciliationNote}; control{mode:RUNNING|PAUSED|STOPPED}.
All include op discriminator; strict unknown-key rejection. Max200 tasks/run, body32KiB, bounded strings/arrays. Enqueue dependencies must already exist in same run, preventing cycles. Exactly one active lease per recipient. Expired work becomes BLOCKED_EXPIRED; requeue requires coordinator and increments version.
phaseId is a reserved correlation ID until a real canonical runtime execution creates that phase; never fake a canonical phase/receipt or mark mission completed. Transport acceptance does not validate external execution evidence.
CLI envelope config includes URL (exact loopback endpoint), role credential, expiresAt, runId; lease token stored only in private local state and omitted from normal stdout.

### Task1: Durable transport and negative concurrency coverage
- [ ] Write integration tests for missing/terminal/version-stale mission, role bindings, transactional claim race, dependencies, stale lease/result, idempotent submit, exact-digest acceptance, stop/restart.
- [ ] Run failing tests against fresh disposable DB.
- [ ] Implement schemas, migration and service using DatabaseService.transaction, per-run locking, parameterized SQL. Never spawn subprocesses.
- [ ] Retest and commit only owned files.

### Task2: Authenticated local endpoint and connector CLI
- [ ] Write HTTP negative tests: disabled/prod, no token, wrong token, remote peer/Host/Origin, extra keys, overlong bodies and role escalation.
- [ ] Implement config loader and controller and register with existing module.
- [ ] Implement CLI with private config and per-role lease cache; stdin JSON; poll capped at300sec, no automatic execution; status/claim/heartbeat/submit/block only for worker credentials.
- [ ] Test CLI secret non-disclosure, private-file/symlink rejection, invalid endpoint, bounded timeout, leases and errors.
- [ ] Run affected tests/typecheck/lint/format and commit.

### Task3: Real isolated lab and evidence
- [ ] Prepare dedicated PG16 private cluster with random synthetic credentials, official migrations twice, existing MissionRuntimeService for canonical mission creation.
- [ ] Bootstrap private coordinator+three role configs and three isolated worktrees; start a loopback test server only, with clean allowlisted env and no personal services touched.
- [ ] Exercise three distinct synthetic HTTP/CLI consumers, coordinator fan-in, expired lease, auth failures, pause/stop and reconstruction after server/pool restart.
- [ ] Preserve logs, candidate SHA, source hashes and cleanup/retention status; never label synthetic consumers as real CHATs.
- [ ] Independent review and fixes, then connector handoff prompts for three real CHAT sessions. Since ChatGPT UI automation was denied, initial prompts go through LEANDRO; this is one-time activation, not recurring relay.
- [ ] If real CHAT activation requires LEANDRO, deliver working verified local channel and exact bounded startup prompts after all independent work is complete. Report three-CHAT E2E as pending until actual evidence arrives.
