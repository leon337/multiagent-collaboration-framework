# MCF-BROWSER-BRIDGE — Investigação dos gates globais (Claude, somente leitura de código-fonte)

2026-10-23 · worktree `mcf-browser-bridge-claude-review-20261023` @ `50ddde0` (sem alteração de código-fonte nesta frente) · baseline de comparação `b021b06`.
Nenhum `.env`/credencial lido. Nenhuma asserção, guard ou audit foi relaxado.

## 1. Causa dos 7 arquivos / 13 testes (ZodError)

**Causa comprovada: variável de ambiente ausente, não regressão de lógica.** `DATABASE_URL` não tem default em `src/config.ts` (campo obrigatório, regex `postgres(ql)://`); `MCF_RECEIPT_SECRET` e demais segredos têm defaults de desenvolvimento. `new EvidenceValidator()` chama `loadRuntimeConfig()` (`evidence-validator.ts:1231` → `config.ts:195`) e falha sem `DATABASE_URL`. Esses 7 testes não definem `DATABASE_URL`; o CI define no job (`mcf-production-readiness.yml`: `DATABASE_URL`, `NODE_ENV=test`, `HOST`, `PORT`, `LOG_LEVEL`).
Prova: sem a variável, 13/13 falham; com o env do CI, 13/13 passam (7 arquivos, 2,8 s). Os arquivos de teste, `config.ts` e o workflow estão **idênticos** entre `b021b06` e o candidato (`git diff` vazio).

```
cd apps/rede-social-agentes/apps/server
DATABASE_URL=postgresql://rsa:rsa_ci_only@127.0.0.1:5432/rsa NODE_ENV=test HOST=127.0.0.1 PORT=3000 LOG_LEVEL=error \
  ../../node_modules/.bin/vitest run src/mcf-runtime/{github-branch-pr.evidence,external-action-dispatcher.staging-deploy}.test.ts \
  src/mcf-runtime/github-pr-collaboration.{review-head-race,review-url-binding,body-clear,repository-case,integration-boundary}.test.ts
```

## 2. Suíte global completa do servidor (execução real, mesmo env do CI, sem Postgres)

`vitest run` completo em `apps/server`, 211 arquivos: **1:46 de relógio, ~310 MB RSS** — o "TIMEOUT 300s" anterior não foi lentidão da suíte neste hardware (provável efeito de timeouts de conexão ao Postgres ausente ou de execução em paralelo com outros jobs; não reproduzido).
Resultado: 164 arquivos passam, 3 skipped, **44 falham (62 testes)**; 1098 testes passam.

| Classe | Arquivos | Causa | Veredito |
|---|---|---|---|
| A. Integração Postgres (`*.integration.test.ts`) | **42** | `connect ECONNREFUSED 127.0.0.1:5432` — não há Postgres local (sem docker/postgres instalado; nada foi instalado) | Ambiental. O CI tem `services: postgres:16-alpine` + migrações duas vezes. Não verificável aqui; **não** declarar PASS. |
| B. `github-staging-deploy.no-real-write.test.ts` | 1 | **Regressão real introduzida pelo #460** (seção 3) | Corrigir (patch mínimo proposto) |
| C. `github-staging-deploy.adapter.test.ts` › "returns PARTIAL when the correlated workflow remains active past the adapter deadline" | 1 | Teste temporal (deadline de 25 ms, `adapter.test.ts:~507`) falha sob carga (CPU 422 % na suíte paralela): `dispatches` esperado 1, obtido 0. Isolado: 21/21 passam em 3 execuções seguidas; arquivo e adapter idênticos ao baseline | Flaky por timing/carga; não é regressão. Reexecutar isolado/`--maxWorkers=1` para confirmar no gate. |

## 3. Regressão real: `no-real-write` (B)

`github-staging-deploy.no-real-write.test.ts:19-20` extrai o bloco com `/new AdapterRegistry\(\[([\s\S]*?)\]\)/` (preguiçoso) e exige `codeBuddy` e ausência de `githubStagingDeploy`. O #460 inseriu em `mcf-runtime.module.ts` (~L185) a linha
`...(cond ? [new McfBrowserBridgeAdapter({...})] : []),` — a sequência `[])` dentro do ternário (`: [])`) casa o fim do regex, truncando o bloco antes de `codeBuddy`. Prova (execução do mesmo regex sobre `git show`): baseline `b021b06` → `codeBuddy` presente (True); candidato → False (bloco termina em `... : [`).
Não é falha de segurança (o adapter de staging continua fora do registry); é acoplamento do teste à forma textual do código.

