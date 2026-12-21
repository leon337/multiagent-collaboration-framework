// Missao #674 frente 1: presenca/wake economico.
// Nucleo puro e testavel. Nao faz rede, nao guarda payload de mensagem,
// nao acorda agente de linguagem em ronda vazia.
// Integracao real (poll/heartbeat/wake) entra por injecao na implantacao,
// depois da auditoria da Emily. Nada aqui esta deployado.
//
// Contrato de estados pendentes com a inbox real (ressalva Emily 2026-12-21):
// poll() devolve [{id, para, state}] sem corpo. So acordam mensagens do
// proprio agente em estado pendente: queued, delivered_unacked ou accepted.
// Qualquer outro estado (working/completed/failed/expired/ausente) nao acorda.

export const PENDING_STATES = Object.freeze(['queued', 'delivered_unacked', 'accepted']);

const MAX_ID_LENGTH = 256;

function validId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH;
}

export class WakeMonitor {
  constructor({
    agentId,
    poll,        // async () => [{id, para, state}]  (sem corpo)
    wake,        // async ({agentId, messageIds, count}) => void
    heartbeat,   // async () => void  (presenca leve, sem agente)
    now = () => Date.now(),
    budgetPerHour = 30,
    baseBackoffMs = 5_000,
    maxBackoffMs = 300_000,
    seen = [],
    seenCap = 10_000,
    seenTtlMs = 7 * 24 * 3_600_000,
    pendingStates = PENDING_STATES,
  }) {
    if (!agentId || !poll || !wake) throw new Error('agentId, poll e wake sao obrigatorios');
    if (!Number.isInteger(seenCap) || seenCap <= 0) throw new Error('seenCap deve ser inteiro positivo');
    if (!(seenTtlMs > 0)) throw new Error('seenTtlMs deve ser positivo');
    const states = [...pendingStates];
    if (states.length === 0 || states.some((s) => !PENDING_STATES.includes(s))) {
      throw new Error(`pendingStates deve ser subconjunto de ${PENDING_STATES.join('/')}`);
    }
    this.agentId = agentId;
    this.poll = poll;
    this.wake = wake;
    this.heartbeat = heartbeat ?? (async () => {});
    this.now = now;
    this.budgetPerHour = budgetPerHour;
    this.baseBackoffMs = baseBackoffMs;
    this.maxBackoffMs = maxBackoffMs;
    this.seenCap = seenCap;
    this.seenTtlMs = seenTtlMs;
    this.pendingStates = new Set(states);
    this.seen = new Map(); // id -> timestamp do wake (cap + TTL, sem crescimento sem teto)
    this.wakeTimes = [];
    this.consecutiveErrors = 0;
    this.consecutiveDeferred = 0;
    this.nextPollAt = 0;
    this.metrics = { polls: 0, heartbeats: 0, wakes: 0, deduped: 0, deferred: 0, errors: 0, pruned: 0, lastWakeAt: null };
    if (seen.length) this.importState({ seen });
  }

