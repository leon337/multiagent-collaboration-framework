# MCF Browser Bridge — demonstração técnica e continuidade
23/10/2026 · MESTRE/ChatGPT + Claude Sonnet no Antigravity.
Estado: LOCAL_RUNTIME_BROWSER_DEMO_VERIFIED / CHAT_VALIDATION_PENDING.
Missão MCF-BROWSER-BRIDGE-001 continua aberta. Não é liberação de produção.

## Resultado concreto
Foi integrado em worktree próprio o candidato #460 com os reparos #462/#463 e a reconciliação anterior. Claude revisou o código, diagnosticou a incompatibilidade entre IDs fixos e UUIDs do runtime, criou o harness real e corrigiu a identidade experimental. MESTRE coordenou, revisou os patches, resolveu dois conflitos de formatação preservando os controles, corrigiu lint e Zod, e executou o teste no candidato integrado.

Agora um MissionRuntimeService real cria uma missão UUID, executa uma fase UUID, passa por SkillExecutor, PermissionEngine, ExternalActionDispatcher, adapter, CLI, socket Unix, host Native Messaging e extensão no Brave real descartável. O resultado produz receipt validado. Após STOP, novas leituras falham sem receipt e sem retry. Repositório e ledger do harness são em memória; não houve Postgres, endpoint HTTP do servidor ou CHAT normal nesse teste.

## Trabalho paralelo comprovado
Claude/Antigravity: sessão 2bd4ccc9-3550-496f-88aa-bc7095b6e54c, workspace mcf-browser-bridge-claude-review-20261023.
Contribuições: b3d6b4a (harness/revisão), 0e0d41b (correção F-1), 50ddde0 (precisão do opt-in).
Candidato MESTRE: /home/leo/Projetos/mcf-browser-bridge-demo-20261023, branch feat/mcf-browser-bridge-demo-20261023.
Integração local: 0d93a7d; harness integrado e39eae1; lint/Zod 484eceb; F-1 integrado 88f5cf3; precisão documental 4b65de2. O commit final inclui formatação e este PRF.
O outro ChatGPT na página chatgpt.com não recebeu tarefas: Browser rejeitou observação da página por restrição do host. Não houve tentativa de contornar esse bloqueio. O trabalho paralelo efetivo foi Claude no Antigravity e MESTRE/ChatGPT nesta sessão.
Claude realizou a revisão inicial e depois implementou a correção; não é auditor independente da própria correção. MESTRE revisou a correção e a testou independentemente. Não atribuir trabalho ou aprovação a Emily/LÉO.

## Correções
- Reutilização dos reparos CI/segurança já existentes, sem incluir o frontend social do #426.
- Quatro usos explícitos de any removidos, preservando a validação de entrada desconhecida.
- Formatação dos arquivos TypeScript alterados normalizada.
- Zod 4.4.3 → 4.6.6 em server/worker e lockfile. Auditoria atual: 0 critical/high; 16 moderate e 1 low permanecem. Fonte do achado: https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 (atualizado em 23/10).
- Identidade: par legado MCF-BROWSER-BRIDGE-001/PHASE-04 OU par UUIDv4 estrito. Pares mistos/malformados negados. Identidade do envelope e receipt deve corresponder exatamente ao contexto confiável.
- Nenhuma ampliação de URL, operação, agentes, autoridade ou acesso: fixture sintética file:// apenas, flags desligadas por padrão.
- Entrada reproduzível npm run e2e:runtime, runbook INVESTOR-DEMO.md e prompt CHAT-VALIDATION-PROMPT.txt.

