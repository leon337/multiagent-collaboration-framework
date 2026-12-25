#!/usr/bin/env python3
"""MCF WhatsApp read-only observability. No chat content or credentials."""
from collections import Counter, deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
from urllib.error import URLError, HTTPError
from urllib.parse import urlsplit
import json
import os
import re
import subprocess
import time

HOME = Path.home()
LOG = HOME / ".local/share/mcf-wa-local/events.log"
TRACE_DIR = HOME / ".local/share/mcf-wa-local/traces"
STATE = HOME / ".local/share/mcf-wa-local/state.json"
CFG = HOME / ".dsh/profiles/mcf-whatsapp-dsh/cordis.patch.yml"
WEB = Path(__file__).with_name("index.html")
HOST = "127.0.0.1"
PORT = 38767
SYSTEMD_UNITS = (
    "mcf-wa-local-link.service",
    "mcf-wa-brave.service",
    "mcf-dsh-runtime.service",
    "mcf-9router.service",
    "mcf-wa-observatory.service",
)
VALID_EVENT = re.compile(r"^(accepted_(prompt|status|start|stop)|reply_success|reply_failed:[a-zA-Z0-9_-]{1,70}|"
                         r"browser_inbox_(primed|forwarded|recovered|poll_error_[a-zA-Z0-9_-]{1,75})|"
                         r"whatsapp_linked|self_chat_upsert_(notify|append)|"
                         r"wa_reconnecting_[a-zA-Z0-9_-]{1,30}|session_revoked|"
                         r"local_pairing_portal_ready_[a-zA-Z0-9_.:-]+|shutdown)$")
LABELS = {
    "accepted_prompt": ("Mensagem recebida", "info"),
    "accepted_status": ("Comando de status", "info"),
    "accepted_start": ("Atendimento retomado", "info"),
    "accepted_stop": ("Atendimento pausado", "warning"),
    "reply_success": ("Resposta enviada e confirmada pela ponte", "good"),
    "whatsapp_linked": ("WhatsApp vinculado", "good"),
    "browser_inbox_primed": ("Leitura do navegador sincronizada", "good"),
    "browser_inbox_forwarded": ("Mensagem encaminhada pelo Brave", "info"),
    "browser_inbox_recovered": ("Leitura do navegador recuperada", "good"),
    "session_revoked": ("Sessão revogada", "danger"),
    "shutdown": ("Serviço interrompido", "warning"),
}
JSON_HEADER = "application/json; charset=utf-8"

def probe(url, timeout=0.9):
    try:
        with urlopen(url, timeout=timeout) as r:
            return {"ok": True, "code": r.status}
    except HTTPError as e:
        return {"ok": e.code in (401, 403), "code": e.code}
    except (URLError, OSError, TimeoutError):
        return {"ok": False, "code": None}

def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, UnicodeError):
        return {}

def proc(cmd, timeout=1.7):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""

def unit_states():
    rows = proc(["systemctl", "--user", "show", *SYSTEMD_UNITS, "-p", "Id", "-p", "ActiveState", "-p", "MainPID"])
    found = {}
    item = {}
    for line in rows.splitlines() + [""]:
        if not line:
            if item.get("Id") in SYSTEMD_UNITS:
                found[item["Id"]] = {
                    "running": item.get("ActiveState") == "active",
                    "pid": int(item.get("MainPID", "0") or "0")
                }
            item = {}
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            item[k] = v
    return found

def extract_events(limit=45):
    try:
        with LOG.open(encoding="utf-8", errors="replace") as handle:
            rows = list(deque(handle, maxlen=160))
    except OSError:
        return []
    result = []
    for line in rows:
        stamp, sep, name = line.strip().partition(" ")
        if not sep or not VALID_EVENT.fullmatch(name):
            continue
        try:
            ts = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
            when = ts.astimezone().strftime("%H:%M:%S")
            iso = ts.isoformat()
        except ValueError:
            continue
        if name.startswith("reply_failed:"):
            label, severity = "Falha ao confirmar resposta", "danger"
            code = name.split(":", 1)[1]
            if code == "brave_delivery_not_verified_in_web":
                label = "Envio não confirmado no WhatsApp Web"
            elif code == "dsh_timeout":
                label = "Modelo excedeu limite de tempo"
            elif code == "browser_target_not_self":
                label = "Identificador do destinatário rejeitado"
        elif name.startswith("browser_inbox_poll_error_"):
            label, severity = "Leitor Brave indisponível", "warning"
        elif name.startswith("self_chat_upsert_"):
            label, severity = "Evento no dispositivo vinculado", "neutral"
        elif name.startswith("wa_reconnecting_"):
            label, severity = "WhatsApp reconectando", "warning"
        else:
            label, severity = LABELS.get(name, ("Evento do MCF", "neutral"))
        result.append({"time": when, "iso": iso, "code": name, "label": label, "level": severity})
    return result[-limit:]

