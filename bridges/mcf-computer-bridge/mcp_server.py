#!/usr/bin/env python3
"""MCF Computer Bridge (missao #657) - MCP Streamable HTTP, somente stdlib.

Gemini/ChatGPT/Claude acessam o computador direto, sem Remote Desktop
Commander. Processo irmao do atlas-bridge-windows (REST 8841 nao e tocado):
bind 127.0.0.1:8842, exposicao publica somente via Tailscale Funnel
(mount /mcf-bridge) e relay Vercel (Gemini). Janela visivel = kill switch.

Auth: token proprio revogavel por agente (mcp_tokens.json, gerado no
primeiro start, nunca impresso). Claude usa header Bearer estatico;
ChatGPT usa OAuth 2.1 (cliente manual "mcf-chatgpt" ou DCR, PKCE S256
obrigatorio); Gemini usa cliente pre-registrado "mcf-gemini" com
client_secret (campos ID + chave secreta nas Configuracoes avancadas do
Gemini - nunca deixar vazios, regra do Leandro 2026-12-19). A tela de
consentimento mostra cliente, destino do redirect e escopo, e pede o
token do agente vinculado ao cliente. Auditoria em mcp_audit.jsonl sem
segredos e sem conteudo de arquivos, com rotacao.

Limite honesto: `exec` roda como o usuario do Windows; allowlist/denylist
das ferramentas de arquivo protegem contra agente confuso, nao sao
fronteira de privilegio contra quem ja tem exec. Fronteira real (usuario
Windows dedicado) e decisao R2 registrada na issue #657.
"""
import base64
import difflib
import fnmatch
import hashlib
import hmac
import html
import json
import os
import re
import secrets
import socket
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse

VERSION = "0.3.1"
SERVICE = "mcf-computer-bridge"
PREFIX = "/mcf-bridge"
PORT = int(os.environ.get("MCF_BRIDGE_PORT", "8842"))
BASE_DIR = Path(os.environ.get("MCF_BRIDGE_HOME", Path(__file__).resolve().parent))
PUBLIC_URL = os.environ.get(
    "MCF_BRIDGE_PUBLIC_URL",
    "https://desktop-35k3nom.tail582305.ts.net" + PREFIX).rstrip("/")
# Host publico exato do relay (antes: qualquer mcf-computer-bridge*.vercel.app).
RELAY_HOST = "mcf-computer-bridge-predix-ai-br.vercel.app"
ALLOW_ROOT = Path(os.environ.get("MCF_BRIDGE_ROOT", Path.home())).resolve()
TOKENS_FILE = BASE_DIR / "mcp_tokens.json"
CLIENTS_FILE = BASE_DIR / "mcp_oauth_clients.json"
REFRESH_FILE = BASE_DIR / "mcp_oauth_refresh.json"
SCOPES_FILE = BASE_DIR / "mcp_scopes.json"
AUDIT_FILE = BASE_DIR / "mcp_audit.jsonl"
AGENTS = ["claude", "chatgpt", "gemini"]
# Clientes OAuth conhecidos (obrigatorios: client_id desconhecido e
# recusado). mcf-gemini exige client_secret; mcf-chatgpt e o cliente
# manual provado em 2026-12-19 (sem segredo, PKCE S256 obrigatorio).
# Redirects por prefixo de dominio oficial: o valor exato do ChatGPT
# nao foi registrado na prova (incerteza registrada na issue #657);
# Gemini usa oauth-redirect.googleusercontent.com/r/ e /a/.
KNOWN_CLIENTS = {
    "mcf-gemini": {"agent": "gemini", "secret": True, "redirect_prefixes": [
        "https://oauth-redirect.googleusercontent.com/r/",
        "https://oauth-redirect.googleusercontent.com/a/",
    ]},
    "mcf-chatgpt": {"agent": "chatgpt", "secret": False,
                    "redirect_prefixes": [
                        "https://chatgpt.com/",
                        "https://chat.openai.com/",
                    ]},
}
CLIENT_SECRET_KEY = "mcf-gemini_client_secret"
MAX_BODY = 6 * 1024 * 1024
MAX_READ = 1024 * 1024
MAX_WRITE = 2 * 1024 * 1024
MAX_OUTPUT = 200_000
MAX_CLIENTS = 50
CLIENT_TTL = 90 * 24 * 3600
AUDIT_MAX = 5 * 1024 * 1024
IS_WINDOWS = os.name == "nt"
_JSON_LOCK = threading.Lock()
_AUDIT_LOCK = threading.Lock()
_RATE_LOCK = threading.Lock()
_RATE = {}  # chave -> [timestamps]
_THREAD_SEM = threading.BoundedSemaphore(32)

BLOCKED = [
    (r"(^|[;|&]\s*)format(\.com|\.exe)?\s+[a-z]:", "format <drive>:"),
    (r"\bformat-volume\b", "format-volume"),
    (r"\bdiskpart\b", "diskpart"),
    (r"\bbcdedit\b", "bcdedit"),
    (r"\bshutdown\b", "shutdown"),
    (r"\b(restart|stop)-computer\b", "restart/stop-computer"),
    (r"\bclear-disk\b|\binitialize-disk\b|\bremove-partition\b", "disk wipe"),
    (r"\breg(\.exe)?\s+delete\b", "reg delete"),
    (r"\bcipher(\.exe)?\s+/w", "cipher /w"),
    (r"\bvssadmin\b.*\bdelete\b", "vssadmin delete"),
    (r"\bwbadmin\b.*\bdelete\b", "wbadmin delete"),
    (r"remove-item\b[^;|&]*-recurse[^;|&]*(\b[a-z]:\\?\s*($|[;|&])|\$env:userprofile|\$home\b|~\s*($|[;|&]))",
     "Remove-Item -Recurse em raiz/perfil"),
    (r"\b(del|erase)\b[^;|&]*/s[^;|&]*\b[a-z]:\\", "del /s em raiz"),
    (r"\b(rd|rmdir)\b[^;|&]*/s[^;|&]*\b[a-z]:\\?\s*($|[;|&])", "rmdir /s em raiz"),
    (r"\brm\s+-[a-z]*r[a-z]*\s+/(\s|$)", "rm -r /"),
]
BLOCKED_RE = [(re.compile(p, re.IGNORECASE), n) for p, n in BLOCKED]

# Denylist canonica (caminho resolvido, case-insensitive): mesmo dentro
# da allowlist, ferramentas de arquivo/busca nao tocam nestes caminhos.
DENY_PARTS = {".ssh", ".aws", ".gnupg", ".azure", ".kube"}
DENY_SEQUENCES = [
    ("microsoft", "windows", "start menu", "programs", "startup"),
    ("google", "chrome", "user data"),
    ("bravesoftware", "brave-browser", "user data"),
    ("microsoft", "edge", "user data"),
    ("mozilla", "firefox", "profiles"),
]
DENY_NAMES = {"token.txt", "mcp_tokens.json", "mcp_oauth_clients.json",
              "mcp_oauth_refresh.json", "mcp_scopes.json",
              "mcp_audit.jsonl"}


def restrict_file(path):
    """600-equivalente: no Windows, ACL so do usuario; fora, chmod 600."""
    try:
        if IS_WINDOWS:
            subprocess.run(["icacls", str(path), "/inheritance:r",
                            "/grant:r", "%s:F" % os.environ.get("USERNAME", "leo")],
                           capture_output=True, timeout=15)
        else:
            os.chmod(path, 0o600)
    except Exception:
        pass


