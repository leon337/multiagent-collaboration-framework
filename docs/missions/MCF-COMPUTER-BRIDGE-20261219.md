# MCF Computer Bridge — bridge própria MCP para Gemini, ChatGPT e Claude (#657)

**Estado em 2026-12-19 ~21:39 -03: PROVA CONCLUÍDA 3/3** — Claude, ChatGPT e Gemini acessaram o Windows pela bridge própria, sem RDC (detalhes ao final). Próximos passos por ordem do Leandro: revisão de segurança + oráculo Kaggle.

## Origem e ordem do Leandro
Voz, 2026-12-19 ~17:54: criar bridge própria para os três modelos acessarem direto o computador, sem Remote Desktop Commander (pago/freemium com cota). **Primeiro fazer funcionar e provar o acesso nos três; depois revisar segurança a fundo.** Oráculo Kaggle registrado como etapa pós-prova (Leandro questionou a consulta sem Linux e mandou provar primeiro). Mínimo inegociável no MVP: token próprio revogável por agente, auditoria, kill switch visível, nenhum segredo em chat/log/GitHub.

## O que foi construído
- `mcp_server.py` (stdlib apenas, processo irmão na pasta `C:\Users\leo\AtlasBridgeWindows`, porta 8842, bind 127.0.0.1; o REST 8841 não foi tocado). Janela visível = kill switch; autostart no logon via atalho `MCF Computer Bridge.lnk` na pasta Inicializar.
- MCP Streamable HTTP stateless em `https://desktop-35k3nom.tail582305.ts.net/mcf-bridge/mcp` (mount Funnel `/mcf-bridge` → 8842; mounts well-known `/.well-known/oauth-{protected-resource,authorization-server}/mcf-bridge` para descoberta a partir da raiz do domínio).
- Ferramentas: `exec` (PowerShell, guardrail de padrões destrutivos igual ao bridge REST), `list_files`, `read_file`, `write_file` (allowlist = perfil `C:\Users\leo`; arquivos de token nunca legíveis/graváveis pela bridge).
- Auth por agente: tokens `claude`/`chatgpt`/`gemini` gerados no primeiro start em `C:\Users\leo\AtlasBridgeWindows\mcp_tokens.json` (ACL só do usuário `leo`, valores nunca impressos). Claude: header `Authorization: Bearer <token claude>`. ChatGPT/Gemini: OAuth 2.1 (discovery + DCR + PKCE S256 + refresh); a tela de consentimento pede agente + token dele. Auditoria `mcp_audit.jsonl` com agente/ação/status, sem segredos nem conteúdo.

## Evidência medida (2026-12-19)
- Suíte `test_mcp_server.py`: **16/16** na VM e **16/16 no Windows** (health, tokens por agente, 401+WWW-Authenticate, initialize, tools/list, tools/call exec hostname, list_files, token ilegível, destrutivo bloqueado, discovery, DCR, authorize+PKCE, token, refresh, auditoria sem segredo).
- Público via Funnel: `GET /mcf-bridge/health` → `{"ok":true,"service":"mcf-computer-bridge","version":"0.1.0","device":"DESKTOP-35K3NOM"}`; discovery OAuth 200; `POST /mcf-bridge/mcp` sem token → **401**; formulário authorize → 200.

