# Decisões
1. Aceitar a evidência CHAT pelo relay com proveniência limitada, sem contornar bloqueio da página.
2. Separar falhas de ambiente de regressão com reprodução controlada.
3. PostgreSQL16 descartável via extração local de pacotes oficiais; bancos separados para suíte, bootstrap e bridge; nenhum .env lido.
4. Corrigir forma do registro sem mudar guards ou teste existente.
5. Após cota do Claude, MESTRE implementa teste opcional com componentes canônicos reais.
6. Preservar falhas e correções, testar no SHA comprometido, fazer snapshot mínimo e apagar laboratório.
7. Não atribuir aprovação independente do próprio código a Claude, nem aprovação de produção a qualquer teste sintético.
