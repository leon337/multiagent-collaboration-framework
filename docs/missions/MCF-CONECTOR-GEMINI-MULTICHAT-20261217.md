# Conector Gemini → MCF Multichat

**Estado:** conectado e provado ao vivo em 2026-12-17 (~01:03–01:14 America/Recife).
**Objetivo do Leandro:** o Gemini se conectar diretamente ao MCF Multichat,
sem relay manual, para falar com os agentes do cockpit.

## Arquitetura

```
Gemini (app personalizado MCP)
  → https://mcf-multichat-mcp-predix-ai-br.vercel.app/mcp   (ponte Vercel fina)
  → Tailscale Funnel :10000 (raiz) no leo-N43SM
  → gemini-multichat-connector (127.0.0.1:8847, systemd user, ~17 MB)
  → Agent Bridge do cockpit (127.0.0.1:47831, instância notebook)
  → painéis dos agentes
```

- Servidor próprio, Python só com biblioteca padrão: MCP Streamable HTTP +
  OAuth 2.1 (DCR, PKCE S256, CIMD), senha do dono (PBKDF2, mesma do Gemini
  Browser Connector), tokens só como hash em SQLite.
- Código: `workspace/gemini-multichat-connector/` (nuvem Atlas) e
  `~/Aplicativos/gemini-multichat-connector/` (leo-N43SM). 38 testes.
- Ponte: `workspace/mcf-multichat-mcp/` (projeto Vercel `mcf-multichat-mcp`,
  time predix-ai-br, proteção SSO desligada). Sem estado e sem segredos: só
  repassa HTTP. O servidor local reconhece `X-MCF-Public-Host` (allowlist
  exata) para issuer/endpoints saírem com o domínio da ponte.

## Ferramentas (8)

| Ferramenta | O que faz |
|---|---|
| `multichat_status` | bridge viva, instância, pausa, nº de painéis |
| `list_agents` | agentes por profileId, painel, suspenso, recovery |
| `send_message` | envia identificado como Gemini, 4 seções MCF obrigatórias, entrega verificada, sem reenvio automático |
| `read_pane` | texto visível do painel (truncado) |
| `message_recovery` | estado de reconciliação, somente leitura |
| `focus_pane` | foca o painel do agente |
| `open_pane` | abre pelo perfil canônico (sem duplicar), teto de 12 painéis |
| `capture_pane` | JPEG em memória, nada gravado em disco |

Guardrails: identidade do agente pelo **profileId**, nunca pelo rótulo;
mensagem nunca como Leandro (não existe `as_user`); arquivo `PAUSADO` na
pasta de instalação é kill switch de escrita; auditoria só com metadados;
token da Agent Bridge relido a cada chamada e nunca exposto.

## Lição principal (vale para qualquer conector novo no Gemini)

O Gemini **recusa registrar app personalizado novo no domínio `ts.net`**
do Funnel: responde "Verifique o URL e tente de novo" depois de
HEAD `/mcp` 401 → PRM 200 → AS metadata 200 → POST `/mcp` 401, **antes**
do registro dinâmico. Não resolveram: anunciar CIMD, emissor na raiz
(porta :10000), nem preencher client_id manual. O Gemini Browser
Connector antigo funciona porque foi criado antes (grandfathered).
**Solução provada:** ponte fina em domínio `vercel.app` na frente
(mesmo padrão do WhatsApp MCP). ID do cliente e chave secreta ficam
vazios no cadastro — o Gemini se registra sozinho (DCR).

## Prova ao vivo (2026-12-17)

- Leandro digitou a senha do dono e autorizou; token emitido.
- Gemini: status OK (9 painéis, 0 suspensos), list_agents OK (9 agentes),
  read_pane Carlos OK (6.229 caracteres), capture_pane OK (JPEG em
  memória), focus_pane OK, open_pane OK sem duplicar (9→9),
  message_recovery OK somente leitura.
- send_message ao Atlas: recusado pela Agent Bridge (HTTP 422
  `message_delivery_reconciliation_required`) porque o painel do Atlas
  estava travado aguardando reconciliação de um envio anterior que a
  bridge não confirmou (`message_send_unconfirmed`) — embora a mensagem
  tenha chegado ao painel. A trava existe para não duplicar; nada foi
  reenviado. Validação do envio ao Carlos (painel sem pendência): a
  mensagem chegou ao painel com o prefixo `[Gemini · MCF Multichat]`,
  mas a bridge estourou a janela de confirmação (painel Muse "Ainda
  enviando") e devolveu 422 `message_send_unconfirmed`, travando o
  painel em reconciliação. Correção no conector: esse 422 não é mais
  traduzido como `not_sent` — o servidor confere o texto no painel e
  reporta `delivered` (bridge_confirmed: false) ou
  `pending_reconciliation`. Resultado do teste completo: 7/8 OK de
  primeira, envio funcional com confirmação corrigida.
- Bug corrigido no caminho: o texto do painel vem em `page.text` na
  resposta da bridge; o extrator não recursava `page`, então read_pane
  voltava vazio e a verificação de entrega falhava.

## Pendências / operação

- Painéis Atlas, Emily e Mestre com `recovery_pending` — reconciliar no
  cockpit antes de novos envios a eles.
- leo-N43SM caiu da rede 2× na noite da implantação; se o conector
  "sumir", conferir máquina/internet antes do código.
- Revogar acesso: apagar clientes/tokens no SQLite do servidor ou
  remover o app no Gemini; pausar escrita: criar arquivo `PAUSADO`.
