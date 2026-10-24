import importlib.util
import json
import os
import pathlib
import shutil
import signal
import tempfile
import unittest
from unittest.mock import patch
import subprocess

spec = importlib.util.spec_from_file_location("relay_lab_manager", pathlib.Path(__file__).with_name("chat-agent-relay-lab.py"))
manager = importlib.util.module_from_spec(spec)
spec.loader.exec_module(manager)

class LabReadinessCleanupTest(unittest.TestCase):
    def test_failed_readiness_terminates_the_actual_spawned_server(self):
        root = pathlib.Path(tempfile.mkdtemp(prefix="mcf-relay-lab-"))
        root.chmod(0o700)
        (root / "data").mkdir(mode=0o700)
        (root / "data/postmaster.pid").write_text("fixture: no PostgreSQL process is started in this test")
        (root / "session").mkdir(mode=0o700)
        main = root / "unhealthy-server.mjs"
        main.write_text("setInterval(() => {}, 1000);")
        (root / "connection.json").write_text(json.dumps({"databaseUrl": "postgresql://unused:unused@127.0.0.1:1/unused", "binDir": str(root), "libDir": str(root)}))
        state = {"root": str(root), "node": shutil.which("node"), "main": str(main), "httpPort": 12345}
        try:
            # Readiness failure is injected at the I/O boundary; the server child is a real OS process.
            with patch.object(manager.subprocess, "run", return_value=subprocess.CompletedProcess([], 1, "", "")), patch.object(manager.time, "sleep", return_value=None):
                with self.assertRaisesRegex(RuntimeError, "SERVER_READY_TIMEOUT"):
                    manager.launch(state)
            self.assertFalse(manager.alive(state), "FAILED_READINESS_LEFT_A_LIVE_SERVER")
        finally:
            if manager.alive(state):
                os.kill(state["serverPid"], signal.SIGTERM)
                try:
                    os.waitpid(state["serverPid"], 0)
                except ChildProcessError:
                    pass
            shutil.rmtree(root)

if __name__ == "__main__":
    unittest.main()
