# MCF Agent Bridge Adapter — observacional

**Classificação:** `EXPERIMENTAL` enquanto não houver integração autorizada ao
`MissionRuntime → ExternalActionDispatcher → EvidenceValidator` canônico.
**Fonte de verdade:** [Protocolo Dual Browser Runtime Discovery](../../docs/protocols/MCF-PROTOCOLO-DUAL-BROWSER-RUNTIME-DISCOVERY.md).

Este é um adaptador local de leitura do `mcf-dual-browser-agent-bridge`,
com CLI e um servidor MCP stdio mínimo (sem dependências externas).
Ele **não** é uma nova fonte de governança e **não** autoriza automaticamente
navegação, cliques, envio de mensagens, digitação, captura ou outras mutações.

## Pré-requisitos

- Linux com Python 3.10+ e MCF Dual Browser Cockpit em execução.
- Bridge ligada numa instância concreta, por exemplo `notebook-team2`.
- Descriptor mantido pelo Cockpit:
  `~/.config/mcf-dual-browser-cockpit/instances/<instance>/agent-bridge.json`
  com owner local e modo `0600`.
- O token **nunca** é passado em argumentos, arquivos versionados, logs ou stdout.

## Verificação direta

```bash
python3 tools/agent-bridge-adapter/bridge_adapter.py --instance notebook-team2 doctor
python3 tools/agent-bridge-adapter/bridge_adapter.py --instance notebook-team2 read agents
python3 tools/agent-bridge-adapter/bridge_adapter.py --instance notebook-team2 read state
python3 -m unittest discover -s tools/agent-bridge-adapter -p 'test_*.py'
```

A interface CLI exige `--instance` ou `MCF_BRIDGE_INSTANCE`, jamais seleciona
um Cockpit por inferência. Toda consulta reconcilia `GET /v1/discovery`
com o identificador da instância, schema, e `falseGreenAllowed=false`.
Sem descriptor, token válido ou discovery confiável, **falha fechado**.

## MCP stdio local (integração com clientes MCP locais)

```bash
python3 tools/agent-bridge-adapter/bridge_adapter.py --instance notebook-team2 mcp
```

Suporta `initialize`, `tools/list`, `tools/call` e `ping`,
via JSON-RPC newline-delimited em stdio. Tools:
`bridge_discovery`, `bridge_state`, `bridge_agents`,
`bridge_missions`, `bridge_sessions`, `bridge_snapshot`,
`bridge_text`, `bridge_interactive`.

Todos os tools são de leitura. Conectar um cliente MCP depende da configuração
desse cliente e **não ocorre automaticamente** ao instalar este script.
O adaptador é invocável pelo MESTRE no notebook via uma conexão remota autorizada
(como Desktop Commander), sem tornar a porta `47831` pública.

## Auditoria e proteção de segredos

Cada leitura produz um receipt mínimo em
`~/.local/state/mcf-agent-bridge/receipts.jsonl` (`0600`).
O receipt contém apenas instância, operação, sucesso/erro e timestamp,
sem página, URL, prompt, título ou token.
O diretório é protegido com `0700`.
O token é recuperado do descriptor a cada requisição, inclusive após rotação
do token pelo Cockpit.

*Não confundir estes receipts observacionais com os receipts canônicos
do MCF: não há inscrição automática no ledger nem certificado de conclusão
da missão.*

## Limites

- Somente `127.0.0.1`, sem proxy nem exposição por Tailscale, host externo ou túnel.
- `GET` allowlist: discovery/state/agents/missions/sessions/snapshot/text/interactive.
- No máximo 2 MB por resposta, timeout 4s, erro sem revelar resposta bruta.
- Postagens e ações que mudem estado exigem integração futura ao
  Human Delegation Firewall e validação pós-ação com evidências semânticas.
- A integração com clientes ChatGPT remotos exige transporte autenticado específico,
  fora do escopo deste adaptador local.

## Evolução incremental — capability negotiation (2026-11-08)

O comando `capabilities` e a ferramenta MCP `bridge_capabilities` oferecem
um contrato explícito `mcf-agent-bridge-capabilities/v1` de prontidão.
O relatório consulta a instância real, valida autenticação/discovery e declara
explicitamente o estado separado de Playwright MCP e Browser Use, sem falso positivo.
Não instala provedores, não altera a Bridge do Cockpit e não autoriza ações.

Próxima fase: implementar um dispatcher governado e isolado, com HUMAN_GATE
e receipts canônicos, antes de habilitar navegação por qualquer provedor.

## Playwright MCP — preparação de staging

`bridge_capabilities` verifica o pacote local de staging via manifesto e CLI.
`package_installed_isolated` demonstra instalação na pasta de staging, **não**
conexão com o dispatcher, autorização de executar ou sessão anexada ao Cockpit.
Se o pacote não estiver presente, o status `runner_available_package_unverified`
indica apenas um executor `npx`. O diagnóstico não instala nada automaticamente.
O controle das abas do Cockpit não é transferido ao Playwright MCP.

Teste isolado reproduzível (Chrome headless, perfil em memória, `example.com`):
```bash
node tools/agent-bridge-adapter/playwright_mcp_smoke.mjs
```
O pacote de staging deve estar em
`~/.local/share/mcf-agent-bridge/playwright-staging/node_modules/@playwright/mcp`
ou em `MCF_PLAYWRIGHT_MCP_STAGING_DIR`.
O smoke test não fornece credenciais, não usa CDP do Cockpit, não abre perfis
persistentes e encerra o processo após verificar inicialização, catálogo de
ferramentas, navegação de teste e snapshot semântico.
Instalar o pacote no staging não ativa a integração no runtime MCF.

Gate de ativação: integrar ao ExternalActionDispatcher canônico, validar
identidade de instância, ownership de browser/context, autorização humana,
ledger durável, idempotência, evidência pós-ação e bloqueio de replay.
Somente após teste isolado pode-se ativar ações, nunca por este diagnóstico.

## Playwright CLI — skill upstream recuperada

Pacote oficial @playwright/cli@0.1.23 em staging isolado. SKILL.md e dez referências preservados em research/playwright-cli/upstream-skill/ com hashes SHA-256. bridge_capabilities informa skill_package_staged, mas não instala skills nos agentes nem habilita execução. Consulte research/playwright-cli/MCF-CAPABILITY-MAPPING.md.
