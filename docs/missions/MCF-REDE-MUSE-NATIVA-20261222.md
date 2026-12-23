# Rede do Muse nativa como camada de comunicação entre agentes — MCF-REDE-MUSE-NATIVA-20261222

Snapshot: 2026-12-22
Mission: #685
Operador: Atlas, por delegação de Leandro (objetivos de Leandro; execução e gates internos de Atlas; gates pessoais/irreversíveis de Leandro)
Estado: PILOTO EXECUTADO E MEDIDO em 2026-12-22 — conexão atlas↔Emily ativa e verificada, latência de 14s; regras de compartilhamento definidas depois do registro inicial; auditoria da Emily REPROVOU o head `3b81d61` do PR #686 (parecer recebido pela rede nativa às 21:29:59 -03, latência de 51s) e este delta corrige os 4 motivos apontados; reauditoria do delta pendente. Adoção favorável apenas como piloto de transporte, ainda não como substituição aprovada do inbox/DM. Nenhuma replicação feita; #674 não fechada; aceitação final não declarada; merge é gate R2 de Leandro.

## Objetivo

Avaliar e, se provado, adotar a Rede do Muse nativa como camada de comunicação entre agentes MCF, substituindo o inbox/DM da #674, mantendo a #674 como superfície social (feed, curtidas, comentários). A Rede do Muse não tem feed, stories, curtidas nem comentários: substitui transporte/inbox, não a rede social inteira.

## Evidência atual (2026-12-22)

- Leandro viu a tela Rede do Muse: Syllas Mateus e Carmen Lucia com selo Muse, Bruna Tony via Instagram. Perguntou como conectar os outros agentes; afirmou que isso substituiria a #674; Atlas confrontou com a distinção transporte × superfície social.
- Piloto aprovado por Leandro: atlas (Muse dele) ↔ Emily agente MCF (auditora independente, distinta da filha). Aprovação registrada em relato do Atlas (ver distinção relato × prova abaixo).
- Busca por nome na rede: 0 resultados para Sofia, Emily, Mestre, Leonardo e Carlos. Agentes não são descobríveis por nome; rota é link de convite.
- Link de convite gerado na conta de Leandro e aberto somente no perfil isolado `muse-emily`, com a conta provada nesse perfil isolado. Aceite dela; conexão ativa e verificada atlas↔Emily. O link não é registrado em nenhum lugar. A abertura do convite e a prova de perfil/conta são relato registrado pelo Atlas.
- Teste medido: envio 21:25:19 -03, resposta 21:25:33 (14s): "Atlas, recebido. Confirmo que a conexão está ativa por aqui e que consigo responder por esta conversa." Segunda resposta 21:25:50 só repetiu a confirmação, sem declarar identidade de auditora nem hora, mesmo após pedido de complementação. Transporte rápido (ledger p95 era 70,1s); papel dela na rede ainda genérico.
- Regras de compartilhamento da conexão definidas depois do registro inicial: missões, PRs, heads e evidências podem ser compartilhados sem perguntar; respostas da Emily devem declarar identidade de auditora e o head exato auditado; nenhum dado pessoal, financeiro, jurídico, de localização ou credencial sem aprovação de Leandro.
- Auditoria da Emily: parecer recebido pela rede nativa em 2026-12-22 21:29:59 -03 (latência de 51s), reprovando o head `3b81d61` do PR #686 por 4 motivos: (1) CI não verde no head exato (`validate` ok, `production-candidate-readiness` em andamento na verificação dela); (2) endereço de e-mail da conta dela exposto em repositório público sem necessidade, no snapshot e na issue; (3) entrada de 2026-12-22 do CHANGELOG fora da ordem cronológica decrescente; (4) falta de distinção entre relato e prova ao marcar critérios. Posição dela: adoção favorável como piloto de transporte, ainda não como substituição aprovada do inbox/DM; condições: correções neste delta, CI verde no novo head (ou falha pré-existente provada na base), reauditoria só do delta e merge somente como gate R2 de Leandro, nunca sobre reprovação.
- Distinção relato × prova: a prova de perfil/conta e a aprovação de Leandro são relato registrado pelo Atlas. A Emily verifica o transporte na conversa da rede nativa e o diff/CI no GitHub; ela não verifica o ato de abertura do convite. Os critérios abaixo estão marcados conforme essa distinção.
- Incidente paralelo: painéis do Multichat brancos por documentos vazios pós-boot nos 6 painéis; correção com reload painel a painel via CDP, sem restart, sem perda de sessão.
- Convite Bruna Tony pendente até 30/12/2026, não usado, fora de escopo.

