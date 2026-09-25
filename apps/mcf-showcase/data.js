window.MCF_SHOWCASE_DATA = {
  schemaVersion: "mcf-showcase-data/v1",
  observedAt: null,
  live: false,

  repository: {
    name: "multiagent-collaboration-framework",
    owner: "leon337",
    evidenceUrl:
      "https://github.com/leon337/multiagent-collaboration-framework",
  },

  authorityModel: {
    title: "Authority model",
    description:
      "The MCF separates final human authority, orchestration, delegated operational authority, and specialist execution. Agent authority is bounded by role, mission scope, evidence, and applicable authorization.",
    actors: [
      {
        id: "leandro",
        name: "LEANDRO",
        type: "human",
        role: "Final human authority",
        description:
          "Final human authority. Matters reserved to human authority are not transferred to agents by participation in a mission.",
      },
      {
        id: "mestre",
        name: "MESTRE",
        type: "orchestrator",
        role: "Mission orchestrator",
        description:
          "Responsible for mission orchestration and coordination of the multiagent flow.",
      },
      {
        id: "leo",
        name: "LÉO",
        type: "agent",
        role: "Delegated operational authority",
        description:
          "Exercises delegated operational authority within the applicable boundary and does not replace final human authority.",
      },
      {
        id: "specialists",
        name: "Specialist agents",
        type: "agents",
        role: "Bounded specialist execution",
        description:
          "Execute, review, propose, or block work within their documented roles and the authorization applicable to the mission.",
      },
    ],
    evidence: [
      {
        label: "MCF README — governance and agents",
        url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/README.md",
      },
      {
        label: "MCF current state and truth map",
        url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/MCF-CURRENT-STATE.md",
      },
    ],
  },

  statusTaxonomy: [
    {
      id: "IMPLEMENTED",
      label: "Implemented",
      description:
        "Capability or mechanism backed by verifiable implementation evidence in the repository.",
    },
    {
      id: "EXPERIMENTAL",
      label: "Experimental",
      description:
        "Experiment or bounded capability that must not be represented as a general implemented capability.",
    },
    {
      id: "VISION",
      label: "Vision",
      description:
        "Forward-looking direction or concept. It must not be presented as currently implemented.",
    },
  ],

  agents: [
    {
      id: "emily",
      name: "Emily",
      role: "Independent Audit",
      status: "IMPLEMENTED",
      description:
        "Verifies whether claims, deliveries, states, and decisions have sufficient evidence and comply with applicable rules, authorizations, and criteria.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/EMILY.md",
        },
      ],
    },
    {
      id: "sofia",
      name: "Sofia",
      role: "Software Architecture",
      status: "IMPLEMENTED",
      description:
        "Defines components, integrations, data, infrastructure, boundaries, and scalability requirements within approved product constraints.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/SOFIA.md",
        },
      ],
    },
    {
      id: "patricia",
      name: "Patrícia",
      role: "Debugging and Failure Analysis",
      status: "IMPLEMENTED",
      description:
        "Reproduces failures, identifies root causes, and analyzes regressions through logs and tracing before proposing corrections.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/PATRICIA.md",
        },
      ],
    },
    {
      id: "rafael",
      name: "Rafael",
      role: "Software Engineering",
      status: "IMPLEMENTED",
      description:
        "Leads technical design, integration, and coordinated implementation within the approved architecture and scope.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/RAFAEL.md",
        },
      ],
    },
    {
      id: "renato",
      name: "Renato",
      role: "Quality and Testing",
      status: "IMPLEMENTED",
      description:
        "Defines and executes software testing strategy, verifying acceptance criteria and regressions.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/RENATO.md",
        },
      ],
    },
    {
      id: "eduardo",
      name: "Eduardo",
      role: "Backend Engineering",
      status: "IMPLEMENTED",
      description:
        "Implements and reviews APIs, services, business rules, queues, caches, and integrations within approved scope.",
      evidence: [
        {
          label: "Canonical agent contract",
          url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/agentes/EDUARDO.md",
        },
      ],
    },
  ],

  evidence: {
    title: "Repository evidence",
    description:
      "This showcase uses static, version-controlled references. It does not claim to expose live repository, runtime, deployment, or agent telemetry.",
    links: [
      {
        id: "repository",
        label: "MCF repository",
        url: "https://github.com/leon337/multiagent-collaboration-framework",
      },
      {
        id: "readme",
        label: "Project overview",
        url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/README.md",
      },
      {
        id: "current-state",
        label: "Current state and truth map",
        url: "https://github.com/leon337/multiagent-collaboration-framework/blob/main/docs/MCF-CURRENT-STATE.md",
      },
      {
        id: "agent-contracts",
        label: "Agent contracts",
        url: "https://github.com/leon337/multiagent-collaboration-framework/tree/main/docs/agentes",
      },
    ],
  },
};
