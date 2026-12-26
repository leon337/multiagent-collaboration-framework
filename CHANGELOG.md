# Changelog

Marcos materiais do **MCF — Multiagent Collaboration Framework**. GitHub live, tags/releases e PRFs prevalecem para detalhes operacionais. Estados antigos como `BLOCKED`, `NOT_PUBLISHED` e `NOT_APPROVED` descrevem o momento histórico correspondente quando aparecem em artifacts anteriores.

## [Não lançado] — 2026-12-26
- Missão #702, lições dos erros da noite registradas por ordem de Leandro (01:04) no snapshot `docs/missions/MCF-COCKPITS-ISOLADOS-20261225.md`: cockpit exige painel + Workspace visível provado na tela dele; extensão/serviço/Funnel/conector são por boot e por conta (verificar ao vivo, memória de outro boot é hipótese); MCP de agente web exige HTTP público autenticado (OAuth, ID+segredo preenchidos, senha do dono só Leandro, ponte Vercel, Funnel só porta 10000); porta de manutenção Atlas-only obrigatória; cadastro em aba normal, ferramentas em Permitir e prova final pelo próprio agente (Gemini listou as 4 abas do Workspace em 2026-12-26 01:03). Skill `conectar-cockpit-agente-mcp` criada com `mestre_sync: true`; merges seguem gate R2 de Leandro.

## [Não lançado] — 2026-12-25
- Missão #702 criada e Fase 0 + MVP Gemini concluídos: cockpits isolados por IA em repo privado próprio `leon337/mcf-cockpits` (um núcleo comum; Gemini → ChatGPT → Claude → Atlas, um por vez, decisão de Leandro 23:21); MVP Gemini Cockpit Electron provado em Xvfb (unitários 10/10, smoke E2E 18/18, screenshot versionado), perfil/partition/fila/token próprios, API/MCP só loopback, ACL por cockpit, pausa/kill switch e restauração de abas; ChatGPT/Claude/Atlas apenas contratados, login Gemini e instalação na máquina de Leandro como gates, snapshot em `docs/missions/MCF-COCKPITS-ISOLADOS-20261225.md`, revisão R1 pendente e merge como gate R2.

## [Não lançado] — 2026-12-22
- Missão #685 criada: Rede do Muse nativa como camada de comunicação entre agentes MCF (substitui inbox/DM da #674, que permanece superfície social); piloto atlas↔Emily executado e medido em 2026-12-22 — conexão ativa e verificada via link aberto só no perfil isolado `muse-emily`, resposta em 14s sem painel Multichat, identidade/papel dela na rede ainda genérico; snapshot em `docs/missions/MCF-REDE-MUSE-NATIVA-20261222.md`; regras de compartilhamento, auditoria da Emily e decisão de replicação de Leandro pendentes; nenhuma replicação feita e #674 não fechada. Regras de compartilhamento definidas depois do registro inicial; a Emily reprovou o head inicial do PR #686 (CI não verde no head exato, exposição desnecessária de endereço de e-mail, ordem do CHANGELOG e distinção relato × prova) e este delta corretivo aguarda reauditoria dela; adoção favorável apenas como piloto de transporte, ainda não como substituição aprovada do inbox/DM.

