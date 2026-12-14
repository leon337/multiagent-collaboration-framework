# MCF-DEC-067 — Classes de Risco R0/R1/R2

```yaml
decision_id: MCF-DEC-067
status: APPROVED_FOR_IMPLEMENTATION
date: 2026-12-14
authority_human: Leandro
scope:
  - all_mcf_agents
  - gates
  - human_delegation_firewall
amends: MCF-DEC-055
```

## 1. Evidência que originou a decisão

Análises independentes de Sofia, Emily e Claude, pedidas por Leandro em 2026-12-14, convergiram: o MCF aplicava cerimônia de gate quase idêntica a riscos muito diferentes. Caso motivador: o Passo E da qualificação Astryx ficou parado desde 2026-12-11 no gate humano HDF v1.1 para aplicar um scaffold descartável, sem commit, push ou deploy.

Leandro aprovou esta decisão em 2026-12-14 às 07:42 (America/Recife).

## 2. Decisão — três classes de risco

### R0 — leitura, descartável, local reversível

Sem gate humano por ação; somente registro automático (recibo/evidência gerados pelo sistema).

Inclui: leitura, análise, scaffold descartável em worktree isolado com sandbox, escrita local reversível sem commit, push ou deploy, dentro de escopo de paths assinado e verificável pelo próprio sistema.

Condições cumulativas quando há escrita descartável: recibo de proposta assinado presente e válido; ambiente não-produção; worktree descartável com sandbox; `allowed_paths` subconjunto dos `approvedPaths` assinados; base SHA exato; workspace limpo; sem commit, push ou deploy. Faltando qualquer condição, a ação não é R0 — cai para o caminho R1/HDF, fail-closed.

### R1 — escrita escopada revisável

Escrita em checkout real via branch/PR, com aprovação de revisor (humano ou agente revisor designado, ex.: auditoria independente). Merge continua R2.

### R2 — decisão de Leandro

Produção, ação irreversível, ação externa, custo, segredo, jurídico, merge na `main` e promoção de skill. Gate humano de Leandro, sem delegação silenciosa.

## 3. Emenda prática ao HDF (DEC-055)

O HDF passa a aprovar **a política e os limites** — esta decisão é essa aprovação para a classe R0 — e não cada scaffold descartável individual. O HDF por ação continua valendo para R2 e para qualquer escrita que não prove todas as condições R0.

Nada aqui afrouxa sandbox, escopo de paths, SHA exato, rollback, menor privilégio ou evidência de release. R0 não é autorização genérica de escrita: escrita em checkout real é R1; produção e merge são R2.

## 4. Registro

Toda execução R0 com escrita descartável registra automaticamente `riskClass: R0` e as condições verificadas no recibo. Sem registro, não é R0 válido.
