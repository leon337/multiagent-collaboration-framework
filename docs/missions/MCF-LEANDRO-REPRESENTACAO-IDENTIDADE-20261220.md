# Snapshot — Identidade verificável da representação digital do Leandro

- **Missão:** MCF #668 — https://github.com/leon337/multiagent-collaboration-framework/issues/668
- **Origem:** ordem direta de Leandro por voz, 2026-12-20 23:36 America/Recife.
- **Responsável:** Atlas (autor); revisão independente: Emily (solicitada, ver issue).
- **Repo do código:** `leon337/mcf-dual-browser-cockpit` (leo-N43SM), base `9e28291`, worktree isolado.
- **Estado:** onboarding registrado; implementação em andamento.

## Contrato (resumo; íntegra na issue #668)
Objetivo: manifesto carregado pelo código, digest ao vivo fail-closed do contrato
`docs/agentes/LEANDRO.md`, `sourceRepository` declarado e justificado, binding de
painel honesto (profileId real ou pendência declarada). Fora de escopo: restart,
enforce, merge, criar painel/conta, enviar em nome do Leandro.

Aceite: issue+snapshot antes do código; manifesto com fonte e `liveDigestRequired: true`;
teste de carga do manifesto; teste digest confere / adulterado falha fechado; regressão
da suíte de identidade verde com números; binding vinculado ou pendência declarada;
commits locais por etapa; revisão independente com evidência ou impossibilidade registrada.

Rollback: base `9e28291`; descartar worktree/branch isolado ou reverter o commit da
missão; nenhum estado vivo depende dele. Acionamento: regressão vermelha, digest
divergente ou ordem de Leandro. Gates: R1 branch+revisor; merge/restart/enforce = R2 Leandro.

## Evidência inicial (2026-12-20 23:20–23:37, atlas-bridge no leo-N43SM)
- `agents/leandro.json` sha256 `a80d154222ef52bd53a59ab4dd86ad9fdcc4b5f7dc03eda184dd5d9ee5d9f289`
- `docs/agentes/LEANDRO.md` sha256 `2c70c0dadbe4c80581d86d201c89f536508525e448b8f99f050661f25acd6d63`
- Commit local `9e28291` (branch `fix/reconciliacao-turno-posterior-639`, ahead 1, sem push)
- Painéis reais (`mcf-msg list`): 6 ativos, nenhum da representação digital.
- Oráculo Kaggle: não consultado nesta rodada (sem CLI/credencial Kaggle na VM do Atlas).

## Registro de conclusões
- 2026-12-20 23:37 — onboarding: issue #668 criada como atlas-mcf[bot]; este snapshot registrado.
