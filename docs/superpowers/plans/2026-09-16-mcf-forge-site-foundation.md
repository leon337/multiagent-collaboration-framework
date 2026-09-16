# MCF Forge Site Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the public static MCF Forge course portal in Astro with 12 data-driven episode routes and verified hybrid media selection.

**Architecture:** A self-contained Astro static application lives at `apps/mcf-forge/`. Episode metadata is validated through an Astro content collection; one pure media selector chooses local media first, then an Explainer source, then an unavailable state.

**Tech Stack:** Astro static output, TypeScript, Astro content collections + Zod, Node test runner, CSS, pnpm.

**Spec:** `docs/superpowers/specs/2026-09-16-mcf-forge-course-site-design.md`

## Global Constraints

- Public-facing copy, narration metadata, labels, and instructional content are PT-BR.
- V1 is static: no database, CMS, login, server runtime, public admin panel, comments, payments, or progress sync.
- Course code and deploys must not restart or overwrite operational MCF, MCP, Keycloak, executor, or control-plane services.
- Local video is selected only when a verified local asset exists; otherwise use the verified Explainer source.
- Never publish secrets, API keys, private identifiers, or operational credentials.
- Desktop-first visual design must remain readable and playable on mobile.
- Notebook execution is sequential and resource-conservative: no dev server during implementation gates, low process priority for install/check/build, and RAM/load checked before heavy commands.
- Dependency build scripts are deny-by-default; only `esbuild` is allowlisted for Task 1.

---

## File Structure

- `apps/mcf-forge/.gitignore` — generated-artifact boundary.
- `apps/mcf-forge/package.json` — app scripts and dependencies.
- `apps/mcf-forge/pnpm-workspace.yaml` — explicit dependency build-script allowlist.
- `apps/mcf-forge/astro.config.mjs` — static Astro configuration.
- `apps/mcf-forge/src/content.config.ts` — episode schema.
- `apps/mcf-forge/src/content/episodes/*.md` — canonical public episode metadata/notes.
- `apps/mcf-forge/src/lib/media.mjs` — deterministic media-source selection.
- `apps/mcf-forge/src/components/MediaPlayer.astro` — local/embed/link/unavailable renderer.
- `apps/mcf-forge/src/pages/index.astro` and `src/pages/episodes/[slug].astro` — course routes.
- `apps/mcf-forge/src/styles/global.css` — visual system.
- `apps/mcf-forge/tests/*.test.mjs` — behavior tests.
- `apps/mcf-forge/scripts/verify-dist.mjs` — route/link/output verification.

### Task 1: Scaffold the isolated Astro application

**Files:**
- Create: `apps/mcf-forge/.gitignore`
- Create: `apps/mcf-forge/package.json`
- Create: `apps/mcf-forge/pnpm-workspace.yaml`
- Create: `apps/mcf-forge/astro.config.mjs`
- Create: `apps/mcf-forge/tsconfig.json`
- Create: `apps/mcf-forge/src/pages/index.astro`
- Create: `apps/mcf-forge/tests/home-contract.test.mjs`

**Interfaces:**
- Produces: a buildable static Astro app at `apps/mcf-forge/dist/`.
- Consumes: no runtime MCF service.

- [ ] **Step 1: Write a failing home-contract test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('home page declares the MCF Forge identity', async () => {
  const source = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(source, /MCF Forge/);
  assert.match(source, /Engenharia de Agentes Governados/);
});
```

- [ ] **Step 2: Run the test and verify it fails because the page does not exist**

Run: `cd apps/mcf-forge && node --test tests/home-contract.test.mjs`
Expected: FAIL with `ENOENT` for `src/pages/index.astro`.

- [ ] **Step 3: Add the minimal Astro package and home page**

`package.json` must contain:

```json
{
  "name": "mcf-forge",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "check": "astro check",
    "test": "node --test tests/*.test.mjs"
  },
  "dependencies": { "astro": "latest" },
  "devDependencies": { "@astrojs/check": "latest", "typescript": "6.0.3" }
}
```

`astro.config.mjs` must call `defineConfig({ output: 'static' })`. `src/pages/index.astro` must set the page title to `MCF Forge — Engenharia de Agentes Governados` and show the approved tagline.

- [ ] **Step 4: Install, test, type-check, and build**

Run: `cd apps/mcf-forge && pnpm install && pnpm test && pnpm check && pnpm build`
Expected: all commands exit 0 and `dist/index.html` exists.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge
git commit -m "feat: scaffold MCF Forge Astro site"
```

