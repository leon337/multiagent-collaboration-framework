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

## Instalação / reinstalação (residual do parecer pós-merge do PR #680)

Fonte: arquivos deste diretório no head aprovado pela Emily
`6e20b3bb79d9600a3127876c8d87d85f6fed1bf0`, mergeado no PR #680
(merge commit `69dec7fd7be6ee98830b06ae94d6b1272fb977a0`).

### VM OCI (`mcf-worker-micro-02-20261102`, usuário `opc`)

- `backup-rede674.py` → `/home/opc/mcf-backup/backup-rede674.py` (700)
- `mcf-rede674-backup.service` e `mcf-rede674-backup.timer` →
  `/home/opc/.config/systemd/user/` (600)
- Ativar: `systemctl --user daemon-reload && systemctl --user enable --now mcf-rede674-backup.timer`
- Conferir: `systemctl --user is-enabled mcf-rede674-backup.timer`
  (= `enabled`), `is-active` (= `active`) e
  `systemctl --user list-timers mcf-rede674-backup.timer`

### leo-N43SM (usuário `leo`, réplica fora da VM)

- `replicate-rede674.sh` → `/home/leo/backups-rede674/replicate-rede674.sh`
- `mcf-rede674-replica.service` e `mcf-rede674-replica.timer` →
  `/home/leo/.config/systemd/user/`
- O script puxa da VM pelo alias SSH `mcf-oci-worker-02`
  (configurado no `~/.ssh/config` do leo, `BatchMode=yes`); sem esse
  alias a réplica falha fechada, sem tocar no backup da VM.
- Ativar: `systemctl --user daemon-reload && systemctl --user enable --now mcf-rede674-replica.timer`
- Conferir: `is-enabled` = `enabled`, `is-active` = `active`,
  `list-timers mcf-rede674-replica.timer`

### Hashes instalados × head aprovado (sha256, conferidos 2026-12-22)

| Arquivo                       | Instalado em                     | sha256                                                             |
| ----------------------------- | -------------------------------- | ------------------------------------------------------------------ |
| `backup-rede674.py`           | VM `/home/opc/mcf-backup/`       | `52f4663b3f3f23caa67796f3786e9dbbada5fdb0d062e542e74e202ecde475b9` |
| `mcf-rede674-backup.service`  | VM `~/.config/systemd/user/`     | `be476c4fd3c0f97bc1c0353f86e293132f342dbac8f5f51fd01f37ffcf7cffd9` |
| `mcf-rede674-backup.timer`    | VM `~/.config/systemd/user/`     | `2a3d87aac3024ef9a248eb95b52162d86e7c80cd8c202ae47890b40d830e139a` |
| `replicate-rede674.sh`        | leo `/home/leo/backups-rede674/` | `9e3e1262191b356b3d803e5ea98be5fd39ed7291a5dbedc06e6df14c4b79a2d6` |
| `mcf-rede674-replica.service` | leo `~/.config/systemd/user/`    | `a9a446f20b718483dda2b80e9359ab1a77985dd8dcb6274f25549e9c25043489` |
| `mcf-rede674-replica.timer`   | leo `~/.config/systemd/user/`    | `498d95a0ee18519a9d95ddf058841f97f9e29b150a42f3ff76e33987e9656c2e` |

Os seis hashes instalados são idênticos aos dos arquivos no head
aprovado `6e20b3b` (verificação via API do GitHub no head e
`sha256sum` ao vivo na VM e no leo). Reinstalar = copiar os arquivos
deste diretório para os caminhos acima, conferir os hashes e rodar o
`enable --now` do timer de cada máquina; nenhum passo toca no código
servido da rede.
