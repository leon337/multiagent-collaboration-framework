.

apps/mcf-showcase/ARCHITECTURE.md
MCF Showcase — Architecture

Mission: MCF-SITE-001
Artifact: apps/mcf-showcase/ARCHITECTURE.md
Purpose: Define the implementation architecture for the MCF public showcase without prescribing frontend code.

1. Architectural Intent

The showcase MUST communicate MCF through its operating model rather than through a generic AI/SaaS landing page.

The primary narrative is:

MISSION
  → ORCHESTRATION
  → SPECIALIST / SKILL
  → AUTHORITY BOUNDARY
  → HUMAN_GATE when required
  → EXECUTION
  → EVIDENCE
  → RECEIPT
  → RESULT

Human authority is a separate architectural layer.

LEANDRO
HUMAN AUTHORITY
──────────────────── authority boundary
MESTRE
ORCHESTRATION
──────────────────── execution boundary
AGENTS / SKILLS / RUNTIME

LEANDRO MUST NOT be represented as an agent or as another node in the agent hierarchy.

The site is a presentation surface, not an alternative source of truth for MCF.

2. Information Architecture

The primary page is organized as a continuous mission narrative.

2.1 Hero — Mission Initialization

Purpose:

establish MCF identity;

introduce governed multi-agent collaboration;

initialize the visual Mission Trace;

provide immediate access to architecture/source material.

Primary visual object: MissionTrace.

2.2 Why Governance

Explain the problem MCF addresses through concrete system concerns:

delegated execution;

authority boundaries;

specialist coordination;

evidence;

gates;

traceability.

Avoid generic AI marketing claims.

2.3 System Anatomy

Expose the principal conceptual layers:

Human Authority
Orchestration
Agents
Skills
Runtime
Evidence

Each layer SHOULD be explorable without requiring animation.

2.4 Mission Trace

The central interactive section.

A representative mission progresses through:

MISSION_RECEIVED
→ PLANNED
→ DELEGATED
→ GATE_CHECK
→ EXECUTING
→ EVIDENCE_CAPTURED
→ COMPLETED

A gated branch demonstrates human intervention.

2.5 Human Authority / HUMAN_GATE

The narrative intentionally stops at an authority boundary.

The visitor sees:

HUMAN_GATE
status: WAITING_FOR_HUMAN
authority: LEANDRO

The demonstration may allow the visitor to simulate authorization or rejection, but MUST clearly identify this as an illustrative interaction rather than a real MCF authorization.

2.6 Evidence Mode

The same mission can switch from narrative presentation to evidence-oriented inspection.

Evidence Mode exposes:

event sequence;

actors;

gates;

state transitions;

receipts;

source references;

implementation maturity.

2.7 Reality Map

Capabilities MUST expose explicit maturity:

IMPLEMENTED

EXPERIMENTAL

PLANNED

Presentation MUST use text plus visual treatment. Color alone is insufficient.

2.8 Explore

Exit paths:

architecture;

agents;

protocol/governance;

evidence;

roadmap;

repository/documentation.

3. Component Boundaries

Components are divided by responsibility rather than page section.

AppShell
├── SiteHeader
├── NarrativeController
│   ├── Hero
│   ├── GovernanceNarrative
│   ├── SystemAnatomy
│   ├── MissionExperience
│   ├── RealityMap
│   └── Explore
└── SiteFooter

MissionExperience owns the interactive demonstration:

MissionExperience
├── MissionTrace
│   ├── TraceNode
│   ├── TraceEdge
│   ├── AgentNode
│   └── StateIndicator
├── AuthorityBoundary
├── HumanGate
├── EvidencePanel
│   ├── EventLedger
│   ├── ReceiptView
│   └── SourceReference
└── MissionControls
Boundary Rules

MissionTrace renders mission state but MUST NOT own page-scroll behavior.

NarrativeController maps viewport progression to presentation stages.

HumanGate owns only gate presentation and simulated gate interaction.

EvidencePanel consumes trace data; it MUST NOT maintain a second mission state.

RealityMap consumes capability metadata independently from the demonstration state.

The canonical state for the interactive mission MUST exist once.

4. Mission Trace State Model

Use a deterministic local state machine implemented with platform JavaScript/TypeScript primitives.

Conceptual model:

IDLE
  ↓
RECEIVED
  ↓
PLANNED
  ↓
DELEGATED
  ↓
GATE_CHECK
  ├── no gate ──────────────┐
  │                         ↓
  └── gate required → WAITING_FOR_HUMAN
                         ├── AUTHORIZED
                         │       ↓
                         └── REJECTED → STOPPED

AUTHORIZED / no gate
  ↓
EXECUTING
  ↓
EVIDENCE_CAPTURED
  ↓
COMPLETED

State transitions MUST be explicit and deterministic.

Scroll may request progression, but scroll position MUST NOT itself become canonical mission state.

Recommended state shape:

MissionState
- phase
- activeStepId
- gateState
- evidenceMode
- events[]
- receipts[]

Every transition SHOULD emit a local immutable event suitable for Evidence Mode.

5. HUMAN_GATE Interaction Model

Supported demonstration states:

NOT_REQUIRED
WAITING_FOR_HUMAN
AUTHORIZED
REJECTED

When WAITING_FOR_HUMAN:

automatic Mission Trace progression stops;

the authority boundary becomes explicit;

the reason for the gate is visible;