def extract_traces(limit=160):
    result = []
    try:
        files = sorted(TRACE_DIR.glob("*.jsonl"), reverse=True)[:7]
    except OSError:
        return []
    allowed_text = ("profile", "model", "provider", "transport", "purpose", "errorCode",
                    "eventType", "phase", "source")
    allowed_numbers = ("durationMs", "timeoutMs", "pid", "exitCode", "inputChars",
                       "outputChars", "stderrBytes")
    for path in reversed(files):
        try:
            with path.open(encoding="utf-8", errors="replace") as handle:
                rows = deque(handle, maxlen=limit)
        except OSError:
            continue
        for line in rows:
            try:
                raw = json.loads(line)
                trace_id = raw.get("traceId", "")
                if not re.fullmatch(r"[0-9a-f-]{36}", trace_id, re.I):
                    continue
                stamp = datetime.fromisoformat(raw.get("at", "").replace("Z", "+00:00"))
                item = {
                    "traceId": trace_id,
                    "at": stamp.astimezone().isoformat(),
                    "time": stamp.astimezone().strftime("%H:%M:%S"),
                    "component": raw.get("component", ""),
                    "stage": raw.get("stage", ""),
                    "outcome": raw.get("outcome", "")
                }
                if not all(re.fullmatch(r"[A-Za-z0-9_.:/+-]{1,80}", item[k]) for k in ("component", "stage", "outcome")):
                    continue
                for key in allowed_text:
                    value = raw.get(key)
                    if isinstance(value, str) and len(value) <= 80 and re.fullmatch(r"[A-Za-z0-9_.:/+-]+", value):
                        item[key] = value
                for key in allowed_numbers:
                    value = raw.get(key)
                    if isinstance(value, int) and value >= 0:
                        item[key] = value
                result.append(item)
            except (ValueError, TypeError, AttributeError):
                continue
    result.sort(key=lambda x: x["at"])
    return result[-limit:]


def selected_model():
    # Read only the non-secret agent default-model block. Never load provider credentials.
    try:
        import yaml
        data = yaml.safe_load(CFG.read_text(encoding="utf-8"))
        block = next(x for x in data if x.get("id") == "agent-default-model")
        cfg = block.get("config") or {}
        value = cfg.get("model", "")
        provider = cfg.get("provider", "")
        if not isinstance(value, str) or len(value) > 100 or not re.fullmatch(r"[a-zA-Z0-9._/:+-]+", value):
            return {"provider": "", "model": ""}
        if not isinstance(provider, str) or len(provider) > 30 or not re.fullmatch(r"[a-zA-Z0-9._:-]*", provider):
            provider = ""
        return {"provider": provider, "model": value}
    except Exception:
        return {"provider": "", "model": ""}

def running_dsh():
    out = proc(["ps", "-eo", "pid=,etime=,args="], timeout=1.5)
    result = []
    for line in out.splitlines():
        if "--profile mcf-whatsapp-dsh" not in line:
            continue
        if "ps -eo" in line or "grep " in line:
            continue
        match = re.match(r"\s*(\d+)\s+(\S+)\s+(.+)", line)
        if not match:
            continue
        cmd = match.group(3)
        # Count only actual DSH runtime processes, never unrelated shell or grep commands.
        if not ("/dsh " in cmd or cmd.startswith("dsh ")):
            continue
        result.append({"pid": int(match.group(1)), "elapsed": match.group(2)})
    return result[:5]

def router_activity():
    out = proc(["journalctl", "--user", "-u", "mcf-9router.service",
                "-n", "180", "-o", "cat", "--no-pager"], timeout=1.4)
    return {
        "recent_done": len(re.findall(r"\bDONE\b", out)),
        "recent_timeout": len(re.findall(r"\bTIMEOUT\b", out)),
        "recent_fail": len(re.findall(r"\bFAILED\b", out)),
        "step5_mentions": out.lower().count("step-5-preview"),
        "sample_scope": "últimas 180 linhas (não representam todas as chamadas)"
    }

def cdp_snapshot():
    result = {"available": False, "whatsapp_pages": 0, "worker_count": 0,
              "target_state": "unavailable", "page_title": "", "browser_pid": 0}
    try:
        with urlopen("http://127.0.0.1:9227/json/list", timeout=0.8) as response:
            targets = json.load(response)
        if not isinstance(targets, list):
            return result
        pages = []
        workers = 0
        for item in targets:
            if not isinstance(item, dict):
                continue
            if item.get("type") in ("worker", "service_worker"):
                workers += 1
            if item.get("type") != "page":
                continue
            try:
                parsed = urlsplit(item.get("url", ""))
                if parsed.scheme == "https" and parsed.hostname == "web.whatsapp.com":
                    pages.append(item)
            except (TypeError, ValueError):
                continue
        result.update({
            "available": True,
            "whatsapp_pages": len(pages),
            "worker_count": workers,
            "target_state": "unique" if len(pages) == 1 else "ambiguous" if len(pages) > 1 else "missing",
            "page_title": re.sub(r"[^A-Za-z0-9 .()_-]", "", str(pages[0].get("title", "")))[:80] if len(pages) == 1 else ""
        })
        for line in proc(["ps", "-C", "brave", "-o", "pid=,args="], timeout=0.8).splitlines():
            match = re.match(r"\s*(\d+)\s+(.+)", line)
            if match and "--remote-debugging-port=9227" in match.group(2) and "--type=" not in match.group(2) and ".config/mcf-wa-browser" in match.group(2):
                result["browser_pid"] = int(match.group(1))
                break
        return result
    except (URLError, OSError, ValueError, TimeoutError):
        return result


