# PHASE-MCF-SITE-001 — Report

## Candidate
aec00e863f6ba040f5454b1e54d6fef47fb9eee0

## Outcome
The MCF showcase is implemented under apps/mcf-showcase/.

The current candidate has:
- smoke PASS 12/12;
- syntax checks PASS;
- stable Chrome responsive checks at 320/375/390/430/1280/1440/1920;
- Firefox real headless renders at desktop and 320px without visible structural break;
- functional mobile navigation, Evidence Mode and HUMAN_GATE;
- reduced-motion behavior exercised;
- initial keyboard focus sequence with visible focus;
- sampled contrast minimum 5.51:1;
- zero JavaScript exceptions;
- Emily claims gate PASS.

## QA status
Renato: CONDITIONAL, exclusively because Edge, Safari and Lighthouse/performance/SEO were not available on this notebook and were not inferred as PASS.

## Known non-blocking finding
/favicon.ico returns 404, classified P3 / non-blocking by QA.

## Authority
LEANDRO remains final human authority. MESTRE orchestrates. No merge, deploy or publication has been authorized.