the required authority is identified;

simulated approve/reject controls become available.

The UI MUST NOT imply that the website itself can authorize an actual MCF operation.

A simulated decision emits an evidence event before progression resumes or terminates.

Example:

gate.requested
gate.authorized

or:

gate.requested
gate.rejected
mission.stopped
6. Evidence Mode

Evidence Mode is an alternate projection of the same mission data, not a separate experience.

Toggle:

NARRATIVE ↔ EVIDENCE

Narrative Mode emphasizes comprehension and spatial progression.

Evidence Mode emphasizes inspection and provenance.

Evidence Mode SHOULD expose a chronological ledger:

timestamp
event
actor
state
evidence
receipt
source

Selecting an event highlights the corresponding Mission Trace node.

Selecting a trace node filters/focuses its evidence.

Receipts MUST appear as evidence artifacts, not decorative cards.

Where source material exists, source references SHOULD resolve to repository paths or stable repository URLs.

7. Content and Maturity Model

Technical claims MUST be represented as structured content rather than duplicated throughout presentation components.

Minimum capability schema:

Capability
- id
- title
- description
- status
- evidenceLevel
- sourceRefs[]

Allowed status values:

IMPLEMENTED
EXPERIMENTAL
PLANNED

The interface MUST NOT visually present EXPERIMENTAL or PLANNED functionality as implemented capability.

Source references SHOULD remain independently inspectable.

8. Responsive Strategy

The experience MUST degrade structurally, not merely scale down.

Wide Viewports

Use the complete spatial Mission Trace with horizontal/diagonal relationships where useful.

Evidence may occupy a secondary inspection pane.

Medium Viewports

Reduce graph branching and move evidence below or beside the active trace depending on available width.

Preserve relationships and ordering.

Small Viewports

Convert the graph into a vertical trace:

Mission
│
MESTRE
│
Agent
│
HUMAN_GATE
│
Execution
│
Evidence
│
Receipt

Do not force desktop graph geometry into horizontal scrolling.

Sticky elements MUST be limited so they do not consume excessive mobile viewport height.

All essential information MUST remain available without hover.

9. Accessibility Constraints

The showcase MUST remain understandable without animation, color, hover, or pointer precision.

Requirements:

semantic document landmarks and heading hierarchy;

keyboard-accessible interactive controls;

visible focus indication;

sufficient text/background contrast;

minimum practical touch targets;

state represented with text/symbols in addition to color;

meaningful SVG elements labelled or accompanied by equivalent textual structure;

decorative graphics hidden from assistive technology;

no information available exclusively through hover;

gate decisions announced through an appropriate live region when state changes;

logical focus management after gate decisions;

prefers-reduced-motion respected globally.

With reduced motion enabled, Mission Trace transitions SHOULD become immediate or use minimal opacity changes.

The complete mission narrative MUST remain comprehensible when JavaScript-driven animation is unavailable.

10. Runtime and Dependency Strategy

Disk availability is constrained. The showcase SHOULD therefore introduce no new runtime dependency unless implementation proves it unavoidable.

Prefer:

HTML
CSS
existing project framework/runtime
TypeScript / JavaScript
SVG
IntersectionObserver
requestAnimationFrame
CSS transitions / animations
prefers-reduced-motion

Do NOT add animation, state-machine, graph, visualization, icon, or UI libraries solely for this showcase.

Specifically, the architecture does not require:

Framer Motion / Motion
GSAP
XState
D3
Three.js
canvas libraries
component libraries
icon packages

Equivalent behavior is achievable with platform APIs and the dependencies already present in the worktree.

Mission state SHOULD use a small reducer/state-transition module.

Scroll activation SHOULD use IntersectionObserver.

Visual traces SHOULD use semantic HTML and SVG.

Animation SHOULD use CSS transforms/opacity first and requestAnimationFrame only where continuous computation is actually necessary.

Icons SHOULD use inline SVG or existing project assets.

Content SHOULD remain local/version-controlled rather than requiring a CMS or database.

11. Progressive Enhancement

Baseline:

content + hierarchy + states + evidence

Enhanced runtime adds:

scroll synchronization
trace animation
interactive HUMAN_GATE simulation
Evidence Mode synchronization

Failure of JavaScript MUST NOT remove the architectural explanation or maturity labels.

Animation failure MUST NOT alter semantic state.

12. Architectural Invariants

Implementation MUST preserve these constraints:

Human authority and agent execution are visually and semantically distinct.

A HUMAN_GATE visibly stops progression until a simulated decision occurs.

Mission Trace and Evidence Mode derive from one canonical mission state.

Receipts represent evidence generated by events, not ornamental UI.

IMPLEMENTED, EXPERIMENTAL, and PLANNED are never visually conflated.

Scroll controls presentation; it does not become business state.

Mobile preserves meaning rather than desktop geometry.

Reduced-motion mode preserves the complete narrative.

The showcase does not become a second MCF source of truth.

No new frontend/runtime dependency is introduced without demonstrated necessity.

13. Implementation Boundary

This artifact authorizes architecture definition only.

Frontend implementation, dependency installation, production integration, deployment, and changes to canonical MCF runtime behavior remain outside this artifact.

Architecture status: READY_FOR_IMPLEMENTATION

O documento mantém o showcase implementável com primitives do navegador e dependências já existentes, evitando que a restrição de disco force uma arquitetura degradada.
