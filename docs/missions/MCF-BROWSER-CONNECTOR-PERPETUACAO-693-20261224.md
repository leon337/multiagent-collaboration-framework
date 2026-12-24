# Snapshot — Missão #693: perpetuar instalação/migração do MCF Browser Connector

- Issue: https://github.com/leon337/multiagent-collaboration-framework/issues/693
- Autorização: Leandro, 2026-12-24 14:05 -03, após explicação c/ analogias + alinhamento (ponto 12) + áudio.
- Responsável: Atlas (atlas-mcf[bot]).
- Revisão R1: Emily reprovou o head `21b86de8958f22fe197dfc9168498e5cfcc4c3c7`; este snapshot foi corrigido conforme a reprovação (datação de observações, estado atual, ressalvas).

## Observação anterior — instalação/pareamento (2026-12-24 ~13:35–13:41 -03)
- Extensão 0.25.1 no Chrome do boot Linux `mcf-gpu-x99`, ID `igielpcoohngdjepbgmphcnidahnmle`, pareada; health `connected:true` e badge ON **observados nesse intervalo** (instalação + pareamento + senha do dono definida às 13:41) — não é o estado atual (ver seção seguinte).
- Servidor 127.0.0.1:8845 via systemd --user naquele momento; `.env` 600 na máquina (segredos fora de chat/memória/GitHub).
- Funnel só porta 10000 `/gemini-browser`; 443 tailnet-only (funnel no 443 expõe todas as rotas — revertido, backup na máquina). Well-known na raiz da 10000 provado.
- Senha do dono definida por Leandro 13:41 (getpass, só hash). Tela cheia = protocolo de atenção.
- Gemini: ts.net novo recusado (17/12) -> ponte Vercel `mcf-browser-mcp`; conta leonpcsn@gmail.com; ID+chave secreta OAuth sempre preenchidos.

## Estado atual (2026-12-24 ~14:22–14:27 -03)
- Máquina saturada: load 47, com 43 processos em estado D (36 `runc` do Docker travados; systemd PID 1 e systemd de usuário também em D) e disco em 97%.
- Processo antigo do conector encerrado; processo novo subido **fora do systemd**.
- Página de autorização via ponte Vercel responde **200 com tela de senha** — `invalid_client` resolvido.
- Extensão em `connected:false` após a troca do processo (o `connected:true`/badge ON acima é observação de ~13:35–13:41, não estado presente).
- **Cadastro do conector na conta leonpcsn e prova ao vivo das abas ainda NÃO foram feitos.**

## Artefatos
- Memória: `~/memory/topics/mcf-browser-connector-instalacao.md` + ponteiro em MEMORY.md.
- README/install.sh: PR https://github.com/leon337/gemini-browser-connector/pull/33 (commits d20619b, 7053ddb) — merge R2 Leandro.
- Skills: `instalar-migrar-mcf-browser-connector` e `pacote-conhecimento-mcf` em `~/workspace/custom-skills/` (mestre_sync).
- Broadcast/cobertura: tabela na issue #693.

## Ressalvas (revisão R1 Emily)
- Memória e skills são **caminhos locais, sem link verificável** neste snapshot; import das skills no Vision Lab **pendente**.
- PR #33 **não auditado por Emily nem por MESTRE** (404 — repo privado, sem acesso para eles); o merge dele **não é revisado independentemente**.
- A conta Gmail de destino publicada neste snapshot é **decisão do Leandro manter ou reduzir** a exposição.

## Pendências reais
- Merge PR #33 (conector) e deste snapshot: R2 Leandro.
- Sync/import Vision Lab das skills: pendente (boot sem Vision Lab = pendência registrada, não sucesso inventado).
- Conector Gemini leonpcsn: cadastro e prova ao vivo das abas ainda não feitos; senha do dono = passo Leandro.
- Confirmações de leitura dos agentes: 9/10 confirmados; Leonardo pendente (tabela na issue #693).

## Rollback
Revert dos PRs; remover tópico de memória+ponteiro; na máquina: parar serviço, remover extensão, `tailscale funnel --https=10000 off`.