## [Não lançado] — 2026-12-19
- Missão #657 **fase 2 implementada** (bridge **0.3.1**, 16 ferramentas): segurança P0/P1 (cliente OAuth conhecido obrigatório, redirect estrito, PKCE S256 obrigatório, vínculo cliente/agente/código/refresh, consentimento com cliente/destino/escopo, host do relay exato, rate limit, DCR com teto/expiração, escopo por agente, denylist canônica, escrita atômica, auditoria com redação/rotação), ferramentas stateless (`edit_block`, `search`, leitura paginada/múltipla, list recursivo, `get_file_info`, append, `move_file`, `create_directory`, `get_config`) e sessões interativas com dono por agente/cursor/TTL. Commits por etapa na branch do PR #658 (96fde24, 6af1d41, 48b673b, fix 0a42d61) espelhados no repo próprio https://github.com/leon337/mcf-computer-bridge. Suíte 82/82 VM+Windows; deploy 0.3.0 provado (health Funnel/relay); erro registrado: `search` na raiz sem orçamento saturou o Windows na prova, correção 0.3.1 aguardando o Windows voltar para deploy. Oráculo Kaggle bloqueado (auth no Linux fora do ar); gates R2 e prova nos 3 clientes pendentes na issue #657.
- Missão #657 **repositório próprio criado** (regra do Leandro 2026-12-19 21:46: projeto tem repositório próprio, como o Gemini Browser Connector; MCF guarda missão/snapshot referenciando o repo): https://github.com/leon337/mcf-computer-bridge (privado), código 0.1.0→0.2.2 migrado com histórico via `git subtree split` de `bridges/mcf-computer-bridge/` (PR #658), README/CHANGELOG próprios, nenhum segredo; código neste PR fica como referência até a fase 2 pousar no repo novo, remoção é etapa posterior registrada.
- Missão #657 **fase 2 iniciada** (2026-12-19 21:43 -03): objetivo do Leandro — bridge própria melhor que o Remote Desktop Commander, com leque ampliado de ferramentas (atual: 4; RDC: 30+, cota 10k/mês, pareado na conta do Leo), mantendo segurança e sem cota. Contrato, matriz comparativa e plano em etapas registrados no comentário de onboarding da issue #657; lições/erros da prova 3/3 registrados explicitamente no snapshot (sessão OAuth expirada, ID+chave secreta do Gemini sempre preenchidos, ts.net recusado pelo Gemini → relay Vercel, clipboard com segredo no campo do token, redirect_uri ao reutilizar tela, diálogo que fecha ao clicar fora, initialize sem instructions, discovery PRM/AS separados, agente resetando para claude). Escopo: inventário RDC, revisão de segurança, oráculo Kaggle, expansão em etapas (sessões interativas, busca, patch, multi-leitura, info, screenshot se viável); merge do PR #658 e aposentadoria do RDC fora de escopo/gate do Leandro.
- Missão #657 **prova concluída 3/3** (2026-12-19): Claude (~18:02), ChatGPT (~18:24) e Gemini (~21:37, via relay vercel.app, cliente `mcf-gemini` + chave secreta) executaram `hostname;whoami` (`DESKTOP-35K3NOM` / `desktop-35k3nom\leo`) e `list_files` em `C:\Users\leo` pela MCF Computer Bridge 0.2.2 própria, sem Remote Desktop Commander. Próximos passos pós-prova por ordem do Leandro: revisão de segurança + oráculo Kaggle; PR #658 sem merge.
- Missão #657, bridge 0.2.2 + relay vercel.app: diagnóstico comparativo com o Gemini Multichat Connector mostrou que o Gemini recusa app MCP novo no ts.net; relay `mcf-computer-bridge-predix-ai-br.vercel.app` + servidor igualado ao provado (SSE `: conectado`, HEAD/DELETE, discovery PRM/AS separados, initialize sem instructions, iss). Suíte 31/31, reprodução via relay verde, prova Gemini 3/3 aguardando colagem do Leandro.
- Missão #657, bridge 0.2.1: Gemini falhou também na 0.2.0 (Google abria o GET SSE pós-token e nunca chamava initialize); `GET /mcp` autenticado agora responde 405 Allow: POST e entrou o cliente OAuth pré-registrado `mcf-gemini` com client_secret guardado só no Windows — regra do Leandro: no conector MCP personalizado do Gemini, SEMPRE preencher ID do cliente OAuth + Chave secreta do cliente OAuth, nunca vazios confiando em DCR (erro repetido do Gemini Browser Connector). Suíte 26/26, deploy no Windows com health 0.2.1 e reprodução local completa; prova Gemini 3/3 aguardando preenchimento dos dois campos + colagem do token.
- Missão #657, provas Claude (1/3) e ChatGPT (2/3) concluídas pela bridge própria; Gemini falhou pós-OAuth (token 200 sem initialize, "Não foi possível se conectar a este servidor") e a bridge foi corrigida para 0.2.0 (GET /mcp SSE autenticado em vez de 405, openid-configuration, expires_in 3600, escopo ecoado, annotations nas ferramentas), suíte 21/21, deploy no Windows com health público 0.2.0 e reprodução OAuth+initialize+tools/list verde; nova colagem do token pelo Leandro pendente para fechar 3/3, merge segue gate.
- Missão #657 criada e MVP implementado: bridge própria MCF (MCP Streamable HTTP, stdlib) no Windows DESKTOP-35K3NOM para Gemini, ChatGPT e Claude acessarem o computador sem Remote Desktop Commander; ordem do Leandro: provar acesso nos três primeiro, segurança a fundo e oráculo Kaggle depois. Endpoint público via Funnel `/mcf-bridge/mcp`, ferramentas exec/list_files/read_file/write_file, token revogável por agente (Claude header Bearer; ChatGPT/Gemini OAuth 2.1 DCR+PKCE), auditoria sem segredos, janela visível/kill switch + autostart; suíte 16/16 na VM e no Windows, health/discovery públicos 200 e 401 sem token medidos; snapshot `docs/missions/MCF-COMPUTER-BRIDGE-20261219.md`; prova pelos três agentes e merge pendentes.
- Missão #627, registro final das missões #10–#17 do MCF Browser Connector (repo privado do conector): 0.21.0 implantada e provada Chrome+Brave — multi-navegador, rename/ícone, frames/cards/screenshot, desenho de prints, estresse do painel com foco do dono prioritário e arrasto verificado, tutorial com vídeo/capítulos/marcação, painel multiagente com destinos de envio, skills versionadas do Gemini do painel fiscalizadas pelo servidor; evidências versionadas `prova-011`…`prova-017`, PR #18 empilhado sobre a frente 2 (PR #3, merge na main segue gate separado), CI com 177 testes Python + 25 smokes JS; snapshot `docs/missions/MCF-GEMINI-BROWSER-CONNECTOR-MELHORIAS-20261217.md` atualizado; isolamento/ACL por aba e ícone aguardam decisão de Leandro.

