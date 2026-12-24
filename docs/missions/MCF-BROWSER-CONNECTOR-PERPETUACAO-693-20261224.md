# Snapshot — Missão #693: perpetuar instalação/migração do MCF Browser Connector

- Issue: https://github.com/leon337/multiagent-collaboration-framework/issues/693
- Autorização: Leandro, 2026-12-24 14:05 -03, após explicação c/ analogias + alinhamento (ponto 12) + áudio.
- Responsável: Atlas (atlas-mcf[bot]).

## Estado provado 2026-12-24
- Extensão 0.25.1 no Chrome do boot Linux `mcf-gpu-x99`, ID `igielpcoohngdjepbgmphcnidahnmle`, pareada, health `connected:true`, badge ON.
- Servidor 127.0.0.1:8845 systemd --user; `.env` 600 na máquina (segredos fora de chat/memória/GitHub).
- Funnel só porta 10000 `/gemini-browser`; 443 tailnet-only (funnel no 443 expõe todas as rotas — revertido, backup na máquina). Well-known na raiz da 10000 provado.
- Senha do dono definida por Leandro 13:41 (getpass, só hash). Tela cheia = protocolo de atenção.
- Gemini: ts.net novo recusado (17/12) -> ponte Vercel `mcf-browser-mcp`; conta leonpcsn@gmail.com; ID+chave secreta OAuth sempre preenchidos.

## Artefatos
- Memória: `~/memory/topics/mcf-browser-connector-instalacao.md` + ponteiro em MEMORY.md.
- README/install.sh: PR https://github.com/leon337/gemini-browser-connector/pull/33 (commits d20619b, 7053ddb) — merge R2 Leandro.
- Skills: `instalar-migrar-mcf-browser-connector` e `pacote-conhecimento-mcf` em `~/workspace/custom-skills/` (mestre_sync).
- Broadcast/cobertura: tabela na issue #693.

## Pendências reais
- Merge PR #33 (conector) e deste snapshot: R2 Leandro.
- Sync Vision Lab das skills: ver issue (boot sem Vision Lab = pendência registrada, não sucesso inventado).
- Conector Gemini leonpcsn: frente Atlas em paralelo; senha do dono = passo Leandro.
- Confirmações de leitura dos agentes: tabela na issue.

## Rollback
Revert dos PRs; remover tópico de memória+ponteiro; na máquina: parar serviço, remover extensão, `tailscale funnel --https=10000 off`.
