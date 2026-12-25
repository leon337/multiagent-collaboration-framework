# Missão #699 — Flow Lab MCF: exploração documentada do Google Flow

Data: 2026-12-25. Issue: https://github.com/leon337/multiagent-collaboration-framework/issues/699
Repo do projeto: https://github.com/leon337/flow-lab (privado na Fase 0)

## Objetivo
Construir a referência em português de exploração do Google Flow — documentada
em repositório próprio, demonstrada em vídeo com apresentador consistente,
produzida com pipeline automatizado — e transformar esse conhecimento em
capacidade permanente dos agentes MCF e, depois, em produto vendável. Ideia de
Leandro (2026-12-25): público brasileiro trava em prompts em inglês e quase
não há documentação do Flow em pt-BR.

## Escopo
- Repo `flow-lab`: `docs/ferramentas/` (1 documento por ferramenta),
  `prompts/` (EN + estrutura comentada pt-BR), `personagens/dandara/`
  (laboratório) e `personagens/apresentador/`, `roteiros/`, `estudio/`
  (pipeline local), `ferramentas/`, `episodios/`. Documento antes do vídeo.
- Estúdio local no computador de Leandro por script versionado: FFmpeg,
  faster-whisper (CPU, int8), edição programática (Remotion, apresentador em
  bolha picture-in-picture/tela dividida, efeitos de mouse a partir de log de
  eventos), captura/operação determinística via CDP.
- Vídeo principal (YouTube) + shorts (WhatsApp/Instagram/TikTok/X); nossa
  versão do Character X-Ray reaproveitando a base do Dual Browser Cockpit.
- Fora de escopo até nova decisão: a solução de continuidade de vídeo que
  Leandro já tem (ele explica depois; entra como módulo); publicação em
  canal definitivo e monetização (Fase 4, decisão dele).

## Fases
0 Base (esta) · 1 Piloto episódio Character X-Ray ponta a ponta ·
2 Inventário de todas as ferramentas · 3 Ferramenta nossa · 4 Escala/produto.

## Gates
- R0: documentação, repo novo, script/testes locais, prova na VM do Atlas.
- R1: este PR (snapshot/CHANGELOG) com revisão independente; instalação de
  pacotes no computador de Leandro (autorizada no escopo, registrada, nada
  destrutivo, nada apagado).
- R2 (Leandro): publicação de vídeo/canal, gasto relevante de créditos,
  merge em `main` fora do fluxo rastreável aprovado, ação externa irreversível.

## Aceite — Fase 0
- [x] Issue #699 com contrato completo.
- [x] Repo `leon337/flow-lab` criado; estrutura, README, documento do
      Character X-Ray (teste Dandara 2026-12-25) e CHANGELOG no commit
      `e3258ee` (push rastreável).
- [x] `estudio/instalar.sh` idempotente + teste de fumaça provados na VM do
      Atlas (FFmpeg mixa 3,0 s; Whisper `large-v3-turbo` int8 transcreve 30 s
      de voz pt-BR em 29,3 s); evidência em `estudio/PROVA-FASE0.md` do repo
      flow-lab (commit `7bae9cf`) e na issue #699.
- [x] Testes automatizados verdes (4/4, `estudio/test_estudio.py`).
- [ ] Estúdio no computador novo de Leandro: atlas-bridge fechou conexão sem
      responder (reteste 2026-12-25 ~20:25 -03) e o SSH via Tailscale alcançou
      a máquina (monitor HTTP 200) mas recusou a chave do Atlas
      (`Permission denied (publickey,password)`). Bloqueio registrado com
      condição de desbloqueio na issue; nenhuma instalação declarada sem prova.

## Rollback
Repo novo: apagar/arquivar desfaz a Fase 0. Este snapshot/CHANGELOG: revert
do PR. Estúdio: script só adiciona pacotes + venv local; remover restaura.

## Estado
Registrada 2026-12-25 por atlas-mcf[bot] sob aprovação direta de Leandro das
20:23 -03. Fase 0 entregue com um item BLOCKED (estúdio na máquina nova,
acesso recusado — causa e condição de desbloqueio na issue #699). Próximo
passo: Fase 1 (piloto), começando por roteiro e apresentador.