## [Não lançado] — 2026-12-18
- Missão #629, correção P0 de entrega confiável autorizada por Leandro (2026-12-18 01:03 -03): auditoria reproduziu falso-positivo de entrega no MCF Multichat (marcador ao Carlos com `deliveryConfirmed: true` em ~4,3 s e bolha "Ainda enviando" por ~90 s sem aceitação); escopo P0 = três estados `domPresent`/`deliveryConfirmed`/`accepted` com `sendingStatus` nunca contando como sucesso e aceitação por ack com marcador em relay de missão, wake degradado em painel frio/oculto como erro `retrySafe` e `priorSending` bloqueando, CLI `--mission`/`--from` validados e fail-closed com `missionId`/`agentId`/`threadUrl` no resultado, aliases legados `sofia`/`emily` removidos e `focus: false` padrão; aceite = reproduzir o caso Carlos sem confirmar sem aceitação, entrega aceita provada com ack, revisão independente via levantamento do MESTRE (Emily aceite ao vivo, Sofia arquitetura); snapshot `docs/missions/MCF-SESSOES-PARALELAS-POR-MISSAO-AGENTE-20261217.md` atualizado, PRs sem merge (gate R2 de Leandro), restart do cockpit somente coordenado.


## [Não lançado] — 2026-12-17
- Regra de comunicação Atlas/agentes ↔ Leandro registrada no Protocolo Operacional Unificado (seção 20), por decisão de Leandro em 2026-12-17: Leandro fala em linguagem natural e o agente traduz para termos técnicos de arquitetura/engenharia/desenvolvimento de software; o agente confronta Leandro onde ele estiver errado, sem bajulação; reciprocamente, nenhum agente afirma "não existe/não é possível" só por limite de treinamento — IA muda dia a dia e impossibilidade exige prova com fonte atual, teste ou evidência, senão é hipótese a verificar. Merge como gate R2 de Leandro.
- Missão #633 criada: reconciliação e custódia das chaves dos agentes — hoje as 30 chaves `.pem` dos GitHub Apps estão centralizadas no workspace do Atlas e é o Atlas quem publica como bot; objetivo é um cofre em que Leandro tenha acesso de dono, o Atlas mantenha custódia/recuperação como representação virtual dele (correção de Leandro 22:36: Atlas não fica sem as chaves; segregação de uso sem impersonação silenciosa) e cada agente acesse só a própria chave (alternativas: token broker, cofre cifrado por agente, secret manager, chave por perfil isolado; decisão via levantamento do MESTRE), snapshot em `docs/missions/MCF-CUSTODIA-CHAVES-AGENTES-20261217.md`, nenhuma chave movida/lida nesta etapa, migração e merge como gate R2 de Leandro.
- Missão #625 criada e qualificação concluída: Kaggle como ambiente de GPU gratuito operável por agente (API-first via CLI oficial 2.2.5, conta `leon337`); verificação de celular concluída pelo próprio Leandro liberou GPU/internet e o notebook privado `leon337/atlas-kaggle-teste` v5 rodou verde — 2× Tesla T4 15 GB, 31,3 GB RAM, ~23 TFLOPS fp16, Whisper 11 s em 5,3 s, embeddings 1.722 textos/s; snapshot em `docs/missions/MCF-KAGGLE-GPU-20261217.md`, decisão de uso no MCF e merge como gate de Leandro.
- Missão #629 criada: sessões paralelas por par (missão, agente) no MCF Multichat — thread dedicada rotulada `Agente · Missão #N` por agente consultado, conversa principal limpa, registro consultável missão → painéis/threads com reuso/dedupe (acordar suspenso; abrir `muse.ai/thread/new` + rotular + registrar se não existe), envelope carregando missão e thread de origem, ciclo abrir sob demanda → suspender ocioso → fechar ao concluir sem perder a thread; fases protocolo+nomes, registro na bridge+dedupe e flag de missão no envio, com limites (RAM ativo/suspenso, wake, tetos por agente/global, LRU) definidos por números medidos — seção de medição pendente no snapshot `docs/missions/MCF-SESSOES-PARALELAS-POR-MISSAO-AGENTE-20261217.md`; só registro, sem implementação, merge como gate R2 de Leandro.
- Missão #627 frente 1 implementada em PR empilhado (sem merge): divergência de baseline reconciliada (repo do conector em 0.5.3 × árvore local 0.13.0 sem commit) com PR #1 de baseline e PR #2 com snapshot via `Accessibility.getFullAXTree`, refs estáveis `ax:<backendDOMNodeId>`, clique/digitação por ref resolvendo o nó na hora da ação e recuperação pós re-render por casamento único role+nome (v0.14.0; 37 unittest + 8 smokes OK); revisão independente R1, prova ao vivo e merges como gates pendentes.
- Missão #627 criada: melhorias do Gemini Browser Connector após comparação técnica com a extensão do Muse (ambas MV3 + CDP/debugger; nossa v0.13.0 com content scripts em `all_urls` e 17 ferramentas no servidor MCP local, Muse v2.1.102 com injeção em isolated world e screencast); frentes priorizadas: snapshot via árvore de acessibilidade com refs estáveis, injeção em isolated world reduzindo `host_permissions`, observabilidade CDP + `wait_for`, `Page.startScreencast`; snapshot em `docs/missions/MCF-GEMINI-BROWSER-CONNECTOR-MELHORIAS-20261217.md`, implementação não iniciada, merge como gate de Leandro.
- Missão #614 concluída: comunicação confiável entre agentes no MCF MultiChat — envelope por perfil canônico, entrega sem falso-negativo, bastão visível, CLI oficial sem roubar foco e wake-before-send para chat ocioso (cockpit PRs #39–#44, suíte 255/255); matriz 7/7 verde, aceite do usuário real Gemini sem erro, prova wake em painel frio do Carlos (`OK-614-WAKE-CARLOS`).
- Missão #614 criada: comunicação confiável entre agentes no MCF MultiChat (envelope com identidade certa, entrega sem falso-negativo, bastão visível, CLI oficial sem roubar foco) — evolução nº 1 do MultChat aprovada por Leandro; snapshot em `docs/missions/MCF-COMUNICACAO-CONFIAVEL-20261217.md`, implementação em etapas R0/R1/R2, merge como gate do Leandro.

