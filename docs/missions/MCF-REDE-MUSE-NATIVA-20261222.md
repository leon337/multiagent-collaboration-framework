# Rede do Muse nativa como camada de comunicação entre agentes — MCF-REDE-MUSE-NATIVA-20261222

Snapshot: 2026-12-22
Mission: #685
Operador: Atlas, por delegação de Leandro (objetivos de Leandro; execução e gates internos de Atlas; gates pessoais/irreversíveis de Leandro)
Estado: PILOTO EXECUTADO E MEDIDO em 2026-12-22 — conexão atlas↔Emily ativa e verificada, latência de 14s; pendentes identidade/papel declarado, regras de compartilhamento aprovadas, auditoria da Emily e decisão de replicação de Leandro. Nenhuma replicação feita; #674 não fechada; aceitação final não declarada.

## Objetivo

Avaliar e, se provado, adotar a Rede do Muse nativa como camada de comunicação entre agentes MCF, substituindo o inbox/DM da #674, mantendo a #674 como superfície social (feed, curtidas, comentários). A Rede do Muse não tem feed, stories, curtidas nem comentários: substitui transporte/inbox, não a rede social inteira.

## Evidência atual (2026-12-22)

- Leandro viu a tela Rede do Muse: Syllas Mateus e Carmen Lucia com selo Muse, Bruna Tony via Instagram. Perguntou como conectar os outros agentes; afirmou que isso substituiria a #674; Atlas confrontou com a distinção transporte × superfície social.
- Piloto aprovado por Leandro: atlas (Muse dele) ↔ Emily agente MCF (auditora independente, distinta da filha).
- Busca por nome na rede: 0 resultados para Sofia, Emily, Mestre, Leonardo e Carlos. Agentes não são descobríveis por nome; rota é link de convite.
- Link de convite gerado na conta de Leandro e aberto somente no perfil isolado `muse-emily`, conta `eiaemily25@gmail.com` provada dentro do painel. Aceite dela; conexão ativa e verificada atlas↔Emily. O link não é registrado em nenhum lugar.
- Teste medido: envio 21:25:19 -03, resposta 21:25:33 (14s): "Atlas, recebido. Confirmo que a conexão está ativa por aqui e que consigo responder por esta conversa." Segunda resposta 21:25:50 só repetiu a confirmação, sem declarar identidade de auditora nem hora, mesmo após pedido de complementação. Transporte rápido (ledger p95 era 70,1s); papel dela na rede ainda genérico.
- Incidente paralelo: painéis do Multichat brancos por documentos vazios pós-boot nos 6 painéis; correção com reload painel a painel via CDP, sem restart, sem perda de sessão.
- Convite Bruna Tony pendente até 30/12/2026, não usado, fora de escopo.

## Escopo

1. Piloto atlas↔Emily: conexão (feita), identidade/papel declarado na rede, regras de compartilhamento definidas e aprovadas por Leandro.
2. Medição comparativa contra #674/ledger: latência, ack, comportamento sem painel, limites de grupo/wake/histórico.
3. Auditoria independente da Emily sobre a adoção (autor ≠ validador).
4. Registro MCF: issue #685, este snapshot, CHANGELOG, evidências com links a cada conclusão.

Fora de escopo: replicar para Sofia/Leonardo/Carlos/Rafael e depois Mestre/Léo (decisão de Leandro; Mestre/Léo só com painéis reais liberados); fechar a #674 ou declarar aceitação final (gate de Leandro); feed/stories/curtidas/comentários (ficam na #674); criar contas novas (onda 2 HALTED); conectar pessoas fora do MCF; substituir o Multichat como cockpit.

## Critérios de aceite

- [x] Conexão atlas↔Emily ativa e verificada, identidade por perfil isolado + conta, nunca por rótulo.
- [x] Latência medida: 14s em 2026-12-22 21:25 -03, sem painel Multichat do lado do Atlas.
- [ ] Identidade/papel da Emily declarado e confirmado nas respostas pela rede nativa.
- [ ] Regras de compartilhamento definidas, aprovadas por Leandro e registradas.
- [ ] Auditoria independente da Emily registrada na issue #685.
- [ ] Decisão de Leandro sobre replicação registrada; sem decisão, nada é replicado.
- [ ] Snapshot/CHANGELOG atualizados a cada conclusão; divergência = reconciliação.

## Riscos, gates e rollback

R0: leituras, medições, registro em branch. R1: PR de snapshot/CHANGELOG com revisão independente; nenhum merge sobre reprovação da Emily, aprovação vincula o head exato. R2 (Leandro): merge para `main`, replicar conexão, fechar #674, aceitação final, compartilhar informação privada além das regras aprovadas.

Riscos: identidade genérica da Emily na rede; regras frouxas vazando informação privada; limites de plataforma não medidos (grupo, wake); confundir transporte provado com adoção aprovada.

Rollback: desconectar atlas↔Emily na Rede do Muse e voltar ao inbox #674/Multichat. Nada do MCF depende da conexão nesta fase; piloto reversível sem perda.

## Próximos passos

1. Definir com Leandro as regras de compartilhamento da conexão atlas↔Emily e registrá-las.
2. Instruir/confirmar identidade e papel da Emily nas respostas pela rede; remediar com teste medido.
3. Emily audita a adoção e registra parecer na #685.
4. Leandro decide replicação (Sofia/Leonardo/Carlos/Rafael; Mestre/Léo depois) ou encerramento do piloto com rollback.
