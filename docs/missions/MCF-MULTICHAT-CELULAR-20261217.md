# Missão MCF #619 — MCF Multichat no celular

Issue: leon337/multiagent-collaboration-framework#619
Pedido: Leandro, por voz, 2026-12-17 — ver os agentes e conversar com eles pelo celular; layout próprio, sem espelhamento de tela.

## Contrato
- Escopo: PWA leve só via Tailscale (tailnet), lista de agentes por profileId com status, ler conversa, enviar mensagem identificada como Leandro pelo celular, rota Agent Bridge existente sem roubar foco.
- Fora de escopo: espelhamento, layout desktop, segunda instância do Multichat, exposição pública/Funnel.
- Aceite: abrir no celular, ver agentes, ler, enviar e ver resposta com prova real; testes verdes; PR mergeado.

## Entrega (2026-12-17)
- Serviço leve tools/mcf-mobile.mjs no repo mcf-dual-browser-cockpit (Node puro, loopback 127.0.0.1:8931, systemd user mcf-multichat-mobile, MemoryMax 128M). Atlas Live não foi estendido: checkout com alterações não commitadas e serviço pesado de voz; caminho novo mínimo preserva RAM/disco.
- Exposição: Tailscale Serve tailnet-only https://mcf-leo-n43sm.tail582305.ts.net:8521/ — auth por identidade Tailscale (allowlist predixaibr@gmail.com), sem segredo no código/chat.
- PR leon337/mcf-dual-browser-cockpit#45 mergeado (61cf4fa), commit b29ef60 autor atlas-mcf[bot], suíte 258/258, CI verde.
- Prova real: lista real de agentes pela API; 401 sem identidade; envio ao Carlos (pane-dc7a08be98, carlos-mcf) pela API do celular com deliveryConfirmed=true e mensagem visível na conversa.
- Pendente: leitura da resposta do Carlos e abertura pelo Leandro no celular — o cockpit caiu durante a prova (não reiniciado sem coordenação); com o cockpit de volta, a PWA lista/lê/envia sem nova instalação.