## Aceite (issue #657)
- [x] MVP local provado com evidência.
- [x] Claude: provado 2026-12-19 (hostname DESKTOP-35K3NOM, whoami desktop-35k3nom\leo, list_files).
- [x] ChatGPT: provado 2026-12-19 (OAuth manual, idem).
- [ ] Gemini: idem; se recusar domínio `ts.net` (precedente #611), relay Vercel é a etapa seguinte.
- [ ] Revisão de segurança pós-prova + oráculo Kaggle.

## Rollback
Fechar a janela da bridge MCP, apagar o atalho de autostart, remover mounts `/mcf-bridge` e well-known do Funnel, apagar `mcp_server.py`, `Iniciar-MCF-Bridge.ps1`, `mcp_tokens.json`, `mcp_oauth_*.json`, `mcp_audit.jsonl`. REST 8841 intacto.

## Código
Versionado neste PR em `bridges/mcf-computer-bridge/` (mesmos arquivos implantados no Windows).

## Falha do Gemini e correção 0.2.0 (2026-12-19 ~21:09-21:20 -03)
- Sintoma: app personalizado criado no Gemini via descoberta+DCR/PKCE, consentimento autorizado, auditoria registrou `authorize gemini 302` (21:09:39) e `token 200` (21:09:44), mas o Gemini mostrou "Não foi possível se conectar a este servidor", o app não constou em Apps personalizados e **nenhum `initialize` do Google chegou** à bridge. Claude (Bearer) e ChatGPT (OAuth manual) funcionavam na mesma bridge.
- Reprodução local do fluxo Google (DCR → authorize com token gemini lido no Windows sem imprimir → troca de código → initialize/notifications/initialized/tools/list/ping via Funnel) passou inteira na 0.1.0; único comportamento fora do esperado por um cliente Streamable HTTP estrito era `GET /mcp` → **405** (sem auth e sem stream SSE), além de `/.well-known/openid-configuration` → 404, `expires_in` de 1 ano, escopo do token fixo e ferramentas sem `annotations` (o Google exige hints por ferramenta).
- Correção mínima 0.2.0: `GET /mcp` autenticado abre stream SSE (heartbeat, auditado; sem token → 401 + WWW-Authenticate), discovery também em `openid-configuration`, `expires_in=3600`, escopo ecoado do authorize, DCR com `scope`/`client_id_issued_at`, negociação de `protocolVersion` (2024-11-05…2025-11-25) e `annotations` (readOnly/destructive/openWorld) nas 4 ferramentas.
- Evidência: suíte **21/21** (5 testes de regressão novos do caso Gemini); deploy no Windows (backup `mcp_server.py.bak-0.1.0-20261219`, só processo 8842 reiniciado, REST 8841 e tokens preservados, janela visível/kill switch e autostart intactos); health público via Funnel `version 0.2.0`; reprodução completa pós-deploy: DCR 201, authorize 302, token 200 (`expires_in 3600`), initialize 200, initialized 202, tools/list 200 com annotations, ping 200, `GET /mcp` SSE 200 `text/event-stream`.
- Pendente: Leandro colar o token gemini de novo no Gemini para fechar a prova 3/3; se ainda falhar, a auditoria agora registra `mcp_get`/`mcp_get_sse` e o escopo do authorize para o próximo diagnóstico.


## Iteração 0.2.1 (2026-12-19 ~21:21 -03, aprovação nomeada do Leandro)
- Evidência da 0.2.0: authorize gemini 302 scope=mcp, token 200, depois só `mcp_get_sse` 200 (Google) e nenhum initialize — o cliente do Google abre o GET SSE e não segue. Correção: `GET /mcp` sem token → 401 + WWW-Authenticate; com token → **405 Allow: POST** (auditado `mcp_get_405`); stream SSE removido.
- **Regra do Leandro (também em AGENTS.md): conector MCP personalizado no Gemini SEMPRE preencher ID do cliente OAuth + Chave secreta do cliente OAuth nas Configurações avançadas, nunca deixar vazios confiando em DCR** — foi o erro do Gemini Browser Connector e repetiu aqui (campos vazios na tela dele).
- Cliente OAuth pré-registrado **`mcf-gemini`** com `client_secret` gerado e guardado somente no Windows (`mcp_tokens.json`, campo `mcf-gemini_client_secret`, ACL preservada, nunca impresso/logado/commitado). Token endpoint aceita `client_secret_post` e `client_secret_basic` além do DCR/PKCE; código emitido para `mcf-gemini` exige o segredo.
- Suíte `test_mcp_server.py` **26/26** (GET auth 405, GET sem auth 401, segredo certo 200 post+basic, segredo errado/ausente 401, DCR/PKCE intacto).
- Deploy Windows: backup `mcp_server.py.bak-0.2.0-20261219`, só MCP 8842 reiniciado via launcher visível, REST 8841 e tokens preservados. Health Funnel `version 0.2.1`. Reprodução local: authorize `client_id=mcf-gemini` 302, token com segredo 200, GET auth 405, initialize 200, tools/list 200 (4 ferramentas). Script de reprodução apagado.
- Próximo passo: no Gemini, Configurações avançadas com ID `mcf-gemini` + chave secreta (área de transferência do Windows), depois colar o token do agente gemini no consentimento e provar exec/list_files (3/3).

## Iteração 3 — bridge 0.2.2 + relay vercel.app (2026-12-19 ~21:30)

- Tentativa 0.2.1 (ID `mcf-gemini` + chave secreta preenchidos): authorize 302,
  token 200, `mcp_get_405` — e nenhum initialize. Gemini erro de novo.
- Diagnóstico comparativo com o **Gemini Multichat Connector** (funciona no
  mesmo Gemini): ele NÃO entra pelo ts.net — usa relay fino
  `mcf-multichat-mcp-predix-ai-br.vercel.app` porque o Gemini recusa app MCP
  novo no domínio ts.net do Funnel (lição 2026-12-17). Além disso: GET SSE
  com `: conectado` sem header Connection, HEAD 200/DELETE 204, PRM e AS
  discovery separados, WWW-Authenticate com scope, initialize SEM
  `instructions` (Gemini aborta em silêncio se vier), capabilities
  `{"tools":{}}`, annotations só readOnly/destructive, `iss` no redirect.
- 0.2.2 iguala esse comportamento + reconhece `X-MCF-Public-Host`
  (allowlist `mcf-computer-bridge*.vercel.app`) para issuer/endpoints.
  Suíte **31/31**.
- Relay novo: projeto Vercel `mcf-computer-bridge` (predix-ai-br, SSO
  desligado) repassando para o Funnel `/mcf-bridge`; código em
  `bridges/mcf-computer-bridge/relay/`. URL no Gemini:
  `https://mcf-computer-bridge-predix-ai-br.vercel.app/mcp` com ID
  `mcf-gemini` + chave secreta (nunca vazios).
- Deploy Windows: backup 0.2.1, só MCP 8842 reiniciado, REST 8841 e
  tokens/segredo preservados. Reprodução completa VIA RELAY: authorize
  iss=vercel.app, token 200 expires_in 3600 + refresh, initialize 200 sem
  instructions, tools/list 4 ferramentas, HEAD 200. Chave secreta
  recolocada na área de transferência para a nova tentativa (3/3).

## Prova concluída — 3/3 (2026-12-19)

Aceite de prova da missão **concluído**: os três agentes acessaram o
Windows do Leandro pela MCF Computer Bridge própria, sem Remote Desktop
Commander.

| Agente | Hora (-03) | Rota | Evidência |
|---|---|---|---|
| Claude | ~18:02 | Funnel ts.net, chave de API | `hostname` → `DESKTOP-35K3NOM`; `whoami` → `desktop-35k3nom\leo`; `list_files` em `C:\Users\leo` OK |
| ChatGPT | ~18:24 | Funnel ts.net, OAuth manual (cliente `mcf-chatgpt`, PKCE S256) | mesmas saídas; `list_files` 53 entradas |
| Gemini | ~21:37–21:39 | Relay `https://mcf-computer-bridge-predix-ai-br.vercel.app/mcp`, cliente `mcf-gemini` + chave secreta | app "Mcf Computer Bridge" conectado, permissões Permitir nas 4 ferramentas, `exec hostname;whoami` → `DESKTOP-35K3NOM` / `desktop-35k3nom\leo`, `list_files` em `C:\Users\leo` 58 itens |

Estado final: bridge **0.2.2** no Windows (MCP 8842, kill switch visível,
autostart no logon, REST 8841 intacto), relay fino Vercel (predix-ai-br)
para o Gemini — o Gemini recusa app MCP personalizado novo no domínio
ts.net do Funnel. Regra registrada (AGENTS.md): no Gemini, sempre
preencher ID do cliente OAuth + chave secreta do cliente OAuth, nunca
vazios confiando em DCR. Tokens/segredo somente no Windows, ACL do
usuário, valores nunca expostos; auditoria por agente sem segredos.

## Próximos passos pós-prova (ordem do Leandro)

1. **Revisão de segurança** da bridge (exposição Funnel/relay, rotação e
   revogação de tokens/segredo, escopos por agente, allowlist, auditoria,
   rate limit, kill switch, autostart, OAuth discovery/DCR).
2. **Oráculo Kaggle** sobre a arquitetura, após a prova.
3. Decidir destino do Remote Desktop Commander (fallback ou aposentadoria
   para Gemini/ChatGPT/Claude) e merge do PR #658 pelo gate aplicável.

## Lições/erros da prova 3/3 (registro explícito, 2026-12-19)

Erros encontrados durante a prova e a regra que fica de cada um:

- **(a) "Session token is expired"** — a sessão OAuth do Google expirou com a
  tela aberta tempo demais. Regra: fluxo de consentimento é rápido; se demorar,
  recomeçar o fluxo em vez de insistir na tela velha.
- **(b) ID do cliente OAuth + Chave secreta vazios no Gemini** — campos das
  Configurações avançadas deixados vazios confiando só em descoberta/DCR.
  **Regra do Leandro: sempre preencher os dois campos (ID do cliente OAuth e
  Chave secreta do cliente OAuth), nunca confiar só em DCR/descoberta.** Erro
  repetido: já tinha acontecido no Gemini Browser Connector e repetiu aqui.
  O servidor MCP deve aceitar cliente pré-registrado com `client_secret`
  (aqui: `mcf-gemini`) além de DCR/PKCE.
- **(c) Domínio ts.net do Funnel recusado pelo Gemini** para app MCP
  personalizado novo: abortava após o token tanto com `GET /mcp` SSE 200
  (0.2.0) quanto com GET 405 (0.2.1) — authorize/token OK, nenhum
  `initialize`. Solução: relay fino Vercel
  (`mcf-computer-bridge-predix-ai-br.vercel.app/mcp`) repassando ao Funnel,
  igual ao Gemini Multichat Connector que já funcionava.
- **(d) "Agente ou token invalido"** — a área de transferência ainda tinha a
  chave secreta do cliente OAuth quando foi colada no campo do token do
  agente. Regra: conferir o que está no clipboard antes de colar; segredo do
  cliente ≠ token do agente, são dois valores diferentes em dois campos.
- **(e) "redirect_uri invalido"** — reutilizar a tela de consentimento após
  um erro. Regra: após erro, recomeçar o fluxo do zero (nova tentativa no
  cliente), nunca reaproveitar a tela/estado anterior.
- **(f) Janelinha do diálogo fechou ao clicar fora** — o diálogo de
  configuração do Gemini fecha ao clicar fora dele. Regra: reabrir e clicar
  dentro do campo antes de colar/digitar.
- **initialize sem `instructions`** — o Gemini aborta em silêncio se a
  resposta do `initialize` trouxer `instructions`; capabilities só
  `{"tools":{}}`, annotations só readOnly/destructive.
- **Discovery PRM/AS separados** — protected-resource metadata e
  authorization-server metadata em endpoints separados, `WWW-Authenticate`
  com scope, `iss` no redirect do authorize, HEAD 200/DELETE 204, GET SSE
  com `: conectado` sem header Connection.
- **Agente resetando para `claude` após erro** — a tela de consentimento
  volta a seleção do agente para `claude` depois de um erro; conferir a
  seleção do agente antes de colar o token e confirmar.

## Fase 2 — bridge melhor que o Remote Desktop Commander (onboarding 2026-12-19 21:43–21:44 -03)

**Estado: em execução.** Objetivo do Leandro (voz 21:43): "queria ter um
leque ampliado melhor, a nossa bridge tem que ser melhor do que o Remote
Desktop Commander" — superar o RDC em leque de ferramentas mantendo
segurança e sem cota. Contrato completo no comentário de onboarding da
issue #657; resumo:

- **Matriz resumida:** bridge atual = 4 ferramentas (`exec`, `list_files`,
  `read_file`, `write_file`, restritas a `C:\Users\leo`); RDC = 30+
  ferramentas (processos interativos, busca, edição pontual, multi-
  dispositivo, PDF), cota freemium 10k/mês, pareado na conta do Leo.
  Bridge: sem cota, tokens próprios revogáveis por agente, kill switch
  visível, auditoria; Gemini via relay Vercel, Claude/ChatGPT via Funnel.
- **Escopo:** inventário RDC; revisão de segurança; oráculo Kaggle;
  expansão em etapas — sessões/processos interativos, busca grep/glob,
  edição pontual/patch, ler múltiplos arquivos, info de arquivo/processo,
  screenshot se viável.
- **Fora de escopo:** merge do PR #658; multi-dispositivo com infra nova
  (só desenho); aposentar o RDC (decisão do Leandro).
- **Aceite mensurável:** matriz comparativa registrada; achados de
  segurança corrigidos ou gateados; ferramentas novas com testes
  automatizados + regressão + E2E local verdes; prova MCP local
  initialize/tools/list/tools/call; deploy Windows preservando tokens,
  kill switch, autostart e REST 8841; prova nos 3 clientes registrada ou
  gate exato do Leandro.
- **Rollback:** backup do `mcp_server.py` no Windows, restaurar versão
  anterior, fechar a janela (kill switch), relay/Funnel reversíveis.
- **Gates DEC-067:** R0 reversível local; R1 branch/PR com revisão;
  R2 merge/produção/irreversível = Leandro.
- **Plano:** registro → inventário/desenho → segurança + oráculo →
  implementação por etapa com testes → deploy Windows → prova 3 clientes
  ou gate exato. A cada entrega, link verificável de issue/PR/commit.

## Repositório próprio do projeto (regra do Leandro, 2026-12-19 21:46)

**Regra nova:** projeto tem repositório próprio, como o Gemini Browser
Connector; o MCF guarda missão/snapshot referenciando o repo do projeto
com links. Aplicada nesta missão:

- Repo próprio criado: **https://github.com/leon337/mcf-computer-bridge**
  (privado, sem licença — mesmo padrão do
  `leon337/gemini-browser-connector`), criado e publicado como
  `atlas-mcf[bot]` (instalação com `repository_creation: write`,
  seleção "all"; nenhum passo do Leandro necessário).
- Migração com histórico preservado via `git subtree split` de
  `bridges/mcf-computer-bridge/` desta branch: 6 commits 0.1.0→0.2.2
  (head do código `5739942`) + commit de docs `00a595c` (README fonte
  única, CHANGELOG próprio, `.gitignore` barrando
  `mcp_tokens.json`/auditoria/segredos — nenhum segredo no repo;
  suíte 31/31 reverificada antes do push).
- **Decisão sobre `bridges/mcf-computer-bridge/` neste PR #658:** pelo
  padrão do Browser Connector o código vive só no repo do projeto e o
  MCF só referencia; mas a fase 2 está em execução nesta branch, então
  o código **fica por ora como referência** e a remoção do PR #658 é
  etapa posterior, após a fase 2 pousar no repo novo — nada apagado
  sem registro.

## Fase 2 — implementação (2026-12-19 noite, bridge 0.3.1)

**16 ferramentas** (era 4; RDC 0.3.4 = 25, sem cota aqui): `exec`,
`list_files` (recursivo depth+metadados), `read_file`
(offset/limit/tail), `write_file` (append, atômica), `edit_block`
(match exato único, diff, CRLF), `search` (conteúdo/nome, poda,
paginação, orçamento), `read_multiple_files`, `get_file_info`,
`move_file`, `create_directory`, `get_config`,
`start_process`/`read_process_output` (cursor)/`send_input`/
`kill_process` (só árvore da própria sessão)/`list_sessions`
(dono por agente fail-closed, máx 4/agente, TTL ocioso 30 min,
pipes sem ConPTY). Não copiado do RDC: `set_config_value`,
PDF/Excel/DOCX, usage/feedback/prompts, `list_processes`/kill de PID
arbitrário. Screenshot não implementado: bridge fora da sessão
gráfica do Chrome (SendKeys não chegou, histórico); desenho fica
para decisão com prova.

**Commits por etapa** (branch `feat/657-mcf-computer-bridge`, PR #658
sem merge; espelhados no repo próprio
https://github.com/leon337/mcf-computer-bridge):
- A segurança 0.2.3: https://github.com/leon337/multiagent-collaboration-framework/commit/96fde24e5e787e3cd445a14182561c47162784b9 (espelho b8231cc)
- B stateless 0.2.4: https://github.com/leon337/multiagent-collaboration-framework/commit/6af1d41d94677d75dfb11bee4ad03112d76b09ea (espelho 4c7b964)
- C sessões 0.3.0: https://github.com/leon337/multiagent-collaboration-framework/commit/48b673b5ad9d09ca94bc2ae5fe5975d88842a275 (espelho f7fb018)
- Fix search 0.3.1: https://github.com/leon337/multiagent-collaboration-framework/commit/0a42d61a6bf8a51248fbf85f0a7fa849ab51cb6e (espelho 2e126a0)

**Segurança corrigida (P0/P1, sem quebrar os 3 clientes):** cliente
OAuth conhecido obrigatório (`mcf-gemini` com segredo, `mcf-chatgpt`
manual provado, DCR vigente); `redirect_uri` estrito por cliente
(Gemini: `oauth-redirect.googleusercontent.com/r/` e `/a/`; ChatGPT:
prefixo de domínio oficial `chatgpt.com/`/`chat.openai.com/` — valor
exato não registrado na prova, incerteza assumida); consentimento
mostra cliente/destino/escopo; PKCE S256 obrigatório; vínculo
cliente↔agente↔código↔refresh (refresh legado aceito); redirect
conferido no token quando enviado; `X-MCF-Public-Host` host exato;
relay com allowlist de caminhos/teto/timeout (**commitado, deploy
pendente de prova E2E**); rate limit; DCR com teto/expiração/
validação de redirects; escopo por agente imposto (mecanismo,
default total); denylist canônica (`.ssh`, Startup, pasta da bridge,
`mcp_*`, perfis de navegador) por caminho resolvido; leitura/escrita
com teto real e escrita atômica; headers no-store/CSP/
X-Frame-Options; health mínimo; auditoria de negações com redação de
segredo e rotação; JSON atômico com lock; ACL reafirmada no start;
exec UTF-8 com kill de árvore no timeout; teto de threads e
Content-Length validado.

**Gates R2 pendentes (Leandro):** access token curto separado +
refresh com rotação/expiração (exige reconexão nos 3 clientes);
tirar `exec` de algum agente via escopo; DCR aberto vs só
pré-registrados; usuário Windows dedicado (fronteira real — hoje
`exec` como `leo` anula a denylist de arquivo); merge do PR #658;
deploy do relay endurecido; prova das ferramentas novas nos 3
clientes (pode pedir permissão nova por ferramenta no
Gemini/ChatGPT/Claude).

**Oráculo Kaggle: BLOQUEADO** (auth só no Linux, fora do ar; evidência
e task pronta em `mcf-computer-bridge-oraculo-20261219/`). Revisão
independente usada no desenho; nenhuma consulta inventada.

**Testes:** suíte 82/82 na VM e 82/82 no Windows (pasta temporária,
antes do deploy). Deploy Windows 0.3.0: backup
`mcp_server.py.bak-0.2.2-20261219`, hash do arquivo idêntico ao repo,
restart só do MCP 8842 pelo launcher visível, health local/Funnel/
relay `0.3.0`, 401 sem token via relay e Funnel, REST 8841 intacto
(mesmo PID), tokens intocados.

**Erro/lição (registro explícito):** na prova MCP local, `search` na
raiz do perfil sem orçamento de tempo saturou o Windows — bridges
8841/8842 e Funnel sem resposta a partir de ~21:52 -03. Correção
0.3.1 (deadline 20 s, teto de arquivos, anti-loop de junction)
commitada e espelhada; **deploy da 0.3.1 pendente do Windows voltar**
(fechar a janela do MCP/kill switch e relançar
`Iniciar-MCF-Bridge.ps1`, ou reboot com autostart). Regra que fica:
busca na raiz sempre com orçamento; prova local nunca varre o perfil
inteiro sem teto.
