#!/usr/bin/env python3
"""MCF Computer Bridge (MVP, missao #657) - MCP Streamable HTTP, somente stdlib.

Gemini/ChatGPT/Claude acessam o computador direto, sem Remote Desktop
Commander. Processo irmao do atlas-bridge-windows (REST 8841 nao e tocado):
bind 127.0.0.1:8842, exposicao publica somente via Tailscale Funnel
(mount /mcf-bridge). Janela visivel = kill switch.

Auth: token proprio revogavel por agente (mcp_tokens.json, gerado no
primeiro start, nunca impresso). Claude usa header Bearer estatico;
ChatGPT usa OAuth 2.1 (DCR + PKCE); Gemini usa cliente pre-registrado
"mcf-gemini" com client_secret (campos ID + chave secreta nas
Configuracoes avancadas do Gemini - nunca deixar vazios, regra do
Leandro 2026-12-19) alem do DCR. A tela de consentimento pede o token
do agente escolhido. Auditoria em mcp_audit.jsonl sem
segredos e sem conteudo de arquivos.
"""
import base64
import hashlib
import hmac
import html
import json
import os
import re
import secrets
import socket
import subprocess
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse

VERSION = "0.2.2"
SERVICE = "mcf-computer-bridge"
PREFIX = "/mcf-bridge"
PORT = int(os.environ.get("MCF_BRIDGE_PORT", "8842"))
BASE_DIR = Path(os.environ.get("MCF_BRIDGE_HOME", Path(__file__).resolve().parent))
PUBLIC_URL = os.environ.get(
    "MCF_BRIDGE_PUBLIC_URL",
    "https://desktop-35k3nom.tail582305.ts.net" + PREFIX).rstrip("/")
ALLOW_ROOT = Path(os.environ.get("MCF_BRIDGE_ROOT", Path.home())).resolve()
TOKENS_FILE = BASE_DIR / "mcp_tokens.json"
CLIENTS_FILE = BASE_DIR / "mcp_oauth_clients.json"
REFRESH_FILE = BASE_DIR / "mcp_oauth_refresh.json"
AUDIT_FILE = BASE_DIR / "mcp_audit.jsonl"
AGENTS = ["claude", "chatgpt", "gemini"]
# Cliente OAuth pre-registrado do Gemini: ID fixo + segredo gerado e
# guardado so no mcp_tokens.json local (nunca impresso/commitado).
PRE_REGISTERED_CLIENTS = {"mcf-gemini": "gemini"}
CLIENT_SECRET_KEY = "mcf-gemini_client_secret"
MAX_BODY = 6 * 1024 * 1024
MAX_READ = 1024 * 1024
MAX_OUTPUT = 200_000
IS_WINDOWS = os.name == "nt"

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
    path.write_text(json.dumps(obj, indent=2), encoding="utf-8")
    restrict_file(path)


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
    return tokens


TOKENS = load_tokens()
CODES = {}  # code -> {agent, client_id, redirect_uri, challenge, exp}


def audit(agent, action, status, detail=""):
    entry = {"ts": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "agent": agent,
             "action": action, "status": status, "detail": str(detail)[:500]}
    try:
        with AUDIT_FILE.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError:
        pass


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


def blocked_reason(command):
    for rx, name in BLOCKED_RE:
        if rx.search(command):
            return name
    return None


