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
    check("tools/list", names == ["exec", "list_files", "read_file", "write_file"])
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
                    "code_verifier": verifier}, form=True)
    tok = json.loads(b)
    check("token = token do agente", tok.get("access_token") == tokens["chatgpt"]
          and bool(tok.get("refresh_token")))
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "refresh_token",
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
            "redirect_uri": "https://client.example/cb", "state": "g",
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
                    "client_secret": "errado"}, form=True)
    check("client_secret errado 401", s == 401
          and "invalid_client" in b)
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier, "client_id": "mcf-gemini",
                    "client_secret": tokens["mcf-gemini_client_secret"]},
                   form=True)
    check("client_secret_post 200", s == 200
          and json.loads(b).get("access_token") == tokens["gemini"])
    code = authorize_code("mcf-gemini")
    basic = base64.b64encode(("mcf-gemini:" +
        tokens["mcf-gemini_client_secret"]).encode()).decode()
    data = urllib.parse.urlencode({
        "grant_type": "authorization_code", "code": code,
        "code_verifier": verifier}).encode()
    req = urllib.request.Request(BASE + "/oauth/token", data=data, headers={
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": "Basic " + basic})
    with urllib.request.urlopen(req, timeout=10) as r:
        check("client_secret_basic 200", r.status == 200
              and json.loads(r.read()).get("access_token") == tokens["gemini"])
    code = authorize_code("mcf-gemini")
    s, b, _ = call("POST", "/oauth/token",
                   {"grant_type": "authorization_code", "code": code,
                    "code_verifier": verifier}, form=True)
    check("pre-registrado sem segredo 401", s == 401)
    audit = (tmp / "mcp_audit.jsonl").read_text()
    check("auditoria por agente sem segredo",
          '"agent": "gemini"' in audit and tokens["gemini"] not in audit
          and tokens["mcf-gemini_client_secret"] not in audit
          and "mcp_get_sse" in audit)
finally:
    proc.terminate()
    try: proc.wait(timeout=5)
    except Exception: proc.kill()

print("\n%d/%d testes passaram" % (passed, passed + failed))
sys.exit(1 if failed else 0)
