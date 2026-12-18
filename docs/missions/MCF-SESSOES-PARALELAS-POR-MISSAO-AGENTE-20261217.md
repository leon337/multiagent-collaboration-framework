# Sessões paralelas por par (missão, agente) no Multichat — MCF-20261217-SESSOES-PARALELAS

Snapshot: 2026-12-17
Mission: #629
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro
Revisor independente: a designar por fase (autor ≠ validador em R1)
Estado: **missão registrada, nenhuma implementação iniciada** (aprovada por Leandro em 2026-12-17 21:46 -03; merge deste registro = gate R2)

## Objetivo

Cada missão MCF tem, por agente consultado, uma thread paralela dedicada no perfil isolado daquele agente no Multichat, rotulada `Agente · Missão #N` (ex.: `Emily · Missão #627`). A conversa principal de cada agente fica limpa, o contexto de cada missão fica isolado por agente e reutilizável nas próximas alterações da mesma missão, e a resposta de cada consulta retorna à thread da missão que a originou.

## Contexto verificado (2026-12-17)

- Regra de Leandro já vigente (2026-12-17): uma sessão paralela por missão, dedicada e registrada como responsável por aquela missão, reutilizada nas próximas alterações em vez de misturar contexto na conversa principal. Esta missão estende a regra para o par **(missão, agente)**, porque uma missão pode consultar vários agentes e cada um precisa da sua thread daquela missão.
- Prova de conceito em uso real: painel `Atlas · Missão #627` já existe e foi provado.
- Identidade no cockpit é pelo perfil isolado/conta, nunca pelo rótulo; o rótulo organiza, não identifica.
- Base reutilizável já entregue: suspensão de painéis ociosos + boot leve (#603), wake-before-send e envelope MCF Message v2 com entrega confirmada (#614), conversa nova isolada via `muse.ai/thread/new`.

## Desenho aprovado

### 1. Thread por par (missão, agente)

- Uma única thread paralela dedicada por par (missão, agente consultado), no perfil isolado do agente.
- Rótulo padrão: `Agente · Missão #N` (ex.: `Emily · Missão #627`, `Atlas · Missão #627`).
- A conversa principal do agente não recebe assunto de missão.

### 2. Registro consultável missão → painéis/threads

- Registro persistente e consultável antes de qualquer abertura, com no mínimo: missão, agente, URL da thread, painel, estado (ativo/suspenso/fechado) e último uso.
- Se o par já tem thread registrada: **reusar**, acordando o painel se suspenso (wake-before-send).
- Se não tem: abrir `muse.ai/thread/new` no perfil do agente, rotular `Agente · Missão #N`, registrar e só então enviar.
- Dedupe é requisito: duas threads para o mesmo par é defeito.

### 3. Envelope com missão e thread de origem

- O envelope MCF carrega a missão e a thread de origem da consulta.
- A resposta retorna à thread de origem da missão — nunca à conversa principal nem à thread de outra missão.

### 4. Ciclo de vida

- **Abrir sob demanda:** só quando o agente é consultado na missão; nada de pré-abrir threads para agentes não consultados.
- **Suspender ocioso:** política de suspensão/LRU existente, respeitando os limites medidos (seção abaixo); nunca suspender com entrega pendente, geração em andamento ou login aberto.
- **Fechar ao concluir sem perder a thread:** concluir a missão fecha/suspende os painéis; a URL registrada permite reabrir a mesma thread, com histórico, se a missão for retomada.

## Fases

1. **Protocolo + nomes** — formalizar no protocolo MCF a regra do par (missão, agente), o padrão de rótulo `Agente · Missão #N`, os campos de missão/thread de origem no envelope e a regra de retorno. Sem código de cockpit.
2. **Registro de sessões na bridge do cockpit + dedupe** — registro persistente missão → painéis/threads, consulta antes de abrir, reuso com wake, registro ao criar e dedupe garantido.
3. **Flag de missão no envio** — envio parametrizado pela missão que abre/reusa automaticamente a thread do par (missão, agente), com wake-before-send e envelope carregando missão e thread de origem.

## Medição e limites — PENDENTE (preencher com números medidos)

Exigência de Leandro: otimização **eficaz e eficiente**, com limites definidos por **números medidos**. Esta seção nasce pendente de propósito: os números serão fornecidos/medidos e registrados aqui antes de qualquer limite entrar em vigor. Nenhum teto, tempo ou política abaixo vale sem o número que o sustenta.

| Grandeza a medir | Valor medido | Método/condição da medição | Limite definido a partir do número |
|---|---|---|---|
| RAM de painel ativo (por painel) | _pendente_ | _a registrar_ | _a definir_ |
| RAM de painel suspenso (por painel) | _pendente_ | _a registrar_ | _a definir_ |
| Tempo de wake (suspenso → pronto para receber) | _pendente_ | _a registrar_ | _a definir_ |
| Custo de abertura de thread nova (tempo/RAM) | _pendente_ | _a registrar_ | _a definir_ |
| Teto de painéis de missão por agente | _pendente_ | derivado da RAM medida | _a definir_ |
| Teto global de painéis de missão (ativos + suspensos) | _pendente_ | derivado da RAM medida e do teto total | _a definir_ |
| Teto total de RAM dos painéis de missão | _pendente_ | derivado dos valores acima | _a definir_ |
| Política LRU (ordem e gatilho de suspensão/fechamento) | _pendente_ | derivado dos tetos acima | _a definir_ |

Regras enquanto a medição não chega:

- Não inventar limite: sem número medido registrado nesta tabela, nenhum teto/LRU novo entra em vigor.
- As fases 1 e 2 (protocolo e registro/dedupe) não dependem dos números; a fase 3 e a política de suspensão/fechamento dependem.
- Ao preencher, registrar também data, máquina (`leo-N43SM`), versão do cockpit e tamanho da amostra — número sem condição de medição não sustenta limite.

## Aceite mensurável

- [x] Missão registrada: issue #629 + este snapshot em PR (branch própria, sem merge sem gate R2).
- [ ] Fase 1: protocolo e padrão de nomes publicados; envelope com missão + thread de origem especificado.
- [ ] Fase 2: registro consultável funcionando; **reuso sem duplicado** provado — segunda consulta ao mesmo par reusa a mesma URL, inclusive acordando painel suspenso, sem thread nova.
- [ ] Fase 3: envio com flag de missão abre/reusa automaticamente a thread do par; resposta retorna à thread de origem.
- [ ] **Teto de RAM**: consumo total dos painéis de missão dentro do teto definido a partir da medição, provado com números registrados neste snapshot.
- [ ] **Tempo de wake**: acordar painel suspenso e entregar dentro do tempo-limite definido a partir da medição, provado com números registrados neste snapshot.
- [ ] Conversa principal limpa durante a prova: nenhuma mensagem de missão nela.
- [ ] Fechamento sem perda: thread reabre pela URL registrada com histórico intacto após concluir/fechar.
- [ ] Revisor independente por fase (R1); merges conforme R0/R1/R2 (DEC-067).
- [x] CHANGELOG atualizado neste PR. `REGISTRO.md` não se aplica: é inventário de identidades de agentes, e esta missão não cria identidade (mesmo critério dos PRs #626/#628).

## Fora de escopo

- Implementar código neste registro; cada fase é trabalho posterior com PR próprio.
- Criar identidade/conta/painel de agente novo.
- Instância extra do Multichat; roubar foco da GUI (CLI/background sempre).
- Migrar histórico antigo da conversa principal para threads de missão.

## Guardrails

- Identidade pelo perfil isolado, nunca pelo rótulo.
- Consultar o registro antes de abrir; duplicar o par é defeito.
- Nunca suspender com entrega pendente, geração em andamento ou login aberto; wake-before-send sempre.
- Limite só com número medido registrado; sem medição, sem limite inventado.
- Retry inteligente: diagnosticar painel/registro antes de repetir; nunca loop cego.
- Merge em `main` é R2 de Leandro (DEC-067).

## Estado por perna (2026-12-17)

| Perna | Estado | Evidência |
|---|---|---|
| Regra uma sessão por missão | vigente | decisão de Leandro 2026-12-17, registrada nas instruções permanentes do operador |
| Prova de conceito `Atlas · Missão #627` | provada em uso | painel existente e usado na missão #627 |
| Registro desta missão | em PR | issue #629, branch `docs/missao-sessoes-paralelas-missao-agente`, merge = gate R2 |
| Medição (RAM/wake/tetos/LRU) | pendente | tabela acima aguardando números medidos |
| Fase 1 — protocolo + nomes | não iniciada | — |
| Fase 2 — registro na bridge + dedupe | não iniciada | — |
| Fase 3 — flag de missão no envio | não iniciada | depende das fases 1–2 e da medição |

## Regra de atualização

Toda conclusão atualiza este snapshot, o CHANGELOG e a issue #629. Nada de estado só em conversa.
