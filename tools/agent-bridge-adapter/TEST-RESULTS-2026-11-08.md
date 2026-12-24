# Validação local da Agent Bridge — 2026-11-08

Instância verificada: `notebook-team2` em `leo-N43SM`.
Escopo: staging local observacional e Playwright MCP isolado; **não é produção**.

## Evidências obtidas

- `python3 -m unittest discover -s tools/agent-bridge-adapter -p 'test_*.py'`: **10 testes, OK**.
- `node tools/agent-bridge-adapter/playwright_mcp_smoke.mjs`: **PASS**.
  - `initialize` MCP stdio: server `Playwright`.
  - `tools/list`: 25 ferramentas, incluindo `browser_navigate` e `browser_snapshot`.
  - `browser_navigate`: `https://example.com/` no Chrome headless `--isolated`.
  - `browser_snapshot`: encontrou `Example Domain`.
- Bridge adapter MCP stdio: `initialize`, `tools/list` (9 ferramentas) e `bridge_capabilities`: **PASS**.
  - `@playwright/mcp` `0.0.84` detectado apenas no staging local.
  - `navigationNotExposed=true` e `mutationEnabled=false` confirmados.
- Verificação CDP do Cockpit, porta 9334, após o teste:
  - Workspace ainda em `https://github.com/microsoft/playwright-mcp`.
  - Pane ChatGPT presente; não houve anexação do teste a essa instância.
- Nenhum restart do Cockpit ou publicação GitHub nesta etapa.

## Limites e próximos gates

- Playwright MCP foi **executado em processo isolado** para smoke test; não está conectado ao `ExternalActionDispatcher` canônico.
- `package_installed_isolated` significa apenas instalação verificada no staging, **não** habilitação de navegação autônoma via MCF.
- `Browser Use` não configurado.
- Permanecem necessários: identidade/ownership da sessão, autorização explícita para ações de escrita, ledger/receipts duráveis, reconciliação de efeitos e testes de rollback/falha.
- O adaptador e os testes estão em `tools/agent-bridge-adapter/`, ainda não rastreados em Git; não foram enviados ao GitHub.