### Task 2: Define the episode content contract and seed all 12 routes

**Files:**
- Create: `apps/mcf-forge/src/content.config.ts`
- Create: `apps/mcf-forge/src/content/episodes/01-o-problema.md` through `12-workstation-governada.md`
- Create: `apps/mcf-forge/tests/episode-files.test.mjs`

**Interfaces:**
- Produces: collection `episodes` with validated fields `number`, `title`, `description`, `durationTarget`, `learningObjectives`, `chapters`, `keyConcepts`, `status`, `explainerUrl`, `explainerEmbedUrl`, and `localMediaPath`.
- Later tasks consume these exact field names.

- [ ] **Step 1: Write a failing test for the 12 canonical episode files**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';

test('season 1 has exactly 12 episode documents', async () => {
  const files = (await readdir(new URL('../src/content/episodes/', import.meta.url)))
    .filter((name) => name.endsWith('.md'));
  assert.equal(files.length, 12);
});
```

Run: `cd apps/mcf-forge && node --test tests/episode-files.test.mjs`
Expected: FAIL because `src/content/episodes/` does not yet exist.

- [ ] **Step 2: Define the Astro content schema**

Use `glob({ pattern: '**/*.md', base: './src/content/episodes' })` and this schema shape:

```ts
z.object({
  number: z.number().int().min(1).max(12),
  title: z.string().min(3),
  description: z.string().min(20),
  durationTarget: z.literal('7–10 min'),
  learningObjectives: z.array(z.string().min(3)).min(2),
  chapters: z.array(z.object({ title: z.string(), summary: z.string() })).min(3),
  keyConcepts: z.array(z.string().min(2)).min(2),
  status: z.enum(['planned', 'producing', 'published', 'revised']),
  explainerUrl: z.string().url().nullable(),
  explainerEmbedUrl: z.string().url().nullable(),
  localMediaPath: z.string().startsWith('/media/').nullable()
})
```

- [ ] **Step 3: Create the 12 episode documents with approved titles**

Numbers/titles must match the design spec exactly. Set `status: planned`; set all three media fields to `null`; give every episode at least two concrete learning objectives, three chapter summaries, and two key concepts drawn from its approved topic.

- [ ] **Step 4: Validate collection and count**

Run: `cd apps/mcf-forge && pnpm test && pnpm check && pnpm build`
Expected: PASS; build must fail if any episode violates the schema.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/src/content.config.ts apps/mcf-forge/src/content/episodes apps/mcf-forge/tests/episode-files.test.mjs
git commit -m "feat: define MCF Forge episode catalog"
```

### Task 3: Implement deterministic hybrid media selection

**Files:**
- Create: `apps/mcf-forge/src/lib/media.mjs`
- Create: `apps/mcf-forge/tests/media.test.mjs`

**Interfaces:**
- Consumes: `{ localMediaPath, explainerEmbedUrl, explainerUrl }`.
- Produces: `selectMedia(input)` returning `{ kind, src }`, where `kind` is exactly `local`, `embed`, `link`, or `unavailable`.

- [ ] **Step 1: Write the failing selection tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectMedia } from '../src/lib/media.mjs';