TOOLS = [
    {"name": "exec",
     "description": "Executa comando PowerShell no computador do Leandro (Windows) e retorna stdout/stderr/codigo. Use para hostname, whoami, git, builds e automacao local.",
     "inputSchema": {"type": "object", "properties": {
         "command": {"type": "string"},
         "cwd": {"type": "string", "description": "Diretorio de trabalho dentro do perfil (opcional)"},
         "timeout": {"type": "integer", "description": "Segundos, max 300 (opcional)"}},
         "required": ["command"]},
     "annotations": {"readOnlyHint": False, "destructiveHint": True}},
    {"name": "list_files",
     "description": "Lista um diretorio dentro do perfil do usuario (C:\\Users\\leo).",
     "inputSchema": {"type": "object", "properties": {
         "path": {"type": "string", "description": "Caminho absoluto ou relativo ao perfil"}},
         "required": ["path"]},
     "annotations": {"readOnlyHint": True, "destructiveHint": False}},
    {"name": "read_file",
     "description": "Le um arquivo de texto dentro do perfil do usuario (max 1 MB).",
     "inputSchema": {"type": "object", "properties": {
         "path": {"type": "string"}}, "required": ["path"]},
     "annotations": {"readOnlyHint": True, "destructiveHint": False}},
    {"name": "write_file",
     "description": "Escreve um arquivo de texto dentro do perfil do usuario (cria diretorios).",
     "inputSchema": {"type": "object", "properties": {
         "path": {"type": "string"}, "content": {"type": "string"}},
         "required": ["path", "content"]},
     "annotations": {"readOnlyHint": False, "destructiveHint": True}},
]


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
        cwd = resolve_in_allowlist(args["cwd"])
        if cwd is None or not cwd.is_dir():
            return "cwd outside allowlist", True
    try:
        timeout = min(max(int(args.get("timeout", 60)), 1), 300)
    except (TypeError, ValueError):
        timeout = 60
    argv = (["powershell.exe", "-NoProfile", "-NonInteractive",
             "-ExecutionPolicy", "Bypass", "-Command", command]
            if IS_WINDOWS else ["/bin/sh", "-c", command])
    try:
        proc = subprocess.run(argv, cwd=str(cwd), capture_output=True,
                              text=True, timeout=timeout)
        out, err, rc = proc.stdout, proc.stderr, proc.returncode
    except subprocess.TimeoutExpired:
        out, err, rc = "", "timeout after %ds" % timeout, -1
    audit(agent, "exec", 200, "rc=%s :: %s" % (rc, command))
    return json.dumps({"returncode": rc, "stdout": out[:MAX_OUTPUT],
                       "stderr": err[:MAX_OUTPUT]}, ensure_ascii=False), rc != 0


def tool_list(agent, args):
    target = resolve_in_allowlist(args.get("path", "."))
    if target is None or not target.is_dir():
        return "not a directory inside allowlist", True
    entries = [{"name": c.name, "dir": c.is_dir(),
                "size": c.stat().st_size if c.is_file() else None}
               for c in sorted(target.iterdir(), key=lambda p: p.name.lower())]
    audit(agent, "list_files", 200, str(target))
    return json.dumps({"path": str(target), "entries": entries},
                      ensure_ascii=False), False


def tool_read(agent, args):
    target = resolve_in_allowlist(args.get("path", ""))
    if target is None or not target.is_file():
        return "not a file inside allowlist", True
    if target.name in ("mcp_tokens.json", "token.txt"):
        audit(agent, "read_file", 403, "token file")
        return "token files are never readable through the bridge", True
    data = target.read_bytes()[:MAX_READ]
    audit(agent, "read_file", 200, "%s (%d bytes)" % (target, len(data)))
    return data.decode("utf-8", "replace"), False


def tool_write(agent, args):
    target = resolve_in_allowlist(args.get("path", ""))
    content = args.get("content")
    if target is None or not isinstance(content, str):
        return "path inside allowlist and content (string) required", True
    if target.name in ("mcp_tokens.json", "token.txt"):
        return "token files are never writable through the bridge", True
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    audit(agent, "write_file", 200, "%s (%d chars)" % (target, len(content)))
    return json.dumps({"path": str(target),
                       "bytes": len(content.encode("utf-8"))}), False


TOOL_FNS = {"exec": tool_exec, "list_files": tool_list,
            "read_file": tool_read, "write_file": tool_write}


