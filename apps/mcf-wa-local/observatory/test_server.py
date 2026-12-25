#!/usr/bin/env python3
"""Smoke and safety checks for the localhost-only MCF observation dashboard."""
import json
import io
import re
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch
import importlib.util

ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("observatory",ROOT/"server.py")
monitor=importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)

class MonitorSafetyTests(unittest.TestCase):
    def test_event_allowlist_excludes_chat_and_tokens(self):
        self.assertTrue(monitor.VALID_EVENT.fullmatch("accepted_prompt"))
        self.assertTrue(monitor.VALID_EVENT.fullmatch("reply_failed:brave_delivery_not_verified_in_web"))
        for malicious in ["received_private_message Hello", "sk-proj-secret123", "reply_success\nsecret",
                          "MESTRE: texto do usuário", "password=abc", "api_key=example"]:
            self.assertIsNone(monitor.VALID_EVENT.fullmatch(malicious))
    def test_model_is_identifier_not_provider_credentials(self):
        out=monitor.selected_model()
        self.assertIn(out["provider"], ("mcf-9router", "nvidia", ""))
        self.assertNotIn("apiKey",out)
        self.assertNotIn("token",out)
        self.assertRegex(out["provider"], r"^[a-zA-Z0-9._:-]*$")
        self.assertRegex(out["model"], r"^[a-zA-Z0-9._/:+-]*$")
    def test_snapshot_exposes_no_message_body(self):
        data=monitor.snapshot()
        self.assertIsInstance(data["events"],list)
        self.assertEqual(data["mode"],"SOMENTE LEITURA · SEM CONTEÚDO DAS MENSAGENS")
        for item in data["events"]:
            self.assertSetEqual(set(item),{"time","iso","code","label","level"})
            self.assertRegex(item["code"],r"^[a-zA-Z0-9_.:-]+$")
        for key in ("password","cookie","secret","api_key","chat_messages"):
            self.assertNotIn(key, json.dumps(data).lower())
    def test_http_read_only_and_host_fence(self):
        base="http://127.0.0.1:38767"
        with urllib.request.urlopen(base+"/api/state",timeout=4) as r:
            self.assertEqual(r.status,200)
            self.assertEqual(r.headers.get("Cache-Control"),"no-store")
            self.assertIsInstance(json.load(r)["whatsapp"]["connected"],bool)
        request=urllib.request.Request(base+"/api/state",headers={"Host":"evil.example"})
        with self.assertRaises(urllib.error.HTTPError) as ex:
            urllib.request.urlopen(request,timeout=4)
        self.assertEqual(ex.exception.code,403)
        post=urllib.request.Request(base+"/api/state",data=b"{}",method="POST")
        with self.assertRaises(urllib.error.HTTPError) as ex:
            urllib.request.urlopen(post,timeout=4)
        self.assertEqual(ex.exception.code,405)
    def test_cdp_snapshot_reports_only_safe_page_metadata(self):
        targets=[
            {"id":"p1","type":"page","title":"WhatsApp Business","url":"https://web.whatsapp.com/","webSocketDebuggerUrl":"ws://127.0.0.1/p1"},
            {"id":"sw","type":"service_worker","title":"Service Worker","url":"https://web.whatsapp.com/sw.js"},
            {"id":"evil","type":"page","title":"Fake","url":"https://web.whatsapp.com.evil.test/"},
        ]
        payload=io.BytesIO(json.dumps(targets).encode())
        with patch.object(monitor,"urlopen",return_value=payload), patch.object(monitor,"proc",return_value="4321 /opt/brave.com/brave/brave --user-data-dir=/home/leo/.config/mcf-wa-browser --remote-debugging-port=9227"):
            out=monitor.cdp_snapshot()
        self.assertTrue(out["available"])
        self.assertEqual(out["target_state"],"unique")
        self.assertEqual(out["whatsapp_pages"],1)
        self.assertEqual(out["worker_count"],1)
        self.assertEqual(out["page_title"],"WhatsApp Business")
        self.assertEqual(out["browser_pid"],4321)
        self.assertNotIn("url",out)
        self.assertNotIn("webSocketDebuggerUrl",json.dumps(out))
    def test_cdp_snapshot_flags_duplicate_tabs_without_selecting_one(self):
        targets=[
            {"type":"page","title":"WhatsApp","url":"https://web.whatsapp.com/"},
            {"type":"page","title":"WhatsApp login","url":"https://web.whatsapp.com/login/"},
        ]
        with patch.object(monitor,"urlopen",return_value=io.BytesIO(json.dumps(targets).encode())), patch.object(monitor,"proc",return_value=""):
            out=monitor.cdp_snapshot()
        self.assertEqual(out["target_state"],"ambiguous")
        self.assertEqual(out["whatsapp_pages"],2)
        self.assertEqual(out["page_title"],"")
    def test_active_services_are_read_only(self):
        self.assertEqual(monitor.HOST,"127.0.0.1")
        self.assertEqual(monitor.PORT,38767)
        src=(ROOT/"server.py").read_text()
        self.assertNotIn("create_subprocess_shell",src)
        self.assertNotIn("Popen(",src)
        self.assertNotIn("os.system(",src)

if __name__=="__main__":
    unittest.main()
