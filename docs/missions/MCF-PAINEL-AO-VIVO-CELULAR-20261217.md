# Missão #623 — Modo painel ao vivo do MCF Multichat no celular

**Estado em 2026-12-17 (noite):** implementado, mergeado, deployado e provado no computador; aguardando o teste do Leandro no celular para fechar o aceite.

## Objetivo
Tocar num agente no celular e abrir o painel real dele, já autenticado, como no computador — sem várias contas Muse no aparelho, sem logar de novo, sem copiar sessão. Complementar ao modo Conversar da #619.

## Entregas
- Cockpit PR #46 (merge `ac9e43d`): modo Painel ao vivo na PWA (um painel por vez, fps adaptativo), bridge acorda painel suspenso/oculto em segundo plano para captura/input, rota `POST /v1/panes/suspend`, anti-CSRF, retry só idempotente, correções da revisão independente R1 (que bloqueou a primeira versão).
- Cockpit PR #47 (merge `18bdf62`): fallback CDP `Page.captureScreenshot` — `capturePage` falha em painel atrás do palco (provado no deploy: frame 500).
- Suíte 262/262 local e CI verde nos dois PRs. Commits `atlas-mcf[bot]`.

## Prova real (2026-12-17 ~20:31 -03, leo-N43SM)
- Painel do Mestre suspenso: frame acordou o painel (primeiro frame 503 transitório durante a carga, seguintes JPEG ~35 KB) e `suspend` devolveu a suspenso.
- Painel da Emily ao vivo: frame JPEG do painel real autenticado; clique no composer + texto + Enter pelo caminho de input do celular enviaram a mensagem de prova e ela respondeu `OK-623-AO-VIVO`, lido de volta na conversa.
- Cockpit reiniciado duas vezes de forma coordenada; painéis/sessões restaurados, instância única.

## Acesso
Mesma PWA da #619: https://mcf-leo-n43sm.tail582305.ts.net:8521/ (tailnet, identidade Tailscale). Cada agente tem **Conversar** e **Painel ao vivo**. Só funciona com o Multichat aberto no computador; a UI avisa quando fechado.

## Pendências / ressalvas
- Aceite final: Leandro abrir no celular, tocar num agente, rolar/tocar/digitar/enviar e ver a resposta.
- Painel em slot pequeno do palco gera frame pequeno (ex.: 450×359); sem zoom/pan nesta versão.
- Primeiro frame após acordar painel suspenso pode falhar uma vez (carga da página); o loop tenta de novo.
