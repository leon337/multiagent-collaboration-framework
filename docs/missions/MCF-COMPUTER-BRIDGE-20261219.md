# MCF Computer Bridge — bridge própria MCP para Gemini, ChatGPT e Claude (#657)

**Estado em 2026-12-19 ~21:20 -03:** Claude (1/3) e ChatGPT (2/3) provados pela bridge própria; Gemini falhou na conexão pós-OAuth e a correção 0.2.0 foi implantada no Windows, aguardando nova colagem do token pelo Leandro.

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
