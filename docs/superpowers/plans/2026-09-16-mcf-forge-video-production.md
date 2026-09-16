# MCF Forge Video Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce 12 PT-BR educational Explainer episodes, each 7–10 minutes, and connect every verified playback source to the MCF Forge site catalog.

**Architecture:** Each episode has a versioned production package containing the teaching script, authored OPML, and non-secret production metadata. Scrimba Explainer is streamed incrementally; the first successful real-content append yields the shareable link, and final publication occurs only after playback verification.

**Tech Stack:** Explain Video Generator / Scrimba Explainer, OPML, Mermaid where useful, Markdown, Astro episode frontmatter.

**Spec:** `docs/superpowers/specs/2026-09-16-mcf-forge-course-site-design.md`

## Global Constraints

- Language: PT-BR; audience: technical beginners / junior programmers.
- Target duration per episode: 7–10 minutes.
- Rhythm: hook → analogy → diagram → technical demonstration → real mission error → correction → visual recap → next episode.
- Default Explainer narration is used for Season 1; future voice replacement must not require rewriting the site.
- Never include passwords, tokens, API keys, private identifiers, raw secrets, or sensitive terminal values.
- Do not commit Explainer `stream_token` values or other temporary capabilities.
- Mark an episode `published` only after its final Explainer output is playable.
- `localMediaPath` stays `null` unless a real exportable file is verified and copied locally.
- If an embed URL is not verified, keep `explainerEmbedUrl: null` and use the public Explainer link.

---
## File Structure

- `apps/mcf-forge/production/season-01/episode-XX/script.md` — final narration/visual script.
- `apps/mcf-forge/production/season-01/episode-XX/source.opml` — exact authored Explainer source.
- `apps/mcf-forge/production/season-01/episode-XX/production.json` — non-secret output metadata.
- `apps/mcf-forge/production/season-01/episode-XX/qa.md` — playback, pedagogy, and privacy review.
- `apps/mcf-forge/src/content/episodes/*.md` — public episode metadata updated after verification.

`production.json` uses this stable shape:

```json
{
  "guide": null,
  "explainerUrl": null,
  "explainerEmbedUrl": null,
  "exportUrl": null,
  "localMediaPath": null,
  "sha256": null,
  "generatedAt": null,
  "qaStatus": "planned"
}
```

### Task 1: Create the production package contract

**Files:**
- Create: `apps/mcf-forge/production/README.md`
- Create: `apps/mcf-forge/production/season-01/episode-01/production.json` through `episode-12/production.json`
- Create: `apps/mcf-forge/tests/production-contract.test.mjs`

**Interfaces:**
- Produces: 12 production directories with the exact JSON contract above.
- [ ] **Step 1: Write the failing production-contract test**

The test must enumerate `production/season-01/episode-01` through `episode-12`, parse each `production.json`, and assert exactly the seven keys shown above plus `qaStatus`.

- [ ] **Step 2: Run and verify failure**

Run: `cd apps/mcf-forge && node --test tests/production-contract.test.mjs`
Expected: FAIL because the production packages do not exist.

- [ ] **Step 3: Create all 12 production packages**

Initialize every JSON field to the exact values above. `README.md` must state that `stream_token` is transient and forbidden from committed metadata.

- [ ] **Step 4: Run the contract test**

Run: `cd apps/mcf-forge && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/production apps/mcf-forge/tests/production-contract.test.mjs
git commit -m "chore: add MCF Forge video production contract"
```

## Explainer execution rule for Tasks 2–13

For every episode: write `script.md`; privacy-review it; call `start_explainer_stream`; read the returned OPML contract completely; make the first `append_explainer_chunk` a real opening playback buffer; capture and report the returned link as progress; append only new OPML; call `finish_explainer_stream` with the returned guide; verify playback; save the exact authored OPML to `source.opml`; update non-secret `production.json`; then update the matching public episode frontmatter. Never persist the stream token.

### Task 2: Produce Episode 01 — O problema: dar um computador para uma IA

**Files:** `production/season-01/episode-01/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/01-o-problema.md`.