test('local verified media wins', () => {
  assert.deepEqual(selectMedia({ localMediaPath: '/media/ep01.mp4', explainerEmbedUrl: 'https://e.test/embed', explainerUrl: 'https://e.test/a' }), { kind: 'local', src: '/media/ep01.mp4' });
});
test('embed wins when no local media exists', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: 'https://e.test/embed', explainerUrl: 'https://e.test/a' }), { kind: 'embed', src: 'https://e.test/embed' });
});
test('hosted link is next fallback', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: null, explainerUrl: 'https://e.test/a' }), { kind: 'link', src: 'https://e.test/a' });
});
test('missing media is explicit', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: null, explainerUrl: null }), { kind: 'unavailable', src: null });
});
```

- [ ] **Step 2: Run tests and verify import failure**

Run: `cd apps/mcf-forge && node --test tests/media.test.mjs`
Expected: FAIL because `src/lib/media.mjs` does not exist.

- [ ] **Step 3: Implement the minimal selector**

```js
export function selectMedia({ localMediaPath, explainerEmbedUrl, explainerUrl }) {
  if (localMediaPath) return { kind: 'local', src: localMediaPath };
  if (explainerEmbedUrl) return { kind: 'embed', src: explainerEmbedUrl };
  if (explainerUrl) return { kind: 'link', src: explainerUrl };
  return { kind: 'unavailable', src: null };
}
```

- [ ] **Step 4: Run tests**

Run: `cd apps/mcf-forge && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/src/lib/media.mjs apps/mcf-forge/tests/media.test.mjs
git commit -m "feat: add hybrid media selection"
```

### Task 4: Render catalog and episode pages

**Files:**
- Create: `apps/mcf-forge/src/layouts/BaseLayout.astro`
- Create: `apps/mcf-forge/src/components/EpisodeCard.astro`
- Create: `apps/mcf-forge/src/components/MediaPlayer.astro`
- Modify: `apps/mcf-forge/src/pages/index.astro`
- Create: `apps/mcf-forge/src/pages/episodes/[slug].astro`
- Create: `apps/mcf-forge/tests/routes.test.mjs`

**Interfaces:**
- Consumes: Astro collection `episodes` and `selectMedia()`.
- Produces: `/` plus `/episodes/<slug>/` for all 12 episode documents.

- [ ] **Step 1: Write a failing route verifier**

`tests/routes.test.mjs` must assert after build that `dist/index.html` exists and that `dist/episodes/` contains exactly 12 `index.html` files.

- [ ] **Step 2: Run the verifier before pages exist**

Run: `cd apps/mcf-forge && pnpm build && node --test tests/routes.test.mjs`
Expected: FAIL because episode route output is missing.

- [ ] **Step 3: Implement static path generation**

Use `getCollection('episodes')`, sort by `data.number`, and return one `getStaticPaths()` entry per episode with `params.slug = entry.id.replace(/\.md$/, '')` and `props.episode = entry`.

- [ ] **Step 4: Implement the media renderer and navigation**

`MediaPlayer.astro` must render:
- `<video controls preload="metadata">` for `kind === 'local'`.
- `<iframe>` only for `kind === 'embed'`, with `title`, `loading="lazy"`, and `allowfullscreen`.
- A clearly labeled external `Assistir no Explainer` link for `kind === 'link'`.
- `Vídeo ainda não disponível` for `kind === 'unavailable'`.

Each episode page must show title, description, target duration, learning objectives, chapters, key concepts, media, and previous/next links derived from episode number.

- [ ] **Step 5: Render the home learning path**

The home page must show all 12 episode cards in numerical order, the approved tagline, and each episode status. Planned/producing episodes remain visible but must not be labeled published.

- [ ] **Step 6: Verify build and routes**

Run: `cd apps/mcf-forge && pnpm test && pnpm check && pnpm build`
Expected: PASS; 12 episode route outputs are present.

- [ ] **Step 7: Commit**

```bash
git add apps/mcf-forge/src apps/mcf-forge/tests/routes.test.mjs
git commit -m "feat: render MCF Forge course routes"
```

### Task 5: Apply the MCF Forge responsive visual system

**Files:**
- Create: `apps/mcf-forge/src/styles/global.css`
- Modify: `apps/mcf-forge/src/layouts/BaseLayout.astro`
- Modify: `apps/mcf-forge/src/components/EpisodeCard.astro`
- Modify: `apps/mcf-forge/src/components/MediaPlayer.astro`

**Interfaces:**
- Produces: reusable CSS tokens and responsive page primitives without JavaScript dependency.

- [ ] **Step 1: Add a failing style-contract test**

Create `apps/mcf-forge/tests/style-contract.test.mjs` that reads `src/styles/global.css` and asserts the presence of `--forge-bg`, `--forge-surface`, `--forge-accent`, `--forge-text`, `@media (max-width: 720px)`, and `.media-frame`.

Run: `cd apps/mcf-forge && node --test tests/style-contract.test.mjs`
Expected: FAIL before the stylesheet exists.

- [ ] **Step 2: Implement the visual tokens and layout**

Use a dark neutral background, restrained cyan/violet accent tokens, high-contrast text, max-width content container, grid-based episode cards, focus-visible outlines, and reduced-motion support. Do not use animated particle backgrounds or effects that interfere with reading.

- [ ] **Step 3: Make media and typography responsive**

`.media-frame` must use `aspect-ratio: 16 / 9`; video/iframe width must be 100%. At `max-width: 720px`, reduce card columns to one, preserve at least 16px body text, and keep previous/next controls touch-friendly.

- [ ] **Step 4: Run full validation**

Run: `cd apps/mcf-forge && pnpm test && pnpm check && pnpm build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/src/styles apps/mcf-forge/src/layouts apps/mcf-forge/src/components apps/mcf-forge/tests/style-contract.test.mjs
git commit -m "feat: add MCF Forge visual system"
```

### Task 6: Verify generated output before deployment

**Files:**
- Create: `apps/mcf-forge/scripts/verify-dist.mjs`
- Create: `apps/mcf-forge/tests/verify-dist.test.mjs`
- Modify: `apps/mcf-forge/package.json`

**Interfaces:**
- Consumes: `dist/` from `pnpm build`.
- Produces: exit 0 only when expected routes, internal links, and public-output safety checks pass.

- [ ] **Step 1: Write a failing verifier test**

The test must create a temporary fake `dist/` with a missing episode route and assert that `verifyDist(tempDir)` rejects with a message naming the missing route.

- [ ] **Step 2: Implement `verifyDist(root)`**

The verifier must check:
1. `index.html` exists.
2. all 12 expected `episodes/<slug>/index.html` files exist.
3. every root-relative `href="/..."` in generated HTML resolves to an existing static path.
4. generated text does not contain `BEGIN OPENSSH PRIVATE KEY`, `sk-`, `ghp_`, `Bearer `, or `client_secret=`.

Export `verifyDist` for tests and run it from CLI when the module is executed directly.

- [ ] **Step 3: Add the release verification script**

Add to `package.json`:

```json
"verify": "pnpm test && pnpm check && pnpm build && node scripts/verify-dist.mjs dist"
```

- [ ] **Step 4: Run the complete site gate**

Run: `cd apps/mcf-forge && pnpm verify`
Expected: PASS with 12 routes checked and no sensitive patterns found.

- [ ] **Step 5: Commit**

```bash
git add apps/mcf-forge/scripts apps/mcf-forge/tests/verify-dist.test.mjs apps/mcf-forge/package.json
git commit -m "test: add MCF Forge release verification"
```

## Site Plan Completion Gate

Do not begin public deployment until `pnpm verify` passes from a clean checkout and the video-production plan has supplied at least one verified playable episode source for end-to-end acceptance.

## Cross-Task Acceptance Clarifications

- Episode pages must render chapter headings with stable anchors and a clickable chapter navigation list.
- Public instructional text should use short blocks; code examples must show only the lines required for the lesson and remain legible on mobile.
- When useful to the learner, the media area may label whether playback is local or provided by Explainer without exposing implementation details or temporary tokens.
- V1 additionally excludes ratings, certificates, quizzes, automatic voice cloning, and automatic upload to social platforms.
- These exclusions are deliberate scope boundaries, not deferred implementation items in this plan.