def load_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_json(path, obj):
    """Escrita atomica (temp no mesmo diretorio + os.replace) com lock."""
    with _JSON_LOCK:
        fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(obj, fh, indent=2)
            os.replace(tmp, path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
    restrict_file(path)


def atomic_write_bytes(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def load_tokens():
    tokens = load_json(TOKENS_FILE, {})
    changed = False
    for agent in AGENTS:
        if not tokens.get(agent):
            tokens[agent] = secrets.token_urlsafe(32)
            changed = True
    if not tokens.get(CLIENT_SECRET_KEY):
        tokens[CLIENT_SECRET_KEY] = secrets.token_urlsafe(32)
        changed = True
    if changed:
        save_json(TOKENS_FILE, tokens)
        print("Tokens por agente gerados/atualizados em %s (valores nao impressos)." % TOKENS_FILE)
    # Reafirma ACL (icacls/chmod) dos arquivos de segredo a cada start.
    for f in (TOKENS_FILE, CLIENTS_FILE, REFRESH_FILE, SCOPES_FILE):
        if f.exists():
            restrict_file(f)
    return tokens


TOKENS = load_tokens()
CODES = {}  # code -> {agent, client_id, redirect_uri, challenge, scope, exp}
_CODES_LOCK = threading.Lock()

_SECRET_PATTERNS = [
    re.compile(r"(?i)\b(bearer)\s+\S+"),
    re.compile(r"(?i)\b(token|password|passwd|secret|api[_-]?key|"
               r"client_secret|authorization)\s*[:=]\s*\S+"),
]


def redact(text):
    out = str(text)
    for value in TOKENS.values():
        if value and value in out:
            out = out.replace(value, "[redacted]")
    for rx in _SECRET_PATTERNS:
        out = rx.sub(lambda m: m.group(1) + "=[redacted]"
                     if "=" not in m.group(0) and ":" not in m.group(0)
                     else re.split(r"[:=]", m.group(0))[0] + "=[redacted]",
                     out)
    return out


def audit(agent, action, status, detail=""):
    entry = {"ts": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "agent": agent,
             "action": action, "status": status,
             "detail": redact(detail)[:500]}
    with _AUDIT_LOCK:
        try:
            if AUDIT_FILE.exists() and AUDIT_FILE.stat().st_size > AUDIT_MAX:
                for i in (2, 1):
                    src = AUDIT_FILE.with_suffix(".jsonl.%d" % i)
                    if src.exists():
                        os.replace(src, AUDIT_FILE.with_suffix(
                            ".jsonl.%d" % (i + 1)))
                os.replace(AUDIT_FILE, AUDIT_FILE.with_suffix(".jsonl.1"))
            with AUDIT_FILE.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
        except OSError:
            pass


def rate_limited(key, limit, window=60):
    now = time.time()
    with _RATE_LOCK:
        hits = [t for t in _RATE.get(key, []) if now - t < window]
        hits.append(now)
        _RATE[key] = hits
        if len(_RATE) > 4096:  # poda grosseira anti-crescimento
            _RATE.clear()
            _RATE[key] = hits
        return len(hits) > limit


def resolve_in_allowlist(raw):
    if not raw or not isinstance(raw, str):
        return None
    p = Path(os.path.expandvars(os.path.expanduser(raw)))
    if not p.is_absolute():
        p = ALLOW_ROOT / p
    p = p.resolve()
    if p != ALLOW_ROOT and ALLOW_ROOT not in p.parents:
        return None
    return p


def denied_reason(path):
    """Denylist por caminho resolvido, case-insensitive."""
    parts = [part.lower() for part in path.parts]
    if path.name.lower() in DENY_NAMES or \
            re.fullmatch(r"mcp_.*\.(json|jsonl)(\.\d+)?", path.name.lower()):
        return "arquivo interno da bridge"
    if any(part in DENY_PARTS for part in parts):
        return "diretorio de credenciais"
    for seq in DENY_SEQUENCES:
        n = len(seq)
        if any(tuple(parts[i:i + n]) == seq
               for i in range(len(parts) - n + 1)):
            return "caminho sensivel (startup/perfil de navegador)"
    try:
        base = BASE_DIR.resolve()
    except OSError:
        base = BASE_DIR
    if base != ALLOW_ROOT and (path == base or base in path.parents):
        return "pasta da bridge"
    return None


def resolve_allowed(raw, agent, action):
    """resolve + denylist, auditando toda negacao."""
    target = resolve_in_allowlist(raw)
    if target is None:
        audit(agent, action, 403, "fora da allowlist: %s" % raw)
        return None, "path outside allowlist"
    reason = denied_reason(target)
    if reason:
        audit(agent, action, 403, "denylist (%s): %s" % (reason, target))
        return None, "path denied: " + reason
    return target, None


def blocked_reason(command):
    for rx, name in BLOCKED_RE:
        if rx.search(command):
            return name
    return None


def agent_scopes(agent):
    """Escopo por agente (mecanismo): mcp_scopes.json opcional mapeia
    agente -> lista de ferramentas ou '*'. Default: tudo (os 3 agentes
    mantem acesso total; tirar exec de alguem e decisao R2 do Leandro)."""
    scopes = load_json(SCOPES_FILE, {})
    allowed = scopes.get(agent, "*") if isinstance(scopes, dict) else "*"
    if allowed == "*":
        return None  # tudo
    if isinstance(allowed, list):
        return {str(x) for x in allowed}
    return set()


def _tool(name, description, properties, required, read_only):
    return {"name": name, "description": description,
            "inputSchema": {"type": "object", "properties": properties,
                            "required": required},
            "annotations": {"readOnlyHint": read_only,
                            "destructiveHint": not read_only}}


TOOLS = [
    _tool("exec",
          "Executa comando PowerShell no computador do Leandro (Windows) e retorna stdout/stderr/codigo. Use para hostname, whoami, git, builds e automacao local.",
          {"command": {"type": "string"},
           "cwd": {"type": "string", "description": "Diretorio de trabalho dentro do perfil (opcional)"},
           "timeout": {"type": "integer", "description": "Segundos, max 300 (opcional)"}},
          ["command"], False),
    _tool("list_files",
          "Lista um diretorio dentro do perfil (C:\\Users\\leo). depth>1 recursivo com teto.",
          {"path": {"type": "string", "description": "Caminho absoluto ou relativo ao perfil"},
           "depth": {"type": "integer", "description": "1-5 (default 1)"},
           "max_entries": {"type": "integer", "description": "Teto de entradas (default 500, max 2000)"}},
          ["path"], True),
    _tool("read_file",
          "Le arquivo de texto do perfil. Sem offset/limit/tail: texto puro (max 1 MB). Com paginacao: JSON com linhas.",
          {"path": {"type": "string"},
           "offset": {"type": "integer", "description": "Linha inicial 1-based (opcional)"},
           "limit": {"type": "integer", "description": "Max linhas (opcional)"},
           "tail": {"type": "integer", "description": "Ultimas N linhas (opcional)"}},
          ["path"], True),
    _tool("write_file",
          "Escreve arquivo de texto do perfil (cria diretorios, escrita atomica). append=true anexa.",
          {"path": {"type": "string"}, "content": {"type": "string"},
           "append": {"type": "boolean"}},
          ["path", "content"], False),
]


def _kill_tree(pid):
    try:
        if IS_WINDOWS:
            subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"],
                           capture_output=True, timeout=15)
        else:
            os.killpg(os.getpgid(pid), 9)
    except Exception:
        pass


def tool_exec(agent, args):
    command = args.get("command", "")
    if not isinstance(command, str) or not command.strip():
        return "command required", True
    reason = blocked_reason(command)
    if reason:
        audit(agent, "exec", 403, "blocked: " + reason)
        return "blocked pattern: " + reason, True
    cwd = ALLOW_ROOT
    if args.get("cwd"):
        cwd, err = resolve_allowed(args["cwd"], agent, "exec")
        if err or not cwd.is_dir():
            return err or "cwd outside allowlist", True
    try:
        timeout = min(max(int(args.get("timeout", 60)), 1), 300)
    except (TypeError, ValueError):
        timeout = 60
    argv = (["powershell.exe", "-NoProfile", "-NonInteractive",
             "-ExecutionPolicy", "Bypass", "-Command", command]
            if IS_WINDOWS else ["/bin/sh", "-c", command])
    env = dict(os.environ, PYTHONUTF8="1", PYTHONUNBUFFERED="1")
    proc = subprocess.Popen(argv, cwd=str(cwd), env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            start_new_session=not IS_WINDOWS)
    try:
        out_b, err_b = proc.communicate(timeout=timeout)
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        _kill_tree(proc.pid)  # mata a arvore, nao so o filho direto
        try:
            out_b, err_b = proc.communicate(timeout=10)
        except Exception:
            out_b, err_b = b"", b""
        rc = -1
        err_b = (err_b or b"") + ("timeout after %ds" % timeout).encode()
    out = out_b.decode("utf-8", "replace")
    err = err_b.decode("utf-8", "replace")
    audit(agent, "exec", 200, "rc=%s :: %s" % (rc, command))
    return json.dumps({"returncode": rc, "stdout": out[:MAX_OUTPUT],
                       "stderr": err[:MAX_OUTPUT]}, ensure_ascii=False), rc != 0


def _int_arg(args, name, default, lo, hi):
    try:
        return min(max(int(args.get(name, default)), lo), hi)
    except (TypeError, ValueError):
        return default


def _entry_info(path, base=None):
    try:
        st = path.stat()
        return {"name": path.name,
                "path": str(path.relative_to(base)) if base else str(path),
                "dir": path.is_dir(),
                "size": st.st_size if path.is_file() else None,
                "modified": int(st.st_mtime)}
    except OSError:
        return {"name": path.name, "dir": path.is_dir(), "size": None}


def tool_list(agent, args):
    target, err = resolve_allowed(args.get("path", "."), agent, "list_files")
    if err or not target.is_dir():
        return err or "not a directory inside allowlist", True
    depth = _int_arg(args, "depth", 1, 1, 5)
    max_entries = _int_arg(args, "max_entries", 500, 1, 2000)
    entries, truncated = [], False

    def walk(directory, level):
        nonlocal truncated
        try:
            children = sorted(directory.iterdir(),
                              key=lambda p: p.name.lower())
        except OSError:
            return
        for child in children:
            if len(entries) >= max_entries:
                truncated = True
                return
            resolved = child.resolve()
            if resolved != ALLOW_ROOT and ALLOW_ROOT not in resolved.parents:
                continue  # junction/symlink para fora: nao lista nem segue
            if denied_reason(resolved):
                continue
            entries.append(_entry_info(child, target))
            if level < depth and child.is_dir() and \
                    child.name not in PRUNE_DIRS:
                walk(child, level + 1)

    walk(target, 1)
    audit(agent, "list_files", 200,
          "%s depth=%d (%d entradas)" % (target, depth, len(entries)))
    return json.dumps({"path": str(target), "depth": depth,
                       "entries": entries, "truncated": truncated},
                      ensure_ascii=False), False


def tool_read(agent, args):
    target, err = resolve_allowed(args.get("path", ""), agent, "read_file")
    if err or not target.is_file():
        return err or "not a file inside allowlist", True
    paginated = any(k in args for k in ("offset", "limit", "tail"))
    if not paginated:
        with target.open("rb") as fh:  # teto real: nao le o arquivo inteiro
            data = fh.read(MAX_READ)
        audit(agent, "read_file", 200, "%s (%d bytes)" % (target, len(data)))
        return data.decode("utf-8", "replace"), False
    size = target.stat().st_size
    if size > 10 * 1024 * 1024:
        return "file too large for line pagination (>10 MB)", True
    lines = target.read_bytes().decode("utf-8", "replace").splitlines()
    total = len(lines)
    if args.get("tail") is not None:
        count = _int_arg(args, "tail", 100, 1, 5000)
        start = max(0, total - count)
        selected = lines[start:]
    else:
        start = _int_arg(args, "offset", 1, 1, 10 ** 9) - 1
        limit = _int_arg(args, "limit", 500, 1, 5000)
        selected = lines[start:start + limit]
    content = "\n".join(selected)
    truncated = len(content) > MAX_READ
    audit(agent, "read_file", 200,
          "%s linhas %d-%d de %d" % (target, start + 1,
                                     start + len(selected), total))
    return json.dumps({"path": str(target), "content": content[:MAX_READ],
                       "start_line": start + 1,
                       "end_line": start + len(selected),
                       "total_lines": total, "truncated": truncated},
                      ensure_ascii=False), False


def tool_write(agent, args):
    target, err = resolve_allowed(args.get("path", ""), agent, "write_file")
    content = args.get("content")
    if err or not isinstance(content, str):
        return err or "content (string) required", True
    data = content.encode("utf-8")
    if len(data) > MAX_WRITE:
        audit(agent, "write_file", 413, str(target))
        return "content exceeds %d bytes" % MAX_WRITE, True
    if args.get("append"):
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("ab") as fh:
            fh.write(data)
        mode = "append"
    else:
        atomic_write_bytes(target, data)
        mode = "write"
    audit(agent, "write_file", 200,
          "%s %s (%d chars)" % (target, mode, len(content)))
    return json.dumps({"path": str(target), "bytes": len(data),
                       "mode": mode}), False


PRUNE_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv",
              ".mcf-backup", ".mcf-trash", "AppData",
              "Configurações Locais", "Local Settings",
              "Application Data", "Dados de Aplicativos",
              "Ambiente de Impressão", "PrintHood", "NetHood",
              "Recent", "SendTo", "Templates", "Modelos",
              "Menu Iniciar", "Start Menu"}


