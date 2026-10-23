# MCF-BROWSER-BRIDGE-001 — Revisão técnica independente (Claude)

2026-10-23 · base `0d93a7d` · branch `review/mcf-browser-bridge-claude-20261023` · sem merge/push/deploy.
Escopo: auditar adapter, permissões, dispatcher e E2E existentes; exercitar SkillExecutor/ExternalActionDispatcher reais com broker/Brave reais, sem transporte fake. Alterações desta frente: somente harness novo + este relatório.

## 1. Resultado do harness (evidência real)

Comando (Xvfb/metacity/Brave descartáveis, HOME temporário, fixture sintética, sem GUI do usuário):

```
cd apps/mcf-browser-bridge
PUPPETEER_CORE_PATH=/home/leo/.npm/_npx/4b4c857f6efdfb61/node_modules/puppeteer-core \
  node scripts/e2e-runtime-brave.cjs      # exit 0 = PASS, 1 = FAIL, 2 = NOT_RUN
```

Resultado observado: **PASS**, Chrome/155 (Brave), opt-in humano via popup real, 3/3 testes Vitest, 0 skipped:

| Fase | Teste | Resultado |
|---|---|---|
| live | MissionRuntimeService real com missão criada pelo runtime | passou: **negado `INVALID_CONTEXT`** antes do broker (ledger: reserve→failed) — ver F-1 |
| live | SkillExecutor + Dispatcher + Adapter (runner padrão: CLI→socket→broker→extensão→Brave) com ids literais | passou: `EXECUTED`, evidência `VALID`, fase `COMPLETED`, receipt sem text/url/token |
| after-stop | mesmo caminho após STOP | passou: sem receipt, `FAILED`, `retryable=false`, sem retry |

Uma tentativa anterior com o `puppeteer-core` do UI-TARS falhou na fase `file-permission` (antes de qualquer teste de runtime); com o puppeteer-core do npx passou. Causa não investigada; usar o path do npx.

## 2. Achados

| ID | Sev. | Achado | Local | Proposta |
|---|---|---|---|---|
| F-1 | **Alta (bloqueio)** | O caminho normal MissionRuntime não consegue completar a leitura. `executePhase` injeta `missionId = randomUUID()` e `phaseId` UUID no `executionContext`; adapter e validador exigem os literais `MCF-BROWSER-BRIDGE-001` / `PHASE-04`; `validCanonical` do protocolo v2 também. Qualquer missão real é negada (fail-closed). | `mission-runtime.service.ts` (`createMission` ~L101, `executePhase` ~L154+), `mcf-browser-bridge.adapter.ts:67`, `evidence-validator.ts:1346`, `extension/agent-contract.js` (`validCanonical`) | Decisão de contrato (não implementada aqui): protocolo v2 aceitar UUID de missão/fase (e adapter/validador compararem com o contexto recebido), ou camada de mapeamento canônico explícita. Depois inverter o 1º teste do harness para esperar `EXECUTED`. |
| F-2 | Média | Prova "real" cobre SkillExecutor→Dispatcher→Adapter→broker/Brave; MissionRuntimeService só como negativo. Ledger e repositório são em memória (sem Postgres). | harness | Após F-1, rodar com ledger Postgres. |
| F-3 | Baixa | Docs PHASE04 dizem que E2E `NOT_RUN` sai com sucesso; o código sai com exit 1 em qualquer erro. Divergência doc/código; o novo harness usa exit 2 para NOT_RUN. | `scripts/e2e-brave-disposable.cjs:266-269`; `docs/validation/…PHASE04-VALIDATION.md` | Alinhar a documentação. |
| F-4 | Baixa | Comentário do teste do adapter diz que a permissão "nunca existe no registry canônico"; `skills/registry.yaml` já lista `MCF_Browser_Bridge` em MCF-WEB-INTERACT. | `mcf-browser-bridge.adapter.test.ts:19` | Atualizar comentário. |
| F-5 | Info | Defesas conferidas e coerentes: adapter desligado por padrão; env vazio no filho; sem shell; CLI e schema fixos no repo; escopo fixture exato em 3 camadas (adapter, PermissionEngine `assertBrowserBridgeBoundary`, EvidenceValidator); `actionId` gerado pelo adapter; envelope validado (expiração ≤5 s, consentRef, canonical); receipt só com digest. | `mcf-browser-bridge.adapter.ts`, `permission-engine.ts:26`, `evidence-validator.ts:1338` | — |
| F-6 | Info | Flags: DI do módulo exige 3 condições + `NODE_ENV≠production`; SkillExecutor exige flag adicional. Nenhuma flag foi alterada. | `mcf-runtime.module.ts:185`, `skill-executor.ts:192` | — |

## 3. Limites da evidência

- Fixture sintética local (`file://`); nenhum site ou conta real.
- Proveniência vale só dentro da fronteira local (mesmo UID); não protege contra processo malicioso do mesmo UID.
- Sem canal ChatGPT/nuvem→notebook; o Unix socket é local. **Integração CHAT não existe nem foi testada.**
- Não é auditoria independente atribuível a Emily nem gate LÉO; não é aprovação de produção.
- Ledger em memória; MissionRuntime só como negativo (F-1).
- Vitest executado com `node_modules` somente-leitura de `mcf-security-audit-remediation` via links locais ignorados pelo git (não commitados). Typecheck/lint/audit globais não foram repetidos por esta frente.

## 4. Resumo para investidor (sem promessa além do que existe)

Existe e foi demonstrado em ambiente isolado: um agente do runtime MCF lê uma página **sintética local** num navegador Brave descartável, mediante autorização humana explícita; o resultado vira um recibo verificado e registrado; após o botão STOP, novas leituras são recusadas. Ainda **não** existe: controle do navegador pelo ChatGPT, navegação em sites reais, ações de escrita/clique, ou execução pelo fluxo normal de missões (bloqueado por incompatibilidade de identificadores, já diagnosticada). Trata-se de protótipo experimental, desligado por padrão.
</Content>
