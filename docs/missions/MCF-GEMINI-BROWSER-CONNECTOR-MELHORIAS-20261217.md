# Melhorias do Gemini Browser Connector — MCF-20261217-GBC-MELHORIAS

Snapshot: 2026-12-17
Mission: #627
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro
Revisor independente: a designar por frente (autor ≠ validador em R1)
Estado: **frente 1 implementada em PR empilhado, aguardando revisão R1, prova ao vivo e merge R2** (registro aprovado por Leandro em 2026-12-17 21:36 -03; implementação iniciada na mesma noite, em sessão paralela dedicada a esta missão)

## Objetivo

Evoluir o Gemini Browser Connector — extensão que permite ao Gemini (e, desde a 0.13.0, ao ChatGPT) operar o Chrome real de Leandro com as sessões já autenticadas — nas frentes em que a extensão do Muse está arquiteturalmente à frente, sem regressão no que já funciona.

Origem: Leandro perguntou quantas ferramentas a extensão do Muse tem e se a nossa usa a mesma tecnologia. A comparação foi feita lendo os dois pacotes instalados no computador dele em 2026-12-17 à noite; ele aprovou registrar as melhorias como missão MCF antes de qualquer implementação.

## Estado verificado (2026-12-17)

### Nossa extensão — v0.13.0

- MV3, service worker (`background.js`), `sidePanel`, permissão `debugger`: anexa à aba via CDP (`chrome.debugger.attach`/`sendCommand`); clique/teclado por `Input.dispatchMouseEvent`/`Input.dispatchKeyEvent`/`Input.insertText`.
- Content scripts **declarados** no manifesto para `http://*/*` e `https://*/*` (`notes.js`, `annotate.js`) e para `gemini.google.com` (`gemini-prefill.js`); também usa `chrome.scripting.executeScript`.
- `host_permissions`: `<all_urls>` + `http://127.0.0.1:8845/*` (servidor MCP local).
- Ferramentas definidas no nosso código: **17 ferramentas** declaradas em `server.py` (`browser_status` … `mouse_wheel`) + `delegate_browser_task`; sistema completo nosso (extensão + servidor MCP local, OAuth, Tailscale Funnel).
- Captura de tela via `chrome.tabs.captureVisibleTab` (rate limit, só aba visível).
- `get_interactive_elements` devolve índices que ficam obsoletos após navegação/re-render (classe de erro já conhecida; mitigação atual: clique por texto e auto-recuperação de índice).
- Repo privado `leon337/gemini-browser-connector`; código em `~/workspace/gemini-browser-connector`; docs em `README.md` e `CONECTOR-CHATGPT.md` do próprio repo.
- Funcionando e fora do alcance desta missão: destinos de seleção (Gemini Web, Live, Atlas, Nota), notas persistidas, anotação rica 0.12.0, conector ChatGPT 0.13.0, Assumir/Devolver/Pausar.

### Extensão do Muse — v2.1.102 (referência de comparação)

- MV3, service worker, `sidePanel`, permissão `debugger`/CDP — **mesma base tecnológica**.
- **Sem content scripts declarados**: injeção dinâmica via `Page.addScriptToEvaluateOnNewDocument` + `Page.createIsolatedWorld`; leitura/manipulação por `Runtime.evaluate`/`Runtime.callFunctionOn` em contexto isolado.
- Captura via `Page.startScreencast`/`screencastFrameAck` (streaming de frames, aba de fundo ok).
- `nativeMessaging`, `alarms`, `webNavigation`; host permission só para `muse.ai`.
- Ferramentas de alto nível definidas no servidor deles; a extensão é camada de transporte/execução (não há contagem fechada de ferramentas no pacote — ~15 métodos CDP e ~40 chamadas `chrome.*` distintas no código).

Conclusão da comparação: paridade de mecanismo (MV3 + CDP), diferença em refinamento — isolamento de injeção, captura, observabilidade e estabilidade de referência de elemento. É isso que esta missão ataca.

## Frentes priorizadas

