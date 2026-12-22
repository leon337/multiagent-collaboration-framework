# MCF missão 674 — backup agendado, réplica, RPO/RTO e restore

Fecha a ressalva não bloqueante do parecer pós-merge da Emily
(issue #674, comentário 7938634444) sem tocar no código servido da rede.

## O que roda

- **VM OCI** (`mcf-worker-micro-02-20261102`): timer systemd user
  `mcf-rede674-backup.timer`, `OnCalendar=*:0/15`, `Persistent=true`.
  Serviço oneshot roda `~/mcf-backup/backup-rede674.py`:
  backup online consistente do SQLite do MCP Inbox
  (`~/mcf-mcp-inbox/data/inbox.sqlite3`, API de backup do SQLite, seguro
  com WAL e serviço no ar) + `likes.json`, `profiles.json`,
  `sse-state.json` de `~/.local/state/mcf-rede-social/`.
  Saída em `~/backups-rede674/scheduled/rede674-<UTC>.tar.gz` (600)
  com `.sha256`, `manifest.json` dentro do tar (contagens,
  integrity_check, sha256 por arquivo), `latest.json` e symlink
  `latest.tar.gz`. Retenção na VM: últimos 96 (24h).
- **leo-N43SM** (réplica fora da VM): timer systemd user
  `mcf-rede674-replica.timer`, `OnCalendar=*:7/15`, `Persistent=true`.
  Puxa via SSH o backup mais recente ainda não replicado para
  `~/backups-rede674/replica/`, confere o sha256 contra o da VM antes
  de aceitar (divergência apaga o temporário e falha). Retenção local:
  últimos 48. O backup manual anterior (`rede674-backup.tar.gz`) não é
  tocado pela retenção.
- Nenhum arquivo do código servido (`~/mcf-rede-social/server.mjs`,
  `index.html`) é alterado; nenhum serviço da rede/inbox é reiniciado.

## RPO / RTO registrados

- **RPO (VM): ≤ 15 min** — intervalo do timer de backup.
- **RPO (réplica fora da VM): ≤ 25 min** — backup a cada 15 min +
  pull defasado 7 min (+ até 20s de jitter). Se o leo estiver desligado,
  a réplica atrasa até ele voltar (`Persistent=true` roda ao ligar);
  o backup na VM continua a cada 15 min.
- **RTO: alvo ≤ 15 min** para restaurar dados a partir de um tar da
  réplica; o restore isolado de prova (extrair + integrity_check +
  contagens) é medido em segundos e registrado na issue #674.

## Restore (procedimento)

1. Escolher o tar mais recente em `~/backups-rede674/replica/` no leo
   (ou `scheduled/` na VM) e conferir: `sha256sum -c <arquivo>.sha256`.
2. Extrair em diretório isolado e validar antes de qualquer troca:
   `PRAGMA integrity_check` = ok e contagens
   messages/events/presence iguais às do `manifest.json`.
3. Só então, com gate do Leandro: parar `mcf-mcp-inbox` e
   `mcf-rede-social`, substituir `inbox.sqlite3` (removendo `-wal`/`-shm`
   antigos) e os três JSON de estado, permissões 600, subir os serviços
   e conferir healthz/feed. Rollback: guardar os arquivos substituídos
   com timestamp antes da troca.
