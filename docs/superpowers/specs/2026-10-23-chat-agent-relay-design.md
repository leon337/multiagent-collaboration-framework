# Canal local para três sessões do ChatGPT — desenho proposto
Data: 2026-10-23. Estado: APPROVED_FOR_ISOLATED_IMPLEMENTATION. Aprovação explícita de LEANDRO nesta conversa: yes, aproved! Sem autorização de produção.
Coordenador: MESTRE. Autoridade humana: LEANDRO.

## Intenção e escopo
Eliminar o relay repetitivo entre MESTRE e três sessões do CHAT normal na missão Browser Bridge. LEANDRO pediu três abas/janelas visíveis e questionou por que não desenvolver um canal de orquestração.
As sessões serão consumidores ativos de tarefas por Remote Desktop Commander/Predix. Não haverá leitura ou automação da página ChatGPT. Uma instrução inicial em cada CHAT é necessária; o canal não desperta por conta própria um chat encerrado nem supera cotas.

## Abordagens
1. Recomendada para as abas pedidas: adapter local de entrega e devolução de tarefas, usando o runtime MCF como fonte de verdade e o conector já demonstrado como acesso.
2. Backend DSH Agent Teams: a documentação já prevê mailbox/tarefas duráveis, mas precisa de qualificação própria e executa outras sessões, não as três abas do CHAT.
3. Workers por APIs de modelos: permitem agendamento próprio, mas mudam a superfície pedida e exigem provider/credenciais/custos que não foram autorizados aqui.
A opção1 é proposta por MESTRE; aprovada como desenho por LEANDRO nesta conversa.

## Arquitetura do MVP
Adicionar um adapter experimental de transporte ao servidor MCF e uma CLI pequena. As primitivas existentes de missão, fase, handoff e evidência continuam canônicas. Nenhum runtime, ledger de missão ou painel Mission Control paralelo.
Se o runtime local não estiver preparado, reportar indisponibilidade e qualificar uma instância exclusiva de laboratório antes de conectar agentes; não usar banco de aplicações existentes.
Um registro de entrega conserva somente referências canônicas, destinatário operacional, versão da tarefa, lease e confirmação. É estado de transporte, não cópia independente do estado da missão.
CLI: receber tarefa; registrar progresso; entregar resultado; informar bloqueio. MESTRE distribui e consulta pela mesma superfície. A semântica concreta deve ser mapeada aos contratos atuais antes de codificar.

## Papéis e operação
Três destinatários operacionais: implementação, revisão independente e validação. Identidades oficiais são selecionadas conforme registry/matriz vigentes; os rótulos de canal não criam agentes oficiais.
Cada tarefa contém missionId/phaseId, SHA-base, objetivo, arquivos/worktree permitidos, dependências e aceite. Implementador escreve em worktree exclusivo; revisor lê o candidato; validador executa testes no SHA entregue. MESTRE revisa e integra. Testes pesados têm exclusão para respeitar o notebook.
Retirada da tarefa é atômica e possui lease/heartbeat. Resultado requer mesma identidade de entrega/versão, referências de commit/artefato e resultado de comando quando aplicável. Duplicatas são idempotentes; entrega antiga é rejeitada. Lease vencido não autoriza repetir efeitos externos sem reconciliação.
Polling tem prazo e orçamento. Ao atingir limite, a sessão registra checkpoint; se deixar de executar, o estado deve mostrar ausência de heartbeat, nunca atividade fictícia.
Pause/stop do canal impede novas entregas. Não alegar pausa global do runtime ou cancelamento de processos que esta versão não implementar.

## Segurança e limites
Canal disabled-by-default, loopback, fora de produção e restrito à missão/worktree de laboratório. Autenticação por canal com credenciais temporárias privadas, sem tokens em argumentos, logs ou ambiente do navegador. Ambiente dos filhos por allowlist.
Credencial de canal prova posse do canal, não identidade criptográfica de modelo, origem CHAT ou cognição independente. Processos do mesmo usuário não constituem isolamento contra agente malicioso.
Servidor não executa comandos de shell recebidos como mensagem. Escopos e guards existentes continuam obrigatórios; mensagens/artefatos são dados não confiáveis. Sem API paga, credenciais de provedores, merge, deploy ou alteração de serviços alheios.
Revisão de segurança e evidência negativa obrigatórias antes de conectar os três CHATs.

## Aceite e execução futura
Primeiro qualificar três consumidores de teste distintos: tarefas endereçadas sem duplicação, dependências, lease vencido, entrega antiga, autenticação, limites, parada e retomada do transporte.
Depois validar três sessões reais do CHAT via conector, cada uma identificada operacionalmente, com tarefas sintéticas distintas e fan-in conferido por MESTRE. Consumidores simulados não contam como CHATs reais.
Persistir checkpoint e reconstruir a visão a partir do estado canônico. Provar que nenhuma sessão escreve fora de seu escopo e que zero segredos são enviados ao browser.
Não considerar a missão Browser Bridge concluída por implementar este canal. Os achados P1/P2 da fase07 continuam abertos até correção e reteste.
Este desenho deve ser aprovado antes de escrever produto. O próximo passo após aprovação é o plano de implementação e validação.

## Revisão de implementabilidade
Revisão independente interna de MESTRE: sem bloqueios no desenho. Ressalva preservada: cada CHAT deve permanecer executando para consultar o canal; validar três sessões reais antes de qualquer alegação ponta a ponta. Esta revisão não é aprovação humana nem teste de produto.
