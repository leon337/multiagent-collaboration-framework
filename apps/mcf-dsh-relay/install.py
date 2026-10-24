#!/usr/bin/env python3
"""Install only this relay's two Cordis rows; no service restart or provider edit."""
from pathlib import Path
import argparse, hashlib, os, json, subprocess, tempfile, secrets
ROOT=Path(__file__).resolve().parents[2]
PROFILE=Path('/home/leo/.dsh/profiles/web/cordis.patch.yml')
STATE=Path.home()/'.local/state/mcf-dsh-relay'
BEGIN='# BEGIN MCF DSH RELAY OWNED BLOCK'
END='# END MCF DSH RELAY OWNED BLOCK'
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--rollback',action='store_true');args=parser.parse_args()
 STATE.mkdir(parents=True,exist_ok=True,mode=0o700)
 st=STATE.lstat()
 if STATE.is_symlink() or st.st_uid!=os.getuid() or st.st_mode&0o077:raise RuntimeError('PRIVATE_STATE_REQUIRED')
 if PROFILE.is_symlink() or not PROFILE.is_file():raise RuntimeError('PROFILE_INVALID')
 old=PROFILE.read_bytes()
 host=(ROOT/'apps/mcf-dsh-relay/host.mjs').as_uri()+'?revision='+hashlib.sha256((ROOT/'apps/mcf-dsh-relay/host.mjs').read_bytes()).hexdigest()[:16];preset=(ROOT/'apps/mcf-dsh-relay/preset.mjs').as_uri()+'?revision='+hashlib.sha256((ROOT/'apps/mcf-dsh-relay/preset.mjs').read_bytes()).hexdigest()[:16]
 block=('\n'+BEGIN+'\n- insert:\n    - id: mcf-relay-host-v1\n      name: '+json.dumps(host)+'\n      config: {}\n    - id: preset-mcf-relay-v1\n      name: "@deepseek-ai/dsh-agent-preset"\n      config:\n        id: mcf-relay\n        name: "MCF Relay — transporte restrito"\n        description: "Relay sem shell, navegador ou autoridade de aceite; conector CHAT ainda indisponível"\n        order: 30\n        plugins:\n          - id: mcf-relay-policy-v1\n            name: '+json.dumps(preset)+'\n'+END+'\n').encode()
 if args.rollback:
  saved=STATE/'owned-block.txt'
  if saved.exists():
   st=saved.lstat()
   if saved.is_symlink() or st.st_uid!=os.getuid() or st.st_mode&0o077:raise RuntimeError('PRIVATE_BLOCK_REQUIRED')
   block=saved.read_bytes()
  if old.count(block)!=1:raise RuntimeError('OWNED_BLOCK_MISMATCH')
  new=old.replace(block,b'',1)
 else:
  if BEGIN.encode() in old:raise RuntimeError('ALREADY_INSTALLED')
  if b'id: mcf-relay\n' in old:raise RuntimeError('PRESET_ALREADY_EXISTS')
  backup=STATE/('profile-before-install-'+secrets.token_hex(8)+'.yml')
  with backup.open('xb') as f:os.chmod(backup,0o600);f.write(old)
  owned=STATE/'owned-block.txt'
  with owned.open('wb') as f:os.chmod(owned,0o600);f.write(block)
  new=old+block
 if PROFILE.read_bytes()!=old:raise RuntimeError('PROFILE_CHANGED')
 fd,tmp=tempfile.mkstemp(prefix='.relay-patch-',dir=PROFILE.parent)
 try:
  os.fchmod(fd,0o600)
  with os.fdopen(fd,'wb') as f:f.write(new);f.flush();os.fsync(f.fileno())
  if PROFILE.read_bytes()!=old:raise RuntimeError('PROFILE_CHANGED')
  os.replace(tmp,PROFILE)
 finally:
  if os.path.exists(tmp):os.unlink(tmp)
 public={'action':'ROLLED_BACK' if args.rollback else 'INSTALLED','beforeSha256':hashlib.sha256(old).hexdigest(),'afterSha256':hashlib.sha256(new).hexdigest(),'originalPrefixPreserved':args.rollback or new.startswith(old)}
 (STATE/'installation.json').write_text(json.dumps(public,indent=2)+'\n');(STATE/'installation.json').chmod(0o600)
 print(json.dumps(public))
if __name__=='__main__':main()
