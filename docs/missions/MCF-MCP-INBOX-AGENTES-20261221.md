# Missão MCP inbox dos agentes — snapshot 2026-12-21

Issue: #672 — https://github.com/leon337/multiagent-collaboration-framework/issues/672
Registro a pedido direto de Leandro em 2026-12-21, por atlas-mcf[bot]. Sem segredo neste documento.

## Objetivo
Inbox MCP durável por agente fora do computador do Leandro (Emily–Atlas–Mestre), sem clique/foco/ligação, wake por monitor local em cada VM.

## Estado provado (2026-12-21, America/Recife)
- Deploy OCI VM `mcf-worker-micro-02-20261102`, systemd `mcf-mcp-inbox.service`, `127.0.0.1:8787`, SQLite WAL, persistência pós-restart provada.
- Etapa 3 auditada Emily 22/22; hashes na VM: inbox `022bef60…`, server `efa401f6…`.
- Tailscale Serve tailnet-only `/mcp-inbox`; endpoint `https://mcf-9router-oci-worker.tail582305.ts.net/mcp-inbox/mcp`; 401 sem token de fora da VM.
- Triângulo autenticado: Mestre 16:09, Atlas 16:13, Emily 16:22 (tailnet, token no cofre Bearer, 5 tools, sender derivado, monitores wake 1 min).
- Acks accepted/completed pelo MCP; amostra de latência enviada, **sem fechamento** accepted≤90s/p95≤60s.
- Neon avaliado por Emily+Mestre via MCP: **não necessário agora**; SQLite basta com backup fora da VM provado + restore testado. Neon não provado, nenhuma migração.

## Falhas registradas
- GRUB recovery falhou (2 tentativas sem menu); backup FULL `pre-grub-recovery-20261221` AVAILABLE, VM intacta.
- A1 temporária: 5/5 `Out of host capacity` (+429), sem alteração/gasto.
- Atlas afirmou errado que Tailscale não estava no leo-N43SM (estava userspace, SOCKS 10555); corrigido com prova.
- `pkgs.tailscale.com` inacessível da rede do Leandro (curl 97).

## Pendências
1. Amostra accepted/p95 fechada com números.
2. Backup SQLite fora da VM + restore isolado com evidência, RPO/RTO declarados.
3. Enforce do ledger antigo segue não liberado.

## Rollback
Desligar o Serve (`tailscale serve` off no caminho `/mcp-inbox`) e/ou parar `mcf-mcp-inbox.service` na VM; SQLite e tokens permanecem na VM para retomada. Nenhuma exposição pública foi aberta.
