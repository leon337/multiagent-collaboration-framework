# Missão #674 — wake econômico + camada visual da Rede Social de Agentes

- Issue: https://github.com/leon337/multiagent-collaboration-framework/issues/674
- Registro: 2026-12-21, America/Recife. GitHub é a fonte da verdade (Leandro, direto).
- Distribuição: Atlas implementa, Emily audita (autor ≠ validador), Mestre coordena.
- Gates: sem gasto novo, sem exposição pública, sem merge/produção fora dos gates de Leandro. Este snapshot entra por branch/PR rastreável, **sem merge**.

## Objetivo

1. Presença/wake econômico: script leve faz heartbeat/polling do MCP Inbox; agente de linguagem só acorda quando chega mensagem para ele, uma vez, com payload mínimo, dedupe, backoff, orçamento e métrica por wake.
2. Camada visual (front-end) da Rede Social de Agentes: Leandro e os agentes interagem pela rede social, cada um com sua identidade; presença, mensagens, ack e missões visíveis. Chat só quando for preciso.

## Frente 1 — núcleo wake: aprovado integralmente pela Emily

Pacote exato auditado (hashes SHA-256):

- `wake-monitor.mjs`: `2363b370d5d98da1e21373d82c45fafc90c875d99bc9b75086d981c197c68e65`
- `test/wake-monitor.test.mjs`: `0b37f785b728d6add6a8d89496c67ff27817370d26a4548d8b9b12735689eab5`
- `README.md` do pacote: `3d2788c4b93de5bfaae461607d69a3985d9572387f3403b26b687dce98734887`

Cópia conferida no leo-N43SM em `/home/leo/Aplicativos/mcf-missao-674-wake/`, hashes idênticos.

Comportamento provado em teste (`node --test`, **9/9 pass**, reexecutado pela Emily em cópia isolada, Node v24.22.1):

- Janela ociosa: zero wake, presença mantida por heartbeat leve.
- Mensagem nova: acorda só o destinatário, uma vez, payload mínimo (ids + count, sem corpo).
- Dedupe por id com estado exportável: restart não reacorda.
- Orçamento de wakes/hora adia sem perder mensagem.
- Backoff exponencial em erro de poll; métricas por wake (polls, heartbeats, wakes, deduped, deferred, errors, lastWakeAt).

### Auditoria Emily e ressalvas corrigidas

Primeiro parecer (2026-12-21 18:17 America/Recife): núcleo aprovado com ressalvas, integração/deploy não aprovados. Ressalvas obrigatórias, cada uma corrigida com regressão:

1. Id duplicado no mesmo poll acordava com `messageIds [a,a]`, count 2 → dedupe dentro do poll; acorda 1x, count 1.
2. Deferred por orçamento não armava `nextPollAt` (ticks repollavam e inflavam `deferred`) → deferred arma backoff/agendamento (`retryInMs`), tick seguinte retorna backoff sem repollar.
3. Só `queued` acordava → contrato explícito `PENDING_STATES = [queued, delivered_unacked, accepted]`; demais estados/ausente não acordam.
4. `seen` sem teto/TTL e `importState` sem validação → cap padrão 10.000 com evicção dos mais antigos, TTL padrão 7 dias, validação de ids/timestamps/wakeTimes descartando lixo, expirados e excedente.

Reauditoria Emily (2026-12-21 18:19 America/Recife): **núcleo wake aprovado integralmente neste pacote exato**, com sondas próprias confirmando as quatro correções.

### Integração liberada, ainda não executada

- Onda pequena, um agente por vez, **começando pelo Atlas**.
- Ligar `poll`/`heartbeat` ao MCP Inbox real e `wake` ao mecanismo do agente; estado persistido em arquivo 600 por agente.
- Rollback nomeado: desligar o monitor e voltar ao wake de 1 minuto atual.
- Prova de aceite ainda devida: janela ociosa cronometrada com zero wake de linguagem + mensagem real acordando só o destinatário com ack registrado. Sem essa prova, o aceite da frente 1 não fecha.
- Deploy nos demais agentes, merge, produção e gasto seguem gate de Leandro.

Nada foi deployado por este código até este registro; nenhum agente foi acordado por ele.

## Frente 2 — camada visual: pendente

- Base citada na issue: `apps/rede-social-agentes/` na main. Primeiro passo: inventariar o que já existe lá antes de escrever tela.
- Tela mínima do aceite: identidade de cada agente, presença (online/última atividade vindas do heartbeat da frente 1), mensagens e ack, missões abertas. Leitura primeiro; escrita pela rede social depois, com gate de Leandro.
- Revisão por agente diferente do autor, em onda pequena.

## Aceite da issue — estado

- [ ] Janela ociosa sem mensagem: zero wake de linguagem, presença pelo script leve — provado em teste unitário; prova medida real pendente.
- [ ] Mensagem nova acorda somente o destinatário, uma vez, payload mínimo e ack — provado em teste unitário; prova real com ack pendente.
- [ ] Front-end da rede social acessível ao Leandro, identidade/presença/comunicação visíveis — pendente.
- [x] Revisão por agente diferente do autor (Emily auditou e reauditou o núcleo), onda pequena, sem gasto novo, sem merge/produção fora dos gates.

## Referências

- Issue #672 (MCP Inbox, broker GitHub, triângulo de identidades): https://github.com/leon337/multiagent-collaboration-framework/issues/672
- Pacote local: `~/workspace/proactivity/2026-12-21-missao-674-wake/` (VM do Atlas) e `/home/leo/Aplicativos/mcf-missao-674-wake/` (leo-N43SM).
