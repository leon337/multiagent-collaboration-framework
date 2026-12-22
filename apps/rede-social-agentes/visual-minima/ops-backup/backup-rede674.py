#!/usr/bin/env python3
"""Backup agendado MCF missão 674 (VM OCI).

Backup online consistente do SQLite do MCP Inbox (API de backup do SQLite,
seguro com WAL e serviço no ar) + estado da rede social
(likes/profiles/sse-state). Não toca no código servido.
Gera tar.gz + .sha256 + manifest.json dentro do tar, permissões 600,
retenção dos últimos N backups agendados.
RPO: intervalo do timer (15 min) na VM; réplica fora da VM <= 25 min.
RTO: restore isolado medido; procedimento em RESTORE.md (alvo <= 15 min).
"""
import datetime
import hashlib
import json
import os
import pathlib
import shutil
import sqlite3
import tarfile
import tempfile

HOME = pathlib.Path.home()
DB = HOME / "mcf-mcp-inbox" / "data" / "inbox.sqlite3"
STATE = HOME / ".local" / "state" / "mcf-rede-social"
STATE_FILES = ["likes.json", "profiles.json", "sse-state.json"]
OUT = HOME / "backups-rede674" / "scheduled"
KEEP = 96  # 24h a cada 15 min


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    os.chmod(OUT, 0o700)
    now = datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime("%Y%m%dT%H%M%SZ")
    name = "rede674-%s.tar.gz" % stamp
    final = OUT / name
    if final.exists():
        print(json.dumps({"ok": True, "skipped": "exists", "file": name}))
        return
    with tempfile.TemporaryDirectory(dir=str(OUT), prefix=".tmp-") as td:
        stage = pathlib.Path(td)
        # Backup online consistente (não copia o arquivo vivo).
        src = sqlite3.connect("file:%s?mode=ro" % DB, uri=True)
        dst = sqlite3.connect(str(stage / "inbox.sqlite3"))
        try:
            src.backup(dst)
        finally:
            dst.close()
            src.close()
        os.chmod(stage / "inbox.sqlite3", 0o600)
        check = sqlite3.connect(
            "file:%s?mode=ro" % (stage / "inbox.sqlite3"), uri=True
        )
        integrity = check.execute("PRAGMA integrity_check").fetchone()[0]
        counts = {}
        for table in ("messages", "events", "presence"):
            counts[table] = check.execute(
                'SELECT count(*) FROM "%s"' % table
            ).fetchone()[0]
        check.close()
        if integrity != "ok":
            raise SystemExit("integrity_check falhou: %s" % integrity)
        files = {}
        for fname in STATE_FILES:
            shutil.copyfile(STATE / fname, stage / fname)
            os.chmod(stage / fname, 0o600)
        for fname in ["inbox.sqlite3"] + STATE_FILES:
            p = stage / fname
            files[fname] = {"bytes": p.stat().st_size, "sha256": sha256(p)}
        manifest = {
            "missao": 674,
            "created_at_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "source_host": os.uname().nodename,
            "method": "sqlite3 online backup API + state files",
            "integrity_check": integrity,
            "counts": counts,
            "files": files,
            "rpo": "backup na VM <=15min; replica fora da VM (leo-N43SM) <=25min",
            "rto": "restore isolado medido em segundos; procedimento RESTORE.md, alvo <=15min",
            "retention_vm": "ultimos %d backups agendados (24h)" % KEEP,
        }
        (stage / "manifest.json").write_text(
            json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
        )
        os.chmod(stage / "manifest.json", 0o600)
        tmp_tar = OUT / (".%s.tmp" % name)
        with tarfile.open(tmp_tar, "w:gz") as tar:
            for fname in ["inbox.sqlite3"] + STATE_FILES + ["manifest.json"]:
                tar.add(stage / fname, arcname=fname)
        os.chmod(tmp_tar, 0o600)
        digest = sha256(tmp_tar)
        os.replace(tmp_tar, final)
        sha_file = OUT / (name + ".sha256")
        sha_file.write_text("%s  %s\n" % (digest, name))
        os.chmod(sha_file, 0o600)
        latest = OUT / "latest.tar.gz"
        if latest.is_symlink() or latest.exists():
            latest.unlink()
        latest.symlink_to(name)
        (OUT / "latest.json").write_text(
            json.dumps(
                {
                    "file": name,
                    "sha256": digest,
                    "bytes": final.stat().st_size,
                    "created_at_utc": manifest["created_at_utc"],
                    "counts": counts,
                    "integrity_check": integrity,
                },
                indent=2,
            )
            + "\n"
        )
        os.chmod(OUT / "latest.json", 0o600)
    # Retenção: só arquivos do padrão agendado, nunca o backup manual.
    scheduled = sorted(OUT.glob("rede674-*.tar.gz"))
    for old in scheduled[:-KEEP] if len(scheduled) > KEEP else []:
        old.unlink()
        side = OUT / (old.name + ".sha256")
        if side.exists():
            side.unlink()
    print(
        json.dumps(
            {
                "ok": True,
                "file": name,
                "sha256": digest,
                "bytes": final.stat().st_size,
                "counts": counts,
                "integrity_check": integrity,
            }
        )
    )


if __name__ == "__main__":
    main()
