# Comunicação confiável entre agentes no MCF MultiChat — MCF-COMUNICACAO-CONFIAVEL-20261217

Snapshot: 2026-12-17
Mission: #614
Operador: Atlas, por delegação de Leandro (objetivos de Leandro; execução e gates internos de Atlas; gates pessoais/irreversíveis de Leandro)
Estado: CONCLUÍDA em 2026-12-17 — aceite completo provado (matriz 7/7, usuário real Gemini, wake-before-send em painel frio); issue #614 fechada com evidência.

## Objetivo

Tornar a comunicação entre agentes do MCF confiável e auditável no MCF MultiChat: envelope com identidade certa, entrega confirmada sem falso-negativo, bastão visível e CLI como canal oficial, sem roubar foco da GUI do Leandro. Evolução nº 1 do MultChat, aprovada por Leandro em 2026-12-17. Com 29 agentes vindo, comunicação confiável é o que separa uma equipe de uma multidão.

## Evidência atual (2026-12-17)

- Envelope rotula Mestre, Leonardo, Leo e Carlos (e novos da onda 2) como "Atlas"; mapa do bridge só conhece Sofia, Emily e Atlas (#608/#609). Identidade é pelo perfil canônico isolado, nunca pelo label.
- Bridge retorna `422 message_send_unconfirmed` mesmo com entrega e resposta provadas (Carlos etapa 2 do redesign; conector Gemini). Causa raiz: confirmação por igualdade exata com a bolha do Muse (status "Ainda enviando"/markdown).
- Correção existente e não publicada: branch local do cockpit `fix/envio-sem-foco-reconciliacao`, commit `7d91657` — envio background sem palco/foco, match início+fim, janela de 100, auto-reconcile 10s×30, CLI `tools/mcf-msg.mjs` (list/send/read/recovery/status). Prova CLI: envio ao Carlos `deliveryConfirmed:true`, sem recovery, resposta lida pela CLI.
- Ordem do Leandro (2026-12-17): envio/recebimento via CLI, sem roubar foco da GUI. Aceite dele: Gemini enviar e receber sem erro — sucesso definido pelo usuário real, não pela declaração do Atlas.
- Bastão hoje invisível: sem registro consultável de detentor/revisor/aprovador; transferência só vale com objetivo/estado/artefato/evidência/receptor.

## Escopo

1. Envelope com identidade certa para todos os agentes nomeados, por perfil canônico.
2. Entrega confirmada sem falso-negativo: avaliar/publicar `7d91657` com prova; nunca `not_sent` sem conferir o painel; nunca reenvio cego.
3. Bastão visível no cockpit e/ou registro, com transferência completa.
4. CLI `tools/mcf-msg.mjs` como canal oficial de Atlas/Gemini/MESTRE, sem palco/foco.
5. Protocolo MCF Message v2 (objetivo/contexto/afirmativo/negativo); `as_user=true` só verbatim do Leandro; mensagem de agente ≠ instrução do Leandro; gates R0/R1/R2.

Fora de escopo: SSE para todos (evolução nº 2), quadro de missões (nº 3), economia LRU/idle (nº 4, #603 etapas 4–6), voz/celular (nº 5), personalidades e criação de identidades.

## Critérios de aceite

- Matriz envio+resposta entre agentes nomeados ativos sem erro e sem falso-negativo, evidência na issue #614.
- Envelope correto provado por agente; nenhum "Atlas" para outro agente.
- Usuário real: Gemini envia e recebe sem erro, sem roubar foco da GUI.
- Sem duplicação por reenvio; recovery só após conferir o painel.
- Bastão visível e transferível com objetivo/estado/artefato/evidência/receptor.
- Testes automatizados verdes (suíte completa do cockpit) e CI verde nos PRs.
- Evidência final na issue e neste snapshot; divergência = reconciliação.

## Plano (etapas pequenas e reversíveis)

1. R0 inventário: mapa de agentes/perfis, rotas reais, branch `7d91657` vs. main do cockpit.
2. R1 envelope por perfil canônico, com testes e prova por agente.
3. R1 publicar envio sem foco + CLI, com testes de confirmação/reconciliação e prova sem foco.
4. R1 bastão visível (desenho mínimo, reversível).
5. Matriz de prova entre agentes nomeados.
6. Aceite do usuário real (Gemini) — só então declarar entregue.
7. Fechamento: snapshot, CHANGELOG, issue com evidência, aprendizados.

## Riscos e dependências

Riscos: regressão de envio/suspensão (suíte completa + rollback), roubar foco (critério explícito), duplicação por reenvio (proibido), RAM do leo-N43SM (uma janela por vez, sem instância extra), identidade por label (proibido).

Dependências: #608 (bridge × painéis sem composer), #609 (acesso dos agentes pela atlas-bridge), #610 (redesign compacto, entregue), #611 (conector Gemini, usuário real do aceite), ondas de identidade (novos agentes entram no mapa ao ganhar painel).

## Gates

R0 sem gate humano; R1 revisão independente (autor ≠ único validador); R2 — merge para main, reinício do cockpit em produção, ação externa irreversível — gate do Leandro, Atlas desbloqueando gates internos por delegação. Escalação só por Protocolo §15.

## Resultado (2026-12-17)

- Envelope corrigido por perfil canônico (Atlas/Sofia/Emily/Mestre/Leo/Leonardo/Carlos/Rafael/Renato), fallback "muse.ai = Atlas" removido; cockpit PRs #39/#41, conector Gemini reiniciado, Vision Lab em branch isolada `fix/envelope-agentes-614` (vale no próximo restart coordenado, sem derrubar o Live do MESTRE).
- Bastão visível: cockpit PR #40, badge no chip, `GET /v1/baton?mission=614`, transferência incompleta recusada.
- Três bugs de envio corrigidos (suspenso, oculto, falso-negativo de confirmação): cockpit PRs #42/#43.
- Matriz rodada 2 via CLI sem foco: Sofia, Emily, Mestre, Leo, Leonardo, Carlos, Rafael — todos `deliveryConfirmed=true`, resposta `OK-614-<AGENTE>`, sem duplicado, `pending=false`.
- Usuário real: Gemini listou, enviou ao Carlos em 1 tentativa, leu `OK-614-GEMINI-CARLOS` sem erro e sem roubar foco, após Leandro permitir a ferramenta.
- Wake-before-send (relato do Leandro: chat ocioso "dormindo" precisa clique + ~3s antes de enviar): cockpit PR #44 mergeado, suíte 255/255. Restart coordenado autorizado por Leandro executou o código novo preservando 12 painéis/sessões; prova em painel frio do Carlos: clique sintético no composer, espera 2.833 ms (`cold_wake_dwell_elapsed`), `deliveryConfirmed=true`, resposta exata `OK-614-WAKE-CARLOS` uma única vez, `pending=false`.
- Aprendizado: sucesso de comunicação se define pelo consumidor real (Gemini), não pela prova do operador; painel frio exige acordar antes de preencher.
