"use strict";

const data = window.MCF_SHOWCASE_DATA;
if (!data) throw new Error("MCF_SHOWCASE_DATA não foi carregado.");

const { authorityModel, agents, statusTaxonomy } = data;

const value = (obj, keys, fallback = "") => {
  for (const key of keys) {
    if (obj && obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return fallback;
};

const text = (v) => String(v ?? "");

function renderAgents() {
  const grid = document.querySelector("#role-grid");
  if (!grid) return;

  grid.replaceChildren();

  agents.forEach((agent, index) => {
    const card = document.createElement("article");
    card.className = "role-card";

    const code = document.createElement("span");
    code.className = "role-code";
    code.textContent = `SPEC / ${String(index + 1).padStart(2, "0")}`;

    const name = document.createElement("h3");
    name.textContent = text(value(agent, ["name", "agentId", "id"]));

    const description = document.createElement("p");
    description.textContent = text(
      value(agent, ["role", "title", "description", "responsibility"])
    );

    const label = document.createElement("small");
    label.textContent = text(
      value(agent, ["domain", "specialty", "roleId", "id"], "SPECIALIST")
    ).toUpperCase();

    card.append(code, name, description, label);
    grid.append(card);
  });
}

function renderAuthority() {
  const stack = document.querySelector("#authority-stack");
  if (!stack) return;

  stack.replaceChildren();

  authorityModel.actors.forEach((actor, index) => {
    if (index) {
      const link = document.createElement("div");
      link.className = "authority-link";
      link.setAttribute("aria-hidden", "true");

      const linkText = document.createElement("span");
      linkText.textContent = text(
        value(actor, ["relationship", "transition", "boundary"], "DELEGATION")
      ).toUpperCase();

      link.append(linkText);
      stack.append(link);
    }

    const article = document.createElement("article");
    const category = document.createElement("span");
    const name = document.createElement("strong");
    const detail = document.createElement("p");

    category.textContent = text(
      value(actor, ["authority", "type", "category", "role"], "AUTHORITY")
    ).toUpperCase();

    name.textContent = text(value(actor, ["name", "actor", "id"]));

    detail.textContent = text(
      value(actor, ["description", "responsibility", "role", "authority"])
    );

    article.append(category, name, detail);
    stack.append(article);
  });
}

function renderStatusTaxonomy() {
  const grid = document.querySelector("#status-grid");
  if (!grid) return;

  grid.replaceChildren();

  statusTaxonomy.forEach((status) => {
    const card = document.createElement("article");
    card.className = "status-card";

    const id = document.createElement("strong");
    id.textContent = text(value(status, ["id"]));

    const description = document.createElement("p");
    description.textContent = text(
      value(status, ["description", "meaning", "label", "definition"])
    );

    card.append(id, description);
    grid.append(card);
  });
}

renderAgents();
renderAuthority();
renderStatusTaxonomy();

const trace = [
  {
    kicker: "MISSION_CREATED",
    heading: "O objetivo entra como missão.",
    description:
      "A intenção humana é convertida em um boundary de trabalho explícito antes que especialistas sejam acionados.",
    actor: "MESTRE",
    state: "READY",
    authority: "ORCHESTRATION",
    evidence: "mission.boundary / objective / trace",
    gate: false
  },
  {
    kicker: "ORCHESTRATION",
    heading: "Competência define quem entra.",
    description:
      "A missão é coordenada e o trabalho é encaminhado aos especialistas adequados sem ampliar sua autoridade.",
    actor: "MESTRE",
    state: "DELEGATED",
    authority: "ORCHESTRATION",
    evidence: "agent.contract / competence / handoff",
    gate: false
  },
  {
    kicker: "EXECUTION_IN_BOUNDARY",
    heading: "O especialista executa dentro do boundary.",
    description:
      "O trabalho técnico avança dentro do escopo concedido, preservando responsabilidade e rastreabilidade nos handoffs.",
    actor: "SPECIALIST",
    state: "EXECUTING",
    authority: "DELEGATED",
    evidence: "execution / handoff / artifact",
    gate: false
  },
  {
    kicker: "HUMAN_GATE_REQUIRED",
    heading: "A progressão automatizada para aqui.",
    description:
      "A próxima transição exige decisão humana. O sistema não avança sozinho e só retoma a progressão depois de autorização ou reconhecimento explícito de LEANDRO, autoridade humana final.",
    actor: "LEANDRO",
    state: "AWAITING HUMAN AUTHORIZATION",
    authority: "FINAL HUMAN AUTHORITY",
    evidence: "gate / authorization / boundary",
    gate: true
  },
  {
    kicker: "EVIDENCE_VALIDATED",
    heading: "A progressão autorizada termina em evidência.",
    description:
      "Depois do gate humano, o fluxo pode prosseguir. A conclusão permanece separada da prova que sustenta o resultado.",
    actor: "MESTRE",
    state: "VERIFIED",
    authority: "ORCHESTRATION",
    evidence: "receipt / event ledger / validation",
    gate: false
  }
];

const steps = [...document.querySelectorAll(".trace-step")];
const previousButton = document.querySelector("#trace-prev");
const nextButton = document.querySelector("#trace-next");
const counter = document.querySelector("#trace-counter");
const kicker = document.querySelector("#trace-kicker");
const heading = document.querySelector("#trace-heading");
const description = document.querySelector("#trace-description");
const actor = document.querySelector("#trace-actor");
const state = document.querySelector("#trace-state");
const authority = document.querySelector("#trace-authority");
const evidenceCode = document.querySelector("#trace-evidence-code");
const traceSection = document.querySelector("#trace");
const humanGatePanel = document.querySelector("#human-gate-panel");
const gateAcknowledge = document.querySelector("#gate-acknowledge");
const evidenceToggle = document.querySelector("#evidence-toggle");
const evidenceState = document.querySelector("#evidence-state");
const menuToggle = document.querySelector("#menu-toggle");
const mobileNav = document.querySelector("#mobile-nav");

let activeStep = 0;
let gateAcknowledged = false;

function renderTrace(index) {
  const item = trace[index];
  if (!item) return;

  activeStep = index;

  steps.forEach((step, i) => {
    step.classList.toggle("is-active", i === index);
    if (i === index) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  });

  counter.textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(trace.length).padStart(2, "0")}`;
  kicker.textContent = item.kicker;
  heading.textContent = item.heading;
  description.textContent = item.description;
  actor.textContent = item.actor;
  state.textContent = item.state;
  authority.textContent = item.authority;
  evidenceCode.textContent = item.evidence;
  humanGatePanel.hidden = !item.gate;

  if (item.gate) {
    gateAcknowledge.textContent = gateAcknowledged
      ? "Retomada autorizada ✓"
      : "Autorizar retomada";
    gateAcknowledge.setAttribute("aria-pressed", String(gateAcknowledged));
  }

  previousButton.disabled = index === 0;
  nextButton.disabled = index === trace.length - 1;
}

function moveTrace(delta) {
  const next = Math.max(0, Math.min(trace.length - 1, activeStep + delta));
  if (next !== activeStep) renderTrace(next);
}

steps.forEach((step, index) => {
  step.addEventListener("click", () => renderTrace(index));
});

previousButton.addEventListener("click", () => moveTrace(-1));
nextButton.addEventListener("click", () => moveTrace(1));

gateAcknowledge.addEventListener("click", () => {
  gateAcknowledged = !gateAcknowledged;
  renderTrace(activeStep);
});

function isEditable(target) {
  return target instanceof Element &&
    Boolean(target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"]'));
}

function readEvidenceMode() {
  try {
    return localStorage.getItem("mcf-evidence-mode") === "1";
  } catch {
    return false;
  }
}

function setEvidenceMode(enabled, persist = true) {
  document.body.classList.toggle("evidence-mode", enabled);
  evidenceToggle.setAttribute("aria-checked", String(enabled));
  evidenceState.textContent = enabled ? "ON" : "OFF";
  evidenceToggle.setAttribute(
    "aria-label",
    `Evidence Mode ${enabled ? "ativado" : "desativado"} — mostra contexto de evidência da demonstração`
  );

  if (persist) {
    try {
      localStorage.setItem("mcf-evidence-mode", enabled ? "1" : "0");
    } catch {
      /* Persistência é opcional. */
    }
  }
}

function toggleEvidenceMode() {
  setEvidenceMode(evidenceToggle.getAttribute("aria-checked") !== "true");
}

evidenceToggle.addEventListener("click", toggleEvidenceMode);

function traceIsRelevant() {
  const rect = traceSection.getBoundingClientRect();
  return rect.top < innerHeight * 0.8 && rect.bottom > innerHeight * 0.2;
}

document.addEventListener("keydown", (event) => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    isEditable(event.target)
  ) return;

  if (event.key.toLowerCase() === "e") {
    event.preventDefault();
    toggleEvidenceMode();
    return;
  }

  if (!traceIsRelevant()) return;

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    moveTrace(-1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    moveTrace(1);
  }
});

function closeMenu() {
  mobileNav.hidden = true;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Abrir navegação");
}

menuToggle.addEventListener("click", () => {
  const opening = mobileNav.hidden;
  mobileNav.hidden = !opening;
  menuToggle.setAttribute("aria-expanded", String(opening));
  menuToggle.setAttribute(
    "aria-label",
    opening ? "Fechar navegação" : "Abrir navegação"
  );
});

mobileNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeMenu);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileNav.hidden) {
    closeMenu();
    menuToggle.focus();
  }
});

setEvidenceMode(readEvidenceMode(), false);
renderTrace(0);