def tool_edit_block(agent, args):
    """Substituicao exata (sem fuzzy): exige N ocorrencias declaradas."""
    target, err = resolve_allowed(args.get("path", ""), agent, "edit_block")
    old, new = args.get("old_text"), args.get("new_text")
    if err or not target.is_file():
        return err or "not a file inside allowlist", True
    if not isinstance(old, str) or not old or not isinstance(new, str):
        return "old_text (non-empty) and new_text required", True
    expected = _int_arg(args, "expected_replacements", 1, 1, 1000)
    raw = target.read_bytes()
    if len(raw) > 10 * 1024 * 1024:
        return "file too large to edit (>10 MB)", True
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return "file is not valid UTF-8", True
    crlf = "\r\n" in text
    old_m, new_m = old, new
    if crlf:  # preserva CRLF: casa e escreve no estilo do arquivo
        old_m = old.replace("\r\n", "\n").replace("\n", "\r\n")
        new_m = new.replace("\r\n", "\n").replace("\n", "\r\n")
    found = text.count(old_m)
    if found != expected:
        audit(agent, "edit_block", 409,
              "%s ocorrencias=%d esperado=%d" % (target, found, expected))
        return json.dumps({"error": "occurrence_mismatch", "found": found,
                           "expected": expected}), True
    updated = text.replace(old_m, new_m)
    atomic_write_bytes(target, updated.encode("utf-8"))
    diff = "\n".join(difflib.unified_diff(
        text.splitlines(), updated.splitlines(),
        fromfile=str(target), tofile=str(target), lineterm=""))
    audit(agent, "edit_block", 200,
          "%s substituicoes=%d" % (target, found))
    return json.dumps({"path": str(target), "replacements": found,
                       "diff": diff[:MAX_OUTPUT]}, ensure_ascii=False), False