- [ ] **Step 1: Write the 7–10 minute PT-BR script** covering: a human assistant versus an agent with computer access; why autonomy without boundaries is dangerous; the workstation MCP objective; authenticated ≠ privileged; LEANDRO as final human authority; the high-level Internet → Gateway → HUMAN_GATE → tools flow; and the question Episode 02 will answer.
- [ ] **Step 2: Privacy-review the script** and ensure it contains no keys, passwords, UUIDs, private account IDs, or raw sensitive terminal output; record PASS/FAIL in `qa.md`.
- [ ] **Step 3: Open the Explainer stream** with title `IA com acesso ao computador: por quê?` and a PT-BR search description; read the complete returned OPML contract before authoring.
- [ ] **Step 4: Push a real opening section first**, capture the returned public Explainer URL, report it as a progress update, append the remaining OPML without resending prior chunks, then finish the stream with its guide id.
- [ ] **Step 5: Verify playback and narration**, save authored OPML, set `qaStatus: "passed"`, store only non-secret guide/output URLs, and keep export/local fields null unless a real file is exposed.
- [ ] **Step 6: Update public episode metadata** to `status: published` and set the verified Explainer fields; run `pnpm verify`.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 01"`.

### Task 3: Produce Episode 02 — MCP do zero

**Files:** `production/season-01/episode-02/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/02-mcp-do-zero.md`.

- [ ] **Step 1: Write the script** covering the restaurant analogy for client/server; MCP host/client/server roles; tools versus resources versus prompts; tool invocation lifecycle; capability discovery; why MCP does not automatically imply root access; and a diagram that prepares the governed architecture.
- [ ] **Step 2: Privacy-review** and record the result in `qa.md`.
- [ ] **Step 3: Start Explainer** with title `MCP do zero para programadores`; read the entire returned authoring contract.
- [ ] **Step 4: Append a real opening lesson**, capture/report its public link, append new OPML chunks only, and finish with the guide id.
- [ ] **Step 5: Verify playback**, save OPML and non-secret production metadata, then update episode frontmatter; local media stays null without a verified export.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 02"`.

### Task 4: Produce Episode 03 — Da ideia à arquitetura governada

**Files:** `production/season-01/episode-03/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/03-arquitetura-governada.md`.

- [ ] **Step 1: Write the script** covering the approved flow Internet → HTTPS/Tailscale Funnel → non-root MCP Gateway → authentication → manual ACK → HUMAN_GATE LEANDRO → 4h lease → tools/policy → local privileged executor; explain non-root gateway, separate root executor, one privileged agent, least privilege, and fail-closed behavior.
- [ ] **Step 2: Privacy-review** all diagrams and examples; use role names, not secret identifiers.
- [ ] **Step 3: Start Explainer** with title `Arquitetura governada para agentes`; read the full authoring contract.
- [ ] **Step 4: Append a substantive opening**, capture/report the link, append remaining OPML, and finish with the returned guide.
- [ ] **Step 5: Verify playback**, persist source OPML and safe output metadata, update episode frontmatter, and leave local media null unless an export is proven.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 03"`.

### Task 5: Produce Episode 04 — Como registrar um projeto dentro do MCF

**Files:** `production/season-01/episode-04/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/04-registrar-projeto-mcf.md`.

- [ ] **Step 1: Write the script** explaining project registry, project capsule, mission record, PIP, PRR, lifecycle `CANDIDATE`, why registration is governance rather than a folder copy, and how the remote-workstation project entered MCF without falsely claiming production readiness.
- [ ] **Step 2: Privacy-review** and exclude private IDs or credentials from registry examples.
- [ ] **Step 3: Start Explainer** with title `Registrando um projeto no MCF`; read the complete authoring contract.
- [ ] **Step 4: Push the real first teaching buffer**, capture/report the link, stream the remaining OPML, then finish with guide id.
- [ ] **Step 5: Verify playback**, store safe production metadata, update the public episode document, and keep unverified export fields null.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 04"`.

### Task 6: Produce Episode 05 — Como não depender da memória do agente

**Files:** `production/season-01/episode-05/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/05-memoria-e-continuidade.md`.