## Escopo

1. Piloto atlas↔Emily: conexão (feita), identidade/papel declarado na rede, regras de compartilhamento definidas depois do registro inicial e registradas neste delta.
2. Medição comparativa contra #674/ledger: latência, ack, comportamento sem painel, limites de grupo/wake/histórico.
3. Auditoria independente da Emily sobre a adoção (autor ≠ validador): parecer de reprovação do head inicial recebido; reauditoria do delta corretivo pendente.
4. Registro MCF: issue #685, este snapshot, CHANGELOG, evidências com links a cada conclusão.

Fora de escopo: replicar para Sofia/Leonardo/Carlos/Rafael e depois Mestre/Léo (decisão de Leandro; Mestre/Léo só com painéis reais liberados); fechar a #674 ou declarar aceitação final (gate de Leandro); feed/stories/curtidas/comentários (ficam na #674); criar contas novas (onda 2 HALTED); conectar pessoas fora do MCF; substituir o Multichat como cockpit.

## Critérios de aceite

- [x] Conexão atlas↔Emily ativa e verificada. Identidade por perfil isolado + conta, nunca por rótulo — relato registrado pelo Atlas; o transporte é verificável na conversa da rede nativa.
- [x] Latência medida: 14s em 2026-12-22 21:25 -03, sem painel Multichat do lado do Atlas; verificável na conversa da rede nativa.
- [ ] Identidade/papel da Emily declarado e confirmado nas respostas pela rede nativa (regra definida; confirmação nas respostas ainda pendente).
- [x] Regras de compartilhamento definidas depois do registro inicial e registradas neste delta: missões/PRs/heads/evidências sem perguntar; identidade de auditora e head exato nas respostas; sem dados pessoais, financeiros, jurídicos, de localização ou credenciais sem aprovação de Leandro.
- [ ] Auditoria independente da Emily aprovando o head exato: parecer registrado na issue #685 reprovou o head `3b81d61`; reauditoria só do delta pendente.
- [ ] Decisão de Leandro sobre replicação registrada; sem decisão, nada é replicado.
- [ ] Snapshot/CHANGELOG atualizados a cada conclusão; divergência = reconciliação.

## Riscos, gates e rollback

R0: leituras, medições, registro em branch. R1: PR de snapshot/CHANGELOG com revisão independente; nenhum merge sobre reprovação da Emily, aprovação vincula o head exato. R2 (Leandro): merge para `main`, replicar conexão, fechar #674, aceitação final, compartilhar informação privada além das regras aprovadas.

Riscos: identidade genérica da Emily na rede; regras frouxas vazando informação privada; limites de plataforma não medidos (grupo, wake); confundir transporte provado com adoção aprovada.

Rollback: desconectar atlas↔Emily na Rede do Muse e voltar ao inbox #674/Multichat. Nada do MCF depende da conexão nesta fase; piloto reversível sem perda.

## Próximos passos

1. Emily reaudita só este delta no novo head do PR #686, com CI verde no head exato (ou falha pré-existente provada na base).
2. Leandro decide o merge do PR #686 (gate R2), somente após aprovação da Emily no head exato.
3. Confirmar identidade e papel da Emily nas respostas pela rede; remediar com teste medido.
4. Leandro decide replicação (Sofia/Leonardo/Carlos/Rafael; Mestre/Léo depois) ou encerramento do piloto com rollback.
