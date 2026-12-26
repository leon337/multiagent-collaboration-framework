#!/usr/bin/env python3
"""Testes locais do MCF Computer Bridge (#657): MCP + OAuth, sem rede externa."""
import base64, hashlib, json, os, secrets, subprocess, sys, tempfile, time
import urllib.request, urllib.parse, urllib.error
from pathlib import Path

HERE = Path(__file__).resolve().parent
tmp = Path(tempfile.mkdtemp(prefix="mcf-bridge-test-"))
env = dict(os.environ, MCF_BRIDGE_HOME=str(tmp), MCF_BRIDGE_ROOT=str(tmp),
           MCF_BRIDGE_PORT="18842",
           MCF_BRIDGE_PUBLIC_URL="https://example.ts.net/mcf-bridge")
proc = subprocess.Popen([sys.executable, str(HERE / "mcp_server.py")],
                        env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                        text=True)
BASE = "http://127.0.0.1:18842/mcf-bridge"
passed = failed = 0

def check(name, cond, extra=""):
    global passed, failed
    if cond: passed += 1; print("PASS", name)
    else: failed += 1; print("FAIL", name, extra)

def call(method, path, body=None, token=None, form=False):
    data = None; headers = {}
    if body is not None:
        if form:
            data = urllib.parse.urlencode(body).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        else:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
    if token: headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + path, data=data, headers=headers,
                                 method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)

