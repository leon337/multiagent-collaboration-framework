# MCF-AGENT-WORKSPACE-001 — E1 Real Experiment Exact-SHA Gate

Date: 2026-09-26

Candidate SHA reviewed:
7823927100edc3ef5af0f219510978d74d60f24b

Product gate record:
b729f78d36bbb4e4c251f91b7f892ce552cc0c52

Decision:
CONDITIONAL_NOT_AUTHORIZED

## Aggregate

The original non-HTTP transport Medium is substantively closed at architecture/candidate level.

The exact SHA remains ineligible for real effect because:
- it is intentionally hard-disabled;
- a real effect would require a successor SHA;
- three Medium implementation issues remain.

## Sofia

CONDITIONAL_NOT_AUTHORIZED.

Real execCommand against ChatGPT:
NOT AUTHORIZED.

Successor candidate must provide:
- exact frozen target;
- isolated experimental runner;
- egress seal complete before authorization;
- native default-Cancel ceremony;
- full revalidation;
- single-use <=10s main-owned authority;
- authenticated target/effect/generation result;
- one exact empty visible composer;
- full postchecks;
- fail-closed persistence/recovery evidence.

## Emily

CONDITIONAL_NOT_AUTHORIZED.

Critical: 0
High: 0
Medium: 3

1. Seal confirmation:
   require SEALING -> SEALED_CONFIRMED and terminate pre-effect on proxy/connection teardown failure.

2. Composer empty predicate:
   trim-based text emptiness is insufficient; use a conservative structural empty predicate.

3. Effect-attempt evidence:
   exception after invocation must never become primitiveInvoked=false; use monotonic effectAttempted or UNKNOWN.

Persistence:
skipped/unreadable/oversized coverage must be explicit and fail closed.

## Current authority

Authorized:
- successor candidate preparation;
- code review;
- synthetic/adversarial testing;
- real read-only rehearsal with zero stage/effect once the successor candidate supports it.

Not authorized:
- real execCommand;
- real composer mutation;
- Patrícia effect experiment;
- E2;
- Enter/Send;
- production/cutover.

## Exact next gate

The successor exact SHA must return for a new E1 real-experiment authorization gate before any real effect.
