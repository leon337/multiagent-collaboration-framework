import { randomUUID } from 'node:crypto';
import { inspectMessage, enforceRate, safeResponse } from './policy.mjs';

export class GuardedConversation {
  constructor({ state, invoke, send, getIdentity, getConnectedAt, getTraceId=()=>randomUUID(), log = () => {}, trace = () => {}, ackDelayMs = 12000 }) {
    this.state = state;
    this.invoke = invoke;
    this.send = send;
    this.getIdentity = getIdentity;
    this.getConnectedAt = getConnectedAt;
    this.getTraceId = getTraceId;
    this.log = log;
    this.trace = trace;
    this.ackDelayMs = ackDelayMs;
    this.current = false;
    this.generation = 0;
    this.times = [];
    this.sentIds = new Set();
  }
  async reply(jid, text, traceId, purpose='reply') {
    const safeText = safeResponse(text);
    const startedAt = Date.now();
    this.trace({traceId,component:'whatsapp_delivery',stage:'send',outcome:'started',transport:'brave_web',purpose,outputChars:safeText.length});
    try {
      const message = await this.send(jid, safeText);
      if (message?.key?.id) {
        this.sentIds.add(message.key.id);
        if (this.sentIds.size > 60) this.sentIds.delete(this.sentIds.values().next().value);
      }
      this.trace({traceId,component:'whatsapp_delivery',stage:'send',outcome:'confirmed_in_web',transport:'brave_web',purpose,durationMs:Date.now()-startedAt});
      return message;
    } catch(error) {
      const errorCode=String(error?.message||'unknown').replace(/[^a-zA-Z0-9_:-]/g,'').slice(0,60);
      this.trace({traceId,component:'whatsapp_delivery',stage:'send',outcome:'failed',transport:'brave_web',purpose,durationMs:Date.now()-startedAt,errorCode});
      throw error;
    }
  }
  async receive(event) {
    if (event?.type !== 'notify' || !Array.isArray(event.messages)) return;
    for (const msg of event.messages) {
      const traceId = event.traceId || this.getTraceId(msg?.key?.id);
      this.trace({traceId,component:'conversation',stage:'inbound',outcome:'observed',eventType:event.type});
      const data = inspectMessage(msg, {
        identities: this.getIdentity(),
        connectedAt: this.getConnectedAt(),
        sentIds: this.sentIds,
        naturalMode: this.state.data.naturalMode
      });
      if (data.kind === 'ignore') {
        this.trace({traceId,component:'conversation',stage:'policy',outcome:'ignored'});
        continue;
      }
      if (!await this.state.record(data.id)) {
        this.trace({traceId,component:'conversation',stage:'deduplication',outcome:'duplicate'});
        continue;
      }
      this.log('accepted_' + data.kind);
      this.trace({traceId,component:'conversation',stage:'policy',outcome:'accepted',purpose:data.kind,inputChars:typeof data.text==='string'?data.text.length:0});
      const jid = msg.key.remoteJid;
      if (data.kind === 'stop') {
        this.generation++;
        await this.state.arm(false);
        await this.reply(jid, 'Pausado. Para retomar, envie /mestre iniciar.', traceId, 'control');
        this.log('stopped');
        continue;
      }
      if (data.kind === 'start') {
        await this.state.arm(true);
        await this.state.setNaturalMode(true);
        await this.reply(jid, 'Ativo. Pode conversar normalmente aqui. Para pausar: /mestre parar. Para conferir: /mestre status.', traceId, 'control');
        this.log('started');
        continue;
      }
      if (data.kind === 'status') {
        await this.reply(jid, this.state.data.armed ? 'Ativo, conversa pessoal restrita.' : 'Pausado. Digite /mestre iniciar.', traceId, 'control');
        continue;
      }
      if (!this.state.data.armed) {
        this.trace({traceId,component:'conversation',stage:'admission',outcome:'paused'});
        continue;
      }
      if (data.explicit && !this.state.data.naturalMode) await this.state.setNaturalMode(true);
      if (this.current) {
        this.trace({traceId,component:'conversation',stage:'admission',outcome:'busy'});
        await this.reply(jid, 'Já estou processando uma mensagem. Repita seu comando depois da resposta.', traceId, 'busy');
        continue;
      }
      const rate = enforceRate(this.times, Date.now());
      this.times = rate.times;
      if (!rate.allowed) {
        this.trace({traceId,component:'conversation',stage:'admission',outcome:'rate_limited'});
        await this.reply(jid, 'Limite de teste: até 3 solicitações por minuto.', traceId, 'rate_limit');
        continue;
      }
      this.current = true;
      const generation = this.generation;
      const prompt = data.text;
      void this.runPrompt(prompt, jid, generation, traceId).catch(error => {
        const errorCode=String(error?.message||'unknown').replace(/[^a-zA-Z0-9_:-]/g,'').slice(0,60);
        this.trace({traceId,component:'conversation',stage:'dispatch',outcome:'failed',errorCode});
      });
    }
  }
  async runPrompt(text, jid, generation, traceId) {
    const startedAt = Date.now();
    let currentStage='dsh';
    let finalOutcome='failed';
    this.trace({traceId,component:'conversation',stage:'turn',outcome:'started',inputChars:text.length});
    const ack = setTimeout(() => {
      if (this.state.data.armed && generation === this.generation && this.current) {
        void this.reply(jid, 'Recebi seu comando. O Step 5 está processando; esta etapa pode demorar alguns minutos.', traceId, 'ack').catch(() => {});
      }
    }, this.ackDelayMs);
    try {
      const modelStartedAt=Date.now();
      this.trace({traceId,component:'dsh',stage:'invoke',outcome:'started',profile:'mcf-whatsapp-dsh',inputChars:text.length});
      const result = await this.invoke(text, this.state.data.sessionId, traceId);
      this.trace({traceId,component:'dsh',stage:'invoke',outcome:'completed',profile:'mcf-whatsapp-dsh',durationMs:Date.now()-modelStartedAt,outputChars:result.answer.length});
      if (!this.state.data.armed || generation !== this.generation) {
        finalOutcome='cancelled';
        this.trace({traceId,component:'conversation',stage:'turn',outcome:'cancelled'});
        return;
      }
      currentStage='delivery';
      await this.reply(jid, result.answer, traceId, 'model_answer');
      currentStage='state_persist';
      await this.state.complete(result.sessionId);
      this.log('reply_success');
      finalOutcome='success';
    } catch (error) {
      const errorCode=String(error?.message||'unknown').replace(/[^a-zA-Z0-9_:-]/g,'').slice(0,60);
      this.trace({traceId,component:'conversation',stage:currentStage,outcome:'failed',durationMs:Date.now()-startedAt,errorCode});
      await this.state.failure();
      this.log('reply_failed:' + errorCode);
      if (this.state.data.armed && generation === this.generation) {
        try { await this.reply(jid, 'O Step 5 não concluiu dentro do limite de execução. Sua conexão WhatsApp continua ativa; você pode tentar novamente.', traceId, 'fallback'); } catch {}
      }
    } finally {
      clearTimeout(ack);
      this.current = false;
      this.trace({traceId,component:'conversation',stage:'turn',outcome:finalOutcome,durationMs:Date.now()-startedAt});
    }
  }
}