def tool_search(agent, args):
    """Busca de conteudo e/ou nome, Python puro com poda e paginacao."""
    query = args.get("query", "")
    if not isinstance(query, str) or not query:
        return "query required", True
    root, err = resolve_allowed(args.get("path", "."), agent, "search")
    if err or not root.exists():
        return err or "path not found inside allowlist", True
    mode = args.get("mode", "content")
    if mode not in ("content", "name", "both"):
        return "mode must be content|name|both", True
    glob = str(args.get("glob", "*"))[:200]
    offset = _int_arg(args, "offset", 0, 0, 10 ** 9)
    limit = _int_arg(args, "limit", 50, 1, 200)
    case_sensitive = bool(args.get("case_sensitive"))
    if args.get("regex"):
        try:
            rx = re.compile(query, 0 if case_sensitive else re.IGNORECASE)
        except re.error as exc:
            return "invalid regex: %s" % exc, True
    else:
        rx = re.compile(re.escape(query),
                        0 if case_sensitive else re.IGNORECASE)
    hits, scanned, capped = [], 0, False
    deadline = time.time() + 20  # orcamento: busca na raiz nao trava
    collect_cap = offset + limit + 1  # +1 detecta se ha proxima pagina

    def consider(path):
        nonlocal scanned, capped
        if len(hits) >= collect_cap:
            capped = True
            return
        if mode in ("name", "both") and rx.search(path.name):
            hits.append({"path": str(path), "match": "name"})
            if mode == "name":
                return
        if mode == "name" or not path.is_file():
            return
        if not fnmatch.fnmatch(path.name, glob):
            return
        try:
            if path.stat().st_size > 2 * 1024 * 1024:
                return
            with path.open("rb") as fh:
                data = fh.read(2 * 1024 * 1024)
        except OSError:
            return
        if b"\x00" in data[:8192]:
            return  # binario
        scanned += 1
        for i, line in enumerate(
                data.decode("utf-8", "replace").splitlines(), 1):
            if rx.search(line[:4096]):
                hits.append({"path": str(path), "line": i,
                             "text": line.strip()[:300]})
                if len(hits) >= collect_cap:
                    capped = True
                    return

    if root.is_file():
        consider(root)
    else:
        visited = set()
        for dirpath, dirnames, filenames in os.walk(root):
            if time.time() > deadline or scanned >= 20000:
                capped = True
                break
            resolved = Path(dirpath).resolve()
            key = str(resolved).lower()
            if key in visited:  # junction em loop/duplicada
                dirnames[:] = []
                continue
            visited.add(key)
            if resolved != ALLOW_ROOT and ALLOW_ROOT not in resolved.parents:
                dirnames[:] = []  # junction para fora da raiz: poda
                continue
            if denied_reason(resolved):
                dirnames[:] = []
                continue
            dirnames[:] = [d for d in dirnames if d not in PRUNE_DIRS]
            for name in filenames:
                if len(hits) >= collect_cap or scanned >= 20000 \
                        or time.time() > deadline:
                    capped = True
                    break
                path = Path(dirpath) / name
                if denied_reason(path.resolve()):
                    continue
                consider(path)
            if capped:
                break
    page = hits[offset:offset + limit]
    audit(agent, "search", 200,
          "q=%r modo=%s hits=%d arquivos=%d" % (query[:80], mode,
                                                len(page), scanned))
    return json.dumps({"query": query, "mode": mode, "results": page,
                       "offset": offset, "limit": limit,
                       "has_more": len(hits) > offset + limit or capped,
                       "budget_exceeded": capped,
                       "files_scanned": scanned},
                      ensure_ascii=False), False


def tool_read_multiple(agent, args):
    paths = args.get("paths")
    if not isinstance(paths, list) or not paths or len(paths) > 20:
        return "paths: list of 1-20 paths required", True
    results = []
    for raw in paths:
        target, err = resolve_allowed(raw, agent, "read_multiple_files")
        if err or not target.is_file():
            results.append({"path": str(raw), "error": err or "not a file"})
            continue
        with target.open("rb") as fh:
            data = fh.read(256 * 1024)
        results.append({"path": str(target),
                        "content": data.decode("utf-8", "replace"),
                        "truncated": target.stat().st_size > len(data)})
    audit(agent, "read_multiple_files", 200, "%d arquivos" % len(paths))
    return json.dumps({"files": results}, ensure_ascii=False), False


def tool_file_info(agent, args):
    target, err = resolve_allowed(args.get("path", ""), agent, "get_file_info")
    if err or not target.exists():
        return err or "path not found inside allowlist", True
    info = _entry_info(target)
    info["path"] = str(target)
    audit(agent, "get_file_info", 200, str(target))
    return json.dumps(info, ensure_ascii=False), False


def tool_move(agent, args):
    src, err = resolve_allowed(args.get("source", ""), agent, "move_file")
    if err or not src.exists():
        return err or "source not found inside allowlist", True
    dst, err = resolve_allowed(args.get("destination", ""), agent, "move_file")
    if err:
        return err, True
    if dst.exists() and not args.get("overwrite"):
        audit(agent, "move_file", 409, "%s -> %s (existe)" % (src, dst))
        return "destination exists (use overwrite=true)", True
    dst.parent.mkdir(parents=True, exist_ok=True)
    os.replace(src, dst)
    audit(agent, "move_file", 200, "%s -> %s" % (src, dst))
    return json.dumps({"source": str(src), "destination": str(dst)}), False


def tool_create_dir(agent, args):
    target, err = resolve_allowed(args.get("path", ""), agent,
                                  "create_directory")
    if err:
        return err, True
    target.mkdir(parents=True, exist_ok=True)
    audit(agent, "create_directory", 200, str(target))
    return json.dumps({"path": str(target), "created": True}), False


def tool_get_config(agent, args):
    allowed = agent_scopes(agent)
    audit(agent, "get_config", 200)
    return json.dumps({
        "service": SERVICE, "version": VERSION,
        "device": socket.gethostname(), "allow_root": str(ALLOW_ROOT),
        "tools": [t["name"] for t in TOOLS
                  if allowed is None or t["name"] in allowed],
        "limits": {"max_read_bytes": MAX_READ, "max_write_bytes": MAX_WRITE,
                   "max_output_chars": MAX_OUTPUT,
                   "exec_timeout_max_s": 300},
        "agents": AGENTS,
    }, ensure_ascii=False), False


TOOLS += [
    _tool("edit_block",
          "Substituicao exata de texto (sem fuzzy): exige expected_replacements ocorrencias (default 1), retorna diff, escrita atomica, preserva CRLF.",
          {"path": {"type": "string"}, "old_text": {"type": "string"},
           "new_text": {"type": "string"},
           "expected_replacements": {"type": "integer"}},
          ["path", "old_text", "new_text"], False),
    _tool("search",
          "Busca conteudo e/ou nome de arquivo sob um caminho do perfil, com poda (.git/node_modules/AppData), glob, regex opcional e paginacao offset/limit.",
          {"query": {"type": "string"},
           "path": {"type": "string", "description": "Raiz da busca (default perfil)"},
           "mode": {"type": "string", "enum": ["content", "name", "both"]},
           "glob": {"type": "string"}, "regex": {"type": "boolean"},
           "case_sensitive": {"type": "boolean"},
           "offset": {"type": "integer"}, "limit": {"type": "integer"}},
          ["query"], True),
    _tool("read_multiple_files",
          "Le ate 20 arquivos de texto de uma vez (256 KB cada), erro por arquivo sem derrubar os demais.",
          {"paths": {"type": "array", "items": {"type": "string"}}},
          ["paths"], True),
    _tool("get_file_info",
          "Metadados de arquivo/diretorio do perfil (tamanho, modificado, tipo).",
          {"path": {"type": "string"}}, ["path"], True),
    _tool("move_file",
          "Move/renomeia dentro do perfil. Nao sobrescreve sem overwrite=true.",
          {"source": {"type": "string"}, "destination": {"type": "string"},
           "overwrite": {"type": "boolean"}},
          ["source", "destination"], False),
    _tool("create_directory",
          "Cria diretorio (e pais) dentro do perfil.",
          {"path": {"type": "string"}}, ["path"], False),
    _tool("get_config",
          "Configuracao de leitura da bridge: versao, raiz permitida, limites e ferramentas do agente.",
          {}, [], True),
]