## [Não lançado] — 2026-12-16
- Identidade do Carlos registrada: Gmail `mcf.carlos.agent@gmail.com`, Muse Carlos MCF e GitHub App `carlos-mcf-agent[bot]` (2026-12-16); onda 1 de identidades concluída (Mestre, Léo, Leonardo, Carlos, Atlas).
- Identidade do Atlas registrada: GitHub App `atlas-mcf[bot]` (App ID 6252472), permissões máximas e todos os repositórios por decisão de Leandro (2026-12-16), para autoria identificável de tudo que o operador fizer no GitHub.

- Identidade do agente Leonardo registrada: Gmail `mcf.leonardo.agent@gmail.com`, conta Muse própria em perfil isolado e GitHub App `leonardo-mcf[bot]`; registro publicado pela própria identidade (missão #600).

## [v1.7.0 — Personalidades e Identidades dos Agentes] — 2026-12-13

- PR #592 merged: canonização da agente Sofia (sessão Muse · Resgate), autorizada por Leandro em 2026-12-13.
- Novo `docs/agentes/personalidades/`: README com as regras do diretório, TEMPLATE de personalidade e `SOFIA.md` com a personalidade piloto aprovada.
- Novo `docs/agentes/identidades/REGISTRO.md`: inventário público de contas dos agentes (somente handles públicos; Gmails de Léo e Mestre como "a registrar").
- Regra registrada: contrato manda na autoridade; personalidade manda no jeito de se expressar e nunca amplia competência, autoridade ou acesso.
- Merge commit: `594bf9c370ebee0c46e66f6436c3946635435798`.

## [Não publicado]

### Missão identidades onda 1 — snapshot

- Nova missão #600 e documento `docs/missions/MCF-IDENTIDADES-ONDA1-20261216.md`: snapshot da criação das identidades de Mestre, Léo, Leonardo e Carlos, padrões vigentes (Gmail `mcf.<nome>.agent@gmail.com`, recuperação `potiguaradm23@gmail.com` para todos os agentes, GitHub App por agente, Muse em segundo plano com painel nomeado) e próximos passos. O MCF é a fonte de verdade do trabalho.

### Identidade do Léo — GitHub App

- GitHub App `leo-mcf[bot]` criado e instalado somente neste repositório (Contents, Checks, Commit statuses e Metadata somente leitura; Pull Requests e Issues em leitura e escrita), privado, sem webhook e sem client secret.
- `docs/agentes/identidades/REGISTRO.md` atualizado com o Gmail `mcf.leo.agent@gmail.com`, o app e as pendências sociais do Léo; registro publicado pela identidade `mestre-mcf[bot]`, pois o Léo não escreve código.

### Identidade do Mestre — GitHub App

- GitHub App `mestre-mcf[bot]` criado e instalado somente neste repositório (Contents, Pull Requests e Issues em leitura e escrita; Checks, Commit statuses e Metadata somente leitura), privado, sem webhook e sem client secret.
- `docs/agentes/identidades/REGISTRO.md` atualizado com o Gmail `mcf.mestre.agent@gmail.com`, o app e as pendências sociais do Mestre; registro publicado pela própria identidade do bot como prova de escrita.

### Classes de risco R0/R1/R2 (MCF-DEC-067)

- Decisão aprovada por Leandro em 2026-12-14: R0 leitura/descartável/local reversível sem gate humano por ação, só registro automático; R1 escrita escopada em branch/PR com aprovação de revisor; R2 produção, irreversível, externo, custo, segredo, jurídico, merge na main e promoção de skill, com Leandro. HDF passa a aprovar a política e os limites, não cada scaffold.
- CodeBuddy/Astryx: aplicação de scaffold como R0 sem decisão HDF somente com todas as condições prováveis pelo sistema (recibo assinado válido, não-produção, worktree descartável com sandbox, allowed_paths dentro dos approvedPaths assinados, base SHA exato, workspace limpo, sem commit/push/deploy), registrando riskClass e condições verificadas no recibo; fora disso, caminho HDF fail-closed.

### Identidade da Emily — Auditoria Independente

- Regra registrada: identidades primeiro — GitHub, Gmail e rede social estabelecidos antes de subir um agente; padrão de handle `eia<nome>25` aprovado e GitHub por agente via GitHub App próprio (Rota B).
- Emily: Gmail `eiaemily25@gmail.com` criado com recuperação verificada (2FA pendente), GitHub App `emily-mcf[bot]` instalado somente neste repositório sem escrita em código, Página do Facebook em `facebook.com/eiaemily25` e Instagram `@eiaemily25` criado e com e-mail confirmado, aguardando verificação por telefone após bloqueio de códigos SMS por 24 horas em 2026-12-13.
- `docs/agentes/identidades/REGISTRO.md` atualizado com as contas e pendências da Emily; demais agentes sem conta passam a 25.

### DSH inline Browser — composer focus fix

- PR #415 reconciled the native DSH Browser into the conversation transcript with per-session live cards and no functional dependency on external Chrome 9222.
- Runtime verification on DSH 3081 found a remaining focus regression: the 0.4.5 native screenshot host called `BrowserWindow.focus()` on every live-frame capture.
- The exact 0.4.5 runtime patch is preserved at `plugins/dsh-inline-browser/runtime/dsh-builtin-browser-0.4.5-focusless-capture.patch`.
- Verified on Linux: clicking the composer keeps the DSH window active during live Browser refresh; typed `FOCUS_OK` remained in the composer.
- The external `chrome-dsh-test` / 9222 test process was removed from the runtime.

### Release state

- Main reconciliation lineage now includes PR #415 and PR #416.
- Release publication is automated by version tags through the GitHub Actions release publisher introduced in PR #416.
## [v1.5.1 — DSH Browser Composer Focus Safety] — 2026-10-08

- Composer focus regression fixed: passive Browser screenshot capture no longer calls `BrowserWindow.focus()`.
- DSH 3081 verified after restart; Browser session remains visible while the DSH conversation remains the active OS window.
- Composer regression test passed: `FOCUS_OK` stayed in the DSH composer during Browser refresh.
- Canonical runtime patch: `plugins/dsh-inline-browser/runtime/dsh-builtin-browser-0.4.5-focusless-capture.patch`.
- Focus-fix implementation commit: `69db48bd36e75fb0ff0d80d07f0a9b73801df8f4`.
- v1.5.1 release/main publication commit: `0f327a277968296204e9765a7fbc0f72ecad07d6`.

## [v1.5.0 — DSH Browser Navigation Reconciliation] — release candidate

- PR #409 merged: event-driven WebAgent browser navigation with `browser_events` / `browser_next_event`, tab-scoped event handling and Fast Navigation support.
- PR #412 merged: `MCF-DSH-BROWSER-OPERATE` v1.2.0 reconciled into the canonical skill registry.
- PR #408 superseded/closed after reconciliation; no duplicate skill entry remains in `main`.
- DSH 3081 service verified active on `127.0.0.1:3081` after reboot; the runtime is live, but the inline-browser plugin remains experimental pending per-conversation isolation proof.
- Experimental branch `feat/dsh-inline-browser` preserved and tracked by Issue #413; it is not claimed as stable or production-live.
- Existing GitHub production-readiness failures were traced to pre-existing repository gates (dependency vulnerabilities and unrelated server/typecheck failures), not silently treated as green.

### Release boundary

- Canonical `main` reconciliation: COMPLETE at the merge lineage ending in `489a483669a1c2dcd2855816e776996891db3854`.
- GitHub Release/tag publication: COMPLETE — v1.5.0 published at `https://github.com/leon337/multiagent-collaboration-framework/releases/tag/v1.5.0`.
- DSH inline browser production activation: COMPLETE via PR #415; Issue #413 CLOSED/COMPLETED.
- v1.5.1 supersedes v1.5.0 for the composer-focus regression fix.


### Planejamento NextGen reconciliado — iniciado em 2026-08-24, atualizado em 2026-08-28

- rodada histórica Q1–Q16 preservada e reconciliada contra o lineage v1.2.0, os contratos/runtime
  v1/v1.1, Context Fabric e os quatro
  repositórios;
- Human Control/GUI v1.2, trace GUI/window e autoridade humana vinculada à conta autenticada foram
  preservados como compatibility surfaces, sem inferir pausa persistente ou runtime NextGen;
- roadmap, arquitetura F1.4 candidata e plano de implementação/checklist publicados como
  planejamento;
- execução cognitiva real, origem de artifacts e `GATE-RUNTIME-REALITY` escopado passam a ter
  boundary/gates explícitos no plano, sem atribuição simulada aos 29 agentes;
- migração Capsule v1/v2, cobertura de 17 famílias/22 contratos novos e audits reprodutíveis foram
  especificados;
- PRF Classe C preserva decisões, findings, validações e pendências da missão;
- estado corrente pós-PR #180 reconciliado na Capsule, no mapa de verdade, no roadmap, na
  disposition, na arquitetura e no plano, preservando o PRF original como freeze histórico;
- gate de chat `HUMANO NO CONTROLE` pós-PR #184 registrado como interceptação autenticada da conta
  humana reservada antes do bootstrap, sem generalizar para pausa persistente de missão em curso;
- custo zero com APIs de IA elevado a hard requirement, incluindo proibição de fallback pago;
- nenhuma implementação, provider, VPS, release ou produção autorizados por este pacote.

## [v1.2.0] — 2026-08-27

- `HUMANO NO CONTROLE` formalizado como gate suspensivo imediato da autoridade humana final, com normalização de caixa/espaços, checkpoint e retomada explícita;
- copresença visível oficializada: GUI autorizada pode ser operada por automação aprovada com terminal/log/receipt auditável;
- obrigação de declarar o mecanismo real da ação visual e proibição de simular controle manual/percepção visual inexistente;
- testes HDF T09–T12 e suite V01–V08 para execução visível/GUI;
- validação de campo preservada com gate deliberado, digitação sem envio e round-trip `hello word`;
- limitação explícita: MissionRuntime de referência ainda não possui pause/resume genérico persistente por mensagem humana.

### Reconciliação documental pós-stable — 2026-08-14

- estado documental atualizado após a publicação oficial de `v1.0.0`;
- `docs/MCF-CURRENT-STATE.md`, README raiz, runtime README e índices reconciliados com o estado pós-stable;
- Issue #131 registrada como `CLOSED/COMPLETED` e PR #133 como `CLOSED/UNMERGED`;
- HUMAN_GATE registrado como `CONSUMED_PROTECTED`, com approval commit e consumption lock preservados como evidência;
- NextGen permanece `UNDER_STUDY`.

## [v1.0.0] — 2026-08-14

- stable publicada exatamente em `7f741e10d0e745a90c732e084400b11e3f5e6794`, o mesmo SHA da RC3 qualificada;
- GitHub Release `MCF v1.0.0` publicada como não-draft e não-prerelease;
- `v1.0.0` tornou-se a Release `latest`;
- HUMAN_GATE de LEANDRO foi consumido/protegido pelo publication control plane;
- approval commit: `786d2535b70584762b45ae0512d43872d492b715`;
- consumption lock: `22548bed68df93819a65d26027da353eeb0f8285`;
- `MCF-STABLE-RELEASE-001` / Issue #131 encerrada como `CLOSED/COMPLETED`;
- PR #133 encerrado `CLOSED/UNMERGED`, preservado como control plane histórico de publicação.

### Contexto histórico pré-publicação

Antes de 2026-08-14, a documentação registrava corretamente a stable como não publicada e o HUMAN_GATE como não aprovado. Essas afirmações permanecem válidas apenas como `HISTORICAL` quando vinculadas ao boundary anterior à publicação.

## [v1.0.0-RC3] — 2026-08-13

- prerelease publicada em `7f741e10d0e745a90c732e084400b11e3f5e6794`;
- candidato final após convergência de segurança, deploy e monitoramento pós-RC2;
- `main` qualificada no mesmo SHA;
- produção operando no lineage qualificado;
- stable ainda estava gated nesse marco histórico; o estado foi superado pela publicação de `v1.0.0` em 2026-08-14.

## [v1.0.0-RC2] — 2026-08-12

- prerelease publicada em `d73d936a63cc9462a95bcf481f4b8e1d4b255719`;
- RC separada para correções operacionais pós-RC1;
- RC1 preservada sem retarget;
- readiness, migrations, testes, build e backup/restore requalificados.

## Produção / Production Readiness — 2026-08-12

- `MCF-PRODUCTION-READINESS-001` concluída sem criar Gate F;
- infraestrutura pública, canário/smoke, observabilidade, backup/restore e readiness verificados;
- Production Readiness automatizado consolidado;
- produção concluída sem promover automaticamente a stable naquele boundary histórico.

## [v1.0.0-RC1] — 2026-08-12

- primeira Release Candidate formal em `9b4a759a4c2f1318adb0d3a09a2462f6b1c735a8`;
- Gate E concluído após PRF Classe C, validações, staging, auditoria e gate interno;
- 16 skills registradas / 16 executáveis / 0 somente documentais;
- produção e stable estavam bloqueadas naquele marco; esse estado foi depois superado.

## MCF-RUNTIME-006

### Gate C — provider write

- dispatcher/adapters qualificados para escrita GitHub real sob boundary governado;
- read-back, idempotência, receipts e reconciliação pós-write comprovados.

### Gate D — deploy/staging

- staging integrado ao runtime;
- SHA/readiness/version verificados;
- recovery por redeploy de SHA saudável comprovado.

### Observabilidade e cobertura total de skills

- observabilidade de missões bloqueadas e recuperação integrada;
- skills internas restantes convertidas para execução;
- estado pré-Gate-E consolidado em 16/16/0.

## Runtime persistente e evidência confiável

- MissionRuntime persistente, event ledger, receipts e handoffs;
- hierarquia de missões e retorno à missão-pai;
- Skill Registry, Permission Engine e Human Delegation Firewall;
- Chat-to-Runtime Bridge, dispatcher e evidência semântica verificável.

## Governança operacional unificada

- MCF-DEC-050: agentes de controle e padrão operacional;
- MCF-DEC-051: execução sequencial visível e rastreabilidade por fase;
- MCF-DEC-052: skills e instrumentalização;
- protocolo unificado com ESEV, CAF, PRF, handoffs e gates;
- composição documental consolidada em 29 agentes nomeados, com LEANDRO fora da contagem.

## Fundação executável e aplicação hospedeira

- evolução da aplicação `apps/rede-social-agentes/` com API, web, worker e persistência;
- runtime MCF materializado em `apps/rede-social-agentes/apps/server/src/mcf-runtime/`;
- migrações, backup/restore, deploy e rollout controlado adicionados ao ciclo operacional.

## Fundação documental inicial

- inicialização do repositório, constituição, autoridade, fluxo, decisões e contratos iniciais;
- auditoria/remediação v0.1;
- `telefone-sem-fio-001`: evidência experimental de preservação/handoff, sem comprovação de independência cognitiva entre agentes.

## Referências

- estado atual: `docs/MCF-CURRENT-STATE.md`;
- runtime: `docs/runtime/`;
- decisões: `docs/decisions/`;
- releases: `docs/releases/` + GitHub Releases;
- PRFs: `artifacts/phases/`.

