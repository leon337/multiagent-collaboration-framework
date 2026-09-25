# MCF-SITE-001 — Mission Reconciliation

Checkpoint: 2026-09-25

## Completed

- Isolated worktree from origin/main on branch feat/mcf-showcase-site-001.
- VS Code opened on the real worktree.
- Rafael delivered and MESTRE materialized the initial static showcase.
- Sofia: ARCHITECTURE.md.
- Emily: CLAIMS-AUDIT.md.
- Patrícia: PREMORTEM.md plus Adversarial Review R1.
- Eduardo: data.js static content contract.
- Renato: smoke.mjs + TESTPLAN.md + corrected R1 smoke parser.
- Baseline desktop/mobile renders were reviewed by Emily, Sofia, Eduardo and Renato.
- The existing baseline renders were then sent to Patrícia; no duplicate capture was made for R1.
- Renato determined the initial three smoke failures were parser false negatives.
- Corrected R1 smoke passed 12/12.
- Sofia, Emily and Eduardo converged on static data integration with no redesign.
- Rafael Delta R2 integrated data.js and addressed confirmed R1 UI defects.
- Renato classified the R2 Evidence control naming issue as a product acceptance regression.
- Rafael supplied the minimal accessible-name fix.
- Current smoke passes 12/12.
- app.js, data.js and smoke.mjs pass Node syntax checks.
- Rendered DOM confirms all six highlighted agents, all authority actors and all status taxonomy entries are populated from the materialized data.
- No JavaScript fatal was observed in the headless DOM check.
- New post-fix R2 evidence exists at:
  - /home/leo/mcf-showcase-r2-desktop.png
  - /home/leo/mcf-showcase-r2-mobile.png

## Current canonical data contract

The materialized data.js is authoritative:

- window.MCF_SHOWCASE_DATA.authorityModel is an object with actors.
- window.MCF_SHOWCASE_DATA.agents contains exactly:
  Emily, Sofia, Patrícia, Rafael, Renato, Eduardo.
- window.MCF_SHOWCASE_DATA.statusTaxonomy contains:
  IMPLEMENTED, EXPERIMENTAL, VISION.
- live === false.
- observedAt === null.
- No client-side fetch, polling, generated observation timestamp or live-state inference is allowed.

## Open gates

1. Patrícia R2 retest: verify only the defects confirmed in R1 and detect regressions.
2. Renato final QA gate on the R2 candidate evidence.
3. Emily final claims/credibility gate on the exact candidate revision.
4. Any confirmed blocker returns only to the responsible implementing agent.
5. No merge or deploy without separate explicit authorization from LEANDRO.
