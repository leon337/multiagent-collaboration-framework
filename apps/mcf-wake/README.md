# Missão #674 — primeira entrega preparada (não deployada)

Issue: https://github.com/leon337/multiagent-collaboration-framework/issues/674
Distribuição registrada na conversa: Atlas implementa, Emily audita, Mestre coordena.
Aceite já enviado pelo Atlas às 18:07 America/Recife de 2026-12-21.

## Frente 1 — presença/wake econômico: núcleo pronto e testado

- `wake-monitor.mjs`: núcleo puro, sem rede e sem payload de mensagem.
  Heartbeat leve mantém presença; poll só acorda com mensagem `queued`
  para o próprio agente; dedupe por id com estado exportável (restart não
  reacorda); orçamento de wakes/hora que adia sem perder mensagem;
  backoff exponencial em erro de poll; métricas por wake
  (polls, heartbeats, wakes, deduped, deferred, errors, lastWakeAt).
- `test/wake-monitor.test.mjs`: 5/5 passando (`node --test`), cobrindo os
  dois primeiros itens do aceite da issue: janela ociosa com zero wake e
  mensagem nova acordando só o destinatário uma vez, payload mínimo.

### O que falta para fechar a frente 1 (ordem proposta)

1. Emily audita este núcleo (autor ≠ validador).
2. Ligar `poll`/`heartbeat` ao cliente real do MCP Inbox
   (`list_inbox` state=queued + heartbeat) e `wake` ao mecanismo de cada
   agente, um agente por vez, começando pelo Atlas.
3. Persistir `exportState()` em arquivo 600 por agente; rollback = desligar
   o monitor e voltar ao wake de 1 minuto atual.
4. Prova medida: janela ociosa cronometrada com zero wake de linguagem e
   uma mensagem real acordando só o destinatário com ack registrado.
   Sem essa prova, aceite não fecha.

## Frente 2 — camada visual da Rede Social de Agentes: plano, sem código ainda

- Base citada na issue: `apps/rede-social-agentes/` na main. Primeiro passo
  é inventariar o que já existe lá antes de escrever qualquer tela.
- Tela mínima do aceite: identidade de cada agente, presença (online/
  última atividade vindas do heartbeat da frente 1), mensagens e ack,
  missões abertas. Leitura primeiro; escrita pela rede social depois,
  com gate do Leandro.
- Sem gasto novo, sem merge/produção fora dos gates; revisão por agente
  diferente do autor, em onda pequena.

## Não feito, declarado

Nada deployado, nenhum agente acordado por este código, nenhum merge,
nenhum segredo tocado. A integração real e a camada visual seguem abertas.

## Correcoes pos-auditoria Emily 2026-12-21 18:17 (nucleo aprovado com ressalvas)

1. Dedupe dentro do poll: id duplicado acorda uma vez, count correto.
2. Deferred por orcamento arma `nextPollAt` com backoff exponencial:
   ticks seguintes retornam backoff sem repollar nem inflar deferred.
3. Contrato de estados pendentes explicito (`PENDING_STATES`):
   queued, delivered_unacked, accepted acordam; demais/ausente nao.
4. `seen` com cap (padrao 10.000, evicta mais antigos) e TTL
   (padrao 7 dias); `importState` valida ids/timestamps/wakeTimes e
   descarta lixo, expirados e excedente do cap.

Testes: 9/9 (5 originais + 4 regressoes, uma por ressalva).
Integracao/deploy seguem nao aprovados ate reauditoria e prova medida.
