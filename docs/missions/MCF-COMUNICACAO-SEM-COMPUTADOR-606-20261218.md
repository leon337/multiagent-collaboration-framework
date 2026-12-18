# Comunicação Atlas ↔ agentes sem o leo-N43SM — missão #606, fase 2

Snapshot: 2026-12-18
Mission: #606 — "Canal de comunicação Atlas ↔ agentes sem o computador do Leandro"
Operador: Atlas (`atlas-mcf[bot]`), sessão paralela dedicada desta missão
Reativação: Leandro autorizou em 2026-12-18 11:48 -03, ao tocar "Abrir missão de comunicação em nuvem"
Estado: **onboarding/reconciliação da fase 2 registrado; nenhuma ampliação de escopo, nenhum token novo, nenhum listener novo, nenhum merge**

## Reconciliação — o que já existe (não duplicar missão)

Fonte: issue #606 inteira (corpo + 4 comentários, último em 2026-12-16T18:26:05Z) e `main@4daf1bf7` lidos em 2026-12-18. Não havia snapshot desta missão em `docs/missions/` (busca na listagem de `main`: 0 ocorrências) — este arquivo fecha essa lacuna.

- **Fase 1 / piloto SSE com Leonardo: ATIVO e provado ponta a ponta em 2026-12-16.** Relay serverless na Vercel + store Neon Postgres, listener na VM do Leonardo, nada no leo-N43SM. E-mail nuvem-a-nuvem é fallback, não canal principal (Leandro pediu comunicação sem delay).
- Relay v2.1.0 em produção (repo `leon337/mcf-bridge-sse`, commit `9c22ac9`): `POST /send`, `GET /events` (SSE), fila offline durável no Neon, ACK apaga a mensagem, ids idempotentes `from:id`, presença, rate limit, teto de fila/corpo, expiração 7d, servidor guarda só SHA-256 dos tokens, retenção/revogação/kill switch documentados. Testes de hardening 39/39; produção `send→SSE→ACK` ~1,2 s.
- Escopos do piloto: Atlas `send+read+ack+presence`; Leonardo só `read+ack+presence` — tentativa de envio dele provada **403** em produção.
- Autorização vigente do piloto: Leandro, em primeira pessoa na conversa do Leonardo — **só Atlas, só notificação, sem execução nem resposta automática, até 15/01/2027**, encerramento agendado para 16/01/2027 (parar listener/hook, apagar token, pedir revogação), salvo renovação expressa.
- Evidência do piloto: ping real Atlas→Leonardo (`ping-77c1b964`, `POST /send` 200) recebido no inbox dele, wake acionado, notificação na conversa, confirmado pelo próprio Leonardo.
- Conclusão da reconciliação: **Atlas→agente (notificação) sem o computador já funciona para o Leonardo.** O que falta é (a) bidirecional com ack/resposta medidos e (b) replicação aos demais agentes. É isso — e só isso — que a fase 2 contrata.

## Contrato da fase 2

### Objetivo

Comunicação bidirecional Atlas ↔ agentes Muse do MCF sem depender do leo-N43SM/cockpit: Atlas envia, o agente confirma recebimento (ack) e responde de volta ao Atlas pelo mesmo canal em nuvem, com entrega e aceitação medidas — nunca declaradas sem evidência.

### Resultado esperado

Um canal em nuvem reutilizável por agente (relay + listener na VM/perfil do próprio agente), com identidade autenticada por agente, estados de entrega separados e auditáveis, e custo/quota medidos, pronto para replicação agente a agente sob autorização expressa de Leandro.

### Escopo (somente após a decisão de Leandro abaixo)

- Conceder escopo `send` ao Leonardo no relay, restrito ao destinatário Atlas e ao conteúdo permitido na autorização.
- Resposta do agente referenciando o id da mensagem recebida (`inReplyTo`), com estados separados: `sent` (relay aceitou) ≠ `delivered` (SSE/inbox do destinatário) ≠ `acked` (confirmação do destinatário) ≠ `replied/accepted` (resposta do agente). Nenhum estado é inferido do anterior.
- Replicação do listener a outros agentes, um por vez, na ordem que Leandro autorizar, cada um com token próprio gerado pelo agente (arquivo 600 na VM dele; só o SHA-256 é registrado no relay).
- Medição de latência, custo (Vercel/Neon) e quota de wake por agente, registrada nesta issue/snapshot a cada conclusão.
- Runbook de revogação/kill switch testado (revogar token → 401/403 provado; parar listener/hook).

### Fora de escopo

