#!/usr/bin/env python3
"""Owns a disposable PostgreSQL + loopback MCF relay lab; never uses an existing application DB."""
import argparse, json, os, pathlib, secrets, shutil, signal, socket, subprocess, tempfile, time

REPO = pathlib.Path(__file__).resolve().parents[3]
APP = REPO / "apps/rede-social-agentes"
ROLES = ("implementation", "review", "validation")
MIN_ENV = {k: v for k, v in os.environ.items() if k in ("PATH", "LANG", "LC_ALL", "LC_CTYPE", "TZ")}

def write_private(path, value):
    path.write_text(json.dumps(value, indent=2) + "\n")
    path.chmod(0o600)

def owned(path, directory=False):
    s = path.lstat()
    if path.is_symlink() or s.st_uid != os.getuid() or s.st_mode & 0o077 or (directory and not path.is_dir()):
        raise RuntimeError("PRIVATE_PATH_INVALID")
    if path.resolve() != path:
        raise RuntimeError("PRIVATE_PATH_INVALID")

def run(cmd, cwd=None, env=None, logfile=None, timeout=180):
    result = subprocess.run(cmd, cwd=cwd, env=env or MIN_ENV, capture_output=True, text=True, timeout=timeout)
    if logfile:
        logfile.write_text(result.stdout + result.stderr)
        logfile.chmod(0o600)
    if result.returncode:
        raise RuntimeError("LAB_COMMAND_FAILED:" + pathlib.Path(str(cmd[0])).name)
    return result.stdout

def ticks(pid):
    text = pathlib.Path("/proc", str(pid), "stat").read_text()
    return text[text.rfind(")") + 2:].split()[19]

def identity(state):
    root = pathlib.Path(state["root"])
    if root.parent != pathlib.Path("/tmp") or not root.name.startswith("mcf-relay-lab-"):
        raise RuntimeError("LAB_IDENTITY_INVALID")
    owned(root, True)
    return root

def alive(state):
    try:
        return ticks(state["serverPid"]) == state["serverStartTicks"] and state["main"] in pathlib.Path("/proc", str(state["serverPid"]), "cmdline").read_bytes().decode().split("\0")
    except (OSError, KeyError):
        return False

def stop(state):
    root = identity(state)
    if pathlib.Path("/proc", str(state.get("serverPid", -1))).exists() and not alive(state):
        raise RuntimeError("REFUSE_UNRELATED_PID")
    if alive(state):
        os.kill(state["serverPid"], signal.SIGTERM)
        for _ in range(100):
            if not alive(state):
                break
            time.sleep(0.1)
        if alive(state):
            raise RuntimeError("SERVER_STOP_TIMEOUT")
    config = json.loads((root / "connection.json").read_text())
    env = dict(MIN_ENV, LD_LIBRARY_PATH=config["libDir"])
    if (root / "data/postmaster.pid").exists():
        run([config["binDir"] + "/pg_ctl", "-D", str(root / "data"), "-m", "fast", "-w", "stop"], env=env, logfile=root / "stop-postgres.log", timeout=30)

def launch(state):
    root = identity(state)
    config = json.loads((root / "connection.json").read_text())
    env = dict(MIN_ENV, DATABASE_URL=config["databaseUrl"], NODE_ENV="test", HOST="127.0.0.1", PORT=str(state["httpPort"]),
               LOG_LEVEL="error", MCF_CHAT_RELAY_ENABLED="true", MCF_CHAT_RELAY_LAB_ROOT=str(root),
               MCF_CHAT_RELAY_CONFIG_FILE=str(root / "session/server.json"),
               MCF_RECEIPT_SECRET="test-only-chat-relay-laboratory-receipt-secret-01")
    if not (root / "data/postmaster.pid").exists():
        pg_env = dict(MIN_ENV, LD_LIBRARY_PATH=config["libDir"])
        run([config["binDir"] + "/pg_ctl", "-D", str(root / "data"), "-l", str(root / "postgres.log"),
             "-o", "-h 127.0.0.1 -p " + str(config["port"]) + " -k " + str(root / "socket") + " -c shared_buffers=32MB -c max_connections=30",
             "-w", "start"], env=pg_env, logfile=root / "resume-postgres.log", timeout=30)
    log = (root / "server.log").open("a")
    os.chmod(root / "server.log", 0o600)
    try:
        proc = subprocess.Popen([state["node"], state["main"]], cwd=APP / "apps/server", env=env,
                                stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    finally:
        log.close()
    state["serverPid"], state["serverStartTicks"] = proc.pid, ticks(proc.pid)
    try:
        for _ in range(100):
            if proc.poll() is not None:
                raise RuntimeError("SERVER_START_FAILED")
            p = subprocess.run([state["node"], str(APP / "ops/chat-agent-relay.mjs"), "--config", str(root / "session/coordinator.json"), "status"],
                               input="{}", capture_output=True, text=True, env=MIN_ENV, timeout=8)
            if p.returncode == 0:
                return
            time.sleep(0.15)
        raise RuntimeError("SERVER_READY_TIMEOUT")
    except BaseException:
        # Reap only the process created by this launch attempt.
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)
        else:
            proc.wait()
        raise