# -- Sessoes interativas (etapa C) --------------------------------------
# Pipes, sem ConPTY (zero-dep): build/teste/REPL linha a linha e
# servidores funcionam; TUI que exige TTY fica para decisao futura.
# Dono = agente criador (fail-closed); ring buffer com cursor absoluto;
# TTL de ociosidade 30 min; kill so da propria sessao (arvore inteira).
MAX_SESSIONS_PER_AGENT = 4
SESSION_RING = 2 * 1024 * 1024
SESSION_IDLE_TTL = 30 * 60
SESSIONS = {}
_SESSIONS_LOCK = threading.Lock()


class Session:
    def __init__(self, agent, proc, command):
        self.id = secrets.token_hex(6)
        self.agent, self.proc = agent, proc
        self.command = command[:200]
        self.created = time.time()
        self.last_activity = time.time()
        self.buf = bytearray()
        self.base = 0  # offset absoluto de buf[0]
        self.cond = threading.Condition()
        for stream, tag in ((proc.stdout, b""), (proc.stderr, b"[stderr] ")):
            threading.Thread(target=self._pump, args=(stream, tag),
                             daemon=True).start()

    def _pump(self, stream, tag):
        try:
            while True:
                chunk = os.read(stream.fileno(), 4096)
                if not chunk:
                    break
                with self.cond:
                    if tag:
                        chunk = tag + chunk.replace(b"\n", b"\n" + tag)
                    self.buf += chunk
                    overflow = len(self.buf) - SESSION_RING
                    if overflow > 0:
                        del self.buf[:overflow]
                        self.base += overflow
                    self.last_activity = time.time()
                    self.cond.notify_all()
        except OSError:
            pass
        with self.cond:
            self.cond.notify_all()

    def state(self):
        rc = self.proc.poll()
        return "running" if rc is None else "exited"

    def read(self, cursor, wait_ms):
        deadline = time.time() + wait_ms / 1000.0
        with self.cond:
            while True:
                end = self.base + len(self.buf)
                if cursor is None:
                    cursor = self.base
                if cursor < self.base:
                    return None, self.base, "cursor_expired"
                if cursor < end or self.proc.poll() is not None or \
                        time.time() >= deadline:
                    chunk = bytes(self.buf[cursor - self.base:])
                    self.last_activity = time.time()
                    return chunk.decode("utf-8", "replace"), end, self.state()
                self.cond.wait(max(0.05, deadline - time.time()))


def _own_session(agent, session_id, action):
    with _SESSIONS_LOCK:
        session = SESSIONS.get(str(session_id or ""))
    if session is None or session.agent != agent:
        audit(agent, action, 404, "sessao inexistente ou de outro agente")
        return None
    return session


def _reap_sessions():
    while True:
        time.sleep(60)
        now = time.time()
        with _SESSIONS_LOCK:
            stale = [s for s in SESSIONS.values()
                     if s.proc.poll() is None
                     and now - s.last_activity > SESSION_IDLE_TTL]
            done = [sid for sid, s in SESSIONS.items()
                    if s.proc.poll() is not None
                    and now - s.last_activity > SESSION_IDLE_TTL]
            for sid in done:
                SESSIONS.pop(sid, None)
        for s in stale:
            audit(s.agent, "session_ttl_kill", 200, s.id)
            _kill_tree(s.proc.pid)


threading.Thread(target=_reap_sessions, daemon=True).start()


def tool_start_process(agent, args):
    command = args.get("command", "")
    if not isinstance(command, str) or not command.strip():
        return "command required", True
    reason = blocked_reason(command)
    if reason:
        audit(agent, "start_process", 403, "blocked: " + reason)
        return "blocked pattern: " + reason, True
    cwd = ALLOW_ROOT
    if args.get("cwd"):
        cwd, err = resolve_allowed(args["cwd"], agent, "start_process")
        if err or not cwd.is_dir():
            return err or "cwd outside allowlist", True
    with _SESSIONS_LOCK:
        mine = [s for s in SESSIONS.values()
                if s.agent == agent and s.proc.poll() is None]
        if len(mine) >= MAX_SESSIONS_PER_AGENT:
            audit(agent, "start_process", 429, "teto de sessoes")
            return "session limit (%d per agent)" % MAX_SESSIONS_PER_AGENT, True
    argv = (["powershell.exe", "-NoProfile", "-NonInteractive",
             "-ExecutionPolicy", "Bypass", "-Command", command]
            if IS_WINDOWS else ["/bin/sh", "-c", command])
    env = dict(os.environ, PYTHONUTF8="1", PYTHONUNBUFFERED="1")
    proc = subprocess.Popen(argv, cwd=str(cwd), env=env,
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE,
                            start_new_session=not IS_WINDOWS)
    session = Session(agent, proc, command)
    with _SESSIONS_LOCK:
        SESSIONS[session.id] = session
    audit(agent, "start_process", 200,
          "%s pid=%d :: %s" % (session.id, proc.pid, command))
    return json.dumps({"session_id": session.id, "pid": proc.pid,
                       "state": "running"}), False


def tool_read_output(agent, args):
    session = _own_session(agent, args.get("session_id"),
                           "read_process_output")
    if session is None:
        return "session not found", True
    cursor = args.get("cursor")
    if cursor is not None:
        try:
            cursor = int(cursor)
        except (TypeError, ValueError):
            return "cursor must be an integer", True
    wait_ms = _int_arg(args, "wait_ms", 0, 0, 30000)
    text, new_cursor, state = session.read(cursor, wait_ms)
    if state == "cursor_expired":
        audit(agent, "read_process_output", 409, session.id)
        return json.dumps({"error": "cursor_expired",
                           "oldest_cursor": new_cursor}), True
    audit(agent, "read_process_output", 200,
          "%s cursor=%d estado=%s" % (session.id, new_cursor, state))
    return json.dumps({"session_id": session.id, "output": text,
                       "cursor": new_cursor, "state": state,
                       "returncode": session.proc.poll()},
                      ensure_ascii=False), False


def tool_send_input(agent, args):
    session = _own_session(agent, args.get("session_id"), "send_input")
    if session is None:
        return "session not found", True
    text = args.get("input")
    if not isinstance(text, str) or len(text) > 64 * 1024:
        return "input (string, max 64 KB) required", True
    if session.proc.poll() is not None:
        return "session already exited", True
    try:
        session.proc.stdin.write(text.encode("utf-8"))
        session.proc.stdin.flush()
    except OSError as exc:
        return "stdin closed: %s" % exc, True
    session.last_activity = time.time()
    audit(agent, "send_input", 200,
          "%s (%d chars)" % (session.id, len(text)))
    return json.dumps({"session_id": session.id, "sent": len(text)}), False


def tool_kill_process(agent, args):
    session = _own_session(agent, args.get("session_id"), "kill_process")
    if session is None:
        return "session not found", True
    if session.proc.poll() is None:
        _kill_tree(session.proc.pid)  # so a arvore da propria sessao
        try:
            session.proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            pass
    audit(agent, "kill_process", 200,
          "%s rc=%s" % (session.id, session.proc.poll()))
    return json.dumps({"session_id": session.id, "state": session.state(),
                       "returncode": session.proc.poll()}), False


def tool_list_sessions(agent, args):
    with _SESSIONS_LOCK:
        mine = [s for s in SESSIONS.values() if s.agent == agent]
    audit(agent, "list_sessions", 200, "%d sessoes" % len(mine))
    return json.dumps({"sessions": [
        {"session_id": s.id, "pid": s.proc.pid, "state": s.state(),
         "returncode": s.proc.poll(), "command": s.command,
         "created": int(s.created)} for s in mine]},
        ensure_ascii=False), False