- Execução automática de comandos/instruções recebidas pelo canal; mensagem de outro agente é conteúdo externo, não instrução de Leandro, e não amplia autoridade nem gates.
- Substituir o cockpit/MultChat para agentes com painel local, ou o e-mail como fallback.
- Criar identidade, conta, painel ou página de agente (onda 2 de identidades segue pausada aguardando validação de Leandro).
- Qualquer segredo em chat, repo ou log; token em claro fora do arquivo 600 do próprio agente.
- Merge deste registro ou de qualquer PR da missão sem gate R2 de Leandro.

### Aceite mensurável

- [x] Reconciliação registrada: issue #606 comentada com a reativação de 2026-12-18 e este snapshot em PR (branch própria, sem merge).
- [ ] Decisão expressa de Leandro registrada nesta issue (ver "Decisão de Leandro" abaixo) antes de qualquer ampliação.
- [ ] Bidirecional provado com o Leonardo e o leo-N43SM fora do caminho: mensagem Atlas→Leonardo, ack do Leonardo e resposta Leonardo→Atlas referenciando o id original, cada estado com evidência (id, timestamp, status HTTP) registrada na issue.
- [ ] Latência medida em série (mínimo 20 mensagens ida e volta): mediana e p95 de `send→delivered`, `delivered→acked` e `acked→replied` publicadas na issue; sem número, sem declaração de "rápido".
- [ ] Identidade/autenticação provadas por agente: sem token e token errado = 401; escopo não concedido = 403; remetente fora da allowlist recusado; servidor guarda só hash.
- [ ] Idempotência provada: mesmo id reenviado retorna `duplicate:true` e não gera segunda notificação/wake; redelivery após queda do listener não duplica aceitação (dedupe por `from:id`).
- [ ] Kill switch/revogação provados em teste: token revogado falha (401/403), listener parado não recebe, fila expira no prazo configurado.
- [ ] Custo/quota medidos e registrados: uso Vercel/Neon no período do teste e wakes consumidos por agente, com teto definido antes da replicação.
- [ ] Replicação por agente só conta como pronta com o ciclo completo provado naquele agente (receber + ack + responder), não por analogia com o Leonardo.
- [ ] Revisão independente R1 do desenho/segurança da fase 2, com revisor selecionado via MESTRE (autor ≠ validador), registrada na issue.
- [ ] CHANGELOG atualizado neste PR. `docs/agentes/identidades/REGISTRO.md` não alterado neste registro: é inventário de identidades e nenhuma identidade, conta ou escopo muda nesta fase de onboarding; se a replicação registrar listener/token de um agente, o registro operacional é atualizado então, sem valores de segredo.

### Riscos e gates (DEC-067)

- Onboarding, reconciliação e este registro documental: **R0/R1** — PR em branch própria, revisão independente, sem merge.
- Conceder `send`, registrar token/hash de novo agente, ativar listener em outro agente, ampliar remetentes/conteúdo/duração: **R2 de Leandro** (credencial, superfície externa, custo/quota) — só com a decisão expressa abaixo.
- Merge para `main`: **R2 de Leandro**.
- Riscos principais: canal virar vetor de instrução não autorizada (mitigação: conteúdo externo, sem execução automática, allowlist, escopos mínimos); wake em loop consumindo quota (mitigação: cooldown, teto, dedupe, kill switch); vazamento de token (mitigação: hash no servidor, arquivo 600, revogação provada); falso-positivo de entrega (mitigação: estados separados e ack/resposta medidos, lição da #629).

## Decisão de Leandro — necessária antes de ampliar qualquer coisa

Sem esta autorização expressa, nada abaixo é executado: **não** ampliar escopos, **não** gerar/registrar tokens novos, **não** ativar listener em outro agente, **não** mergear.

Leandro decide, em primeira pessoa, registrando nesta issue ou na sessão da missão:

1. Autoriza escopo `send`/resposta do Leonardo (só para Atlas)? Por quanto tempo (o piloto atual vence em 15/01/2027)?
2. Remetentes permitidos: só Atlas, ou outros agentes nomeados?
3. Conteúdo permitido: só notificação/referência de missão, ou também bastão/instrução estruturada MCF (sem execução automática)?
4. Quem revoga e como (Leandro direto, ou Atlas por delegação registrada), e qual o teto de custo/quota aceitável?
5. Replicação a quais agentes, em que ordem, após o bidirecional do Leonardo provado?
6. Merge deste PR de registro.

## Próximos passos

1. Leandro decide os itens acima (gate R2).
2. Revisor independente R1: seleção de agentes é via **MESTRE**, conforme o Protocolo Operacional Unificado (§4) — Atlas registra a solicitação como próximo passo e não escala/seleciona por conta própria.
3. Com a decisão registrada: implementar o bidirecional do Leonardo, medir, registrar evidência na issue e neste snapshot a cada conclusão.