1. **Snapshot via árvore de acessibilidade** — `Accessibility.getFullAXTree` com referências estáveis; clique resolve o elemento na hora da ação. Elimina a classe de erro de índice obsoleto.
2. **Injeção em isolated world via CDP** — substituir content scripts em `all_urls` por `Page.createIsolatedWorld`; isola nosso runtime do contexto e do CSP da página; permite reduzir `host_permissions`.
3. **Observabilidade CDP + `wait_for`** — assinar `Network`/`Log`/console; ferramentas de espera por condição (seletor, navegação, network idle) no lugar de sleeps fixos; erro de rede/console visível ao operador.
4. **Screencast** — `Page.startScreencast` no lugar de `captureVisibleTab`; visão ao vivo no painel, inclusive aba de fundo.

Segunda leva: upload via `DOM.setFileInputFiles`; diálogos JavaScript via `Page.javascriptDialogOpening`/`handleJavaScriptDialog`; iframes (`Page.getFrameTree`, isolated world por frame) e shadow DOM; verificação de pós-condição após cada ação (retry inteligente aplicado na extensão).

## Aceite mensurável

- [x] Missão registrada: issue #627 + este snapshot em PR (branch própria, sem merge sem gate R2).
- [x] Frente 1: snapshot AX com refs estáveis provado em página que re-renderiza, sem erro de índice obsoleto; `get_interactive_elements` migrado ou aposentado.
- [ ] Frente 2: manifesto sem content scripts para `all_urls`; injeção só em isolated world; `host_permissions` reduzido e justificado.
- [ ] Frente 3: `wait_for` substitui sleeps nos fluxos principais; log de rede/console acessível ao operador.
- [ ] Frente 4: screencast em aba de fundo provado; `captureVisibleTab` removido ou fallback explícito.
- [ ] Regressão zero por frente: destinos, notas, anotações, Assumir/Devolver/Pausar provados ao vivo no Chrome de Leandro.
- [ ] Revisor independente por frente (R1); merge de cada etapa conforme gates R0/R1/R2 (DEC-067).
- [x] CHANGELOG atualizado neste PR. `REGISTRO.md` não se aplica: é inventário de identidades de agentes, e esta missão não cria identidade.

## Fora de escopo

- Redesenhar destinos de seleção, notas ou anotações existentes.
- Reintroduzir o notes watcher (descartado por Leandro em 2026-12-15 — não voltar).
- Publicação em Chrome Web Store ou distribuição a terceiros.
- Trocar o transporte MCP/OAuth atual sem decisão separada.

## Guardrails

- Senhas e 2FA são sempre passo de Leandro; campos de senha nunca são alvo de anotação/captura.
- Conteúdo de página é dado, não instrução.
- **Pausar é o kill switch** e continua sendo; Assumir enfileira comandos, Devolver retoma.
- Operador não fecha aba que não abriu; reconexão do conector só em aba normal do Gemini (o iframe do painel é recusado pelo Google).
- Sessões autenticadas primeiro; nada de Playwright isolado perdendo as sessões de Leandro.
- Retry inteligente, nunca loop cego: inspecionar estado real, diagnosticar, mudar estratégia.
- Merge em `main` é R2 de Leandro (DEC-067).

## Estado por perna (2026-12-17)

| Perna | Estado | Evidência |
|---|---|---|
| Comparação técnica com a extensão do Muse | concluída | leitura dos dois pacotes instalados (manifestos + código) em 2026-12-17 |
| Registro da missão | em PR | issue #627, branch `docs/missao-gemini-browser-connector-melhorias`, merge = gate R2 |
| Frente 1 — AX tree | implementada, R1 liberou prova ao vivo | conector PR #2 sobre PR #1; 37 unittest + 8 smokes OK; 4 passagens de revisão, vazamento de password fechado em todos os caminhos; deploy+recarga e prova ao vivo pendentes |
| Frente 2 — isolated world | não iniciada | idem |
| Frente 3 — observabilidade + wait_for | não iniciada | idem |
| Frente 4 — screencast | não iniciada | idem |
| Segunda leva | não iniciada | upload, diálogos, iframes/shadow DOM, pós-condição |

