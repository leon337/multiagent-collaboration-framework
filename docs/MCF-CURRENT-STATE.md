# MCF — Estado Atual e Mapa de Verdade

- **Classificação:** `CURRENT_IMPLEMENTED`
- **Natureza:** mapa canônico de orientação; valores voláteis devem ser confirmados no GitHub/provider live
- **Reconciliação-base:** 2026-08-20 (seção 2 preservada como snapshot histórico; reconciliação Astryx atualizada em 2026-12-07)
- **Reconciliação adicional do ecossistema:** 2026-08-28
- **Baseline histórico de estabilização:** `main@1a1e57208991db87bb3bac9267e29706caae7243`
- **Baseline MCF recuperado no fechamento do ecossistema:** `b2be8eeb1c6753bea912cca741803f8497ab880a` (PR #186, sobre PR #185; o commit documental deste relatório é posterior; reler GitHub live)

## 1. Regra de fonte de verdade

Este arquivo é o ponto de entrada documental para retomar o MCF. Ele não substitui leituras live de branch heads, PRs, Issues, workflows, releases nem providers.

Em caso de divergência, use esta ordem:

1. instrução explícita atual de LEANDRO;
2. GitHub/provider live;
3. código, testes, workflows e evidências do SHA aplicável;
4. decisões e protocolos vigentes;
5. documentos históricos.

Classificações:

- `CURRENT_IMPLEMENTED` — existe e possui evidência verificável;
- `EXPERIMENTAL` — experimento, sem equivaler a capacidade geral;
- `PLANNED` — boundary formal previsto, ainda não materializado;
- `UNDER_STUDY` — discovery/proposta sem autorização de implementação;
- `HISTORICAL` — verdade preservada de um boundary anterior;
- `SUPERSEDED` — substituído por decisão/evidência posterior.

## 1.1. Manual operacional da interface ChatGPT/Cockpit

Para qualquer sessão do MESTRE que opere o Dual Browser Cockpit ou a UI do ChatGPT, ler antes da navegação:

- `docs/operations/MCF-UI-OPERATING-MANUAL.md`;
- `docs/contracts/MCF-UI-SEMANTIC-CONTRACT.json`;
- o perfil local autorizado `~/.config/mcf-dual-browser-cockpit/ui-semantic-bindings.json`, quando existir.

Regra operacional: usar IDs semânticos canônicos e validação pós-ação. Não redescobrir controles críticos por screenshot, coordenadas, classes CSS efêmeras ou `first match wins`.

O contrato genérico é versionado no repositório; IDs/hrefs específicos de projetos pertencem ao perfil local e não devem ser publicados no contrato genérico.

Estado atual do contrato de UI: `mcf-ui-semantic-contract/v1` versão `1.1.1`. A partir desta versão, a área de Detalhes do projeto e Configurações do projeto também possui IDs semânticos canônicos documentados no manual.

## 2. Snapshot reconciliado em 2026-08-20

```yaml
reconciled_snapshot_2026_08_20:
  main:
    sha: 1a1e57208991db87bb3bac9267e29706caae7243
    protected: true
    production_auto_deploy_equivalence: false

  durable_release_identity:
    stable_v1_0_0: v1.0.0@7f741e10d0e745a90c732e084400b11e3f5e6794
    stable_v1_1_0: v1.1.0@5d79f488407c77f7b9f21ecfefb41ddfb3a52aef
    latest_release_metadata: READ_GITHUB_LIVE

  production:
    rsa_api_free:
      auto_deploy: off
      reported_commit: 439da7b6479718f6545144954937b8c4358d7c46
    rsa_web_free:
      auto_deploy: off
      reported_commit: 439da7b6479718f6545144954937b8c4358d7c46
    promotion_model: GOVERNED_EXACT_SHA
    github_environment: production
    environment_branch_boundary: main_only

  governance_remediation:
    issue_140: CLOSED_COMPLETED
    pr_143: CLOSED_SUPERSEDED_UNMERGED
    pr_145: MERGED
    merge_sha: 1a1e57208991db87bb3bac9267e29706caae7243

  active_nonimplementation_work:
    issue_141_mission_control: DISCOVERY_IN_PROGRESS_IMPLEMENTATION_FALSE
    pr_142_governance_v2: OPEN_DRAFT_NOT_CURRENT_NOT_IMPLEMENTATION_AUTHORIZED
```

O snapshot acima foi verificado durante `MCF-STABILIZATION-001`. Qualquer valor mutável deve ser relido quando uma nova missão começar.

### Evidência de separação entre `main` e produção

Após o merge do PR #145, `main` avançou de `439da7b6…` para `1a1e5720…`. Os dois serviços de produção permaneceram em `439da7b6…`, sem novo deploy. Isso fornece evidência live do invariante:

```text
MAIN_UPDATE != PRODUCTION_AUTHORIZATION
MAIN_UPDATE != PRODUCTION_DEPLOY
CI_GREEN != PRODUCTION_AUTHORIZATION
```

Produção não deve acompanhar `main` automaticamente. Uma promoção é uma ação separada, governada e vinculada a SHA exato.

## 3. Identidades duráveis de release

As identidades de release não devem ser confundidas com o HEAD atual de `main` ou com o SHA atualmente reportado pelo provider.

```yaml
durable_release_identity:
  rc3: v1.0.0-RC3@7f741e10d0e745a90c732e084400b11e3f5e6794
  stable_v1_0_0: v1.0.0@7f741e10d0e745a90c732e084400b11e3f5e6794
  stable_v1_1_0: v1.1.0@5d79f488407c77f7b9f21ecfefb41ddfb3a52aef
  stable_v1_2_0: v1.2.0@5c7f9832f037f374ec3fe2d4160342a5f2cf8a06
```

O tag `v1.2.0` foi reconciliado contra `5c7f9832f037f374ec3fe2d4160342a5f2cf8a06` e é idêntico a
esse SHA. A Release foi publicada em 2026-08-27T09:39:53Z como não-draft/não-prerelease e era
`latest` no freeze desta missão. O `main@42d941b` já contém deltas pós-release dos PRs #179/#181;
logo `latest release != current main`. Metadados mutáveis e o conceito de `latest` continuam sendo
leitura live.

O snapshot de 2026-08-14 da publicação `v1.0.0` permanece `HISTORICAL`; ele não deve ser usado como estado atual de `main`, provider, PR ou Issue.

## 4. O que o MCF é hoje

O MCF é um framework multiagente com duas camadas complementares:

1. **governança e coordenação** — papéis, autoridade, gates, PRFs, handoffs, CAF, Human Delegation Firewall e evidência rastreável;
2. **runtime executável** — persistência de missões/fases/eventos/receipts, skills executáveis, adapters externos, dispatcher, reconciliação, observabilidade e integrações de CI/deploy/GitHub.

Runtime principal:

`apps/rede-social-agentes/apps/server/src/mcf-runtime/`

Aplicação hospedeira:

`apps/rede-social-agentes/`

## 5. Capacidades atuais comprovadas

### `CURRENT_IMPLEMENTED`

- missões, fases, eventos, handoffs e receipts persistentes;
- hierarquia missão-pai/submissão;
- Human Delegation Firewall e perfis de permissão;
- External Action Dispatcher e adapters com evidência;
- 21 skills executáveis no `main` após a reconciliação do registro; o conjunto inclui MCF-ASTRYX-COMPONENT-DISCOVERY@0.2.0 (disabled-by-default, descoberta de componentes/templates e scaffold proposal isolado, sem escrita no checkout), MCF-OPERATE-DUAL-BROWSER e MCF-GOOGLE-CLOUD-READ; a evolução foi integrada pela PR #581 (`5d64ffcd`);
- leitura de revisão de código e CI;
- escrita GitHub reversível e gates operacionais governados;
- staging com verificação de SHA/readiness/version e recovery por redeploy de SHA saudável;
- observabilidade de missões bloqueadas;
- Production Readiness automatizado com dependency audit, lint/typecheck, migrations, testes, build e backup/restore isolado;
- produção pública materializada;
- health monitoring de produção;
- promoção de produção governada por autorização persistida + LÉO gate operacional + SHA exato;
- `main` protegida por ruleset;
- provider de produção desacoplado de alterações comuns em `main` por Auto-Deploy OFF;
- GitHub Environment `production` como boundary de execução de produção.

### `CURRENT_IMPLEMENTED` — time local multiagente determinístico

- `MCF-EXECUTE-LOCAL-TEAM` integrado ao runtime canônico pelo PR #216, merge `41ba0c01e6d6fafe3af65bbc2ccdc050c673db6e`;
- provider `local-agent-runtime`, adapter `local-agent-team-process-v1`, execução disabled-by-default e bloqueada em `NODE_ENV=production`;
- roteamento limitado às identidades canônicas Sofia, Beatriz, Emily, Carmem, Bruno, Gabriel, Ricardo e Renato;
- workers locais em processos OS separados, com timeout/paralelismo limitados, child receipts assinados e receipt consolidado;
- E2E da Issue #217 qualificou o caminho `MissionRuntimeService → SkillExecutor → ExternalActionDispatcher → AdapterRegistry → LocalAgentTeamAdapter → EvidenceValidator`;
- qualificação durável em PostgreSQL: receipt `VALID`, external attempt `EVIDENCE_VALIDATED`, 8/8 PIDs distintos e eventos persistidos;
- o self-handoff `Mestre → Mestre` detectado no primeiro E2E durável foi corrigido no boundary específico do skill;
- esta capacidade prova orquestração determinística/process isolation/receipts; **não** prova LLMs independentes ou cognição independente;
- não houve release nem ativação em produção.

### `CURRENT_IMPLEMENTED` no boundary Context Fabric

- CF-0/CF-1 mínimo mergeado no `main` pelo PR #153, merge
  `876e9f565671578c04be194c729c8d4e7b0080d9`;
- Registry e Capsule repository-native, contratos e schemas públicos;
- recuperação cross-repository estrutural dos quatro projetos com provenance e freshness Git
  local: baseline pré-sync **4/4 PASS** e gate final pós-sync **4/4 PASS**;
- `GET /v1/mcf/context/recovery` e `GET /v1/mcf/context/capabilities`, protegidos por token
  dedicado e desabilitados sem configuração;
- Capability Registry com implementação, conexão, autorização, runtime e verificação separados;
- adapter MCF → Cognitive Ledger read-only endurecido, limitado às três operações padrão, com
  ingresso próprio e E2E pelo `AppModule` real até o PostgreSQL;
- adapter MCF → Cloud local read-only, disabled-by-default, com cliente real, processo stdio
  governado, hashes antes/depois e E2E descartável.

### `CURRENT_IMPLEMENTED` como canal externo, não como runtime NextGen

- o PR #171 documentou no `main@2b8ce24b71c9f9095c801dafdd762a2cef202fa9` o canal
  MESTRE↔Ox via DeepSeek Harness (DSH), com transporte HTTP/SSE, continuidade de sessão e logs na
  topologia externa observada;
- DSH é execution-provider/adapter candidato e não dependência do MCF;
- essa evidência não contém Agent/Backend Registry, Execution Binding, Request/Receipt assinado,
  trust-root/channel admission, replay protection ou prova contemporânea de custo zero NextGen.

O conjunto integrado foi mergeado pelo PR #160 em
`main@efe5164290d56f22023f07de073e2ad7c027fb95`. O closeout da Capsule entrou pelo PR #161 em
`main@2dc4584c4be186b5cdf131105b810610a9cf620a`; ambos os SHAs passaram em staging. As Capsules dos
três providers foram sincronizadas nos seus branches seguros, e o recovery final pós-sync
recuperou **4/4** no segundo SHA. Isso não conecta nem ativa provider, não torna evidência histórica
current e não autoriza runtime de produção, VPS, SSH ou escrita.

## Extensão Browser Federated Authentication — EXPERIMENTAL (2026-11-27)

A capacidade `MCF-BROWSER-FEDERATED-AUTH` foi registrada no catálogo para descoberta cross-chat e tem runbook em [MCF-BROWSER-FEDERATED-AUTH](operations/MCF-BROWSER-FEDERATED-AUTH.md), vinculada à [Issue #584](https://github.com/leon337/multiagent-collaboration-framework/issues/584).

- Objetivo: autenticação Google iniciada pelo humano por redirect na mesma aba ou pop-up de plataformas previamente allowlisted, com perfil persistente e retorno à aba de origem.
- Qualificação observada: 4/4 testes unitários da política de origem e sanitização de URL passaram; o fluxo Google da IQ Option abriu no viewer local após corrigir o fechamento automático de novas páginas.
- Pendências: testar OAuth da Olymptrade, permitir que LEANDRO conclua login manual, verificar estado autenticado sem ler cookies/tokens, validar retorno/continuidade da sessão e acesso remoto do viewer.
- Limite: `EXPERIMENTAL`, orchestration-ready; não é skill executável do servidor MissionRuntime e não amplia permissões do runtime.
- Segurança: HUMAN_GATE obrigatório; credenciais/MFA permanecem sob controle humano; sem captura de segredos, bypass de CAPTCHA/MFA ou ações financeiras.

## 6. Governança de produção atual

O PR #145 substituiu o histórico divergente do PR #143 e resolveu a Issue #140.

Fluxo esperado:

```text
mudança em branch
    ↓
PR + CI + revisão/gates aplicáveis
    ↓
merge em main
    ↓
NENHUM deploy automático

necessidade real de produção
    ↓
autorização humana canônica de LEANDRO para boundary/SHA
    +
gate operacional persistido de LÉO
    +
SHA exato
    ↓
workflow de promoção governada
    ↓
provider
    ↓
health/readiness/evidência/receipt
```

Invariantes atuais:

- `HUMAN_AUTHORITY != HUMAN_OPERATION`;
- LEANDRO não é operador técnico rotineiro;
- `MERGE_OR_MAIN_UPDATE != PRODUCTION_AUTHORIZATION`;
- `CI_GREEN != PRODUCTION_AUTHORIZATION`;
- `DISPATCH_INPUT != AUTHORIZATION_PROOF`;
- `EXACT_SHA_BINDING = REQUIRED`;
- sem autorização canônica persistida, a promoção falha fechada;
- sem gate operacional aplicável de LÉO, a promoção falha fechada;
- provider mutation só ocorre depois da resolução autorizada.

No `main@42d941b`, a rota implementada de decisão humana terminal deriva a conta da sessão
autenticada, exige o UUID reservado configurado pelo servidor, canonicaliza a provenance e rejeita
outra conta. Esse comportamento é `CURRENT_IMPLEMENTED` no boundary específico da rota HTTP e da
ProductionAuthorizationService; não equivale a um Authority Envelope genérico para todo o runtime.

Arquivos principais:

- `.github/workflows/mcf-runtime-production-deploy.yml`
- `render.yaml`
- `apps/rede-social-agentes/apps/server/src/mcf-runtime/production-authorization.service.ts`
- `apps/rede-social-agentes/apps/server/src/mcf-runtime/render-production-promotion.adapter.ts`
- `apps/rede-social-agentes/ops/production-authorization-resolver.mjs`
- `apps/rede-social-agentes/ops/production-promotion-policy.mjs`

## 7. Agentes e skills

A composição documental oficial contém **29 agentes nomeados**. LEANDRO é a autoridade humana final e não entra nessa contagem.

Fontes:

- `docs/agentes/README.md`
- `docs/matrices/MCF-MATRIZ-CONSOLIDADA-DE-COMPETENCIAS-29-AGENTES.md`
- `skills/registry.yaml`

Papéis centrais:

- **LEANDRO** — autoridade humana final;
- **LÉO** — autoridade operacional delegada nos boundaries permitidos;
- **MESTRE** — orquestração da missão;
- agentes especialistas — selecionados por competência e risco.

## 8. Arquitetura em evolução

### NextGen reconciliado — planejamento, não implementação

A missão `MCF-NEXTGEN-RECONCILIATION-F14-001` / Issue
[#165](https://github.com/leon337/multiagent-collaboration-framework/issues/165) preserva a rodada
histórica Q1–Q16 e a reconcilia com v1.1, Context Fabric e os quatro repositórios. O pacote está em:

- `docs/MCF-NEXTGEN-RECONCILIATION-ROADMAP.md`;
- `docs/proposals/MCF-NEXTGEN-ROUND-2-DISPOSITION-001.md`;
- `docs/architecture/MCF-NEXTGEN-FORMAL-TARGET-ARCHITECTURE-001.md`;
- `docs/superpowers/plans/2026-08-24-mcf-nextgen-reconciled-implementation-plan.md`;
- `artifacts/phases/PHASE-NEXTGEN-RECONCILIATION-F14-001/`.

```yaml
nextgen_reconciliation:
  historical_round_1: PRESERVED_AT_PLANNING_BRANCH_F9813AF
  target_architecture: GOVERNED_PORTABLE_MULTIAGENT_RUNTIME
  disposition_q1_q16: COMPLETE_CANDIDATE
  reopened_for_leandro: [Q5, Q11, Q16]
  formal_architecture_f1_4: PROPOSED_FOR_LEANDRO_REVIEW
  implementation_plan: COMPLETE_CANDIDATE
  cognitive_execution_boundary: DEFINED_NOT_IMPLEMENTED
  mestre_ox_dsh_channel: CURRENT_IMPLEMENTED_E2E_EXTERNAL_ADAPTER_CANDIDATE
  dsh_nextgen_binding: NOT_IMPLEMENTED_NO_TRUSTED_ORIGIN_RECEIPT
  external_managed_identity_configuration: RECORDED_NO_BRAINBASE_TASK_RUN
  gate_runtime_reality: ZERO_COST_HARNESS_FAILED_AFTER_6_OF_15_NO_TERMINAL_ORIGIN_RECEIPT
  paid_executor_path: CLOSED_UNMERGED_SUPERSEDED_BY_ZERO_COST_POLICY
  zero_cost_executor_path: PR_170_OPEN_UNSTABLE_SECOND_AGENT_ATTEMPT_FAILED_PARTIAL_LOG_EVIDENCE
  cognitive_execution_artifact_origin: PARTIAL_LOG_ATTRIBUTION_6_OF_15_NO_ACCEPTED_ARTIFACT_OR_TRUSTED_RECEIPT
  continuity_capsule_pr_174: OPEN_DRAFT_NON_CANONICAL_EQUIVALENCE_REVIEW_REQUIRED
  human_control_v1_2_governance: CURRENT_ACTIVE
  human_control_checkpoint_primitive: IMPLEMENTED_TESTED_INTERNAL_NOT_PUBLIC_CONTRACT
  authenticated_human_control_chat_interception: IMPLEMENTED_PR_184_PRE_BOOTSTRAP
  persistent_missionruntime_pause_resume: NOT_IMPLEMENTED_FOR_RUNNING_MISSIONS
  authenticated_human_account_proof: CURRENT_IMPLEMENTED_SCOPED_ROUTE_AND_PRODUCTION_AUTH
  contractual_authority_binding_ref: NOT_IMPLEMENTED
  generic_nextgen_authority_envelope: NOT_IMPLEMENTED
  gui_window_succession: MERGED_PROTOCOL_SCHEMA_FIXTURES_QUALIFIER_NOT_RUNTIME_WIRED
  gui_window_postmerge_status: RECONCILED_IN_MAIN_BY_PR_180_NO_RUNTIME_DELTA
  cloud_hermes_branch: NONDEFAULT_NONCANONICAL_NOT_ELIGIBLE_EXECUTOR
  capsule_v2_migration: PLANNED_SIDECAR_POINTER_V1_PRESERVED
  paid_ai_apis_and_fallback: FORBIDDEN_IN_CANDIDATE
  prototype_authorized: false
  implementation_authorized: false
  production_authorized: false
  next_gate: LEANDRO_REVIEWS_EXACT_PLANNING_REVISION
```

O pacote não cria segundo runtime, transition ledger, sistema de permissões ou Registry. Ele
propõe estender o runtime atual no lineage v1.2.0 e o Context Fabric e recomenda começar, somente após nova autorização,
por contracts/schemas/fixtures/conformance sem runtime wiring.

### Human Control, autoridade autenticada e sucessão GUI/window — lineage v1.2

```yaml
current_v1_2_control_surfaces:
  stable_release: v1.2.0@5c7f9832f037f374ec3fe2d4160342a5f2cf8a06
  human_control_governance: CURRENT_ACTIVE
  human_control_recognizer_checkpoint_primitive: IMPLEMENTED_TESTED_INTERNAL
  authenticated_human_control_chat_interception: IMPLEMENTED_PR_184_PRE_BOOTSTRAP
  persistent_missionruntime_pause_resume: NOT_IMPLEMENTED_FOR_RUNNING_MISSIONS
  authorized_gui_field_validation: PASS_SPECIFIC_LOCAL_SESSION
  gui_is_authority: false
  triview_command_surface: NOT_IMPLEMENTED_NOT_AUTHORIZED
  mission_control: DISCOVERY_IN_PROGRESS_IMPLEMENTATION_FALSE
  gui_window_succession_protocol: MERGED_SCHEMA_FIXTURES_PURE_QUALIFIER
  gui_window_runtime_producer_consumer: NOT_IMPLEMENTED
  gui_window_status_reconciliation: MERGED_PR_180_NORMATIVE_TEXT_NO_RUNTIME
  human_terminal_decision_account_binding: CURRENT_IMPLEMENTED_SCOPED_HTTP_AND_PRODUCTION_AUTH
  generic_authority_envelope: NOT_IMPLEMENTED
  nextgen_decision_inbox: NOT_IMPLEMENTED
```

O PR #175 tornou Human Control/GUI uma regra operacional vigente. O PR #184 conectou o comando
standalone `HUMANO NO CONTROLE` no chat à conta humana reservada autenticada e o intercepta antes de
planner, bootstrap, criação de missão ou execução de fase. Isso não pausa uma missão já em curso e
não adiciona persistência, retomada após restart, safe point ou bloqueio global de admissão. O PR
#179 mergeou o protocolo/schema/fixtures/qualifier da sucessão GUI/window, sem producer, consumer ou
controle automático conectado. O PR #180 reconciliou o texto de status pós-merge e também está em
`main`; não adicionou runtime, controle de janela ou autoridade de UI. O PR #181 fechou spoofing de provenance humana pelo caller
na rota implementada por conta autenticada reservada e `sourceRef` server-side; não criou sozinho os contratos
NextGen ou uma Decision Inbox.

O recognizer legado `isHumanControlCommand()` ainda compara `actorId` textual com `leandro` e não é
prova de autoridade. O call site novo usa `isReservedHumanControlCommand()` somente após o controller
derivar a conta da sessão autenticada e o bridge comparar o UUID reservado configurado no servidor.
Qualquer wiring futuro fora desse boundary deve preservar essa derivação fail-closed.

`HumanControlCheckpoint`, `HumanAuthorityProof` e o trace GUI/window são compatibility surfaces
existentes. Não devem ser contados silenciosamente como novos contratos públicos nem usados para
inferir uma capacidade de runtime que ainda não existe.

No freeze de 2026-08-28, o PR #174 permanece `OPEN`/`DRAFT` e fora de `main`. Seu schema proposto de
continuidade de agente/sessão é um input concorrente: antes de NX-0, qualquer versão que tenha
mergeado deve ser comparada campo a campo com Project Capsule v1/v2, Agent Contract, Authority
Envelope e Completion Contract. Se equivalente, deve ser reutilizada/adaptada; se específica de
agente/sessão, pode permanecer subtipo de artifact ou referência. Ela não pode criar segunda Project
Capsule, fonte de estado/memória ou writer de continuidade. Divergência material reabre o catálogo e
a F1.4, em vez de manter dois contratos sobrepostos.

Também foi lido apenas como evidência Git o branch Cloud não default
`mcf/hermes-relay-bootstrap-20260823@23e4e6c474ce5ee3e3d0dd46c272b300c215bff7`. Seus probes
registram quota Codex bloqueada, computer-use falho, provider local falho e Qwen `:free` bloqueado por
ausência de chave; portanto ele não qualifica backend/executor. O Cloud default continua em
`main@467e3bbaafedd6db7ea39121c6b9b656b3f2577d`, enquanto o recovery seguro permanece vinculado a
`38cd22e0a814bdf4957edcf5bb30506a4810bda0`. O branch Hermes não altera o PASS 4/4 nem abre
Cloud remoto, VPS ou SSH.

No freeze original do pacote NextGen, o PR #180 ainda era draft; esse fato permanece nos artefatos
históricos selados e foi superado pelo merge `a8e23729`. Os drafts #176, #177 e #182 permanecem fora
de `main` e preservam, respectivamente, audit ledger da missão de sucessão, proposta de qualificação
AGDO v1.3 e runbook/evidência de workspace dual-VPS. Nenhum deles é
capacidade canônica atual, autorização NextGen ou permissão para operar VPS/provider.

### Memória cognitiva e próxima stable — missão paralela

O roadmap `docs/MCF-NEXT-STABLE-COGNITIVE-MEMORY-ROADMAP.md`, mergeado pelo PR #163 e reconciliado
pelo PR #166, governa a Issue #164. O PR #168 integrou em
`main@85ccf418740e78b5e1e3eeb7742baf6f869978c1` o PRF ativo da Fase 2, inventário live, auditoria
do boundary e dispatch mission-wide dos 29 papéis sem atribuir execução fictícia.

Em 2026-08-24T08:00:54Z, a Issue #164 registrou live 29 identidades managed no Brainbase e
`GATE-RUNTIME-REALITY = SATISFIED_FOR_EXECUTOR_IDENTITY_AND_CONFIGURATION`. O mesmo receipt afirma
que nenhum task run foi iniciado e nenhum crédito de contribuição foi concedido. Portanto identidade
configurada não prova execução cognitiva, artifact origin, qualidade ou independência. Como Brainbase
declara task runs billable, esse caminho não é elegível para a política zero-cost desta proposta
NextGen. O PR #169 foi fechado sem merge em 2026-08-24T09:01:30Z e registra explicitamente que a
exploração paga foi substituída por uma recuperação zero-cost; portanto seu conteúdo permanece
histórico de branch e não integra `main`.

Em 2026-08-24T09:08:04Z, a mesma Issue confirmou a recuperação zero-cost e o PR #170 abriu um harness
local Ollama/Qwen em runner público. O check `phase2-local-agent-chain` tentou executar Miriam, mas
rejeitou o resultado por ausência do heading obrigatório `## Passagem interna` e terminou com exit 1.
Assim, existe uma tentativa local real, porém nenhum chain/artifact aceito, nenhum crédito de
contribuição e nenhum gate de origem satisfeito por esse run. O SHA
`3374bb6a67adde948f64bdac428ab7a348228971` é histórico dessa primeira tentativa falha.

Um run intermediário, `32710207078` no head `497af9e28301ea151ddc46870389a0799161f00a`, foi cancelado
por concurrency antes de executar agentes. No freeze de 2026-08-24T09:29:37Z, a segunda tentativa
efetiva de execução dos agentes, o run `32710229432` no head
`1da1a13bd8ca47bed2f4a4e560e64691788582f8` havia alcançado `MCF_CHAIN_PROGRESS=6/15`, mas falhou
em Tiago por ausência de `## Resultado e análise` e `## Decisão e entrega`; o job `97379873672`
completou `FAILURE` às 2026-08-24T09:23:42Z. O PR permanece `OPEN`/`UNSTABLE`. O log preserva
evidência real parcial de seis outputs e handoffs estruturalmente validados — Miriam, Sofia, Manoel,
Daniela, Ricardo e Júlia —, mas o run não publicou artifact, não emitiu sucesso terminal, não
promoveu os outputs ao PRF da missão e pulou a prova subsequente de não mutação do repositório.
Este pacote, portanto, não os trata como chain concluída,
artifact de missão aceito, crédito de contribuição ou prova de origem confiável. Seus arquivos
continuam fora de `main` antes de merge próprio.

O lineage do Ledger já possui primitivas provider-side de write; ainda faltam a capability
governada no MCF, authN/authZ, integração/live e a prova cross-chat. Arquitetura, dados reais,
semver, release e ativação continuam em gates separados e não são consumidos por esta reconciliação
NextGen. O último head do PR #169 foi `ee3bfb960e155bb7641bb52030da3119d97f0b03`; seus checks ficaram
verdes, mas ele está `CLOSED_UNMERGED`. O PR #170 é a alternativa zero-cost e sua segunda tentativa
efetiva de execução está falha no snapshot acima. Nenhum dos dois conjuntos de arquivos é tratado
como `main` antes de merge próprio.

O arquivo `docs/architecture/ARCHITECTURAL_CHECKPOINT_004.md` permanece explicitamente:

```yaml
status: DRAFT_ARCHITECTURE
canonical: false
implementation_authorized: false
```

As ideias de ZRCL, Capability Registry, Artifact System e Validation Suite podem existir como discovery/design/fundação documental sem equivaler a uma nova arquitetura canônica implementada.

Não promover esses componentes, nem a arquitetura integral do checkpoint, a `CURRENT_IMPLEMENTED` sem decisão e evidência próprias.

### Context Fabric e integração dos quatro repositórios — lab/staging integrado

O CF-0/CF-1 mínimo entrou no `main` pelo PR #153. O checkpoint de código combinado
`e646527fcb098d22923d64021aefe4dea9993ed3` foi consolidado, documentado e mergeado pelo PR #160
em `main@efe5164290d56f22023f07de073e2ad7c027fb95`, sem tornar o checkpoint arquitetural inteiro
canônico. Esse boundary entrega:

- Registry de quatro projetos e leitura de suas Capsules;
- recuperação cross-repository, provenance qualificada e freshness Git local fail-closed;
- endpoints protegidos de recovery e capabilities;
- adapter MCF → Cognitive Ledger read-only, disabled-by-default, com schemas estritos, três
  operações allowlisted e token de ingresso próprio;
- adapter MCF → Cloud local read-only, disabled-by-default, com executável/root/operação/env
  allowlisted, stdio sem shell e proveniência por SHA-256;
- evidência real MCF → MCP → Edge/Auth → PostgREST → PostgreSQL/pgvector, sem persistência do
  payload de memória no MCF e com 0 embeddings/0 chamadas pagas;
- evidência real MCF → processo stdio Cloud em fixture descartável, com integridade pré/pós,
  limites e cleanup.

O PR #160 passou sete checks no HEAD exato. O PR #161 também passou sete checks e fechou a Capsule
do MCF; o workflow de staging repetiu smoke, migrações, suíte e build, então publicou e verificou
exatamente `2dc4584c4be186b5cdf131105b810610a9cf620a` no run `32688775406`. Produção permaneceu no
baseline anterior e o roadmap público estático foi sincronizado à mesma árvore do novo `main`. O
GitHub classificou o PR #151 como `MERGED` porque seu HEAD já era ancestral do merge consolidado;
não houve um segundo merge independente. O PR #159 e sua proposta de 49 agentes não entraram no
candidato, que preservou os 29 agentes oficiais.

Estado preciso deste snapshot de closeout:

```yaml
ecosystem_integration_2026_08_24:
  recovery_audit_base: f52485d2bff004df2f1c6b1eb787575d9ad5a8fc
  agent_roster: 29
  roster_pr_159_included: false
  cf0_cf1:
    main_status: MERGED_PR_153
    merge_sha: 876e9f565671578c04be194c729c8d4e7b0080d9
  integrated_mcf:
    pull_request: 160
    main_merge: efe5164290d56f22023f07de073e2ad7c027fb95
    code_checkpoint: e646527fcb098d22923d64021aefe4dea9993ed3
    checks: PASS_7_OF_7
    cf2_registry_recovery: IMPLEMENTED_AND_MERGED
    baseline_structural_recovery_pre_sync: PASS_4_OF_4
    mcf_to_ledger: REAL_READONLY_LAB_E2E_PASS
    mcf_to_ledger_code: 43ba406
    mcf_to_cloud: REAL_LOCAL_READONLY_LAB_E2E_PASS
    mcf_to_cloud_code: 54fadec
    mcf_to_cloud_closure: 425e258
    migrations_twice: PASS_30_RECORDS
    pnpm_verify: PASS_EXIT_0
    test_summary:
      ops_passed: 38
      contracts_passed: 16
      web_passed: 5
      server_passed: 884
      total_passed: 943
      real_cloud_e2e_skipped_by_design: 3
      failed: 0
    format_lint_typecheck_build: PASS
    production_audit_high:
      status: PASS
      known_vulnerabilities: 0
    staging:
      workflow_run: 32685810702
      result: DEPLOYED_EXACT_SHA
      revision: efe5164290d56f22023f07de073e2ad7c027fb95
      ready: PASS
  provider_semantic_sync:
    cognitive_ledger:
      pull_request: 3
      target_merge: a64cfc05f83567f624bbda70288310f56a7264e8
      ci: PASS
    triview_workspace:
      pull_request: 78
      target_merge: 09a361d761adf1e2e614d23718b84776c365cacc
      ci: PASS
    cloud_infrastructure:
      pull_request: 27
      target_merge: 38cd22e0a814bdf4957edcf5bb30506a4810bda0
      local_focused: PASS_21_OF_21
      local_regression: PASS_396_OF_396
      github_ci: NOT_EXECUTED_EXTERNAL_BILLING_GATE
  mcf_capsule_closeout:
    candidate_branch: codex/ecosystem-capsule-closeout-20260824
    pull_request: 161
    main_merge: 2dc4584c4be186b5cdf131105b810610a9cf620a
    checks: PASS_7_OF_7
    staging:
      workflow_run: 32688775406
      result: DEPLOYED_EXACT_SHA
      ready: PASS
    structural_recovery_post_sync:
      result: PASS_4_OF_4
      window_utc: 2026-08-24T04:14:24.044Z/2026-08-24T04:14:24.195Z
      receipts: 4_RECOVERED
      claims_per_receipt: 17
      sources_per_receipt: 6
      warnings: 0
      evidence: docs/integrations/evidence/MCF-ECOSYSTEM-RECOVERY-4OF4-20260824.md
  paid_ai_api_calls_observed: 0
  runtime_production:
    revision: 439da7b6479718f6545144954937b8c4358d7c46
    ready: PASS
    deploy_workflow_runs: 0
    status: NOT_AUTHORIZED_NOT_TOUCHED
  static_vercel_roadmap:
    deployment_class: PRODUCTION
    runtime_or_api: NONE
    integration_public_sync: PASS_BYTE_FOR_BYTE
    integration_sha256: 5d95e38b841e324f1b91848441492de1ffd0454becfc1c22fdbcbaf5cf1fca0e
    closeout_public_sync: PASS_BYTE_FOR_BYTE
    closeout_sha256: 0ac09ccd2ead8fb592a51e9407def07d5edafc6e43dbaee892915a4497728d47
  vps_or_node_01_status: NOT_ACCESSED
  ssh_status: NOT_USED
```

As sincronizações semânticas foram versionadas nos branches seguros, não em produção: Ledger PR
#3 → `a64cfc05`; TriView PR #78 → `09a361d7`; Cloud PR #27 → `38cd22e0`. O Cloud GitHub Actions
não iniciou runners ou steps por gate externo de billing/spending; isso é
`NOT_EXECUTED_EXTERNAL_BILLING_GATE`. Os gates locais independentes passaram 21/21 focados e
396/396 na regressão, sem recomendar compra ou aumento de limite.

No Ledger, o provider continua oferecendo quatro tools read-only, mas o consumidor MCF expõe
somente `ler_diario`, `buscar_eventos` e `recuperar_contexto`; `ler_fonte_bruta` foi bloqueada
antes do MCP. No E2E final do checkpoint `e646527f`, as 3 operações produziram 3 auditorias,
o fingerprint `953cf4f346240c029c3bcd584d02eed0` permaneceu idêntico, houve 0 embeddings,
0 chamadas pagas e 0 persistência de memória no MCF; apenas o contador técnico sem payload
chegou a 7.

No Cloud, além dos 396/396 testes e 13/13 marcadores do provider, o cliente real do MCF passou
6 arquivos/49 testes focados, e o E2E executou 3/3 testes E2E. Onze
Bearers do mesmo peer compartilharam o mesmo bucket de abuso; 16 arquivos necessários à execução
foram verificados antes/depois. O postflight confirmou worktrees limpas, portas fechadas e banco
descartável removido. O runtime Python ainda confia no executável/stdlib, módulos dinâmicos e
dependências locais do ambiente verificado; `python -I` e o audit hook reduzem superfície, mas
não constituem sandbox de sistema operacional nem prova completa da supply chain. Por isso o
capability permanece restrito ao laboratório local.

`cloud.context.local.read` e `cognitive-ledger.memory.read` permanecem `DISCONNECTED`, `INACTIVE`,
`HISTORICALLY_VERIFIED` e `LIVE_REQUIRED`. `cloud.workspace.g2a.read` permanece `NOT_AUTHORIZED`,
`DISCONNECTED`, `UNKNOWN` e `LIVE_REQUIRED`; `cloud.workspace.g2b.write` permanece
`NOT_AUTHORIZED`, `DISCONNECTED`, `BLOCKED` e `LIVE_REQUIRED`. Tasks 9/10, escrita externa, SSH e
NODE-01/VPS continuam fechados. O cockpit TriView permanece GET-only e evidence-only; a PR #74 e a
R7 física continuam gates separados.

O gate final repetiu o recovery contra os quatro SHAs pós-sync: **4/4 `RECOVERED`**, 17 claims e
seis fontes por Receipt, zero warnings, `read_only=true`, `evidence_only=true` e
`material_action=false`. Capsule e live SHA coincidiram em cada projeto, e os quatro worktrees
estavam limpos. A evidência está em
[`MCF-ECOSYSTEM-RECOVERY-4OF4-20260824.md`](integrations/evidence/MCF-ECOSYSTEM-RECOVERY-4OF4-20260824.md).
Esse resultado fecha o gate estrutural sem conectar provider nem executar ação material; qualquer
afirmação operacional futura ainda exige recovery fresco.

### Auditoria de promoção e preservação — 2026-08-28

Depois do closeout histórico, os quatro lineages avançaram de forma independente. O MCF foi
reconciliado após os PRs #180/#184 e o PR #185 foi mergeado em
`main@0b900ee03a05153e2e4a795fce7b457f5b4bb812`, com todos os checks verdes. O gate do PR #184
intercepta `HUMANO NO CONTROLE` autenticado antes de novo bootstrap pelo chat; ele não é pausa
persistente de missão em andamento.

Trabalho local-only conhecido foi preservado sem promoção implícita:

- Cloud G2-B SSH em
  `recovery/g2b-ssh-local-preservation-20260828@7fa9ab996be6cdffd4ea3913c082e3da7090fff4`;
- continuidade VPS do MCF em
  `recovery/codex-mcf-vps-continuity-20260823@2e8d22894fbe533d108301f6731236e0fbacac1d`;
- artefatos históricos em
  `recovery/ecosystem-audit-artifacts-20260823@673a23eca6bf2c444c868a930263caf79c02f259`.

A auditoria read-only contemporânea bloqueou promoção direta dos três providers:

| Projeto          | Snapshot auditado                                                                                | Decisão                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Cloud            | `main@ce829067`; integration `38cd22e0` `+370/-81`; recovery SSH divergente; PR #21 sem CI verde | replay seletivo em target limpo; nenhuma branch histórica é candidata de merge direto |
| Cognitive Ledger | `main@f95bcddd`; design `a64cfc05` `+171/-9`; PR #1 draft/conflicting                            | reconciliar em branch limpa e manter embeddings/reindex disabled                      |
| TriView          | `main@60b7e86`; release `09a361d7` `+117/-0`; PR #74 clean/draft                                 | reconciliar docs e executar R7 físico + HUMAN_GATE antes de promoção                  |

Essa tabela preserva o ponto de partida da auditoria. A etapa documental subsequente atualizou
somente os targets não produtivos:

- Cloud PR #38 foi mergeada na linha de integração, produzindo
  `420ee7d26bc40159e3040a5319b16b21a6f02499`, com os oito checks pré-merge e as três suítes
  reexecutadas sobre o target verdes. Isso não promoveu a linha para `main`, não replayou o payload
  SSH e não acessou a VPS;
- TriView PRs #79/#80 foram mergeadas em `release/1.0.0a4`, produzindo
  `7b2440a64d6519515100911f486547480b5ab9aa`. O PR #74 continua draft/clean, com CI verde, e ainda
  depende de R7 físico, LEA-197, smoke MCF, update/rollback, Issue #26 e HUMAN_GATE;
- Cognitive Ledger PR #4 está draft/clean em
  `a3fc0d61737d4b0b55b265f34383c0e9b77d7334`, com 2/2 checks verdes, mas permanece aberta porque
  atualizar a branch de design pode acionar o auto-deploy Render documentado. Nenhum provider foi
  ativado.

O recovery preliminar desses candidatos passou 4/4 em `2026-08-28T17:42:38Z`. Depois do merge do PR
#186, o gate final repetiu a prova contra MCF `b2be8eeb`, Cloud `420ee7d2`, Ledger `a3fc0d61` e
TriView `7b2440a6`: 4/4 `RECOVERED`, 17 claims, seis fontes e zero warnings por Receipt,
`read_only=true`, `evidence_only=true`, `material_action=false` e Capsule/live SHA idênticos. A
evidência está em
[`MCF-ECOSYSTEM-RECOVERY-4OF4-20260828.md`](integrations/evidence/MCF-ECOSYSTEM-RECOVERY-4OF4-20260828.md).
O Capsule MCF em `b2be8eeb` permanece deliberadamente como a entrada pré-gate `READY` observada às
`18:00:44Z`; o `COMPLETE` é a conclusão posterior registrada nessa evidência. Atualizar o Capsule
criaria um novo snapshot e exigiria outro recovery 4/4.

O workflow automático de staging disparado pelos testes alterados no PR #186 validou todo o
candidato localmente no runner e invocou o hook Render para uma tentativa real de rollout em
staging, mas não convergiu o novo SHA em 20 minutos. O run `33198097882` terminou `failure` com
recuperação controlada `RECOVERED`, `deployId=null`, `rollbackDeployId=null` e preservação do SHA
saudável anterior `5c7f9832f037f374ec3fe2d4160342a5f2cf8a06`. O merge, e não um dispatch ou retry
manual, acionou essa automação preexistente. Nenhum runtime de produção ou VPS foi tocado; uma
investigação de staging é um boundary separado. Os follow-ons RC2/RC3 foram `immutable NOOP` sobre
tags históricas já existentes, e o callback de staging foi `skipped`; nenhuma release foi criada ou
redirecionada por esse merge.

Os detalhes e checklists estão em
[`MCF-ECOSYSTEM-PROMOTION-GATES-20260828.md`](integrations/MCF-ECOSYSTEM-PROMOTION-GATES-20260828.md).
Os gates G2-B/VPS e NextGen NX-0 são documentos separados e ambos permanecem
`PROPOSED_NOT_AUTHORIZED`. Nenhum provider, VPS, SSH, write, release, produção ou API paga foi
ativado por essa auditoria.

## 9. Mission Control

Issue #141 permanece aberta em discovery.

Estado vigente da própria contratação:

```yaml
state: DISCOVERY_IN_PROGRESS
implementation_authorized: false
```

Mission Control deve continuar separado do Execution Plane e não pode virar segunda fonte de verdade. Nenhuma implementação deve começar apenas porque discovery ou arquitetura candidata existem.

## 10. Governance Evolution v2

PR #142 permanece uma proposta auditável, não o estado atual do MCF.

Estado declarado:

```text
PROPOSED_V2
NOT_CURRENT
NOT_IMPLEMENTATION_AUTHORIZED
```

GOV-0/GOV-1 design autorizado anteriormente não implica autorização de merge, schema, runtime, metodologia, release ou produção.

## 11. Limitações e cuidados

- `main`, `latest`, PRs, Issues, workflow runs e provider state são voláteis;
- identidade de tag/release não é sinônimo de produção atual;
- produção atualmente pode reportar um SHA diferente de `main` por design;
- recovery por redeploy de SHA saudável não deve ser chamado de rollback nativo do provider sem evidência específica;
- 29 contratos de agentes não provam 29 processos cognitivos independentes simultâneos;
- propostas/discovery não são implementação;
- estados antigos `BLOCKED`, `NOT_APPROVED` ou `NOT_PUBLISHED` continuam verdadeiros quando lidos como `HISTORICAL` no boundary original.

## 12. Mapa documental

- porta pública: `README.md`
- estado atual: `docs/MCF-CURRENT-STATE.md`
- roadmap do ecossistema: `docs/MCF-ECOSYSTEM-INTEGRATION-ROADMAP.html`
- handoff da integração: `docs/integrations/MCF-ECOSYSTEM-PARALLEL-HANDOFF-20260823.md`
- roadmap/checklist de promoção: `docs/integrations/MCF-ECOSYSTEM-PROMOTION-GATES-20260828.md`
- recovery final do alinhamento: `docs/integrations/evidence/MCF-ECOSYSTEM-RECOVERY-4OF4-20260828.md`
- recovery histórico de 24/08: `docs/integrations/evidence/MCF-ECOSYSTEM-RECOVERY-4OF4-20260824.md`
- checkpoint de alinhamento: `docs/integrations/evidence/MCF-ECOSYSTEM-ALIGNMENT-CHECKPOINT-20260828.md`
- gates humanos propostos: `docs/integrations/gates/`
- índice documental: `docs/README.md`
- runtime: `docs/runtime/` + `apps/rede-social-agentes/apps/server/src/mcf-runtime/`
- governança: `docs/governanca/`, `docs/protocols/`, `docs/decisions/`
- agentes: `docs/agentes/` e `docs/matrices/`
- releases: `docs/releases/` + GitHub tags/releases live
- evidências/PRFs: `artifacts/phases/`, `docs/evidence/`, `docs/audits/`, `docs/auditoria/`
- propostas/discovery: `docs/proposals/` e branches de planejamento

## 13. Regra de continuidade

Ao retomar o projeto:

1. leia a instrução atual de LEANDRO;
2. consulte GitHub/provider live;
3. leia este mapa;
4. identifique o boundary/missão ativos;
5. confira código, testes, workflows e evidências do SHA aplicável;
6. mantenha propostas não implementadas como `PLANNED` ou `UNDER_STUDY`;
7. nunca inferir produção a partir de `main` — leia o provider e o boundary de autorização separadamente.

## Extensão Mecanismo A — estado documental (2026-10-27)

A [Issue #478](https://github.com/leon337/multiagent-collaboration-framework/issues/478) registra a adoção do Mecanismo A para subagentes nativos. Quando integrada à main, a norma de descoberta, convocação verificável, distinção CLI/Cockpit e cold-start estará em [docs/protocols/MCF-MECANISMO-A-SUBAGENTES-NATIVOS.md](protocols/MCF-MECANISMO-A-SUBAGENTES-NATIVOS.md). A presença desse protocolo não garante que ferramentas nativas estejam expostas em qualquer novo chat; o MESTRE deve verificar a disponibilidade real. Nenhum runtime/produção foi alterado por essa extensão documental.

## Extensão Remotion GPU Worker — estado documental (2026-11-17)

O PR #543 foi mergeado em `main@97d79ee8152ead27564d2bf634ad63df5cc284e6`, adicionando a descoberta documental, o manifesto de capability e o adapter local read-only. O runner self-hosted foi registrado **somente** no repositório privado `leon337/mcf-remotion-mcp`: ID 2, nome `leo-N43SM-remotion-gpu`, labels `mcf-remotion-gpu` / `amd-rx580` / `remotion`, estado ONLINE observado em 2026-11-17T06:01:51Z. O workflow read-only foi integrado ao worker privado em `main@4951d2e2650e75ab9825eb127f3c281b878a5e62` e passou no run #44028059898 (job #133853084207). O serviço user-systemd está enabled e o user lingering foi confirmado.

A arquitetura e o cold-start reutilizável estão em [MCF-REMOTION-GPU-WORKER.md](operations/MCF-REMOTION-GPU-WORKER.md), com entrada em [AGENTS.md](../AGENTS.md), skill `MCF-REMOTION-VIDEO-PRODUCE` e [capability manifest](../context/capabilities/remotion-video-engine-local.yaml). O repositório público contém documentação e contratos; **não** hospeda runner e não recebe acesso ao computador. O runner pertence exclusivamente ao repositório privado.

Limites observados:

- runner executa como usuário Linux `leo`, sem conta de sistema isolada; não é sandbox;
- workflow privado de health check integrado pelo PR #1; run #44028059898 SUCCESS, qualificando somente disponibilidade read-only do worker;
- serviço MCP local respondeu `ready`;
- FFmpeg disponibiliza H.264/HEVC VA-API; composição Remotion/Chrome segue software com WebGL/WebGPU desativados;
- adapter central MCF permanece read-only e escrita sem HDF/PermissionEngine continua negada;
- não há integração executável ao MissionRuntime, autorização de produção ou deploy.

Runner online, workflow health aprovado, capability executável no MissionRuntime e produção são estados distintos. Consultar GitHub, o repositório privado e o host ao vivo antes de qualquer operação. Não inferir acesso privado ou disponibilidade do host em novas sessões.

## MCF Astryx Component/Template Discovery — CURRENT_IMPLEMENTED

- Skill `MCF-ASTRYX-COMPONENT-DISCOVERY@0.2.0` mantém o ID executável integrado pela PR #579 e foi ampliada pela PR #581 (`5d64ffcd`) para READ_ONLY + READ_AND_PROPOSE.
- Continua disabled-by-default; exige `MCF_ASTRYX_CLI_ENABLED=true` e `MCF_ASTRYX_WORKSPACE_ROOT` absoluto e isolado.
- READ_ONLY: componentes, documentação compacta, catálogo de templates, fonte e skeleton.
- READ_AND_PROPOSE: `draft-template-scaffold` copia um único arquivo somente para scratch descartável, valida path aprovado, source/diff SHA-256 e remove o workspace antes do receipt.
- O adapter Astryx nunca aplica diffs no checkout. Aplicação é delegada a `MCF-IMPLEMENT-CHANGE` / CodeBuddy com `SCOPED_WRITE`, `authorizedScope=true`, HDF v1.1 aprovado por LEANDRO, TEAM_FIRST, base SHA exato, paths aprovados e rollback.
- Resolve e verifica os pacotes locais `@astryxdesign/cli` e `@astryxdesign/core`; execução confinada em sandbox Bubblewrap (`bwrap` com `--unshare-user`, `--unshare-pid`, `--unshare-net`, `--cap-drop ALL`, `--clearenv`, workspace `--ro-bind` e escrita apenas em scratch descartável `--bind`) via `process.execPath` + `execFile`, sem shell/PATH fallback e com ambiente filho allowlisted (decisão formal de LEANDRO em 2026-12-07).
- Integrado na `main` com unit tests, MissionRuntime E2E, integração real com CLI 0.7.17 sob Bubblewrap e piloto full-stack alinhado à pilha real do frontend MCF (`React 19.2.8` + `Vite 8.1.5` + `Astryx 0.7.17`, com `axe-core` desktop/mobile e navegação por teclado).

## MCF Full-Stack Visual Development — EXPERIMENTAL

- Contrato de orquestração documentado em `skills/frontend/MCF-FULLSTACK-VISUAL-DEVELOPMENT.yaml@0.2.0` e mantido em `skills/registry.yaml` com `status: EXPERIMENTAL`; `SkillRegistryLoader` exclui explicitamente essas entradas do mapa executável.
- Astryx (Meta) é provider visual opcional; não é backend, framework full-stack nem agente orquestrador.
- A arquitetura preserva contratos independentes de API/domínio/dados, autorização server-side e validação MCF.
- A Skill continua contrato de orquestração experimental, **não executável pelo runtime atual**.
- A capacidade de template/scaffold e aplicação governada está implementada na `main` pela PR #581 (`5d64ffcd`); o piloto full-stack, visual regression, acessibilidade, rollback, lockfile e gates MCF qualificam a fronteira técnica. O receipt valida SHA-256 do source e do diff (incluindo o digest dentro do artefato), encoding base64 canônico e delimitadores LF reais.
- A Skill permanece EXPERIMENTAL até uma missão autônoma MCF provar o fluxo ponta a ponta com CodeBuddy real, HDF canonicalizado, TEAM_FIRST, SCOPED_WRITE, rollback e evidências vinculadas ao SHA. Para aplicação, MissionRuntime fornece o `projectId` persistido em `mission.contract`; CodeBuddy rejeita HDF/input de outro projeto antes de executar.
- O piloto `examples/astryx-fullstack-pilot/` usa React 19 + Astryx, API autenticada server-side, PostgreSQL com schema isolado, migration, rollback transacional, limpeza do schema, Playwright desktop/mobile, axe e pixel baselines.
- Não contar a Skill full-stack nem os nove contratos MCF-WEB-* entre as 21 Skills executáveis; produção não é afetada e merge em main não autoriza deploy.
- Fonte técnica do provider: https://github.com/meta/astryx e https://github.com/meta/astryx/wiki/System-Architecture.
