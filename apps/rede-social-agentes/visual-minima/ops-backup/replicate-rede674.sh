#!/bin/sh
# Réplica do backup agendado MCF 674: VM OCI -> leo-N43SM (fora da VM).
# Puxa só o backup mais recente ainda não replicado, confere sha256
# contra o .sha256 da VM e mantém os últimos 48 (disco do leo apertado).
set -eu
REMOTE="mcf-oci-worker-02"
REMOTE_DIR="backups-rede674/scheduled"
LOCAL_DIR="$HOME/backups-rede674/replica"
KEEP=48
mkdir -p "$LOCAL_DIR"
chmod 700 "$HOME/backups-rede674" "$LOCAL_DIR"
latest=$(ssh -o BatchMode=yes -o ConnectTimeout=15 "$REMOTE" "cat ~/$REMOTE_DIR/latest.json")
file=$(printf '%s' "$latest" | python3 -c 'import json,sys; print(json.load(sys.stdin)["file"])')
expected=$(printf '%s' "$latest" | python3 -c 'import json,sys; print(json.load(sys.stdin)["sha256"])')
case "$file" in
  rede674-*.tar.gz) ;;
  *) echo "nome inesperado: $file" >&2; exit 1 ;;
esac
if [ -f "$LOCAL_DIR/$file" ]; then
  echo "{\"ok\":true,\"skipped\":\"already-replicated\",\"file\":\"$file\"}"
  exit 0
fi
scp -q -o BatchMode=yes -o ConnectTimeout=15 "$REMOTE:~/$REMOTE_DIR/$file" "$LOCAL_DIR/.$file.tmp"
scp -q -o BatchMode=yes -o ConnectTimeout=15 "$REMOTE:~/$REMOTE_DIR/$file.sha256" "$LOCAL_DIR/$file.sha256"
chmod 600 "$LOCAL_DIR/.$file.tmp" "$LOCAL_DIR/$file.sha256"
actual=$(sha256sum "$LOCAL_DIR/.$file.tmp" | cut -d' ' -f1)
if [ "$actual" != "$expected" ]; then
  rm -f "$LOCAL_DIR/.$file.tmp"
  echo "sha256 divergente: esperado $expected obtido $actual" >&2
  exit 1
fi
mv "$LOCAL_DIR/.$file.tmp" "$LOCAL_DIR/$file"
printf '%s\n' "$latest" > "$LOCAL_DIR/latest.json"
chmod 600 "$LOCAL_DIR/latest.json"
# Retenção local: últimos $KEEP
ls -1 "$LOCAL_DIR"/rede674-*.tar.gz 2>/dev/null | sort | head -n "-$KEEP" | while read -r old; do
  rm -f "$old" "$old.sha256"
done
echo "{\"ok\":true,\"replicated\":\"$file\",\"sha256\":\"$actual\"}"
