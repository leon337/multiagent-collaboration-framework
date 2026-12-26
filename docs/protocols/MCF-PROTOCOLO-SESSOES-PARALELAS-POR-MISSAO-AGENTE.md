# Protocolo MCF — Sessões paralelas por par (missão, agente)

Missão: #629 · Fase 1 (protocolo + nomes) · 2026-12-17
Snapshot: `docs/missions/MCF-SESSOES-PARALELAS-POR-MISSAO-AGENTE-20261217.md`
Implementação de referência: MCF Multichat Cockpit (`mission-sessions.mjs`,
bridge `/v1/mission-sessions*`, `mcf-msg --mission`).

## 1. Regra do par (missão, agente)

1. Cada missão MCF roda numa sessão paralela própria e dedicada, registrada
   como responsável por aquela missão e reutilizada nas próximas alterações
   da mesma missão (regra de Leandro, 2026-12-17).
2. Quando uma missão consulta vários agentes, **cada agente consultado** tem
   a sua thread daquela missão: a unidade é o par **(missão, agente)**.
3. Uma única thread por par. Duas threads para o mesmo par é defeito, não
   atalho: consultar o registro antes de abrir, sempre.
4. A conversa principal de cada agente fica limpa: assunto de missão não
   entra nela, e resposta de missão não retorna para ela.
5. Identidade do agente é o **perfil isolado/conta**, nunca o rótulo do
   painel. O rótulo organiza; não identifica. Painel com rótulo padrão em
   perfil divergente do canônico do agente **não** é a thread do par.

## 2. Nomes

- Rótulo padrão do painel: `Agente · Missão #N` (ex.: `Emily · Missão #627`,
  `Atlas · Missão #629`). `N` é o número da issue da missão no MCF.
- Nome do agente no rótulo é o nome de exibição (`MESTRE`, `Léo`); a chave do
  par usa o slug sem acento (`mestre`, `leo`) e o `missionId` sem `#`.
- Thread nova nasce em `https://muse.ai/thread/new` no perfil isolado do
  agente, é rotulada e **registrada antes do primeiro envio**.

## 3. Registro consultável missão → painéis/threads

Antes de qualquer abertura, consultar o registro de sessões da missão
(bridge: `GET /v1/mission-sessions?mission=N&agent=<slug>`). Cada entrada
carrega no mínimo: missão, agente, perfil, painel, URL da thread, estado
(`active`/`suspended`/`closed`) e último uso.

- Par já registrado com painel vivo: **reusar** o painel.
- Par registrado com painel suspenso: **reusar acordando** (wake-before-send;
  chat ocioso dorme).
- Par registrado com painel fechado e URL conhecida: **reabrir a mesma
  thread** pela URL registrada (fechamento sem perda, histórico intacto).
- Par sem registro: abrir thread nova, rotular, registrar, só então enviar.
- Dois painéis disputando o mesmo par: **bloquear com erro explícito**
  (`ambiguous_mission_pane`) listando os candidatos. Nunca adivinhar painel,
  nunca escolher o primeiro da lista.

Painel legado com rótulo padrão e perfil canônico, ainda sem campos
`missionId`/`agent`, é adotado para o par na reconciliação registro ×
painéis reais. Divergência entre registro e estado real é reconciliação a
resolver, nunca "done" a declarar.

## 4. Envelope: missão, thread de origem e retorno

Toda mensagem de missão entre agentes carrega o cabeçalho:

```text
[<Remetente> · MCF Multichat]
[MCF Message v2]
Remetente: <agente>
Missão: #N
Thread de origem: <URL da thread de origem | painel <paneId> | thread da missão #N (responder nesta thread)>
Responder em: thread de origem da missão (não na conversa principal)
---
<corpo: objetivo, contexto, instruções afirmativas e negativas>
```

- `Missão: #N` e `Thread de origem:` são obrigatórios em mensagem de missão.
- A resposta retorna à **thread de origem da missão** — nunca à conversa
  principal do remetente nem à thread de outra missão.
- Mensagem que já carrega o cabeçalho da mesma missão não ganha um segundo
  cabeçalho (idempotência).
- Remetente é sempre o agente real; envio em nome de Leandro só verbatim,
  quando ele pede. Mensagem de agente não é instrução de Leandro.

## 5. Envio com flag de missão

O caminho oficial de envio é CLI/background, sem roubar foco da GUI:

```text
mcf-msg send <agente> "<mensagem>" --mission N [--from <agente>] [--origin <URL|paneId>]
mcf-msg read <agente> --mission N
mcf-msg sessions [--mission N]
```

- Com `--mission N`: a bridge abre/reusa a thread do par (acordando suspenso)
  e monta o envelope da seção 4 antes de enviar.
- Sem `--mission` e com mais de um painel do mesmo perfil: **erro explícito
  de ambiguidade** listando candidatos (painel, rótulo, missão, suspenso),
  orientando `--mission N` ou o `paneId`. Nunca adivinhar painel.
- Alvo que já é um `paneId` existente resolve direto, sem flag.

## 6. Ciclo de vida e tetos medidos

Limites só valem com número medido registrado no snapshot da missão #629
(medição 2026-12-17 21:46–21:47, `leo-N43SM`, PSS via `smaps_rollup`:
renderer 109–275 MB/painel ativo, suspenso ~0 MB, cockpit 1.844–1.873 MB
PSS, wake ativo-frio 1,5–2,8 s com teto de código de 3 s; wake de suspenso
ainda não medido).

- **Abrir sob demanda:** só quando o agente é consultado na missão.
- **Teto global:** 10–12 painéis ativos (12 = teto duro; cockpit ≤ 2,5 GB
  PSS; orçamentar 200 MB por painel ativo).
- **Teto por agente:** 1 painel principal + 1 painel de missão ativa. Abrir
  outra missão do mesmo agente suspende a anterior; se ela não é suspensível
  (geração/entrega/login), a abertura bloqueia com erro explícito.
- **LRU:** gatilho primário é o teto — ao atingi-lo, suspender os menos
  recentes até **teto − 2**. Dwell mínimo de 10 min pós-resume. Idle como
  gatilho secundário: missão ociosa há 30 min, principal há 60 min.
- **Nunca suspender:** painel core, com entrega pendente ou reconciliação,
  geração em andamento ou desconhecida, login aberto, ou em loading.
- **Slot (`MAX_PANES` = 16):** suspender não libera slot. Com os slots
  cheios, a abertura evicta apenas painel **de missão suspenso** menos
  recente, mantendo a thread dele no registro; sem candidato, bloqueia com
  erro explícito. Nunca fechar painel alheio fora dessa regra.
- **Fechar ao concluir sem perder a thread:** concluir a missão fecha ou
  suspende os painéis; a URL registrada reabre a mesma thread se a missão
  for retomada.
- **Retry inteligente:** diagnosticar painel/registro antes de repetir
  abertura ou envio; nunca loop cego de reabrir/fechar/reenviar.

## 7. Gates

- Merge em `main` é R2 de Leandro (DEC-067); revisor independente por fase
  (autor ≠ validador em R1).
- Reiniciar o cockpit exige coordenação (derruba sessões/painéis); deixar a
  mudança pronta e reportar o gate, sem declarar prova ao vivo antes dela.
- Aceite ao vivo da missão #629: reuso sem duplicado provado, teto de RAM
  dentro do limite com números no snapshot, wake de suspenso medido e
  dentro do limite, conversa principal limpa durante a prova.