def start(statefile):
    if statefile.exists():
        raise RuntimeError("STATE_EXISTS_USE_STATUS_OR_RESUME")
    if run(["git", "status", "--porcelain", "--", "apps/rede-social-agentes"], cwd=REPO).strip():
        raise RuntimeError("COMMIT_PRODUCT_FILES_BEFORE_START")
    head = run(["git", "rev-parse", "HEAD"], cwd=REPO).strip()
    root = pathlib.Path(tempfile.mkdtemp(prefix="mcf-relay-lab-"))
    root.chmod(0o700)
    state = {"root": str(root), "repository": str(REPO), "sourceHead": head, "node": shutil.which("node"),
             "main": str(APP / "apps/server/dist/chat-agent-relay-lab-main.js")}
    try:
        run([str(APP / "node_modules/.bin/tsc"), "-p", "apps/server/tsconfig.json"], cwd=APP, logfile=root / "build.log")
        run(["apt-get", "download", "postgresql-16", "postgresql-client-16", "libpq5"], cwd=root, logfile=root / "download.log")
        runtime = root / "runtime"
        runtime.mkdir()
        for package in root.glob("*.deb"):
            run(["dpkg-deb", "-x", str(package), str(runtime)])
        bindir = runtime / "usr/lib/postgresql/16/bin"
        libdir = runtime / "usr/lib/x86_64-linux-gnu"
        password = secrets.token_hex(24)
        passwordfile = root / "password"
        passwordfile.write_text(password)
        passwordfile.chmod(0o600)
        env = dict(MIN_ENV, LD_LIBRARY_PATH=str(libdir), LC_ALL="C.UTF-8", PGPASSWORD=password)
        run([str(bindir / "initdb"), "-D", str(root / "data"), "-L", str(runtime / "usr/share/postgresql/16"), "-U", "mcf_relay_lab",
             "--pwfile=" + str(passwordfile), "--auth-local=trust", "--auth-host=scram-sha-256", "--no-instructions"], env=env, logfile=root / "init.log")
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            pgport = s.getsockname()[1]
        (root / "socket").mkdir(mode=0o700)
        config = {"binDir": str(bindir), "libDir": str(libdir), "port": pgport,
                  "databaseUrl": "postgresql://mcf_relay_lab:" + password + "@127.0.0.1:" + str(pgport) + "/mcf_relay_lab"}
        write_private(root / "connection.json", config)
        run([str(bindir / "pg_ctl"), "-D", str(root / "data"), "-l", str(root / "postgres.log"),
             "-o", "-h 127.0.0.1 -p " + str(pgport) + " -k " + str(root / "socket") + " -c shared_buffers=32MB -c max_connections=30",
             "-w", "start"], env=env, logfile=root / "start-postgres.log", timeout=30)
        run([str(bindir / "createdb"), "-h", "127.0.0.1", "-p", str(pgport), "-U", "mcf_relay_lab", "mcf_relay_lab"], env=env)
        app_env = dict(MIN_ENV, DATABASE_URL=config["databaseUrl"], NODE_ENV="test", LOG_LEVEL="error",
                       MCF_CHAT_RELAY_ENABLED="true", MCF_CHAT_RELAY_LAB_ROOT=str(root),
                       MCF_RECEIPT_SECRET="test-only-chat-relay-laboratory-receipt-secret-01")
        for i in (1, 2):
            run([state["node"], "packages/database/scripts/migrate.mjs"], cwd=APP, env=app_env, logfile=root / ("migrate-" + str(i) + ".log"))
        roots = {}
        suffix = secrets.token_hex(4)
        for role in ROLES:
            target = REPO.parent / ("mcf-chat-relay-" + role + "-" + suffix)
            run(["git", "worktree", "add", "-b", "relay/" + role + "-" + suffix, str(target), head], cwd=REPO)
            roots[role] = str(target)
        state["workspaceRoots"] = roots
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            state["httpPort"] = s.getsockname()[1]
        setup = root / "setup.json"
        write_private(setup, {"workspaceRoots": roots, "url": "http://127.0.0.1:" + str(state["httpPort"]) + "/v1/mcf/chat-relay/command"})
        run([state["node"], state["main"], "--seed", str(setup)], cwd=APP / "apps/server", env=app_env, logfile=root / "seed.log")
        launch(state)
        write_private(statefile, state)
        return state
    except BaseException:
        if (root / "connection.json").exists():
            stop(state)
        if root.exists():
            shutil.rmtree(root)
        raise

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("start", "status", "stop", "resume", "destroy"))
    parser.add_argument("--state", type=pathlib.Path, default=pathlib.Path.home() / ".local/state/mcf-chat-agent-relay/current.json")
    args = parser.parse_args()
    args.state.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    owned(args.state.parent, True)
    if args.command == "start":
        state = start(args.state)
    else:
        owned(args.state)
        state = json.loads(args.state.read_text())
        root = identity(state)
        if args.command == "stop":
            stop(state)
        elif args.command == "resume":
            if not alive(state):
                try:
                    launch(state)
                except BaseException:
                    stop(state)
                    write_private(args.state, state)
                    raise
                write_private(args.state, state)
        elif args.command == "destroy":
            stop(state)
            shutil.rmtree(root)
            args.state.unlink()
            print(json.dumps({"status": "DESTROYED", "workerWorktrees": "PRESERVED"}))
            return
    public = json.loads((pathlib.Path(state["root"]) / "session/public.json").read_text())
    print(json.dumps({"status": "RUNNING" if alive(state) else "STOPPED", "stateFile": str(args.state),
                      "sessionDir": str(pathlib.Path(state["root"]) / "session"), "sourceHead": state["sourceHead"], **public}))
if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(json.dumps({"status": "FAIL", "code": str(error).split(":")[0] if isinstance(error, RuntimeError) else "LAB_MANAGER_FAILED"}))
        raise SystemExit(1)