TOOLS += [
    _tool("start_process",
          "Inicia processo interativo (PowerShell) em sessao propria do agente; leia a saida com read_process_output e envie entrada com send_input. Max 4 sessoes/agente, TTL ocioso 30 min.",
          {"command": {"type": "string"}, "cwd": {"type": "string"}},
          ["command"], False),
    _tool("read_process_output",
          "Le saida incremental da sessao a partir do cursor (0 = inicio). wait_ms espera saida nova.",
          {"session_id": {"type": "string"},
           "cursor": {"type": "integer"}, "wait_ms": {"type": "integer"}},
          ["session_id"], True),
    _tool("send_input",
          "Envia texto ao stdin da sessao (inclua \\n para linha completa).",
          {"session_id": {"type": "string"}, "input": {"type": "string"}},
          ["session_id", "input"], False),
    _tool("kill_process",
          "Mata a arvore de processos da propria sessao. Nao mata PID arbitrario.",
          {"session_id": {"type": "string"}}, ["session_id"], False),
    _tool("list_sessions",
          "Lista as sessoes interativas do proprio agente.",
          {}, [], True),
]

TOOL_FNS = {"exec": tool_exec, "list_files": tool_list,
            "read_file": tool_read, "write_file": tool_write,
            "edit_block": tool_edit_block, "search": tool_search,
            "read_multiple_files": tool_read_multiple,
            "get_file_info": tool_file_info, "move_file": tool_move,
            "create_directory": tool_create_dir,
            "get_config": tool_get_config,
            "start_process": tool_start_process,
            "read_process_output": tool_read_output,
            "send_input": tool_send_input,
            "kill_process": tool_kill_process,
            "list_sessions": tool_list_sessions}


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64

    def process_request(self, request, client_address):
        if not _THREAD_SEM.acquire(blocking=False):
            try:
                request.sendall(b"HTTP/1.1 503 Service Unavailable\r\n"
                                b"Content-Length: 0\r\n\r\n")
            except OSError:
                pass
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            _THREAD_SEM.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            _THREAD_SEM.release()