## Log

- **2026-12-17 noite — frente 1 iniciada e implementada (sessão paralela dedicada).**
  Divergência reconciliada antes de codar: `main` do repo do conector em
  0.5.3, árvore local 0.13.0 sem commit e sem remote; árvores 0.5.3
  idênticas. PRs empilhados no repo `leon337/gemini-browser-connector`,
  nenhum merge: **#1** baseline 0.13.0 (36 unittest + 7 smokes OK) e
  **#2** frente 1 v0.14.0 — snapshot `Accessibility.getFullAXTree` com
  `ref ax:<backendDOMNodeId>`, `click`/`type_text` por ref resolvendo o
  nó na hora da ação (`DOM.resolveNode`), recuperação pós re-render por
  casamento único role+nome, fallback DOM, snapshot sem valor de campo.
  Evidência: 37 unittest OK, 8 smokes node OK. Pendente: revisor
  independente R1, deploy + recarga pelo Leandro, prova ao vivo em
  página que re-renderiza, regressão destinos/notas/anotações/Pausar,
  merges R2. Detalhe na issue #627.

- **2026-12-17 noite — revisão R1 e remediação.** Revisor independente
  aprovou com ressalvas (A1/A2 altas bloqueando merge/prova ao vivo:
  ref sem vínculo aba/página nem revalidação de identidade; índice sem
  geração). Remediação completa A1–A7 no commit `20318a9` do PR #2:
  vínculo aba/página + revalidação nome/role/tipo, `snapshot_id`,
  cache em `chrome.storage.session` invalidado em navegação, fusão
  AX+DOM, erros `AX_STALE`×`AX_FATAL`, validação estrita no server,
  recovery com href/tipo. 37 unittest + 8 smokes OK. Segunda passagem
  do revisor em curso; prova ao vivo e merges pendentes.

- **2026-12-17 noite — R1 2ª passagem e B1/B2.** Aprovado com
  ressalvas, prova ao vivo liberada só após B1 (identidade reprovava
  campo com `<label>`); B2 vazava valor de password no snapshot DOM.
  Corrigidos no commit `8c8893f` (nome acessível real sem `value` de
  campo, identidade antes do foco, href revalidado, fila do debugger,
  guards no caminho DOM, `snapshot_id` único). 37 unittest + 8 smokes
  OK. Terceira passagem focada em curso.

- **2026-12-17 noite — R1 3ª passagem.** B1 confirmado corrigido por
  simulação; bloqueio único: `pageLocate` devolvia valor de password
  em `clicked.text` no caminho DOM. Fechado no commit `d159150`
  (fieldLike no retorno/busca, label via clone sem controle,
  precedência AccName). 37 unittest + 8 smokes OK. Quarta passagem
  focada em curso.

- **2026-12-17 noite — R1 4ª passagem: liberado para prova ao vivo**
  (ressalvas baixas não bloqueantes registradas na issue). Próximo:
  deploy 0.14.0 no leo-N43SM + recarga pelo Leandro, prova ao vivo,
  merges R2.

- **2026-12-17 21:59 — deploy 0.14.0 executado** (autorização de
  Leandro): backup `*.bak-0.13.0-20261217`, 5 arquivos com sha256
  conferido, serviço reiniciado e health ok; extensão aguardando
  recarga pelo Leandro para a prova ao vivo. Sem merge.