## Validação observada no candidato MESTRE
| Verificação | Resultado |
|---|---|
| Bridge Node/IPC e identidade | 24/24 PASS, 0 skipped |
| Adapter + identidade + EvidenceValidator | 58/58 PASS em três arquivos |
| Runtime/registro/permissões selecionados antes da correção F-1 | 52/52 PASS |
| Novo E2E runtime + Brave | 3/3 PASS, 0 skipped, executado pelo MESTRE após integrar a correção |
| Entrada npm run e2e:runtime | PASS, live 2/2 e after-stop 1/1 |
| Três E2Es anteriores (manual, CLI local, correlação legada) | PASS no candidato combinado antes de F-1; Claude também reexecutou o legado após F-1 |
| Smoke Native Host | 4/4 PASS |
| Sintaxe JS / permissões MV3 / template | PASS |
| Typecheck servidor após F-1 | PASS |
| Lint e formatação global após F-1 | PASS |
| Build contratos/banco e servidor | PASS antes de F-1; typecheck pós-F-1 PASS |
| Typecheck worker após patch Zod | PASS |
| Audit high após patch Zod | PASS; 17 achados inferiores a high |
| Suíte global servidor | INCOMPLETA: timeout de 300s, sem conclusão global |
| CI remota do novo candidato | NÃO EXECUTADA; sem push |
| CHAT normal → demo | NÃO TESTADO por bloqueio de acesso à página |

Não somar contagens de execuções sobrepostas para anunciar um total artificial.

## Demonstração no notebook
Execute no terminal:
```bash
cd /home/leo/Projetos/mcf-browser-bridge-demo-20261023/apps/mcf-browser-bridge
PUPPETEER_CORE_PATH=/home/leo/.npm/_npx/4b4c857f6efdfb61/node_modules/puppeteer-core npm run e2e:runtime
```
O browser fica no Xvfb isolado; a saída no terminal contém o resultado verificável. Não abre uma janela no desktop pessoal.
Exigir status PASS, exit 0, live 2/2 e after-stop 1/1, sem skipped. NOT_RUN ou FAIL não contam como sucesso.
Pré-requisitos já existentes: Brave, Node24, Xvfb/metacity/wmctrl, Python Xlib/XTest, puppeteer-core e dependências do servidor. O comando não instala pacotes.

## Frase correta para a apresentação
“Demonstramos uma missão do runtime lendo uma página sintética em um navegador real isolado, com recibo de evidência e interrupção verificável. O protótipo está em laboratório; a interface do ChatGPT normal, os sites reais, as ações de negócio e a persistência de produção ainda precisam de homologação.”

## Limites indispensáveis
- Leitura de fixture sintética. Navegação, click/fill/select/press, screenshots e contas reais não estão implementados nessa bridge.
- Opt-in no popup real foi exercitado por automação (XTest/CDP userGesture), sob autorização para testes; não foi uma pessoa clicando e não é validação humana de UX.
- Ledger/repositório em memória. Sem prova de durabilidade PostgreSQL, crash recovery ou endpoint de API completo.
- Fronteira local de mesmo UID; não protege contra malware do mesmo usuário.
- Serviço MissionRuntime é real; a interface CHAT normal ainda não foi testada. Invocar o harness pelo conector Remote Desktop existente não equivale a criar um transporte remoto nativo próprio da bridge.
- O novo candidato é local, sem CI remota, merge, deploy ou ativação em produção.

## Próximo passo executável
Para validar também a origem CHAT, LEANDRO pode abrir manualmente o CHAT normal e colar o conteúdo de apps/mcf-browser-bridge/CHAT-VALIDATION-PROMPT.txt, que solicita somente o teste sintético por Remote Desktop Commander/Predix. Se o aplicativo não estiver disponível no CHAT, o resultado correto é indisponibilidade, não sucesso.
Depois: concluir suíte/CI do SHA final, persistência real, auditoria/gates e evolução de navegação em fases próprias. A falta da validação CHAT não será substituída por inferência.

## Preservação
Worktrees originais preservados. Nada alterado em Nilton Bebidas, DSH, 9Router, Observer, perfis pessoais, serviços ou produção. O teste limpa apenas seus próprios arquivos/processos temporários.