class Handler(BaseHTTPRequestHandler):
    server_version = SERVICE + "/" + VERSION
    timeout = 60

    def log_message(self, fmt, *args):
        pass

    def path_only(self):
        path = urlparse(self.path).path
        if path == PREFIX:
            return "/"
        if path.startswith(PREFIX + "/"):
            return path[len(PREFIX):]
        return path

    def _security_headers(self, html_page=False):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        if html_page:
            self.send_header(
                "Content-Security-Policy",
                "default-src 'none'; style-src 'unsafe-inline'; "
                "form-action 'self' https:; frame-ancestors 'none'; "
                "base-uri 'none'")

    def send_json(self, status, obj, extra=None):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self._security_headers()
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def send_html(self, status, body):
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self._security_headers(html_page=True)
        self.end_headers()
        self.wfile.write(data)

    def read_raw(self):
        """None = corpo invalido/grande demais (Content-Length validado)."""
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            return b""
        try:
            length = int(raw_len)
        except ValueError:
            return None
        if length < 0 or length > MAX_BODY:
            return None
        return self.rfile.read(length) if length else b""

    def agent_for_token(self, token):
        for agent in AGENTS:
            if token and hmac.compare_digest(token, TOKENS[agent]):
                return agent
        return None

    def public_base(self):
        # Relay Vercel: host EXATO (antes qualquer subdominio parecido).
        host = self.headers.get("X-MCF-Public-Host", "").strip().lower()
        if host == RELAY_HOST:
            return "https://" + host
        return PUBLIC_URL

    def www_authenticate(self):
        return ('Bearer resource_metadata="%s/.well-known/'
                'oauth-protected-resource/mcp", scope="mcp"'
                % self.public_base())

    def bearer_agent(self):
        header = self.headers.get("Authorization", "")
        if header.startswith("Bearer "):
            return self.agent_for_token(header[7:].strip())
        return None

    def client_ip(self):
        return self.client_address[0] if self.client_address else "?"

    # -- GET -------------------------------------------------------------
    def do_GET(self):
        path = self.path_only()
        if path == "/health":
            self.send_json(200, {"ok": True, "service": SERVICE,
                                 "version": VERSION})
        elif path in ("/.well-known/oauth-protected-resource",
                      "/.well-known/oauth-protected-resource/mcp",
                      "/.well-known/oauth-protected-resource"
                      "/mcf-bridge/mcp"):
            base = self.public_base()
            self.send_json(200, {
                "resource": base + "/mcp",
                "authorization_servers": [base],
                "scopes_supported": ["mcp"],
                "bearer_methods_supported": ["header"],
                "resource_name": "MCF Computer Bridge do Leandro",
            })
        elif path in ("/.well-known/oauth-authorization-server",
                      "/.well-known/oauth-authorization-server/mcp",
                      "/.well-known/oauth-authorization-server/mcf-bridge",
                      "/.well-known/openid-configuration",
                      "/.well-known/openid-configuration/mcp"):
            base = self.public_base()
            self.send_json(200, {
                "issuer": base,
                "authorization_endpoint": base + "/oauth/authorize",
                "token_endpoint": base + "/oauth/token",
                "registration_endpoint": base + "/oauth/register",
                "authorization_response_iss_parameter_supported": True,
                "response_types_supported": ["code"],
                "grant_types_supported": ["authorization_code",
                                          "refresh_token"],
                "code_challenge_methods_supported": ["S256"],
                "token_endpoint_auth_methods_supported":
                    ["none", "client_secret_post", "client_secret_basic"],
                "scopes_supported": ["mcp"],
            })
        elif path == "/oauth/authorize":
            self.authorize_form()
        elif path == "/mcp":
            self.handle_mcp_get()
        else:
            self.send_json(404, {"error": "not found"})

    @staticmethod
    def known_client(client_id):
        """Cliente conhecido: pre-registrado ou DCR vigente. None se nao."""
        if client_id in KNOWN_CLIENTS:
            return dict(KNOWN_CLIENTS[client_id], dcr=False)
        clients = load_json(CLIENTS_FILE, {})
        client = clients.get(client_id)
        if isinstance(client, dict) and \
                time.time() - client.get("created", 0) < CLIENT_TTL:
            return {"agent": None, "secret": False, "dcr": True,
                    "redirect_uris": client.get("redirect_uris", []),
                    "client_name": client.get("client_name", "")}
        return None

    @staticmethod
    def redirect_allowed(client, redirect):
        if not redirect or len(redirect) > 2048 or "#" in redirect:
            return False
        parsed = urlparse(redirect)
        if parsed.scheme != "https" or not parsed.netloc:
            return False
        if client.get("dcr"):
            return redirect in client.get("redirect_uris", [])
        return any(redirect.startswith(p)
                   for p in client.get("redirect_prefixes", []))

    def authorize_form(self, error=""):
        q = parse_qs(urlparse(self.path).query)
        get = lambda k: q.get(k, [""])[0]
        esc = lambda k: html.escape(get(k), quote=True)
        client_id, redirect = get("client_id"), get("redirect_uri")
        client = self.known_client(client_id)
        if not error:
            if client is None:
                audit("oauth", "authorize_form", 400,
                      "cliente desconhecido: %s" % client_id[:64])
                error = "Cliente OAuth desconhecido. Recomece o fluxo no cliente."
            elif not self.redirect_allowed(client, redirect):
                audit("oauth", "authorize_form", 400,
                      "redirect recusado p/ %s" % client_id[:64])
                error = "redirect_uri nao permitido para este cliente."
            elif not get("code_challenge") or \
                    get("code_challenge_method") != "S256":
                error = "PKCE S256 obrigatorio."
        bound_agent = client.get("agent") if client else None
        options = "".join(
            '<option value="%s"%s>%s</option>' % (
                a, " selected" if a == bound_agent else "", a)
            for a in AGENTS if not bound_agent or a == bound_agent)
        err = ('<p style="color:#b00">%s</p>' % html.escape(error)) if error else ""
        dest = html.escape(urlparse(redirect).netloc or redirect)
        self.send_html(200, """<!doctype html><html lang="pt-BR"><head>
<meta charset="utf-8"><title>MCF Computer Bridge</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto">
<h2>MCF Computer Bridge</h2>
<p>Autorizar acesso ao computador <b>%s</b>.</p>
<p>Cliente: <b>%s</b><br>Destino apos autorizar: <b>%s</b><br>
Escopo: <b>%s</b> (ferramentas MCP: exec, arquivos, sessoes)</p>
<p>Escolha o agente e cole o token dele (guardado so no Windows, em
mcp_tokens.json). Confira a selecao do agente antes de confirmar.</p>%s
<form method="post" action="%s/oauth/authorize">
<input type="hidden" name="client_id" value="%s">
<input type="hidden" name="redirect_uri" value="%s">
<input type="hidden" name="state" value="%s">
<input type="hidden" name="code_challenge" value="%s">
<input type="hidden" name="code_challenge_method" value="%s">
<input type="hidden" name="scope" value="%s">
<p><label>Agente<br><select name="agent">%s</select></label></p>
<p><label>Token do agente<br>
<input type="password" name="token" size="48" autocomplete="off"></label></p>
<p><button type="submit">Autorizar</button></p></form></body></html>""" % (
            html.escape(socket.gethostname()),
            html.escape(client_id or "(nenhum)"), dest,
            html.escape(get("scope") or "mcp"), err, self.public_base(),
            esc("client_id"), esc("redirect_uri"), esc("state"),
            esc("code_challenge"), esc("code_challenge_method"),
            esc("scope"), options))

    # -- POST ------------------------------------------------------------
    def do_POST(self):
        path = self.path_only()
        if path.startswith("/oauth/") and rate_limited(
                "oauth:" + self.client_ip(), 60):
            audit("oauth", path, 429, self.client_ip())
            self.send_json(429, {"error": "rate_limited"})
            return
        if path == "/mcp":
            self.handle_mcp()
        elif path == "/oauth/register":
            self.handle_register()
        elif path == "/oauth/authorize":
            self.handle_authorize()
        elif path == "/oauth/token":
            self.handle_token()
        else:
            self.send_json(404, {"error": "not found"})

    def handle_register(self):
        raw = self.read_raw()
        if raw is None:
            self.send_json(413, {"error": "payload_too_large"})
            return
        try:
            body = json.loads(raw.decode() or "{}")
        except Exception:
            body = {}
        redirect_uris = body.get("redirect_uris")
        valid = isinstance(redirect_uris, list) and 1 <= len(redirect_uris) <= 5
        if valid:
            for uri in redirect_uris:
                if not isinstance(uri, str) or len(uri) > 2048 or "#" in uri:
                    valid = False
                    break
                p = urlparse(uri)
                if p.scheme == "https" and p.netloc:
                    continue
                if p.scheme == "http" and p.hostname in ("localhost", "127.0.0.1"):
                    continue
                valid = False
                break
        if not valid:
            audit("oauth", "register", 400, "redirect_uris invalidos")
            self.send_json(400, {"error": "invalid_redirect_uri"})
            return
        clients = load_json(CLIENTS_FILE, {})
        now = int(time.time())
        clients = {k: v for k, v in clients.items()
                   if isinstance(v, dict)
                   and now - v.get("created", 0) < CLIENT_TTL}
        if len(clients) >= MAX_CLIENTS:
            audit("oauth", "register", 429, "teto de clientes DCR")
            self.send_json(429, {"error": "too_many_clients"})
            return
        client_id = secrets.token_urlsafe(16)
        clients[client_id] = {
            "client_name": str(body.get("client_name", ""))[:120],
            "redirect_uris": redirect_uris, "created": now}
        save_json(CLIENTS_FILE, clients)
        audit("oauth", "register", 201, clients[client_id]["client_name"])
        self.send_json(201, {"client_id": client_id,
                             "client_name": clients[client_id]["client_name"],
                             "redirect_uris": redirect_uris,
                             "grant_types": ["authorization_code", "refresh_token"],
                             "response_types": ["code"],
                             "token_endpoint_auth_method": "none",
                             "scope": str(body.get("scope", "mcp"))[:120],
                             "client_id_issued_at": now})

    def handle_authorize(self):
        raw = self.read_raw()
        if raw is None:
            self.send_html(413, "payload grande demais")
            return
        form = {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        client_id = form.get("client_id", "")
        redirect = form.get("redirect_uri", "")
        client = self.known_client(client_id)
        if client is None:
            audit("oauth", "authorize", 400,
                  "cliente desconhecido: %s" % client_id[:64])
            self.send_html(400, "cliente OAuth desconhecido")
            return
        if not self.redirect_allowed(client, redirect):
            audit("oauth", "authorize", 400,
                  "redirect recusado p/ %s" % client_id[:64])
            self.send_html(400, "redirect_uri nao permitido")
            return
        if not form.get("code_challenge") or \
                form.get("code_challenge_method") != "S256":
            audit("oauth", "authorize", 400, "PKCE S256 ausente")
            self.send_html(400, "PKCE S256 obrigatorio")
            return
        agent = form.get("agent", "")
        if client.get("agent") and agent != client["agent"]:
            audit(agent or "oauth", "authorize", 403,
                  "agente nao vinculado ao cliente %s" % client_id[:64])
            self.authorize_form("Este cliente so autoriza o agente %s."
                                % client["agent"])
            return
        if agent not in AGENTS or not hmac.compare_digest(
                form.get("token", ""), TOKENS[agent]):
            audit(agent or "oauth", "authorize", 401, "bad agent token")
            self.authorize_form("Agente ou token invalido.")
            return
        code = secrets.token_urlsafe(24)
        with _CODES_LOCK:
            for old in [c for c, e in CODES.items()
                        if e["exp"] < time.time()]:
                CODES.pop(old, None)
            CODES[code] = {"agent": agent, "client_id": client_id,
                           "redirect_uri": redirect,
                           "challenge": form["code_challenge"],
                           "scope": form.get("scope", ""),
                           "exp": time.time() + 600}
        audit(agent, "authorize", 302,
              (client_id[:24] + " scope=" + (form.get("scope", "") or "-"))[:120])
        sep = "&" if "?" in redirect else "?"
        location = redirect + sep + urlencode(
            {"code": code, "state": form.get("state", ""),
             "iss": self.public_base()})
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self._security_headers()
        self.end_headers()

    def issue_tokens(self, agent, client_id, scope=""):
        refresh = load_json(REFRESH_FILE, {})
        rt = secrets.token_urlsafe(32)
        # Vinculo cliente<->refresh (registros antigos eram so o agente;
        # continuam aceitos na leitura para nao quebrar conexoes vivas).
        refresh[hashlib.sha256(rt.encode()).hexdigest()] = {
            "agent": agent, "client_id": client_id,
            "created": int(time.time())}
        save_json(REFRESH_FILE, refresh)
        return {"access_token": TOKENS[agent], "token_type": "Bearer",
                "expires_in": 3600, "refresh_token": rt,
                "scope": scope or "mcp"}

    def client_auth(self, form):
        """(client_id, ok): cliente com segredo exige o segredo correto
        (client_secret_post ou client_secret_basic)."""
        client_id = form.get("client_id", "")
        secret = form.get("client_secret", "")
        header = self.headers.get("Authorization", "")
        if header.startswith("Basic "):
            try:
                decoded = base64.b64decode(header[6:]).decode()
                cid, _, sec = decoded.partition(":")
                client_id, secret = cid, sec
            except Exception:
                return client_id, False
        known = KNOWN_CLIENTS.get(client_id)
        if known and known.get("secret"):
            return client_id, bool(secret) and hmac.compare_digest(
                secret, TOKENS[CLIENT_SECRET_KEY])
        return client_id, True

    def handle_token(self):
        raw = self.read_raw()
        if raw is None:
            self.send_json(413, {"error": "payload_too_large"})
            return
        form = {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        grant = form.get("grant_type", "")
        client_id, client_ok = self.client_auth(form)
        if not client_ok:
            audit(KNOWN_CLIENTS.get(client_id, {}).get("agent", "oauth"),
                  "token", 401, "invalid_client")
            self.send_json(401, {"error": "invalid_client"},
                           {"WWW-Authenticate": 'Basic realm="mcf-bridge"'})
            return
        if grant == "authorization_code":
            with _CODES_LOCK:
                entry = CODES.pop(form.get("code", ""), None)
            if not entry or entry["exp"] < time.time():
                audit("oauth", "token", 400, "invalid_grant (code)")
                self.send_json(400, {"error": "invalid_grant"})
                return
            if client_id != entry["client_id"]:
                # Inclui omitir o client_id de cliente com segredo.
                audit(entry["agent"], "token", 401,
                      "client_id nao confere com o codigo")
                self.send_json(401, {"error": "invalid_client"})
                return
            if form.get("redirect_uri") and \
                    form["redirect_uri"] != entry["redirect_uri"]:
                audit(entry["agent"], "token", 400,
                      "redirect_uri nao confere com o codigo")
                self.send_json(400, {"error": "invalid_grant",
                                     "error_description": "redirect_uri"})
                return
            digest = hashlib.sha256(
                form.get("code_verifier", "").encode()).digest()
            calc = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
            if not hmac.compare_digest(calc, entry["challenge"]):
                audit(entry["agent"], "token", 400, "PKCE invalido")
                self.send_json(400, {"error": "invalid_grant",
                                     "error_description": "PKCE"})
                return
            audit(entry["agent"], "token", 200, "authorization_code")
            self.send_json(200, self.issue_tokens(
                entry["agent"], entry["client_id"], entry.get("scope", "")))
        elif grant == "refresh_token":
            refresh = load_json(REFRESH_FILE, {})
            key = hashlib.sha256(
                form.get("refresh_token", "").encode()).hexdigest()
            record = refresh.get(key)
            if isinstance(record, str):  # legado pre-0.3.0: so o agente
                agent, bound_client = record, None
            elif isinstance(record, dict):
                agent = record.get("agent")
                bound_client = record.get("client_id")
            else:
                agent, bound_client = None, None
            if agent not in AGENTS:
                audit("oauth", "token", 400, "invalid_grant (refresh)")
                self.send_json(400, {"error": "invalid_grant"})
                return
            if bound_client and client_id != bound_client:
                audit(agent, "token", 401,
                      "refresh vinculado a outro cliente")
                self.send_json(401, {"error": "invalid_client"})
                return
            audit(agent, "token", 200, "refresh_token")
            self.send_json(200, self.issue_tokens(
                agent, bound_client or client_id))
        else:
            self.send_json(400, {"error": "unsupported_grant_type"})

    def unauthorized_mcp(self, action):
        audit("unknown", action, 401,
              self.headers.get("User-Agent", "")[:120])
        self.send_json(401, {"jsonrpc": "2.0", "id": None, "error": {
            "code": -32001, "message": "unauthorized"}},
            {"WWW-Authenticate": self.www_authenticate()})

    def do_HEAD(self):
        if self.path_only() != "/mcp":
            self.send_response(404); self.send_header("Content-Length", "0")
            self.end_headers(); return
        if not self.bearer_agent():
            self.unauthorized_mcp("mcp_head"); return
        self.send_response(200)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_DELETE(self):
        if self.path_only() != "/mcp":
            self.send_json(404, {"error": "not found"}); return
        if not self.bearer_agent():
            self.unauthorized_mcp("mcp_delete"); return
        self.send_response(204)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def handle_mcp_get(self):
        # Igual ao Gemini Multichat Connector (provado no Gemini):
        # GET autenticado abre SSE com comentario inicial e ping a
        # cada 15s, sem header Connection. 405 tambem abortava.
        agent = self.bearer_agent()
        if not agent:
            self.unauthorized_mcp("mcp_get"); return
        audit(agent, "mcp_get_sse", 200,
              self.headers.get("User-Agent", "")[:120])
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        try:
            self.wfile.write(b": conectado\n\n"); self.wfile.flush()
            for _ in range(40):
                time.sleep(15)
                self.wfile.write(b": ping\n\n"); self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def handle_mcp(self):
        agent = self.bearer_agent()
        if not agent:
            self.unauthorized_mcp("mcp")
            return
        if rate_limited("mcp:" + agent, 600):
            audit(agent, "mcp", 429)
            self.send_json(429, {"jsonrpc": "2.0", "id": None, "error": {
                "code": -32000, "message": "rate limited"}})
            return
        raw = self.read_raw()
        if raw is None:
            self.send_json(413, {"jsonrpc": "2.0", "id": None, "error": {
                "code": -32600, "message": "payload too large"}})
            return
        try:
            req = json.loads(raw.decode())
        except Exception:
            self.send_json(400, {"jsonrpc": "2.0", "id": None, "error": {
                "code": -32700, "message": "parse error"}})
            return
        method = req.get("method", "")
        rid = req.get("id")
        params = req.get("params") or {}
        if method.startswith("notifications/"):
            self.send_response(202)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        def result(obj):
            self.send_json(200, {"jsonrpc": "2.0", "id": rid, "result": obj})

        allowed = agent_scopes(agent)
        if method == "initialize":
            audit(agent, "initialize", 200,
                  str((params.get("clientInfo") or {}).get("name", ""))[:80])
            # SEM "instructions": Gemini aborta em silencio se vier
            # (licao Multichat/Browser Connector ao vivo).
            result({"protocolVersion": params.get("protocolVersion")
                    or "2025-06-18",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": SERVICE, "version": VERSION}})
        elif method == "ping":
            result({})
        elif method == "tools/list":
            audit(agent, "tools/list", 200)
            tools = TOOLS if allowed is None else [
                t for t in TOOLS if t["name"] in allowed]
            result({"tools": tools})
        elif method == "tools/call":
            name = params.get("name", "")
            fn = TOOL_FNS.get(name)
            if fn is None:
                audit(agent, "tools/call", 404, "unknown tool: " + name)
                result({"content": [{"type": "text",
                                     "text": "unknown tool: " + name}],
                        "isError": True})
                return
            if allowed is not None and name not in allowed:
                audit(agent, "tools/call", 403,
                      "fora do escopo do agente: " + name)
                result({"content": [{"type": "text",
                                     "text": "tool not in agent scope: "
                                     + name}], "isError": True})
                return
            try:
                text, is_error = fn(agent, params.get("arguments") or {})
            except Exception as exc:  # excecao auditada, nao vaza stack
                audit(agent, name, 500, "%s: %s" % (type(exc).__name__, exc))
                text, is_error = "internal error in %s" % name, True
            result({"content": [{"type": "text", "text": text}],
                    "isError": is_error})
        else:
            self.send_json(200, {"jsonrpc": "2.0", "id": rid, "error": {
                "code": -32601, "message": "method not found: " + method}})


def main():
    server = Server(("127.0.0.1", PORT), Handler)
    print("=" * 64)
    print(" MCF Computer Bridge v%s em http://127.0.0.1:%d%s/mcp"
          % (VERSION, PORT, PREFIX))
    print(" Publico (Funnel): %s/mcp" % PUBLIC_URL)
    print(" Agentes: %s (token proprio em mcp_tokens.json)" % ", ".join(AGENTS))
    print(" KILL SWITCH: feche esta janela ou aperte Ctrl+C para parar.")
    print("=" * 64)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Bridge parada.")


if __name__ == "__main__":
    main()