- [ ] **Step 1: Write the script** covering PROJECT-STATE, CONTINUITY, CHECKLIST, mission/checkpoint files, handoff, why chat memory is not a system of record, and the zero-context handoff proof as the real acceptance test.
- [ ] **Step 2: Privacy-review** examples and use only safe project-state data.
- [ ] **Step 3: Start Explainer** with title `Continuidade sem depender da memória`; read the full OPML contract.
- [ ] **Step 4: Push real opening content**, capture/report its link, append the rest without duplication, and finish with guide id.
- [ ] **Step 5: Verify playback**, save source/QA/output metadata, update episode frontmatter, and keep local-media fields null unless verified.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 05"`.

### Task 7: Produce Episode 06 — OAuth para agentes de IA

**Files:** `production/season-01/episode-06/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/06-oauth-para-agentes.md`.

- [ ] **Step 1: Write the script** explaining bearer tokens, JWT signature verification, JWKS, issuer, audience, expiration, scopes, RFC 7662 introspection, stable agent subject, and the distinction between authentication and privilege.
- [ ] **Step 2: Privacy-review** using synthetic token fragments only; never display a real bearer token or client secret.
- [ ] **Step 3: Start Explainer** with title `OAuth para agentes de IA`; read the complete authoring contract.
- [ ] **Step 4: Push a real opening explanation**, capture/report the link, append remaining OPML, and finish with guide id.
- [ ] **Step 5: Verify playback**, save safe metadata, update the episode frontmatter, and do not invent a local export.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 06"`.

### Task 8: Produce Episode 07 — Construindo a proteção HTTP do MCP

**Files:** `production/season-01/episode-07/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/07-protecao-http-mcp.md`.

- [ ] **Step 1: Write the script** covering `requireBearerAuth`, RFC 9728 protected-resource metadata, Host and Origin validation, request body cap, deterministic auth-sensitive rate limiting, and stripping bearer credentials before downstream MCP handling.
- [ ] **Step 2: Privacy-review** all HTTP examples with synthetic hosts and tokens.
- [ ] **Step 3: Start Explainer** with title `Protegendo um servidor MCP HTTP`; read the full authoring contract.
- [ ] **Step 4: Push real opening content**, capture/report the public link, append the remaining OPML, and finish with guide id.
- [ ] **Step 5: Verify playback**, save production artifacts, update frontmatter, and keep local media null without a verified export.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 07"`.

### Task 9: Produce Episode 08 — Quando os testes encontram falhas reais

**Files:** `production/season-01/episode-08/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/08-testes-e-falhas.md`.

- [ ] **Step 1: Write the script** telling the real review story: bearer removed from normal headers but still present in `rawHeaders`; loopback Host acceptance contradicted the public-host plan; the fixes; and why the first targeted tests then failed because the test harness itself still sent a loopback Host.
- [ ] **Step 2: Privacy-review** code/log excerpts and replace any sensitive values with explicit synthetic examples.
- [ ] **Step 3: Start Explainer** with title `Testes que acharam falhas no MCP`; read the full authoring contract.
- [ ] **Step 4: Push a real opening**, capture/report its link, append remaining OPML, and finalize with guide id.
- [ ] **Step 5: Verify playback**, save safe artifacts and metadata, update the episode document, and leave unverified exports null.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 08"`.

### Task 10: Produce Episode 09 — Subagentes e revisão independente

**Files:** `production/season-01/episode-09/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/09-subagentes-e-revisao.md`.

- [ ] **Step 1: Write the script** explaining implementer versus spec reviewer versus quality reviewer, why independent review catches different failure classes, fresh-context review, human gates, and how evidence is required before declaring work complete.
- [ ] **Step 2: Privacy-review** and keep examples generic where identities add no learning value.
- [ ] **Step 3: Start Explainer** with title `Subagentes e revisão independente`; read the complete OPML contract.
- [ ] **Step 4: Push substantive opening content**, capture/report its link, append remaining OPML, and finish with guide id.
- [ ] **Step 5: Verify playback**, save artifacts and safe metadata, update frontmatter, and keep local export null unless verified.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 09"`.

### Task 11: Produce Episode 10 — Quando a infraestrutura atrapalha

**Files:** `production/season-01/episode-10/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/10-infraestrutura-e-diagnostico.md`.

