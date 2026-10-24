# SDD ledger — plan: docs/superpowers/plans/2026-10-23-dsh-relay-preset.md
Ruling: execução nativa autorizada pelos comandos de LEANDRO; sem novo gate de aprovação do plano. Custo se errado: mudanças locais reversíveis precisam de rollback.
Ruling: transporte ChatGPT bloqueado não será contornado por DSH. Custo: objetivo ponta a ponta pode permanecer bloqueado, com preset e testes entregues.
Pre-flight: Task 2 consome política Task 1; Task 3 usa gateway Task 2. IDs e destinos fixos mantidos.

Task 1: complete — política RED/GREEN 13 testes. Task 2: gateway/preset/host RED/GREEN, suíte 17/17. Modelo não invocado: custo zero não comprovado pelos metadados públicos DSH. Snapshot original do patch preservado no notebook em diretório privado; instalação somente duas linhas novas, sem reiniciar processos.

Final review: P1 standing-scope hides own tools; P2 missing fsync; P2 rollback/reinstall backup conflict. All reproduced RED and fixed GREEN in one pass. Real DSH scope-chain test confirms tool visibility, inherited denial, later tool execution denial and no impact on unrelated scope. File and directory sync precede queue acknowledgement. Immutable backups and saved owned block preserve reinstall/rollback. Final suite 19 Node tests + 1 Python lifecycle PASS.
Ruling: existing inherited tools hidden using deny snapshot; later additions may appear but monotonic guard denies execution. Cost if wrong: unnecessary tool schemas may confuse model; no extra execution authority granted.
