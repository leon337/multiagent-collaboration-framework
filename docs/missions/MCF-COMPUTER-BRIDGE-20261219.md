# MCF Computer Bridge — bridge própria MCP para Gemini, ChatGPT e Claude (#657)

**Estado em 2026-12-19 ~18:10 -03:** MVP implementado e provado localmente no Windows; prova pelos três agentes pendente (configuração nas interfaces web é do Atlas pai via navegador).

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
- [ ] Claude: hostname/whoami + listagem pela bridge própria.
- [ ] ChatGPT: idem.
- [ ] Gemini: idem; se recusar domínio `ts.net` (precedente #611), relay Vercel é a etapa seguinte.
- [ ] Revisão de segurança pós-prova + oráculo Kaggle.

## Rollback
Fechar a janela da bridge MCP, apagar o atalho de autostart, remover mounts `/mcf-bridge` e well-known do Funnel, apagar `mcp_server.py`, `Iniciar-MCF-Bridge.ps1`, `mcp_tokens.json`, `mcp_oauth_*.json`, `mcp_audit.jsonl`. REST 8841 intacto.

## Código
Versionado neste PR em `bridges/mcf-computer-bridge/` (mesmos arquivos implantados no Windows).