def memory():
    try:
        info = {}
        for line in Path("/proc/meminfo").read_text().splitlines():
            key, _, text = line.partition(":")
            if key in ("MemTotal", "MemAvailable"):
                info[key] = int(text.strip().split()[0])
        return {"total_gib": round(info.get("MemTotal", 0) / 1048576, 1),
                "available_gib": round(info.get("MemAvailable", 0) / 1048576, 1)}
    except (OSError, ValueError):
        return {}

def snapshot():
    wa = read_json(STATE)
    status = {}
    try:
        with urlopen("http://127.0.0.1:38766/api/local-status", timeout=1) as r:
            status = json.load(r)
    except (URLError, OSError, ValueError, TimeoutError):
        status = {}
    units = unit_states()
    web = probe("http://127.0.0.1:3080/", timeout=0.7)
    router = probe("http://127.0.0.1:20128/v1/models", timeout=0.7)
    cdpt = probe("http://127.0.0.1:9227/json/version", timeout=0.7)
    events = extract_events()
    last_prompt = next((e for e in reversed(events) if e["code"] == "accepted_prompt"), None)
    last_answer = next((e for e in reversed(events) if e["code"] == "reply_success" or e["code"].startswith("reply_failed:")), None)
    return {
        "now": datetime.now().astimezone().isoformat(),
        "mode": "SOMENTE LEITURA · SEM CONTEÚDO DAS MENSAGENS",
        "services": units,
        "whatsapp": {
            "connected": status.get("connected", False),
            "phase": str(status.get("phase", "indisponível"))[:35],
            "armed": bool(status.get("armed", wa.get("armed", False))),
            "processing": bool(status.get("processing", False)),
            "natural": bool(wa.get("naturalMode", False)),
            "sent": int(wa.get("processed", 0)),
            "failed": int(wa.get("failed", 0)),
            "transport": str(status.get("replyTransport", ""))[:25],
            "has_persistent_dsh_session": bool(wa.get("sessionId"))
        },
        "browser": cdp_snapshot(),
        "channels": {
            "brave_web": cdpt["ok"],
            "dsh_web": web["ok"],
            "dsh_web_http_code": web["code"],
            "router_models": router["ok"],
            "router_models_http_code": router["code"]
        },
        "model": selected_model(),
        "dsh_processes": running_dsh(),
        "router_activity": router_activity(),
        "machine": {"memory": memory(), "load_1min": round(os.getloadavg()[0], 2)},
        "last_prompt": last_prompt,
        "last_answer": last_answer,
        "events": events,
        "traces": extract_traces(),
        "warning": ("O envio pode falhar mesmo quando o modelo responde. "
                    "A confirmação da ponte não é comprovante de leitura no celular.")
    }

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # Never log querystrings, IP addresses, or user data.
        pass
    def reply(self, code, data, content_type):
        body = data if isinstance(data, bytes) else data.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; "
                         "connect-src 'self'; img-src 'none'; frame-ancestors 'none'")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        remote = self.client_address[0]
        host = self.headers.get("Host", "").lower()
        local = remote in ("127.0.0.1", "::1") and host in ("127.0.0.1:38767", "localhost:38767")
        # Tailscale Serve proxies locally and injects the authenticated tailnet identity.
        # Keep the dashboard private: loopback proxy + exact owner identity + expected host.
        tailnet_host = host in ("mcf-leo-n43sm.tail582305.ts.net", "mcf-leo-n43sm.tail582305.ts.net:8513")
        if not local and not (remote in ("127.0.0.1", "::1") and tailnet_host):
            return self.reply(403, "Forbidden", "text/plain")
        if not local:
            try:
                identity = self.headers.get("Tailscale-User-Login", "").strip().lower()
                status = json.loads(proc(["tailscale", "status", "--json"], timeout=2.5) or "{}")
                uid = str((status.get("Self") or {}).get("UserID", ""))
                owner = ((status.get("User") or {}).get(uid) or {}).get("LoginName", "").strip().lower()
            except Exception:
                identity, owner = "", ""
            if not owner or identity != owner:
                return self.reply(403, "Forbidden", "text/plain")
        path = self.path.partition("?")[0]
        if path == "/":
            return self.reply(200, WEB.read_bytes(), "text/html; charset=utf-8")
        if path == "/api/state":
            return self.reply(200, json.dumps(snapshot(), ensure_ascii=False).encode("utf-8"), JSON_HEADER)
        return self.reply(404, "Not Found", "text/plain")
    def do_POST(self):
        self.reply(405, "Read-only", "text/plain")

if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    try:
        server.serve_forever(poll_interval=0.4)
    finally:
        server.server_close()