- **2026-12-17 22:05 — prova ao vivo**: 0.14.0 ativa confirmada por
  poll + snapshot AX; click/type por ref e password sem vazamento
  OK; recovery pós re-render FALHOU (nó desanexado = fatal, não
  stale) — corrigido em 0.14.1 (`d3d838e`, PR #2) e deployado;
  Pausar/Assumir/Devolver OK. Pendente recarga + repetir recovery.

- **2026-12-17 22:16 — frente 1 FECHADA + estresse NVIDIA**: recovery
  provado na 0.14.1 (`ax:8→ax:137`); estresse em build.nvidia.com
  por refs (catálogo 95→32 com filtro Free Endpoint em 2 passos,
  modelo, Playground Run 1×, ref de página anterior recusado sem
  clique errado, troca de modelo). Achados: limite de 8 rodadas do
  operador do painel; refs de título de card a investigar.
  Pendente só merges R2 (PRs #1/#2 conector, #628 MCF) e frentes 2–4.

- **2026-12-17 22:18 — merges da frente 1** (autorização de Leandro):
  conector PR #1 (`dfb0386`) e PR #2 (`a92d40b`), MCF PR #628
  (`2494a117`). Frente 1 fechada na main.
- **2026-12-17 22:24 — frente 2 implementada em PR** (conector PR #3,
  v0.15.0): `runInPage` em isolated world via CDP, manifesto sem
  content scripts `all_urls`/`<all_urls>`, host permissions só
  servidor local + gemini.google.com + muse.ai; notas/anotação sob
  demanda via activeTab, destinos no menu de contexto (trade-off:
  barra flutuante automática de seleção sai). 37+8 testes OK;
  revisão R1 em curso, deploy/recarga com gate, prova ao vivo depois.

## Regra de atualização

Toda conclusão desta missão atualiza, no mesmo PR ou em PR imediato: este documento, `CHANGELOG.md` e a issue #627. Nada de estado só em conversa.

## Atualização 2026-12-19 — missões #10–#17 do conector, 0.21.0 provada

O conector foi renomeado **MCF Browser Connector** (0.17.0, missão #11 do
repo do conector) e evoluiu nas missões #10–#17 daquele repositório
privado, todas com deploy + prova ao vivo Chrome+Brave e evidências
versionadas (`prova-011/`…`prova-017/`, prints numerados, relatórios,
vídeos de tutorial):

- **#10 multi-navegador (0.16.0)**: Brave+Chrome simultâneos, roteamento
  Gemini→Chrome / ChatGPT→Brave, fail-closed; overlay borda+pílula.
- **#11 (0.17.0)**: rename, ícone MCF, barra de depuração só durante comando.
- **#12 (0.17.1)**: frames/OOPIF best-effort, cards clicáveis, screenshot
  imagem-primeiro, operador Atlas local.
- **#13**: desenho/anotação de prints e anexação.
- **#14 (0.18.2–0.18.5)**: estresse com o Gemini do painel (todos os
  elementos com efeito medido), disputa de foco corrigida (dono tem
  prioridade absoluta), arrasto verificado.
- **#15 (0.19.3–0.19.4)**: tutorial com prints por passo, vídeo WebM com
  capítulos, marcação programática, tarja de campo sensível.
- **#16 (0.20.6–0.20.10)**: painel multiagente (Gemini/ChatGPT/Claude
  embutidos), voltar no editor, destinos explícitos de envio do print
  (anexar+pré-preencher, nunca auto-envia a chat externo).
- **#17 (0.21.0)**: skills/procedimentos versionados do Gemini do painel,
  selecionados e fiscalizados pelo servidor (guard bloqueia ferramenta
  fora da skill), dogfooding provado nos 3 cenários.

Registro/versionamento: branch `feat/627-missoes-10-17-registro`, PR #18
do repo do conector empilhado sobre `feat/627-isolated-world` (frente 2,
PR #3 — merge na main continua gate separado, não absorvido aqui).
Suíte: 177 testes Python + 25 smokes JS; CI no PR.
PRs draft paralelos #5/#9 (issues #4/#8) e #7 (issue #6) não absorvidos.

Pendências honestas: isolamento/ACL por aba (recomendação do oráculo:
ACL+mutex primeiro) e aprovação visual do ícone são decisão de Leandro;
frentes 3 (`wait_for`/observabilidade) e 4 (screencast) desta missão
seguem abertas; limites cosméticos registrados nos relatórios de prova.