- [ ] **Step 1: Write the script** covering runtime/tool mismatch, model-router dependency, usage limits, the 9Router probe that returned 401 when credentials were absent, remote-channel instability, and the diagnostic lesson: separate product bug, harness bug, credential issue, and infrastructure outage before changing code.
- [ ] **Step 2: Privacy-review** and omit real keys, auth headers, and account identifiers.
- [ ] **Step 3: Start Explainer** with title `Quando a infraestrutura atrapalha`; read the entire authoring contract.
- [ ] **Step 4: Push a real opening section**, capture/report the link, append remaining OPML, and finalize with guide id.
- [ ] **Step 5: Verify playback**, persist safe output metadata, update the episode frontmatter, and leave local fields null without export evidence.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 10"`.

### Task 12: Produce Episode 11 — CI, PR e evidência antes do merge

**Files:** `production/season-01/episode-11/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/11-ci-pr-e-evidencia.md`.

- [ ] **Step 1: Write the script** covering RED/GREEN verification, clean checks, PR review gates, why a merged registration PR is evidence of one state transition rather than proof that the whole workstation is production-ready, and the principle “evidence before assertion”.
- [ ] **Step 2: Privacy-review** PR screenshots/log excerpts; show only public-safe commit/PR information.
- [ ] **Step 3: Start Explainer** with title `CI e evidência antes do merge`; read the complete authoring contract.
- [ ] **Step 4: Push a real opening lesson**, capture/report the public link, append remaining OPML, and finish with guide id.
- [ ] **Step 5: Verify playback**, persist source/QA/output metadata, update episode frontmatter, and keep unverified export fields null.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 11"`.

### Task 13: Produce Episode 12 — De projeto local a workstation governada

**Files:** `production/season-01/episode-12/{script.md,source.opml,production.json,qa.md}`; modify `src/content/episodes/12-workstation-governada.md`.

- [ ] **Step 1: Write the script** summarizing the current verified state and the remaining roadmap: OAuth review completion, Keycloak, manual ACK authorization, HUMAN_GATE UI and 4h lease, policy/control plane, user/root executors, filesystem/terminal/git/dev tools, system/network/docker, audit, systemd hardening, Tailscale publication, and E2E/recovery acceptance.
- [ ] **Step 2: Explicitly distinguish completed, in-review, and planned work** so the course does not present roadmap items as implemented facts; privacy-review all diagrams.
- [ ] **Step 3: Start Explainer** with title `Da máquina local ao agente governado`; read the entire OPML contract.
- [ ] **Step 4: Push a substantive opening**, capture/report the link, append remaining OPML, and finalize with guide id.
- [ ] **Step 5: Verify playback**, save safe artifacts/metadata, update episode frontmatter, and keep local fields null unless an actual export exists.
- [ ] **Step 6: Run** `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 7: Commit** with `git commit -m "content: publish MCF Forge episode 12"`.

### Task 14: Run Season 1 production acceptance

**Files:**
- Create: `apps/mcf-forge/production/season-01/ACCEPTANCE.md`
- Modify only episode metadata that fails acceptance.

- [ ] **Step 1: Verify all 12 production packages** contain `script.md`, `source.opml`, `production.json`, and `qa.md`; every `qaStatus` must be `passed`.
- [ ] **Step 2: Verify every public episode** has `status: published` and a non-null `explainerUrl`; `explainerEmbedUrl` may be null; `localMediaPath` may be null.
- [ ] **Step 3: Open every verified Explainer URL** and confirm final generation is complete and narration is playable; record one PASS line per episode in `ACCEPTANCE.md`.
- [ ] **Step 4: Check duration and pedagogy**: each episode targets 7–10 minutes, uses beginner-first explanation, includes at least one visual/diagram where the concept benefits from it, and ends with a recap/transition.
- [ ] **Step 5: Run the site release gate** with `cd apps/mcf-forge && pnpm verify`; expected PASS.
- [ ] **Step 6: Commit** with `git commit -m "test: accept MCF Forge season 1 content"`.

## Video Plan Completion Gate

Season 1 is ready for OCI publication only when all 12 Explainer outputs are verified playable, all public episode metadata matches the real media state, and `pnpm verify` passes. A missing MP4 does not block release; a fake or unverified MP4 reference does.