try:
    for _ in range(50):
        try:
            s, b, _ = call("GET", "/health")
            if s == 200: break
        except Exception: pass
        time.sleep(0.2)
    check("health", s == 200 and json.loads(b)["service"] == "mcf-computer-bridge")
    tokens = json.loads((tmp / "mcp_tokens.json").read_text())
    check("tokens por agente + segredo cliente gemini",
          set(tokens) == {"claude", "chatgpt", "gemini",
                          "mcf-gemini_client_secret"}
          and len(set(tokens.values())) == 4)
    check("tokens 600", oct((tmp / "mcp_tokens.json").stat().st_mode)[-3:] == "600"
          or os.name == "nt")

    rpc = lambda m, p=None, i=1: {"jsonrpc": "2.0", "id": i, "method": m,
                                  "params": p or {}}
    s, b, h = call("POST", "/mcp", rpc("initialize"))
    check("401 sem token + WWW-Authenticate", s == 401
          and "resource_metadata" in str(h))
    s, b, _ = call("POST", "/mcp", rpc("initialize",
                   {"protocolVersion": "2025-03-26",
                    "clientInfo": {"name": "test"}}), tokens["claude"])
    check("initialize", s == 200
          and json.loads(b)["result"]["serverInfo"]["name"] == "mcf-computer-bridge"
          and "instructions" not in json.loads(b)["result"]
          and json.loads(b)["result"]["capabilities"] == {"tools": {}})
    s, b, _ = call("POST", "/mcp", rpc("tools/list"), tokens["chatgpt"])
    names = [t["name"] for t in json.loads(b)["result"]["tools"]]
    check("tools/list", names == ["exec", "list_files", "read_file",
          "write_file", "edit_block", "search", "read_multiple_files",
          "get_file_info", "move_file", "create_directory", "get_config",
          "start_process", "read_process_output", "send_input",
          "kill_process", "list_sessions"])
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "exec", "arguments": {"command": "hostname"}}),
                   tokens["gemini"])
    res = json.loads(b)["result"]
    check("tools/call exec hostname", not res["isError"]
          and json.loads(res["content"][0]["text"])["returncode"] == 0)
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "list_files", "arguments": {"path": "."}}),
                   tokens["claude"])
    check("list_files", not json.loads(b)["result"]["isError"])
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "read_file", "arguments": {"path": "mcp_tokens.json"}}),
                   tokens["claude"])
    check("read_file token bloqueado", json.loads(b)["result"]["isError"])
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "exec", "arguments": {"command": "shutdown /s"}}),
                   tokens["claude"])
    check("exec destrutivo bloqueado", json.loads(b)["result"]["isError"])

    # OAuth: discovery, DCR, authorize (token do agente), PKCE, token, refresh
    s, b, _ = call("GET", "/.well-known/oauth-authorization-server")
    check("discovery", s == 200 and "authorization_endpoint" in b)
    s, b, _ = call("POST", "/oauth/register",
                   {"client_name": "test", "redirect_uris": ["https://client.example/cb"]})
    cid = json.loads(b)["client_id"]
    check("DCR", s == 201 and bool(cid))
    verifier = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    # authorize sem seguir redirect
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    opener = urllib.request.build_opener(NoRedirect)
    data = urllib.parse.urlencode({
        "agent": "chatgpt", "token": tokens["chatgpt"], "client_id": cid,
        "redirect_uri": "https://client.example/cb", "state": "xyz",
        "code_challenge": challenge, "code_challenge_method": "S256"}).encode()
    req = urllib.request.Request(BASE + "/oauth/authorize", data=data)
    try:
        opener.open(req, timeout=10); loc = ""
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "")
    code = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("code", [""])[0]
    check("authorize redirect com code+state", bool(code) and "state=xyz" in loc)
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": cid,
                    "redirect_uri": "https://client.example/cb"}, form=True)
    tok = json.loads(b)
    check("token = token do agente", tok.get("access_token") == tokens["chatgpt"]
          and bool(tok.get("refresh_token")))
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "refresh_token", "client_id": cid,
                    "refresh_token": tok["refresh_token"]}, form=True)
    check("refresh", json.loads(b).get("access_token") == tokens["chatgpt"])
    # Regressao Gemini (#657 2026-12-19): Google parava apos o token.
    s, b, _ = call("GET", "/.well-known/openid-configuration")
    check("openid-configuration", s == 200 and "registration_endpoint" in b)
    s, b, _ = call("POST", "/mcp", rpc("tools/list"), tokens["gemini"])
    tools = json.loads(b)["result"]["tools"]
    check("tools annotations", all("annotations" in t and
          "readOnlyHint" in t["annotations"] for t in tools))
    check("token expires_in curto + scope", tok.get("expires_in") == 3600
          and tok.get("scope") == "mcp")
    s, b, h = call("GET", "/mcp")
    check("GET /mcp sem token 401", s == 401 and "resource_metadata" in str(h), str((s,h)))
    req = urllib.request.Request(BASE + "/mcp", headers={
        "Authorization": "Bearer " + tokens["gemini"]})
    with urllib.request.urlopen(req, timeout=10) as r:
        first = r.readline()
        check("GET /mcp SSE conectado sem Connection", r.status == 200
              and r.headers.get_content_type() == "text/event-stream"
              and first == b": conectado\n"
              and r.headers.get("Connection") is None)
    s, b, h = call("HEAD", "/mcp", token=tokens["gemini"])
    check("HEAD /mcp autenticado 200", s == 200)
    s, b, h = call("HEAD", "/mcp")
    check("HEAD /mcp sem token 401 scope", s == 401
          and 'scope="mcp"' in str(h))
    s, b, _ = call("DELETE", "/mcp", token=tokens["gemini"])
    check("DELETE /mcp 204", s == 204)
    s, b, _ = call("GET", "/.well-known/oauth-protected-resource/mcp")
    prm = json.loads(b)
    check("PRM separado", prm.get("resource", "").endswith("/mcp")
          and "issuer" not in prm)
    req = urllib.request.Request(
        BASE + "/.well-known/oauth-authorization-server",
        headers={"X-MCF-Public-Host":
                 "mcf-computer-bridge-predix-ai-br.vercel.app"})
    with urllib.request.urlopen(req, timeout=10) as r:
        disc = json.loads(r.read())
    check("discovery via relay vercel.app",
          disc["issuer"] == "https://mcf-computer-bridge-predix-ai-br.vercel.app"
          and disc["token_endpoint"].endswith("/oauth/token"))
    # Cliente pre-registrado mcf-gemini (ID + chave secreta no Gemini).
    def authorize_code(client_id):
        data = urllib.parse.urlencode({
            "agent": "gemini", "token": tokens["gemini"],
            "client_id": client_id,
            "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste", "state": "g",
            "code_challenge": challenge,
            "code_challenge_method": "S256", "scope": "mcp"}).encode()
        req = urllib.request.Request(BASE + "/oauth/authorize", data=data)
        try:
            opener.open(req, timeout=10); loc = ""
        except urllib.error.HTTPError as e:
            loc = e.headers.get("Location", "")
        return urllib.parse.parse_qs(
            urllib.parse.urlparse(loc).query).get("code", [""])[0]
    code = authorize_code("mcf-gemini")
    check("authorize client_id=mcf-gemini", bool(code))
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": "mcf-gemini",
                    "client_secret": "errado",
                    "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste"}, form=True)
    check("client_secret errado 401", s == 401
          and "invalid_client" in b)
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": "mcf-gemini",
                    "client_secret": tokens["mcf-gemini_client_secret"],
                    "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste"},
                   form=True)
    check("client_secret_post 200", s == 200
          and json.loads(b).get("access_token") == tokens["gemini"])
    code = authorize_code("mcf-gemini")
    basic = base64.b64encode(("mcf-gemini:" +
        tokens["mcf-gemini_client_secret"]).encode()).decode()
    data = urllib.parse.urlencode({
        "grant_type": "authorization_code", "code": code,
        "code_verifier": verifier,
        "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste"}).encode()
    req = urllib.request.Request(BASE + "/oauth/token", data=data, headers={
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": "Basic " + basic})
    with urllib.request.urlopen(req, timeout=10) as r:
        check("client_secret_basic 200", r.status == 200
              and json.loads(r.read()).get("access_token") == tokens["gemini"])
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": cid,
                    "redirect_uri": "https://client.example/cb"}, form=True)
    check("pre-registrado sem segredo 401", s == 401)

    # --- Etapa A (#657 fase 2): seguranca P0/P1 ---
    def authorize_raw(fields):
        data = urllib.parse.urlencode(fields).encode()
        req = urllib.request.Request(BASE + "/oauth/authorize", data=data)
        try:
            with opener.open(req, timeout=10) as r:
                return r.status, r.read().decode(), ""
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode(), e.headers.get("Location", "")
    base_auth = {"agent": "gemini", "token": tokens["gemini"],
                 "client_id": "mcf-gemini", "state": "s",
                 "code_challenge": challenge,
                 "code_challenge_method": "S256", "scope": "mcp",
                 "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste"}
    s, b, loc = authorize_raw(dict(base_auth, client_id="desconhecido"))
    check("authorize cliente desconhecido 400", s == 400 and not loc)
    s, b, loc = authorize_raw(dict(base_auth,
        redirect_uri="https://evil.example/cb"))
    check("authorize redirect fora da allowlist 400", s == 400 and not loc)
    s, b, loc = authorize_raw(dict(base_auth, code_challenge="",
                                   code_challenge_method=""))
    check("authorize sem PKCE S256 400", s == 400)
    s, b, loc = authorize_raw(dict(base_auth, agent="claude",
                                   token=tokens["claude"]))
    check("authorize agente nao vinculado ao cliente recusado",
          "so autoriza" in b and not loc)
    s, b, h = call("GET", "/oauth/authorize?client_id=mcf-gemini"
                   "&redirect_uri=https://oauth-redirect.googleusercontent.com/r/x"
                   "&code_challenge=" + challenge +
                   "&code_challenge_method=S256&scope=mcp")
    check("consentimento mostra cliente/destino/escopo + CSP",
          "mcf-gemini" in b and "oauth-redirect.googleusercontent.com" in b
          and "Content-Security-Policy" in str(h)
          and "no-store" in str(h))
    s, b, _ = call("POST", "/oauth/register",
                   {"client_name": "x", "redirect_uris": ["http://evil.example/cb"]})
    check("DCR redirect http nao-localhost recusado", s == 400)
    s, b, _ = call("POST", "/oauth/register", {"client_name": "x"})
    check("DCR sem redirect_uris recusado", s == 400)
    # redirect_uri divergente no token
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": "mcf-gemini",
                    "client_secret": tokens["mcf-gemini_client_secret"],
                    "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/outro"},
                   form=True)
    check("token redirect_uri divergente 400", s == 400)
    # refresh vinculado ao cliente
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": "mcf-gemini",
                    "client_secret": tokens["mcf-gemini_client_secret"],
                    "redirect_uri": "https://oauth-redirect.googleusercontent.com/r/teste"},
                   form=True)
    rt = json.loads(b)["refresh_token"]
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "refresh_token", "refresh_token": rt},
                   form=True)
    check("refresh sem client_id/segredo 401", s == 401)
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "refresh_token", "refresh_token": rt,
                    "client_id": "mcf-gemini",
                    "client_secret": tokens["mcf-gemini_client_secret"]},
                   form=True)
    check("refresh vinculado ok", s == 200
          and json.loads(b).get("access_token") == tokens["gemini"])
    # host do relay exato: subdominio parecido nao vira issuer
    req = urllib.request.Request(
        BASE + "/.well-known/oauth-authorization-server",
        headers={"X-MCF-Public-Host": "mcf-computer-bridge-evil.vercel.app"})
    with urllib.request.urlopen(req, timeout=10) as r:
        disc = json.loads(r.read())
    check("X-MCF-Public-Host exato (parecido recusado)",
          disc["issuer"] == "https://example.ts.net/mcf-bridge")
    # denylist: .ssh e arquivo interno, mesmo dentro da raiz
    (tmp / ".ssh").mkdir(exist_ok=True)
    (tmp / ".ssh" / "id_rsa").write_text("segredo")
    for path in (".ssh/id_rsa", "mcp_oauth_clients.json",
                 "mcp_oauth_refresh.json"):
        s, b, _ = call("POST", "/mcp", rpc("tools/call",
                       {"name": "read_file", "arguments": {"path": path}}),
                       tokens["claude"])
        check("read_file denylist " + path,
              json.loads(b)["result"]["isError"])
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "write_file", "arguments": {
                       "path": "AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup/x.bat",
                       "content": "x"}}), tokens["claude"])
    check("write_file Startup denylist", json.loads(b)["result"]["isError"])
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "read_file", "arguments": {"path": "../fora.txt"}}),
                   tokens["claude"])
    check("read_file fora da raiz recusado", json.loads(b)["result"]["isError"])
    # health minimo + headers
    s, b, h = call("GET", "/health")
    check("health minimo sem device", "device" not in json.loads(b)
          and "no-store" in str(h))
    # escopo por agente (mecanismo): claude so read_file
    (tmp / "mcp_scopes.json").write_text(json.dumps(
        {"claude": ["read_file", "list_files"]}))
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "exec", "arguments": {"command": "hostname"}}),
                   tokens["claude"])
    check("escopo do agente bloqueia exec",
          json.loads(b)["result"]["isError"]
          and "scope" in json.loads(b)["result"]["content"][0]["text"])
    s, b, _ = call("POST", "/mcp", rpc("tools/list"), tokens["claude"])
    check("tools/list filtrado pelo escopo",
          [t["name"] for t in json.loads(b)["result"]["tools"]]
          == ["list_files", "read_file"])
    (tmp / "mcp_scopes.json").unlink()
    # redacao de segredo colado em comando (auditoria)
    s, b, _ = call("POST", "/mcp", rpc("tools/call",
                   {"name": "exec", "arguments": {
                       "command": "echo token=abc123segredo"}}),
                   tokens["claude"])

    # --- Etapa B (#657 fase 2): ferramentas stateless ---
    def tool(name, arguments, token=None):
        s, b, _ = call("POST", "/mcp", rpc("tools/call",
                       {"name": name, "arguments": arguments}),
                       token or tokens["claude"])
        r = json.loads(b)["result"]
        return r["isError"], r["content"][0]["text"]
    err, txt = tool("create_directory", {"path": "proj/sub"})
    check("create_directory", not err)
    err, txt = tool("write_file", {"path": "proj/a.txt",
                    "content": "linha1\nagulha aqui\nlinha3\nagulha de novo\n"})
    check("write_file etapa B", not err)
    err, txt = tool("write_file", {"path": "proj/a.txt",
                    "content": "linha5\n", "append": True})
    check("write_file append", not err
          and (tmp / "proj/a.txt").read_text().endswith("linha5\n"))
    err, txt = tool("read_file", {"path": "proj/a.txt", "offset": 2, "limit": 2})
    page = json.loads(txt)
    check("read_file paginado", not err and page["start_line"] == 2
          and page["total_lines"] == 5 and "agulha aqui" in page["content"])
    err, txt = tool("read_file", {"path": "proj/a.txt", "tail": 1})
    check("read_file tail", json.loads(txt)["content"] == "linha5")
    err, txt = tool("edit_block", {"path": "proj/a.txt",
                    "old_text": "agulha", "new_text": "palha"})
    check("edit_block match multiplo recusado", err
          and json.loads(txt)["found"] == 2)
    err, txt = tool("edit_block", {"path": "proj/a.txt",
                    "old_text": "agulha aqui", "new_text": "palha aqui"})
    check("edit_block unico + diff", not err
          and json.loads(txt)["replacements"] == 1
          and "-agulha aqui" in json.loads(txt)["diff"]
          and "palha aqui" in (tmp / "proj/a.txt").read_text())
    (tmp / "proj/crlf.txt").write_bytes(b"um\r\ndois\r\n")
    err, txt = tool("edit_block", {"path": "proj/crlf.txt",
                    "old_text": "um\ndois", "new_text": "um\ntres"})
    check("edit_block preserva CRLF", not err
          and (tmp / "proj/crlf.txt").read_bytes() == b"um\r\ntres\r\n")
    err, txt = tool("edit_block", {"path": ".ssh/id_rsa",
                    "old_text": "segredo", "new_text": "x"})
    check("edit_block denylist", err)
    (tmp / "proj/b.py").write_text("agulha no python\n")
    (tmp / "proj/node_modules").mkdir(exist_ok=True)
    (tmp / "proj/node_modules/c.txt").write_text("agulha podada\n")
    err, txt = tool("search", {"query": "agulha", "path": "proj"})
    hits = json.loads(txt)["results"]
    check("search conteudo com poda node_modules", not err
          and any(h["path"].endswith("b.py") for h in hits)
          and not any("node_modules" in h["path"] for h in hits))
    err, txt = tool("search", {"query": "agulha", "path": "proj",
                    "glob": "*.py"})
    check("search glob", all(h["path"].endswith(".py")
          for h in json.loads(txt)["results"]))
    err, txt = tool("search", {"query": "a.txt", "path": "proj",
                    "mode": "name"})
    check("search por nome", any(h.get("match") == "name"
          for h in json.loads(txt)["results"]))
    err, txt = tool("search", {"query": "agulha", "path": "proj",
                    "limit": 1, "offset": 0})
    first = json.loads(txt)
    err, txt = tool("search", {"query": "agulha", "path": "proj",
                    "limit": 1, "offset": 1})
    second = json.loads(txt)
    check("search paginacao", first["has_more"]
          and first["results"] != second["results"])
    err, txt = tool("search", {"query": "segredo", "path": ".ssh"})
    check("search denylist recusado", err)
    err, txt = tool("search", {"query": "x", "path": "../"})
    check("search fora da raiz recusado", err)
    err, txt = tool("read_multiple_files",
                    {"paths": ["proj/a.txt", "proj/b.py", "nao-existe.txt",
                               "mcp_tokens.json"]})
    files = json.loads(txt)["files"]
    check("read_multiple_files com erro por arquivo", not err
          and "content" in files[0] and "error" in files[2]
          and "error" in files[3])
    err, txt = tool("list_files", {"path": "proj", "depth": 2})
    names2 = [e["path"] for e in json.loads(txt)["entries"]]
    check("list_files recursivo depth=2", any("sub" in n for n in names2)
          and any(n.endswith("a.txt") for n in names2))
    err, txt = tool("get_file_info", {"path": "proj/a.txt"})
    check("get_file_info", not err and json.loads(txt)["size"] > 0)
    err, txt = tool("move_file", {"source": "proj/b.py",
                    "destination": "proj/sub/b.py"})
    check("move_file", not err and (tmp / "proj/sub/b.py").exists())
    err, txt = tool("move_file", {"source": "proj/a.txt",
                    "destination": "proj/crlf.txt"})
    check("move_file sem overwrite recusado", err)
    err, txt = tool("move_file", {"source": "proj/a.txt",
                    "destination": "../fora.txt"})
    check("move_file fora da raiz recusado", err)
    err, txt = tool("get_config", {})
    cfg = json.loads(txt)
    check("get_config leitura", not err and cfg["version"]
          and "edit_block" in cfg["tools"] and "token" not in txt.lower())

    # --- Etapa C (#657 fase 2): sessoes interativas ---
    (tmp / "proj/echo.py").write_text(
        "import sys, time\n"
        "print('pronto', flush=True)\n"
        "linha = sys.stdin.readline()\n"
        "print('eco:' + linha.strip().upper(), flush=True)\n"
        "time.sleep(30)\n")
    prefix = "& " if os.name == "nt" else ""
    cmd = '%s"%s" -u proj/echo.py' % (prefix, sys.executable)
    err, txt = tool("start_process", {"command": cmd})
    sess = json.loads(txt)["session_id"] if not err else ""
    check("start_process", not err and bool(sess), txt)
    out, cursor = "", 0
    for _ in range(20):
        err, txt = tool("read_process_output",
                        {"session_id": sess, "cursor": cursor,
                         "wait_ms": 500})
        data = json.loads(txt)
        out += data["output"]; cursor = data["cursor"]
        if "pronto" in out:
            break
    check("read_process_output cursor incremental", "pronto" in out)
    err, txt = tool("read_process_output", {"session_id": sess,
                    "cursor": cursor}, token=tokens["gemini"])
    check("sessao de outro agente recusada (fail-closed)", err)
    err, txt = tool("kill_process", {"session_id": sess},
                    token=tokens["gemini"])
    check("kill de sessao alheia recusado", err)
    err, txt = tool("send_input", {"session_id": sess, "input": "ola\n"})
    check("send_input", not err)
    out2 = ""
    for _ in range(20):
        err, txt = tool("read_process_output",
                        {"session_id": sess, "cursor": cursor,
                         "wait_ms": 500})
        data = json.loads(txt)
        out2 += data["output"]; cursor = data["cursor"]
        if "eco:OLA" in out2:
            break
    check("send_input eco na saida", "eco:OLA" in out2, out2)
    err, txt = tool("list_sessions", {})
    check("list_sessions so as proprias",
          any(s["session_id"] == sess
              for s in json.loads(txt)["sessions"]))
    err, txt = tool("list_sessions", {}, token=tokens["gemini"])
    check("list_sessions outro agente vazio",
          json.loads(txt)["sessions"] == [])
    err, txt = tool("kill_process", {"session_id": sess})
    check("kill_process propria sessao", not err
          and json.loads(txt)["state"] == "exited")
    err, txt = tool("start_process", {"command": "shutdown /s"})
    check("start_process destrutivo bloqueado", err)
    audit = (tmp / "mcp_audit.jsonl").read_text()
    check("auditoria por agente sem segredo",
          '"agent": "gemini"' in audit and tokens["gemini"] not in audit
          and tokens["mcf-gemini_client_secret"] not in audit
          and "mcp_get_sse" in audit
          and "abc123segredo" not in audit)
finally:
    proc.terminate()
    try: proc.wait(timeout=5)
    except Exception: proc.kill()

print("\n%d/%d testes passaram" % (passed, passed + failed))
sys.exit(1 if failed else 0)
