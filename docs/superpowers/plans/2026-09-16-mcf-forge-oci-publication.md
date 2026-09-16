# MCF Forge OCI Publication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the verified static MCF Forge course publicly on the cloud workstation without coupling the course release lifecycle to operational MCF/MCP services.

**Architecture:** Build locally, transfer an immutable release directory to the cloud target, switch a `current` symlink atomically, and expose that directory through the already-present static web layer discovered at execution time. The publication process is fail-safe: discovery is read-only, releases are additive, and a failed health check rolls back the symlink.

**Tech Stack:** Astro static output, SSH/Tailscale transport, POSIX shell, SHA-256 checksums, existing cloud web-serving layer, public HTTPS path.

**Spec:** `docs/superpowers/specs/2026-09-16-mcf-forge-course-site-design.md`

## Global Constraints

- Target account: operational cloud user `ubuntu`; target host is resolved through the existing `mcf-vps-control`/Tailscale path during discovery.
- Public access must not require Vercel login or a ChatGPT session.
- Course files must live outside active MCF, MCP, Keycloak, executor, and control-plane directories.
- Do not restart unrelated operational services.
- Do not expose SSH, filesystem browsing, admin endpoints, credentials, or private service ports.
- A deploy is successful only after the public URL returns the expected MCF Forge page and at least one verified episode playback path works.
- No new privileged package installation is allowed unless discovery proves no suitable serving layer exists and LEANDRO gives a separate explicit approval for that infrastructure change.

---

## File Structure

- `apps/mcf-forge/deploy/oci/discover.sh` — read-only remote facts.
- `apps/mcf-forge/deploy/oci/package-release.sh` — deterministic release bundle/checksum.
- `apps/mcf-forge/deploy/oci/deploy.sh` — upload, extract, symlink switch, rollback.
- `apps/mcf-forge/deploy/oci/healthcheck.sh` — public acceptance probe.
- `apps/mcf-forge/deploy/oci/README.md` — operator contract.
- `apps/mcf-forge/deploy/oci/discovery.example.env` — non-secret variable contract only.

### Task 1: Discover the cloud publication surface read-only

**Files:**
- Create: `apps/mcf-forge/deploy/oci/discover.sh`
- Create: `apps/mcf-forge/deploy/oci/discovery.example.env`
- Create: `apps/mcf-forge/tests/oci-discovery-contract.test.mjs`

**Interfaces:**
- Produces a local non-secret fact file with `TARGET_SSH`, `REMOTE_USER`, `REMOTE_HOSTNAME`, `TAILSCALE_DNS`, `WEB_SERVER`, `PUBLIC_MODE`, and `PUBLIC_URL`.
- Makes no remote changes.

- [ ] **Step 1: Write a failing contract test**

The test must read `discovery.example.env` and assert those seven variable names exist with empty/example-safe values and contain no password/token fields.

- [ ] **Step 2: Run the test and verify failure**

Run: `cd apps/mcf-forge && node --test tests/oci-discovery-contract.test.mjs`
Expected: FAIL before deployment files exist.

- [ ] **Step 3: Implement read-only discovery**

`discover.sh` must use SSH as `ubuntu` and collect only: `hostname`, `uname -a`, `id -un`, presence/active state of nginx/caddy/apache, `ss -ltn`, `tailscale status --json`, `tailscale serve status`, and `tailscale funnel status`. It must not call install, edit, enable, restart, serve, or funnel mutation commands.

- [ ] **Step 4: Run discovery against the existing target path**

Try `ubuntu@mcf-vps-control`; if the SSH alias is unavailable, use the already-known Tailscale address for that same node. Save the resulting safe facts locally in an ignored `discovery.env`; do not commit SSH material or credentials.

- [ ] **Step 5: Gate the plan on evidence**

Proceed only when the target user is `ubuntu`, a public HTTPS route can be identified or configured using already-installed components, and a dedicated course directory can be created without touching active MCF paths. If a new privileged package is required, stop for LEANDRO approval.

- [ ] **Step 6: Commit discovery tooling only**

```bash
git add apps/mcf-forge/deploy/oci/discover.sh apps/mcf-forge/deploy/oci/discovery.example.env apps/mcf-forge/tests/oci-discovery-contract.test.mjs
git commit -m "chore: add OCI publication discovery gate"
```

### Task 2: Build and package an immutable site release

**Files:**
- Create: `apps/mcf-forge/deploy/oci/package-release.sh`
- Create: `apps/mcf-forge/tests/package-release.test.mjs`

**Interfaces:**
- Consumes: verified `apps/mcf-forge/dist/`.
- Produces: `release/mcf-forge-<git-sha>.tar.gz` and matching `.sha256`.

- [ ] **Step 1: Write a failing packaging test**

The test must invoke `package-release.sh` against a temporary sample `dist/`, then assert one tarball and one checksum file exist and that `sha256sum -c` succeeds.

- [ ] **Step 2: Implement the package script**

The script must require a clean successful `pnpm verify`, derive `RELEASE_ID=$(git rev-parse --short=12 HEAD)`, recreate `release/`, archive only the contents of `dist/`, and write `mcf-forge-${RELEASE_ID}.tar.gz.sha256`.

- [ ] **Step 3: Run the package test and real build**

Run: `cd apps/mcf-forge && pnpm verify && node --test tests/package-release.test.mjs && ./deploy/oci/package-release.sh`
Expected: PASS and checksum verifies.

- [ ] **Step 4: Commit**

```bash
git add apps/mcf-forge/deploy/oci/package-release.sh apps/mcf-forge/tests/package-release.test.mjs
git commit -m "build: package immutable MCF Forge release"
```

### Task 3: Upload releases and switch atomically

