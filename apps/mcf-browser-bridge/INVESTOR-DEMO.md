# Demonstração técnica — 23/10/2026

## O que pode ser apresentado
Uma missão do serviço real do MCF lê uma página sintética num Brave isolado, recebe evidência vinculada a missão/fase/ação e rejeita novas leituras após STOP. O transporte do browser é real; repositório e ledger desta demonstração estão em memória. O consentimento no popup é acionado por automação do teste.

## Executar no notebook

```bash
cd /home/leo/Projetos/mcf-browser-bridge-demo-20261023/apps/mcf-browser-bridge
PUPPETEER_CORE_PATH=/home/leo/.npm/_npx/4b4c857f6efdfb61/node_modules/puppeteer-core npm run e2e:runtime
```

A janela do browser de teste fica em Xvfb (display isolado), e o terminal mostra o resultado verificável. Não é um navegador aberto na GUI pessoal. Não instalar módulos nem usar perfil pessoal para esta demonstração.

PASS: exit 0, status PASS, live=2/2, after-stop=1/1, skipped=0. Se aparecer NOT_RUN/FAIL, não apresentar como sucesso.

## Roteiro de três minutos
1. Explique a necessidade: transformar uma intenção em ação verificável no navegador, com limites de escopo.
2. Execute o comando. Mostre a criação de missão/identidades e a validação do receipt nas asserções do teste.
3. Mostre a fase after-stop: novo pedido negado, sem receipt nem retry.
4. Declare o estágio: protótipo experimental restrito a fixture. CHAT normal, sites reais, escrita/clique e persistência Postgres ainda não foram homologados.

## Testar no CHAT normal
Abra manualmente o CHAT e cole o conteúdo de CHAT-VALIDATION-PROMPT.txt. Esse roteiro invoca o teste por um conector já existente; não cria um novo canal nativo da bridge. A execução em modo CHAT precisa ser confirmada separadamente. Nesta sessão o acesso automatizado à página do outro ChatGPT foi bloqueado pela política do navegador.

## Preservação
Branches/PRs originais não receberam merge. Serviços do notebook, DSH, 9Router, Observer e Nilton Bebidas não foram alterados. A demonstração remove somente seus próprios perfis/processos temporários.
