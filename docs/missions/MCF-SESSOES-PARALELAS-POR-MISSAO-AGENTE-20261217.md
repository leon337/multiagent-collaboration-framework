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

## Medição e limites — preenchido com números medidos (2026-12-17 21:46–21:47 -03)

Exigência de Leandro: otimização **eficaz e eficiente**, com limites definidos por **números medidos**. Medição feita em 2026-12-17 21:46–21:47 (-03) no `leo-N43SM`, PSS via `smaps_rollup`.

**Condição da máquina na medição:** RAM total 15.887 MB, usados 9.442 MB, disponíveis 6.445 MB; swap 991/2.047 MB; disco 97% usado, 3,8 GB livres. Cockpit com 12 painéis (10 ativos, 2 suspensos), PSS total 1.844–1.873 MB, dos quais ~389 MB fixos (processo principal/infraestrutura). Hoje **não há auto-suspend nem LRU** no cockpit.

| Grandeza medida | Valor medido | Método/condição da medição | Limite definido a partir do número |
|---|---|---|---|
| RAM de painel ativo (renderer, por painel) | 109–275 MB, média 148 MB, mediana 132 MB | PSS via `smaps_rollup`, 10 painéis ativos, 2026-12-17 21:46–21:47, `leo-N43SM` | **Orçamentar 200 MB por painel ativo** |
| RAM de painel suspenso (por painel) | ~0 MB | Painel suspenso não mantém renderer/target | Suspender é o mecanismo de economia; painel suspenso não conta no teto de ativos |
| PSS total do cockpit | 1.844–1.873 MB (fixo ~389 MB + renderers) | Mesma medição, 12 painéis (10 ativos, 2 suspensos) | **Cockpit ≤ 2,5 GB PSS** |
| Tempo de wake — painel ativo-frio | 1,5–2,8 s (Carlos: 2.833 ms; teto no código: 3 s) | Wake-before-send já em produção (#614) | Entrega após wake dentro do teto de código de 3 s |
| Tempo de wake — resume de painel suspenso (reload) | **não medido** | — | Aceite de wake de suspenso só fecha após medir o reload |
| Custo de abertura de thread nova (tempo/RAM) | **não medido** | — | Medir na fase 2/3 antes de fixar limite |
| Teto global de painéis ativos | derivado: 200 MB/painel + ~389 MB fixo | RAM disponível 6.445 MB na medição; teto do cockpit 2,5 GB PSS | **10–12 painéis ativos** no total |
| Teto por agente | derivado do teto global | — | **1 painel principal + 1 painel de missão ativa** por agente |
| Política LRU / suspensão | hoje inexistente (sem auto-suspend/LRU) | Estado atual verificado na medição | Ver política abaixo |

### Política de suspensão/LRU definida

- **Gatilho primário é o teto, não o relógio:** ao atingir o teto global de painéis ativos, suspender os menos recentes (LRU) até voltar a **teto − 2**.
- **Dwell mínimo de 10 min pós-resume:** painel recém-acordado não é candidato a suspensão antes de 10 min (evita thrash wake↔suspend).
- **Idle como gatilho secundário:** painel de missão ocioso há 30 min e painel principal ocioso há 60 min são candidatos a suspensão.
- **Core nunca suspende**, nem painel com entrega pendente, geração em andamento ou login aberto (guardrails já vigentes).
- Suspenso custa ~0 MB de RAM, então o teto que importa é o de painéis **ativos**; threads registradas/suspensas podem ser muitas sem custo de RAM.

### Riscos medidos/observados

- **`MAX_PANES` = 16 com 12 slots ocupados, e suspender não libera slot:** abrir painéis de missão sem fechar/evictar os antigos esgota os slots — risco de evicção/fechamento forçado. A fase 2 precisa tratar slot (fechar painel suspenso antigo mantendo a thread registrada) antes de a abertura automática da fase 3 escalar.
- **Disco é gargalo:** 97% usado, 3,8 GB livres, com 29 perfis isolados. Cada perfil novo custa disco; reuso de perfil existente é obrigatório e perfil novo por missão está fora de desenho.

### Incertezas da medição (não esconder)

- **Amostra única, pós-restart:** uma janela de ~1 min logo após restart do cockpit; uso em regime (horas de uso, conversas longas) tende a ser maior.
- **PSS crescendo durante a própria medição** (1.844 → 1.873 MB): número é piso, não teto de regime.
- **Sem mapa PID → painel:** os 109–275 MB são por renderer, sem atribuição confirmada de qual renderer é qual painel/agente; média/mediana valem, o custo por agente específico não.
- Wake de suspenso (reload) e custo de abertura de thread nova **não medidos** — limites que dependem deles ficam pendentes até medir.

Regras que continuam valendo:

- Limite novo só com número medido registrado nesta seção; os tetos acima valem porque têm número, os demais esperam medição.
- Remedir em regime (cockpit há horas no ar) antes de apertar qualquer teto; se o PSS de regime estourar 2,5 GB com 10–12 ativos, o teto global cai, não sobe o orçamento.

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
| Medição (RAM/wake/tetos/LRU) | preenchida 2026-12-17 21:46–21:47 | PSS via `smaps_rollup` no `leo-N43SM`; tetos definidos na seção de medição; wake de suspenso e custo de abertura ainda não medidos |
| Fase 1 — protocolo + nomes | não iniciada | — |
| Fase 2 — registro na bridge + dedupe | não iniciada | — |
| Fase 3 — flag de missão no envio | não iniciada | depende das fases 1–2 e da medição |
| Correção P0 — entrega confiável | autorizada 2026-12-18 01:03 -03 | auditoria reproduziu falso-positivo no Carlos (`deliveryConfirmed: true` com bolha "Ainda enviando" ~90 s sem aceitação); escopo e aceite na seção P0 deste snapshot; PRs sem merge (R2), restart só coordenado |

## Correção P0 — entrega confiável (autorizada por Leandro, 2026-12-18 01:03 -03)

Auditoria de 2026-12-18 reproduziu ao vivo o defeito central: marcador único enviado ao Carlos retornou `deliveryConfirmed: true` em ~4,3 s enquanto a bolha permaneceu "Ainda enviando" por ~90 s, sem geração nem resposta, e o recovery indicou `pending=false`. Ou seja: **confirmação de entrega é hoje um falso-positivo** — o critério da missão #614 (bolha presente no DOM) é fraco demais, e o critério de aceite desta missão (entrega provada) não pode se apoiar nele. Leandro autorizou a correção P0 em 2026-12-18 01:03 -03, registrada nesta missão (#629).

### Escopo P0

1. **Três estados de entrega, separados e explícitos:** `domPresent` (bolha no DOM), `deliveryConfirmed` (entrega confirmada pela plataforma) e `accepted` (aceitação provada). Estado de envio em andamento (`sendingStatus`, ex.: "Ainda enviando") **nunca** conta como sucesso em nenhum dos três.
2. **Aceitação por ack:** em relay de missão, a entrega só é aceita com ack do agente destinatário carregando o marcador da mensagem; sem ack, o resultado é "não aceito/pendente", nunca sucesso.
3. **Wake degradado é erro, não envio:** painel frio/oculto com wake degradado retorna erro `retrySafe` em vez de enviar mesmo assim; envio anterior ainda pendente (`priorSending`) bloqueia novo envio ao mesmo painel.
4. **CLI endereçamento fail-closed:** `mcf-msg` com `--mission` e `--from` validados; sem endereçamento inequívoco, falha fechado (não escolhe o primeiro painel do perfil). Resultado carrega `missionId`, `agentId` e `threadUrl`. Aliases legados errados (`sofia` → painel Gemini, `emily` → painel ChatGPT) removidos. `focus: false` é o padrão — envio nunca rouba foco da GUI.

### Aceite da correção P0

- [ ] Reproduzir o caso Carlos: marcador a painel frio/oculto **não** retorna confirmação sem aceitação — sem ack, resultado é pendente/erro `retrySafe`, nunca `deliveryConfirmed`/`accepted` verdadeiros com bolha "Ainda enviando".
- [ ] Entrega aceita provada com ack: marcador de relay de missão retorna `accepted` somente após ack do destinatário com o marcador.
- [ ] Wake degradado e `priorSending` bloqueiam com erro `retrySafe`, sem envio silencioso.
- [ ] CLI `--mission`/`--from` validados e fail-closed; aliases legados `sofia`/`emily` mortos; resultado com `missionId`/`agentId`/`threadUrl`; `focus: false` padrão provado (sem roubo de foco).
- [ ] Revisão independente via levantamento do MESTRE: Emily no aceite ao vivo, Sofia na arquitetura (autor ≠ validador).
- [ ] PRs sem merge — merge é gate R2 de Leandro (DEC-067); restart do cockpit somente coordenado, avisando antes.

## Regra de atualização

Toda conclusão atualiza este snapshot, o CHANGELOG e a issue #629. Nada de estado só em conversa.

## Atualização — fases 1–3 (registro do PR #631, integrado na sanitização Onda 4)

- Revisor independente: revisão R1 das fases 2–3 realizada (autor ≠ validador); achados A1–A3/M1–M5/B1–B2 remediados na branch do cockpit PR #48.
- Estado: **fases 1–3 implementadas em PRs sem merge** (aprovada por Leandro em 2026-12-17 21:46 -03; prova ao vivo pendente de restart coordenado do cockpit).
- Fase 1 — protocolo + nomes: `docs/protocols/MCF-PROTOCOLO-SESSOES-PARALELAS-POR-MISSAO-AGENTE.md` (este PR).
- Fase 2 — registro na bridge + dedupe: cockpit PR #48 (`feat/missao-629-sessoes-paralelas`, commit `ac8bca0`): módulo puro `mission-sessions`, store persistente, planner reusar/acordar/reabrir/criar, tetos/LRU/dwell/idle/slot, rotas `/v1/mission-sessions*`; revisão R1 remediada.
- Fase 3 — flag de missão no envio: cockpit PR #48: `mcf-msg send/read/recovery --mission`, `sessions`, ambiguidade explícita sem flag, envelope com missão+origem; suíte do cockpit 284/284 (baseline 262).
- Prova ao vivo (reuso/wake/RAM/conversa limpa): **gate pendente** — depende de restart coordenado do cockpit com a branch do PR #48 no `leo-N43SM`; nada foi reiniciado.