class Handler(BaseHTTPRequestHandler):
    server_version = SERVICE + "/" + VERSION

    def log_message(self, fmt, *args):
        pass

    def path_only(self):
        path = urlparse(self.path).path
        if path == PREFIX:
            return "/"
        if path.startswith(PREFIX + "/"):
            return path[len(PREFIX):]
        return path

    def send_json(self, status, obj, extra=None):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def send_html(self, status, body):
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def read_raw(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return None
        return self.rfile.read(length) if length else b""

    def agent_for_token(self, token):
        for agent in AGENTS:
            expected = TOKENS[agent]
            if token and hmac.compare_digest(token, expected):
                return agent
        return None

    def public_base(self):
        # Relay Vercel (dominio vercel.app): Gemini recusa app novo no
        # ts.net do Funnel (licao Multichat 2026-12-17). Host allowlist.
        host = self.headers.get("X-MCF-Public-Host", "").strip().lower()
        if re.fullmatch(r"mcf-computer-bridge[a-z0-9-]*\.vercel\.app", host):
            return "https://" + host
        return PUBLIC_URL

    def www_authenticate(self):
        return ('Bearer ' + 'resource_' + 'metadata="%s/.well-known/'
                'oauth-protected-resource/mcp", scope="mcp"'
                % self.public_base())

    def bearer_agent(self):
        header = self.headers.get("Authorization", "")
        if header.startswith("Bearer "):
            return self.agent_for_token(header[7:].strip())
        return None

    # -- GET -------------------------------------------------------------
    def do_GET(self):
        path = self.path_only()
        if path == "/health":
            self.send_json(200, {"ok": True, "service": SERVICE,
                                 "version": VERSION,
                                 "device": socket.gethostname()})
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

    def authorize_form(self, error=""):
        q = parse_qs(urlparse(self.path).query)
        get = lambda k: html.escape(q.get(k, [""])[0], quote=True)
        options = "".join(
            '<option value="%s">%s</option>' % (a, a) for a in AGENTS)
        err = ('<p style="color:#b00">%s</p>' % html.escape(error)) if error else ""
        self.send_html(200, """<!doctype html><html lang="pt-BR"><head>
<meta charset="utf-8"><title>MCF Computer Bridge</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto">
<h2>MCF Computer Bridge</h2>
<p>Autorizar acesso ao computador <b>%s</b>. Escolha o agente e cole o
token dele (guardado so no Windows, em mcp_tokens.json).</p>%s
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
            html.escape(socket.gethostname()), err, self.public_base(),
            get("client_id"), get("redirect_uri"), get("state"),
            get("code_challenge"), get("code_challenge_method"),
            get("scope"), options))

    # -- POST ------------------------------------------------------------
    def do_POST(self):
        path = self.path_only()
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
        try:
            body = json.loads(raw.decode() or "{}")
        except Exception:
            body = {}
        clients = load_json(CLIENTS_FILE, {})
        client_id = secrets.token_urlsafe(16)
        clients[client_id] = {
            "client_name": str(body.get("client_name", ""))[:120],
            "redirect_uris": body.get("redirect_uris", []),
            "created": int(time.time())}
        save_json(CLIENTS_FILE, clients)
        audit("oauth", "register", 201, clients[client_id]["client_name"])
        self.send_json(201, {"client_id": client_id,
                             "client_name": clients[client_id]["client_name"],
                             "redirect_uris": clients[client_id]["redirect_uris"],
                             "grant_types": ["authorization_code", "refresh_token"],
                             "response_types": ["code"],
                             "token_endpoint_auth_method": "none",
                             "scope": str(body.get("scope", "mcp"))[:120],
                             "client_id_issued_at": int(time.time())})

    def handle_authorize(self):
        raw = self.read_raw() or b""
        form = {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        agent = form.get("agent", "")
        if agent not in AGENTS or not hmac.compare_digest(
                form.get("token", ""), TOKENS[agent]):
            audit(agent or "oauth", "authorize", 401, "bad agent token")
            self.authorize_form("Agente ou token invalido.")
            return
        redirect = form.get("redirect_uri", "")
        clients = load_json(CLIENTS_FILE, {})
        client = clients.get(form.get("client_id", ""))
        if client and client.get("redirect_uris") and \
                redirect not in client["redirect_uris"]:
            self.send_html(400, "redirect_uri nao registrado")
            return
        if not redirect.startswith("https://"):
            self.send_html(400, "redirect_uri invalido")
            return
        code = secrets.token_urlsafe(24)
        CODES[code] = {"agent": agent, "client_id": form.get("client_id", ""),
                       "redirect_uri": redirect,
                       "challenge": form.get("code_challenge", ""),
                       "scope": form.get("scope", ""),
                       "exp": time.time() + 600}
        audit(agent, "authorize", 302,
              (form.get("client_id", "")[:24] + " scope=" +
               (form.get("scope", "") or "-"))[:120])
        sep = "&" if "?" in redirect else "?"
        location = redirect + sep + urlencode(
            {"code": code, "state": form.get("state", ""),
             "iss": self.public_base()})
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def issue_tokens(self, agent, scope=""):
        refresh = load_json(REFRESH_FILE, {})
        rt = secrets.token_urlsafe(32)
        refresh[hashlib.sha256(rt.encode()).hexdigest()] = agent
        save_json(REFRESH_FILE, refresh)
        return {"access_token": TOKENS[agent], "token_type": "Bearer",
                "expires_in": 3600, "refresh_token": rt,
                "scope": scope or "mcp"}

    def client_auth(self, form):
        """(client_id, ok): cliente pre-registrado exige segredo correto
        (client_secret_post ou client_secret_basic); DCR/PKCE segue 'none'."""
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
        if client_id in PRE_REGISTERED_CLIENTS:
            return client_id, bool(secret) and hmac.compare_digest(
                secret, TOKENS[CLIENT_SECRET_KEY])
        return client_id, True

    def handle_token(self):
        raw = self.read_raw() or b""
        form = {k: v[0] for k, v in parse_qs(raw.decode()).items()}
        grant = form.get("grant_type", "")
        client_id, client_ok = self.client_auth(form)
        if not client_ok:
            audit(PRE_REGISTERED_CLIENTS.get(client_id, "oauth"),
                  "token", 401, "invalid_client")
            self.send_json(401, {"error": "invalid_client"},
                           {"WWW-Authenticate": 'Basic realm="mcf-bridge"'})
            return
        if grant == "authorization_code":
            entry = CODES.pop(form.get("code", ""), None)
            if not entry or entry["exp"] < time.time():
                self.send_json(400, {"error": "invalid_grant"})
                return
            if entry.get("client_id") in PRE_REGISTERED_CLIENTS and \
                    client_id != entry["client_id"]:
                audit(entry["agent"], "token", 401,
                      "pre-registered client auth required")
                self.send_json(401, {"error": "invalid_client"})
                return
            if entry["challenge"]:
                digest = hashlib.sha256(
                    form.get("code_verifier", "").encode()).digest()
                calc = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
                if not hmac.compare_digest(calc, entry["challenge"]):
                    self.send_json(400, {"error": "invalid_grant",
                                         "error_description": "PKCE"})
                    return
            audit(entry["agent"], "token", 200, "authorization_code")
            self.send_json(200, self.issue_tokens(entry["agent"],
                                                  entry.get("scope", "")))
        elif grant == "refresh_token":
            refresh = load_json(REFRESH_FILE, {})
            key = hashlib.sha256(form.get("refresh_token", "").encode()).hexdigest()
            agent = refresh.get(key)
            if agent not in AGENTS:
                self.send_json(400, {"error": "invalid_grant"})
                return
            audit(agent, "token", 200, "refresh_token")
            self.send_json(200, self.issue_tokens(agent))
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
            audit("unknown", "mcp", 401, self.headers.get("User-Agent", "")[:120])
            self.send_json(401, {"jsonrpc": "2.0", "id": None, "error": {
                "code": -32001, "message": "unauthorized"}},
                {"WWW-Authenticate":
                 'Bearer resource_metadata="%s/.well-known/oauth-protected-resource"'
                 % PUBLIC_URL})
            return
        raw = self.read_raw()
        try:
            req = json.loads((raw or b"").decode())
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
            result({"tools": TOOLS})
        elif method == "tools/call":
            name = params.get("name", "")
            fn = TOOL_FNS.get(name)
            if fn is None:
                result({"content": [{"type": "text",
                                     "text": "unknown tool: " + name}],
                        "isError": True})
                return
            text, is_error = fn(agent, params.get("arguments") or {})
            result({"content": [{"type": "text", "text": text}],
                    "isError": is_error})
        else:
            self.send_json(200, {"jsonrpc": "2.0", "id": rid, "error": {
                "code": -32601, "message": "method not found: " + method}})


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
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