**Files:**
- Create: `apps/mcf-forge/deploy/oci/deploy.sh`
- Create: `apps/mcf-forge/tests/deploy-contract.test.mjs`

**Interfaces:**
- Remote layout: `/home/ubuntu/mcf-forge/releases/<release-id>/` and symlink `/home/ubuntu/mcf-forge/current`.
- Produces: additive release directories; does not delete previous release during deployment.

- [ ] **Step 1: Write a failing deploy-contract test**

The test must read `deploy.sh` and assert it contains the dedicated remote root `/home/ubuntu/mcf-forge`, a `releases/` directory, a `current` symlink switch, checksum verification before activation, and no reference to operational MCF service restart commands.

- [ ] **Step 2: Implement safe upload/extract**

`deploy.sh` must load ignored `discovery.env`, upload the tarball/checksum to a temporary path under `/home/ubuntu/mcf-forge/incoming/`, verify SHA-256 remotely, create `/home/ubuntu/mcf-forge/releases/$RELEASE_ID`, and extract there.

- [ ] **Step 3: Implement atomic activation and rollback pointer**

Before switching, record `PREVIOUS_TARGET=$(readlink -f /home/ubuntu/mcf-forge/current || true)`. Activate with `ln -sfn /home/ubuntu/mcf-forge/releases/$RELEASE_ID /home/ubuntu/mcf-forge/current`. Do not remove `PREVIOUS_TARGET`.

- [ ] **Step 4: Dry-run the local contract tests**

Run: `cd apps/mcf-forge && node --test tests/deploy-contract.test.mjs && bash -n deploy/oci/deploy.sh`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/deploy/oci/deploy.sh apps/mcf-forge/tests/deploy-contract.test.mjs
git commit -m "feat: add atomic MCF Forge cloud deploy"
```

### Task 4: Bind the release to the verified public HTTPS layer

**Files:**
- Create: `apps/mcf-forge/deploy/oci/README.md`
- Modify: ignored `apps/mcf-forge/deploy/oci/discovery.env` with the discovered non-secret public URL/mode.

**Interfaces:**
- Consumes: `/home/ubuntu/mcf-forge/current` and Task 1 discovery facts.
- Produces: one public HTTPS route to the course; does not expose an admin surface.

- [ ] **Step 1: Choose the serving path from measured facts**

Preferred order: use the already-installed Tailscale Serve/Funnel capability if it can expose the static directory directly; otherwise use an already-running nginx or Caddy instance with a dedicated MCF Forge route/vhost. Do not install a new web server under this task.

- [ ] **Step 2: Validate the exact command before mutation**

Read the installed tool's local help/config syntax (`tailscale serve --help`, `tailscale funnel --help`, `nginx -T`, or `caddy adapt`) and record the intended route in `README.md`. The route must point only to `/home/ubuntu/mcf-forge/current` or a read-only equivalent.

- [ ] **Step 3: Apply only the dedicated course binding**

Do not alter ports/routes used by DSH, 9Router, MCP, Keycloak, or control-plane services. If the chosen serving layer requires privileged config outside an already-authorized path, stop for LEANDRO approval before changing it.

- [ ] **Step 4: Confirm public/no-login access**

From outside the cloud host, request the discovered `PUBLIC_URL` and verify it returns the MCF Forge home page without authentication.

- [ ] **Step 5: Commit only documentation/config templates that contain no secrets**

```bash
git add apps/mcf-forge/deploy/oci/README.md
git commit -m "docs: document MCF Forge public serving path"
```

### Task 5: Add public health check and rollback

**Files:**
- Create: `apps/mcf-forge/deploy/oci/healthcheck.sh`
- Modify: `apps/mcf-forge/deploy/oci/deploy.sh`
- Create: `apps/mcf-forge/tests/healthcheck-contract.test.mjs`

**Interfaces:**
- Consumes: `PUBLIC_URL`, current release id, previous release target.
- Produces: success only when public content and one published episode path are reachable; otherwise restores previous symlink.

- [ ] **Step 1: Write a failing health-check contract test**

The test must assert `healthcheck.sh` checks HTTP success, the text `MCF Forge`, and at least one `/episodes/` route; it must also assert `deploy.sh` contains a rollback symlink command executed when the health check fails.

- [ ] **Step 2: Implement the public probe**

`healthcheck.sh` must use `curl --fail --silent --show-error --location` against `${PUBLIC_URL}/` and one known published episode route, then verify the home response contains `MCF Forge`.

- [ ] **Step 3: Wire rollback into deployment**

After activation, run `healthcheck.sh`. On failure and when `PREVIOUS_TARGET` is non-empty, restore `/home/ubuntu/mcf-forge/current` to that previous target and exit non-zero. Never hide a failed deployment behind a success exit code.

- [ ] **Step 4: Run local verification**

Run: `cd apps/mcf-forge && node --test tests/healthcheck-contract.test.mjs && bash -n deploy/oci/healthcheck.sh deploy/oci/deploy.sh`
Expected: PASS.

- [ ] **Step 5: Perform the real release and public acceptance**

Run the package script, deploy script, then public health check. Verify desktop and mobile rendering manually from the public URL and play at least Episode 01 through its selected media path.

- [ ] **Step 6: Commit**

```bash
git add apps/mcf-forge/deploy/oci apps/mcf-forge/tests/healthcheck-contract.test.mjs
git commit -m "test: add MCF Forge deploy health and rollback"
```

## OCI Publication Completion Gate

Publication is complete only when: the public HTTPS URL is reachable without login; the page is served from the cloud release path; `pnpm verify` passes; all 12 published episode routes resolve; at least one verified media path plays end-to-end; the previous release remains available for rollback; and no operational MCF/MCP service was restarted as part of the course deploy.
