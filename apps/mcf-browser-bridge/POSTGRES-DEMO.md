# Demonstração sintética com PostgreSQL canônico
O modo normal de e2e-runtime-brave.cjs permanece em memória. O argumento --postgres seleciona um harness separado com DatabaseService, PostgresMcfRuntimeRepository, OrderedMcfRuntimeRepository e CanonicalExternalActionLedger reais. O transporte para Brave/Native Messaging/socket/CLI permanece real. Sem contas ou sites externos.
## Pré-requisitos
Use exclusivamente um cluster PostgreSQL16 descartável em127.0.0.1, porta explícita maior que1024, usuário mcf_lab e banco vazio chamado mcf_browser_bridge_lab ou mcf_browser_bridge_lab_SUFFIX (suffix minúsculo alfanumérico). Execute as migrações versionadas dentro de apps/rede-social-agentes com pnpm11.17.0. A primeira fase exige zero missões preexistentes.
O provisionador autorizado fornece DATABASE_URL por variável de ambiente. Não copie uma URL de produção. Defina também NODE_ENV=test, MCF_BRIDGE_POSTGRES_DISPOSABLE=1 e PUPPETEER_CORE_PATH para instalação existente. Não é preciso modificar .env ou instalar pacotes npm.
## Execução
Na raiz do worktree: node apps/mcf-browser-bridge/scripts/e2e-runtime-brave.cjs --postgres
Critério: exit0; statusPASS; live1/1; after-stop1/1; failed0; skipped0.
O teste live exige exatamente um receiptVALID vinculado aos UUIDs, tentativaEVIDENCE_VALIDATED e faseCOMPLETED; compara eventos pela sequência bigint e relê missão/fase/receipt/ledger/eventos após fechar e recriar a conexão.
Após STOP, cria outra missão e exige faseRECOVERING, tentativaFAILED, zero receipts e uma única chamada real ao adapter. Relê a evidência após reconectar. O spy só conta chamadas, sem substituir implementação.
## Encerramento e limites
O runner remove seu perfil/display temporário. O provisionador deve encerrar seu cluster e remover os dados descartáveis após preservar evidências. O runner não apaga tabelas ou bancos recebidos.
Isso comprova integração sintética em laboratório, não recuperação após crash do PostgreSQL, endpointHTTP autenticado, navegação geral, interface CHAT diretamente conectada, CI remota ou produção. O opt-in é realizado por automação no popup real, não por pessoa.
Resultados e tentativas: artifacts/phases/PHASE-07-CHAT-ORIGIN-VALIDATION.
