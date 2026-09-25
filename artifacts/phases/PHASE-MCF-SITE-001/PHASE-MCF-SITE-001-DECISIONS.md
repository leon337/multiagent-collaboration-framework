# PHASE-MCF-SITE-001 — Decisions

## D-001 — MESTRE orchestrates; specialists implement by role
LEANDRO explicitly corrected the execution model: MESTRE must orchestrate instead of replacing agents.

## D-002 — Real notebook + VS Code
The mission is executed in the actual notebook worktree, not as an assistant-only mock artifact.

## D-003 — Reconcile before new work
Existing responses, renders, Git state and tests are reconciled before new agent handoffs to avoid duplication.

## D-004 — Static evidence boundary
window.MCF_SHOWCASE_DATA.live === false and observedAt === null. No polling, heartbeat or fabricated live status.

## D-005 — Browser evidence over screenshot inference
Screenshots are insufficient for functional or accessibility claims. Browser interaction and geometry are required where possible.

## D-006 — Stable measurement beats transient sample
A transient 328px post-patch reading was rejected after stable double-sample layout measurements showed 320/320/320 and contained header geometry.

## D-007 — Missing coverage remains missing
Edge, Safari and Lighthouse/performance/SEO were unavailable and remain unexecuted, not implicitly passing.

## D-008 — Release authority
No merge, deploy or publication without explicit LEANDRO authorization.
