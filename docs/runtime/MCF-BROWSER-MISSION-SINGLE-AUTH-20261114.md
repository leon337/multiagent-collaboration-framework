# MCF Browser Mission — autorização única por missão

Missão: MCF-COCKPIT-RUNTIME-SINGLE-AUTH-20261114
Base: MCF e adapter MCP do Cockpit PR #29 (14/11/2026).

## Fluxo

1. LEANDRO autentica-se no MCF. A rota POST /v1/mcf/browser-missions/authorize exige SessionAuthGuard e o ID canônico RESERVED_HUMAN_AUTHORITY_ACCOUNT_ID.
2. O runtime consulta a missão real em McfRuntimeRepository, que deve estar PLANNED ou EXECUTING.
3. O runtime registra PERMISSION_GRANTED em mcf_events e emite um token aleatório vinculado à missão, sessão humana, instância e domínios autorizados. O token não é gravado no banco. Expiração: 1-480 minutos, padrão 120.
4. O agente utiliza o grantToken da missão e o token de serviço MCF_RUNTIME_TOKEN (header x-mcf-runtime-token), sem precisar da sessão humana. Envia um actionId UUID novo para cada execução em POST /v1/mcf/browser-missions/execute, sem confirmações humanas repetidas.
5. O PermissionEngine verifica a skill canônica MCF-OPERATE-DUAL-BROWSER. Cada ação recebe reserva única EXTERNAL_ACTION_ALLOWED antes da interação externa.
6. O servidor executa o arquivo MCP local via stdio/JSON-RPC, com shell desabilitado e token da Bridge obtido do descritor efêmero da instância.
7. Após a ação, o estado da página é verificado, um receipt assinado é emitido e um evento EXTERNAL_ACTION_EXECUTED é persistido.
8. Se o resultado de uma mutação não puder ser confirmado, o runtime registra estado UNKNOWN e não faz repetição cega do actionId.
9. POST /v1/mcf/browser-missions/revoke revoga a autorização para ações futuras.

## Configuração

A variável MCF_COCKPIT_MCP_SCRIPT aponta para o caminho absoluto do arquivo bin/mcf-cockpit-mcp.mjs no checkout do Cockpit. Node.js >=22.12 e Bridge em loopback são necessários. A execução exige que o MCF runtime rode no mesmo host da Bridge, que o arquivo MCP seja confiável e que o descritor da instância exista no caminho:

~/.config/mcf-dual-browser-cockpit/instances/<instanceId>/agent-bridge.json

Sem o caminho do MCP ou sem uma sessão humana reservada, a autorização falha fechada.

## API

POST /v1/mcf/browser-missions/authorize (Bearer de sessão humana):

- missionId: identificador de missão MCF existente;
- instanceId: identificador validado da instância do Cockpit;
- allowedOrigins: lista explícita de origins HTTPS (HTTP apenas em loopback de laboratório);
- durationMinutes: 1-480, opcional.

Resposta: grantToken, grantId, expiresAt. Nunca enviar o grantToken para logs, git, issues ou PRs.

POST /v1/mcf/browser-missions/execute (header x-mcf-runtime-token, sem Bearer humano):

- grantToken: emitido na autorização da missão;
- actionId: UUID novo para cada ação, rejeitando duplicatas;
- toolName: uma ferramenta permitida;
- arguments: argumentos limitados ao contrato MCP, com pane workspace fixo.

POST /v1/mcf/browser-missions/revoke (mesmo Bearer): grantToken.

Ferramentas: cockpit_health, cockpit_state, cockpit_text, cockpit_interactive, cockpit_accessibility, cockpit_navigate, cockpit_click, cockpit_find_click, cockpit_type, cockpit_action, cockpit_capture. cockpit_pointer é deliberadamente vedada.

## Limites explícitos

Não autoriza credenciais, 2FA, pagamentos, publicações, merge, deploy, exclusões irreversíveis, domínio não aprovado, outra instância ou o pane chat sem gate distinto. Filtros de labels e CSS não conseguem provar o significado de todos os cliques; portanto operações aparentemente inofensivas em sites desconhecidos ainda podem produzir efeitos e exigem escopo confiável.

Grants permanecem na memória e deixam de valer após restart; registros de autorização e execução permanecem no banco. Uma nova autorização humana será necessária após reinício ou vencimento. A API não substitui limites do provedor nem confirmação exigida por ferramentas de terceiros.

O runtime oferece o gateway e delegação por missão, mas o orquestrador cognitivo externo ainda deve planejar as próximas ações e chamar execute para cada passo. Não há execução autônoma em background embutida nesta implementação.

## Validação

Executar pnpm --filter @rsa/server typecheck e Vitest do browser-mission-authorization.service.test.ts. Testes de ambiente real devem usar apenas chamadas de leitura; mutações E2E exigem uma instância de laboratório descartável.

Nenhuma migration de banco, merge ou deploy de produção é incluído nesta missão.
