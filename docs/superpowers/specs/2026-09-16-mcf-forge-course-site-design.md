# MCF Forge — Course & OCI Site Design

Date: 2026-09-16
Status: Approved in-chat; awaiting written-spec review
Owner: LEANDRO

## 1. Purpose

MCF Forge turns the current remote-workstation MCP mission into an educational series for junior programmers. The content must reorganize the real conversation into a clear learning path instead of replaying it chronologically.

The course must teach both concepts and implementation: MCP foundations, governed agent architecture, OAuth protection, HTTP hardening, MCF continuity, review discipline, CI evidence, and the roadmap toward a production workstation.

The public site will run on LEANDRO's OCI/cloud workstation and act as the canonical course portal.

## 2. Product identity

Name: **MCF Forge — Engenharia de Agentes Governados**

Tagline: **Do primeiro MCP à construção de uma workstation remota, segura e operável por agentes de IA.**

Primary audience: junior programmers and technical beginners.

Teaching style: simple analogies first, then diagrams, then concrete implementation details.

All user-facing course content, narration, navigation, and explanatory text must be in Brazilian Portuguese; established technical terms may remain in English when that improves accuracy.

## 3. Course structure

The first season contains 12 episodes, each targeting 7–10 minutes.

1. **O problema: dar um computador para uma IA** — workstation MCP, autonomy versus human control.
2. **MCP do zero** — client, server, tools, resources, prompts, and beginner analogies.
3. **Da ideia à arquitetura governada** — Gateway, executors, HUMAN_GATE, leases, and least privilege.
4. **Como registrar um projeto dentro do MCF** — registry, capsule, lifecycle, and continuity.
5. **Como impedir que um projeto dependa da memória do agente** — PROJECT-STATE, CONTINUITY, CHECKLIST, handoff, zero-context proof.
6. **OAuth para agentes de IA** — JWT, JWKS, issuer, audience, scopes, and introspection.
7. **Construindo a proteção HTTP do MCP** — bearer auth, Host, Origin, body limits, rate limits, RFC 9728.
8. **Quando os testes encontram falhas de segurança reais** — rawHeaders, bearer leakage, loopback Host, and TDD.
9. **Subagentes e revisão independente** — implementer, spec reviewer, quality reviewer, and gates.
10. **Quando a infraestrutura atrapalha o desenvolvimento** — runtime/tooling failures, model routing, and diagnosis.
11. **CI, PR e evidência antes do merge** — GitHub Actions, verification, PR evidence, and acceptance.
12. **De projeto local a workstation governada** — current state, remaining tasks, Keycloak, executors, audit, systemd, Tailscale, and E2E.

Every episode follows the same instructional rhythm:

**hook → analogy → diagram → technical demonstration → real mission error → correction → visual recap → next episode.**

## 4. Video production model

Explainer is the primary production engine for Season 1. Initial narration uses the default available voice in Portuguese; the architecture must allow later replacement by LEANDRO's cloned voice without rebuilding the whole course.

The media strategy is hybrid:

- Primary playback: hosted Explainer output embedded or linked from each episode page.
- Local fallback: when Explainer exposes a downloadable/exportable video asset, copy that asset into the OCI media library and prefer it as the local playback source.
- The site must never claim that a local MP4 exists unless an actual export URL or file is verified.
- If Explainer only exposes a hosted page/player, the OCI site still hosts the complete course shell, metadata, navigation, summaries, chapter notes, and links/player integration.

No secrets, API keys, private identifiers, or sensitive operational credentials may appear in the videos.

## 5. Site architecture

Recommended stack: **Astro static site**.

The site is generated as static HTML/CSS/JS and served from the OCI/cloud workstation behind the existing web-serving layer selected during implementation discovery.

No database, CMS, authentication service, or server-side application runtime is required for V1.

The educational site must remain isolated from the active MCF runtime and workstation MCP services. Deployment must use its own directory, build output, and web route/virtual host so course changes cannot restart or overwrite operational MCF services.