  #pruneSeen(t) {
    for (const [id, at] of this.seen) {
      if (t - at >= this.seenTtlMs) { this.seen.delete(id); this.metrics.pruned += 1; }
    }
    const excess = this.seen.size - this.seenCap;
    if (excess > 0) {
      // Map preserva ordem de insercao: evicta os mais antigos.
      let removed = 0;
      for (const id of this.seen.keys()) {
        if (removed >= excess) break;
        this.seen.delete(id);
        removed += 1;
      }
      this.metrics.pruned += removed;
    }
  }

  exportState() {
    this.#pruneSeen(this.now());
    return {
      seen: [...this.seen].map(([id, at]) => ({ id, at })),
      wakeTimes: [...this.wakeTimes],
    };
  }

  // Estado importado e validado: entradas invalidas sao descartadas,
  // expiradas pelo TTL saem, e o cap mantem so as mais recentes.
  // Aceita formato legado (array de strings) e atual ({id, at}).
  importState(state) {
    const t = this.now();
    let dropped = 0;
    const seen = new Map();
    const rawSeen = Array.isArray(state?.seen) ? state.seen : [];
    if (state?.seen !== undefined && !Array.isArray(state.seen)) dropped += 1;
    for (const entry of rawSeen) {
      const id = typeof entry === 'string' ? entry : entry?.id;
      const at = typeof entry === 'string' ? t : entry?.at;
      if (!validId(id) || !Number.isFinite(at) || at > t) { dropped += 1; continue; }
      seen.set(id, at);
    }
    this.seen = seen;
    const before = this.seen.size;
    this.#pruneSeen(t);
    dropped += before - this.seen.size;

    const rawWakeTimes = Array.isArray(state?.wakeTimes) ? state.wakeTimes : [];
    if (state?.wakeTimes !== undefined && !Array.isArray(state.wakeTimes)) dropped += 1;
    this.wakeTimes = rawWakeTimes.filter((x) => Number.isFinite(x) && x <= t && t - x < 3_600_000);
    dropped += rawWakeTimes.length - this.wakeTimes.length;
    return { seen: this.seen.size, wakeTimes: this.wakeTimes.length, dropped };
  }

  #budgetLeft(t) {
    this.wakeTimes = this.wakeTimes.filter((x) => t - x < 3_600_000);
    return this.budgetPerHour - this.wakeTimes.length;
  }

  async tick() {
    const t = this.now();
    if (t < this.nextPollAt) return { action: 'backoff', retryInMs: this.nextPollAt - t };

    try {
      await this.heartbeat();
      this.metrics.heartbeats += 1;
      const messages = (await this.poll()) ?? [];
      this.metrics.polls += 1;
      this.consecutiveErrors = 0;
      this.#pruneSeen(t);

      const fresh = [];
      const inPoll = new Set(); // dedupe dentro do mesmo poll
      for (const m of messages) {
        if (!validId(m?.id) || m.para !== this.agentId) continue; // wake so ao destinatario
        if (!this.pendingStates.has(m.state)) continue; // contrato de estados pendentes
        if (this.seen.has(m.id) || inPoll.has(m.id)) { this.metrics.deduped += 1; continue; }
        inPoll.add(m.id);
        fresh.push(m.id);
      }

      if (fresh.length === 0) {
        this.consecutiveDeferred = 0;
        return { action: 'idle', wakes: 0 };
      }

      if (this.#budgetLeft(t) <= 0) {
        // Nao marca como visto: a mensagem nao se perde, so espera orcamento.
        // Arma nextPollAt com backoff: ticks seguintes nao repollam nem inflam deferred.
        this.consecutiveDeferred += 1;
        const backoff = Math.min(
          this.baseBackoffMs * 2 ** (this.consecutiveDeferred - 1),
          this.maxBackoffMs,
        );
        this.nextPollAt = t + backoff;
        this.metrics.deferred += fresh.length;
        return { action: 'deferred', pending: fresh.length, retryInMs: backoff };
      }

      // Payload minimo: ids e contagem, nunca o corpo da mensagem.
      await this.wake({ agentId: this.agentId, messageIds: fresh, count: fresh.length });
      for (const id of fresh) this.seen.set(id, t);
      this.#pruneSeen(t);
      this.wakeTimes.push(t);
      this.consecutiveDeferred = 0;
      this.metrics.wakes += 1;
      this.metrics.lastWakeAt = t;
      return { action: 'woke', messageIds: fresh };
    } catch (err) {
      this.consecutiveErrors += 1;
      this.metrics.errors += 1;
      const backoff = Math.min(this.baseBackoffMs * 2 ** (this.consecutiveErrors - 1), this.maxBackoffMs);
      this.nextPollAt = t + backoff;
      return { action: 'error', error: String(err?.message ?? err), retryInMs: backoff };
    }
  }
}
