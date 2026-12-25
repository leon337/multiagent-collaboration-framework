# Demonstração técnica — 23/10/2026

## O que pode ser apresentado
Uma missão do serviço real do MCF lê uma página sintética num Brave isolado, recebe evidência vinculada a missão/fase/ação e rejeita novas leituras após STOP. O transporte do browser é real. O comando rápido abaixo usa memória; o modo opcional --postgres também foi aprovado com repositório e ledger canônicos, receiptVALID, ledgerEVIDENCE_VALIDATED e releitura após reconexão (veja POSTGRES-DEMO.md). O consentimento no popup é acionado por automação do teste.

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
4. Declare o estágio: protótipo experimental restrito a fixture. Navegação geral, sites/contas reais, escrita/clique e transporte remoto nativo próprio da interface CHAT ainda não foram homologados. A persistência conjunta foi validada somente em PostgreSQL descartável.

## Evidência recebida do CHAT normal
Leandro retransmitiu o teste realizado pelo outro CHAT: PID535032, SHA bf4d7c0a7ae440ba12b1b0adab3e22dc2e08202c, PASS, live2/2, after-stop1/1, skipped0. Os registros originais de execução/leitura foram extraídos do histórico local e preservados na fase07. Isso demonstra invocação pelo conector Remote Desktop Commander; não cria um canal remoto nativo próprio da bridge. A origem CHAT depende do relay, sem atestado criptográfico do modo. O bloqueio da página não foi contornado.

## Resultados da continuidade
Código final testado:136d948e3da85be3f61fc889d5fc77e27b6466df. Modo original3/3PASS; modoPostgreSQL2/2PASS sem skipped; guardproduction rejeitado;24/24 testesNodePASS. Suíte completa do servidor no base d6b726d:1160PASS,0FAIL,4SKIP. Bootstrap vazio aprovado separadamente1/1;3E2EsCloud externo não executados. Baterias distintas, não somar totais.
Cluster e dados descartáveis foram encerrados/removidos após preservar snapshot e logs. A CI remota do novo candidato ainda não foi executada. Relatório e manifestos: artifacts/phases/PHASE-07-CHAT-ORIGIN-VALIDATION.

## Preservação
Branches/PRs originais não receberam merge. Serviços do notebook, DSH, 9Router, Observer e Nilton Bebidas não foram alterados. A demonstração remove somente seus próprios perfis/processos temporários.