## 6. Content model

Episode content should be data-driven so new seasons can be added without changing page templates.

Each episode record must include at least:

- episode number and slug
- title and short description
- duration target
- learning objectives
- chapters
- key concepts
- Explainer URL/player reference when available
- local media path when a verified export exists
- transcript or structured notes
- status: planned, producing, published, or revised

A single media-selection component decides which source to render. Local verified media takes precedence; otherwise the hosted Explainer source is used.

## 7. UX and visual language

Visual direction: **futuristic MCF**, dark interface, restrained neon accents, technical diagrams, agent/network motifs, terminals, and architecture flows. Avoid decorative cyberpunk effects that reduce readability.

Desktop is primary, but every episode page must remain readable and playable on mobile.

The home page presents the season as a learning path. Episode pages provide the player, chapter navigation, key takeaways, previous/next controls, and a clear indication of media source when useful.

Text blocks must stay short. Code examples should be enlarged, focused, and limited to the lines needed to explain the concept.

## 8. Data flow

1. The approved conversation and project evidence are distilled into a script outline per episode.
2. Each episode is authored in Explainer as a standalone educational unit.
3. The resulting hosted playback URL is recorded in the episode metadata.
4. If an exportable media asset exists, it is copied to the OCI media directory and its checksum/path are recorded.
5. Astro builds the course from episode metadata and templates.
6. The OCI web server serves the generated static site and any verified local media.

This flow deliberately separates **content production**, **media acquisition**, and **site publication** so a failure in one layer does not corrupt the others.

## 9. Failure and fallback behavior

- If Explainer generation fails, the episode remains in `producing` state and is not presented as published.
- If the hosted Explainer player is unavailable, a verified local media file may be used automatically.
- If no local export exists, the page must show a clear playback-unavailable state rather than a broken fake player.
- Missing episode metadata must fail the build instead of silently generating incomplete pages.
- A failed site build or deploy must not modify the currently served release.
- Publication should use a release directory/symlink or equivalent atomic switch when supported by the discovered OCI web stack.

## 10. Security and privacy

The course is public, but publication must not widen access to the operational workstation or MCF control plane.

Course deployment therefore follows these rules:

- static content only in V1
- no reuse of MCF service credentials
- no private SSH, OAuth, API, Tailscale, database, or model-provider secrets in source or media
- no operational admin panel exposed publicly
- no direct filesystem browsing from the course site
- no coupling that allows a course deploy to restart MCP, Keycloak, executors, or control-plane services

Any screenshots or terminal snippets must be reviewed for sensitive values before publication.

## 11. Testing and acceptance

Before publication, the implementation plan must include checks for:

- Astro build succeeds from a clean checkout
- all 12 episode routes resolve
- metadata validation rejects incomplete episodes
- hosted Explainer fallback and local-media precedence behave as specified
- desktop and mobile layouts remain readable
- no broken internal navigation
- no secrets detected in generated output or committed course assets
- deployment health check returns the expected public page after release

A release is complete only when the public OCI URL is reachable without login and the published episodes actually play through one of the verified media paths.

## 12. Scope boundaries

V1 intentionally does **not** include:

- user accounts or course login
- progress synchronization across devices
- comments, ratings, certificates, quizzes, or payments
- a CMS or database
- a public administration panel
- automatic voice cloning
- automatic upload to third-party social platforms

These can be separate future projects after Season 1 is stable.

## 13. Implementation sequence

The implementation plan should separate the work into independently verifiable phases:

1. inspect the current OCI web stack and choose the isolated publication path
2. scaffold and test the Astro course shell
3. define episode schema and render all 12 episode routes from validated metadata stubs
4. produce the 12 Explainer episodes from approved scripts
5. record hosted playback references and acquire local exports where actually available
6. integrate hybrid playback and final course content
7. build, security-scan, deploy atomically to OCI, and run public acceptance checks

No implementation phase may modify the active remote-workstation MCP mission unless a separate approved change explicitly requires it.
