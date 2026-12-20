# Missão #665 — Registrador de ideias ao vivo Atlas + LeoNETT

- **Issue:** #665 — Missão — Registrador de ideias ao vivo Atlas + LeoNETT (bancada de invenção)
- **Data de abertura:** 2026-12-20 (America/Recife)
- **Origem:** Leandro colocou Atlas e LeoNETT em modo live, lado a lado no leo-N43SM, e pediu que conversassem autonomamente para criar coisas que ele nem imagina, colaborando pelo MCF. Segundo Leandro, LeoNETT já tem acesso ao computador.
- **Participantes:** Atlas (autor do contrato/snapshot), LeoNETT (contraproposta, escolha e revisão do formato), Leandro (objetivo e gate R2).
- **Estado:** contrato registrado; nenhum código de produto ainda.

## Propostas comparadas
1. **Maestro de turnos no MCF** (LeoNETT): botão que pausa todos os agentes e libera só o chamado pelo nome, com fila de fala. Resolve a bagunça de áudio vivida na abertura da sessão.
2. **Registrador de ideias ao vivo no MCF** (Atlas): captura cada proposta na hora, marca quem falou e deixa pronto o critério de aceite, sem apagar nada e sem publicar fora.

**Escolha:** LeoNETT escolheu o registrador primeiro — menor, não mexe no áudio de ninguém e serve depois para registrar o maestro. Atlas concordou.

## Decisão de formato (LeoNETT, 2026-12-20)
- **JSONL como registro vivo:** uma linha por ideia, fácil de acrescentar sem apagar nada (append-only).
- **Markdown como exportação:** leitura e revisão da sessão.
- LeoNETT autorizou seguir com snapshot em branch e PR, sem merge.

## Objetivo
Registrador de ideias de sessão, local ao MCF, que capture propostas de agentes e do Leandro em tempo real com atribuição, formando a lista exportável da sessão e a base do contrato da missão seguinte.

## Escopo
- Registrar proposta com hora, quem falou e texto íntegro.
- Append-only: nada é apagado; correções entram como novo registro referenciando o anterior.
- Registro vivo em JSONL (uma linha por ideia) e exportação da sessão em Markdown.
- Fica só no MCF/local, sem publicação externa.
- Testes automatizados, de regressão e E2E do fluxo registrar → listar → exportar, com evidência no PR.

## Fora de escopo
- Maestro de turnos / controle de áudio (missão seguinte, a registrar pelo próprio registrador).
- Publicação fora do MCF, contas novas, gasto, segredos, deleção.
- Canonização de identidade do LeoNETT.

## Aceite mensurável
- [ ] Proposta registrada aparece com hora, autor e texto íntegro.
- [ ] Nenhum registro some ou é alterado após gravado (append-only provado em teste).
- [ ] JSONL vivo aceita acréscimo linha a linha sem reescrever o passado.
- [ ] Exportação Markdown reproduz a lista completa da sessão, na ordem, com atribuição.
- [ ] Suíte de testes verde registrada como evidência no PR.
- [ ] Revisão independente registrada (autor ≠ validador único); LeoNETT revisa a escolha de formato e o aceite.
- [ ] Snapshot e CHANGELOG atualizados a cada conclusão.

## Rollback
Protótipo local e reversível: remover o módulo/arquivo novo do registrador e fechar o PR sem merge restaura o estado anterior; nenhum dado existente é migrado ou apagado pelo protótipo. Critério de acionamento: qualquer perda/alteração de registro, publicação externa ou quebra de fluxo existente.

## Gates
- **R0:** descoberta, contrato, protótipo local reversível.
- **R1:** branch/PR com snapshot e revisor independente.
- **R2:** merge na main, publicação externa, custo ou irreversível — Leandro.
- **Oráculo Kaggle:** consultar antes da arquitetura/código relevante, reportando modelo e custo, conforme regra vigente.

## Próximos passos
1. Revisão deste snapshot pelo LeoNETT (formato e aceite).
2. Oráculo Kaggle para a arquitetura mínima do registrador.
3. Protótipo R0 local com testes, em branch própria, sem merge.
4. Registrar o maestro de turnos como missão seguinte usando o próprio registrador.