### Patch mínimo proposto (NÃO aplicado; aguardo seu retorno)
Em `mcf-runtime.module.ts`: extrair a condição para função de módulo e usar spread simples, sem alterar flags/semântica nem o teste:

```ts
function browserBridgeAdapters(): McfBrowserBridgeAdapter[] {
  return process.env.MCF_BROWSER_BRIDGE_ENABLED === 'true' &&
    process.env.MCF_BROWSER_BRIDGE_SAME_HOST === 'true' && process.env.NODE_ENV !== 'production'
    ? [new McfBrowserBridgeAdapter({ enabled: true, socketDir: process.env.MCF_BROWSER_BRIDGE_SOCKET_DIR ?? '' })]
    : [];
}
// ...
new AdapterRegistry([ ...browserBridgeAdapters(), githubReview, ... ])
```
Simulação do regex com esse formato: `codeBuddy` presente = True, `githubStagingDeploy` ausente = True. Após aplicar, rodar: `vitest run src/mcf-runtime/github-staging-deploy.no-real-write.test.ts src/mcf-runtime/mcf-runtime.module.adapter-registry.test.ts src/mcf-runtime/mcf-browser-bridge.adapter.test.ts`.
(Nota: seu worktree pode já ter alterações no adapter/teste; verifique se a linha ainda tem a forma `: [])`.)

## 4. Contrato de CI (production-readiness) e comando completo de qualificação

Passos do workflow, em ordem: verificação RC1 imutável (`git rev-list -n 1 v1.0.0-RC1`), Node 24.18.0, pnpm 11.17.0, `pnpm install --frozen-lockfile`, **`pnpm audit --prod --audit-level high`**, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm --filter @rsa/database db:migrate` ×2, bootstrap integration com `BOOTSTRAP_EMPTY_DB_INTEGRATION=1 … --maxWorkers=1`, Bubblewrap (apt, root), `pnpm test` (= `test:ops && build:packages && -r test`), `pnpm build`. Env do job: `DATABASE_URL=postgresql://rsa:rsa_ci_only@127.0.0.1:5432/rsa NODE_ENV=test HOST=127.0.0.1 PORT=3000 LOG_LEVEL=error`.

Qualificação legítima completa (exige um Postgres 16 descartável em 127.0.0.1:5432 com db/user `rsa`/`rsa_ci_only`; **inexistente neste notebook e não instalado por mim**):

```
cd apps/rede-social-agentes
export DATABASE_URL=postgresql://rsa:rsa_ci_only@127.0.0.1:5432/rsa NODE_ENV=test HOST=127.0.0.1 PORT=3000 LOG_LEVEL=error
pnpm audit --prod --audit-level high && pnpm format:check && pnpm lint && pnpm typecheck
pnpm --filter @rsa/database db:migrate && pnpm --filter @rsa/database db:migrate
BOOTSTRAP_EMPTY_DB_INTEGRATION=1 pnpm --filter @rsa/server exec vitest run \
  src/human-authority-bootstrap/postgres-initial-human-bootstrap.repository.integration.test.ts --maxWorkers=1
pnpm test && pnpm build
```
Sem Postgres, o máximo legítimo local é a classe não-DB: mesma suíte com o env acima e **sem** ignorar nada — os 42 arquivos de integração aparecerão como falha ECONNREFUSED e devem ser reportados como NOT_RUN/ambiental, não como PASS. `DATABASE_URL` sintética para a porta 1 (sua abordagem) é válida apenas para os testes com doubles (os 13 da seção 1).
Bubblewrap/AppArmor (passo de CI) exige `sudo`; não executado.

## 5. Limites

Execução real nesta frente: suíte completa sem Postgres (resultado acima), 13 testes com env do CI, 3× o teste temporal isolado. Não foram executados audit, lint, typecheck, build, migrações, bootstrap nem bwrap. Nenhum arquivo-fonte foi alterado; as correções B e C são propostas. Pendente sua decisão para aplicar o patch da seção 3.
</Content>
