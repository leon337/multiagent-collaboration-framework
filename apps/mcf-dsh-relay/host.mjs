import {
  mkdirSync,
  lstatSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  chmodSync,
  unlinkSync,
  openSync,
  closeSync,
  fsyncSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { randomBytes } from "node:crypto";
import { RelayQueue } from "./policy.mjs";
import { createGateway } from "./gateway.mjs";
export const name = "mcf-relay-host";
export const inject = [
  "sessionController",
  "workspaceController",
  "agentPresets",
  "agentDefaultModel",
];
function privateDir(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const s = lstatSync(dir);
  if (
    !s.isDirectory() ||
    s.isSymbolicLink() ||
    s.uid !== process.getuid() ||
    s.mode & 0o077
  )
    throw Error("PRIVATE_DIRECTORY_REQUIRED");
}
function readPrivate(path) {
  const s = lstatSync(path);
  if (
    !s.isFile() ||
    s.isSymbolicLink() ||
    s.uid !== process.getuid() ||
    s.mode & 0o077 ||
    s.size > 2000000
  )
    throw Error("PRIVATE_FILE_REQUIRED");
  return JSON.parse(readFileSync(path, "utf8"));
}
function save(path, value) {
  const temp = path + "." + randomBytes(8).toString("hex");
  let fd;
  try {
    fd = openSync(temp, "wx", 0o600);
    writeFileSync(fd, JSON.stringify(value, null, 2) + "\n");
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(temp, path);
    const directory = openSync(dirname(path), "r");
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
  } finally {
    if (fd !== undefined) closeSync(fd);
    if (existsSync(temp)) unlinkSync(temp);
  }
}
export function apply(ctx, cfg = {}) {
  const dir = cfg.dataDir || "/home/leo/.local/state/mcf-dsh-relay";
  const port = cfg.port ?? 4331;
  privateDir(dir);
  const queueFile = join(dir, "queue.json"),
    sessionFile = join(dir, "session.json");
  let queue = new RelayQueue({
    snapshot: existsSync(queueFile) ? readPrivate(queueFile) : undefined,
  });
  let session = existsSync(sessionFile) ? readPrivate(sessionFile) : null;
  let setupFlight = null;
  const transaction = (op, arg) => {
    const next = new RelayQueue({ snapshot: queue.status() });
    const result = next[op](arg);
    save(queueFile, next.status());
    queue = next;
    return result;
  };
  const service = {
    snapshot: () => queue.status(),
    dispatch: (id) => transaction("dispatch", id),
    async setup() {
      if (setupFlight) return setupFlight;
      setupFlight = (async () => {
        const preset = (await ctx.agentPresets.list()).find(
          (p) => p.id === "mcf-relay",
        );
        if (!preset || preset.broken) throw Error("PRESET_UNAVAILABLE");
        const workspace = join(dir, "workspace");
        privateDir(workspace);
        const ws = await ctx.workspaceController.create({ path: workspace });
        if (session && session.workspaceId !== ws.workspace.workspaceId)
          throw Error("WORKSPACE_MISMATCH");
        const created = await ctx.sessionController.create({
          workspaceId: ws.workspace.workspaceId,
          agentPreset: "mcf-relay",
          ...(session ? { sessionId: session.sessionId } : {}),
        });
        if (created.agentPreset !== "mcf-relay") throw Error("PRESET_MISMATCH");
        session = {
          sessionId: created.sessionId,
          agentPreset: "mcf-relay",
          workspaceId: ws.workspace.workspaceId,
        };
        save(sessionFile, session);
        return session;
      })();
      try {
        return await setupFlight;
      } finally {
        setupFlight = null;
      }
    },
    async status() {
      const preset =
        (await ctx.agentPresets.list()).find((p) => p.id === "mcf-relay") ||
        null;
      const model = ctx.agentDefaultModel.currentSelection();
      const own = session
        ? (await ctx.sessionController.list({})).items.find(
            (x) => x.sessionId === session.sessionId,
          )
        : null;
      return {
        ...queue.status(),
        preset,
        session,
        running: own?.running ?? false,
        model: { provider: model.provider, model: model.model },
        realChatSessionsVerified: 0,
        cognitiveTraining: "NOT_RUN_COST_UNVERIFIED",
        chatConnector: "UNAVAILABLE",
        guardrails: "ENFORCED_BY_TOOL_BOUNDARY_AND_POLICY",
      };
    },
    enqueue: (body) => {
      const next = new RelayQueue({ snapshot: queue.status() });
      next.enqueue(body);
      const result = next.dispatch(body.id);
      save(queueFile, next.status());
      queue = next;
      return result;
    },
    async train() {
      await service.setup();
      return {
        status: "BLOCKED_COST_UNVERIFIED",
        promptSent: false,
        reason:
          "DSH public model metadata does not attest zero cost; no provider call or credential read was performed.",
        structuralTraining: "policy and adversarial tests only",
      };
    },
    stop: () => transaction("stop"),
  };
  // Publish only the two narrow methods needed by the agent, never setup/stop.
  ctx.provide("mcfRelay", {
    status: service.snapshot,
    dispatch: service.dispatch,
  });
  const token = randomBytes(32).toString("hex");
  const server = createGateway({ token, port, controller: service });
  ctx.effect(() => {
    server.on("error", () => {});
    server.listen(port, "127.0.0.1", () => {
      save(join(dir, "client.json"), {
        url: "http://127.0.0.1:" + server.address().port,
        token,
      });
    });
    return () => new Promise((resolve) => server.close(resolve));
  });
  // Host-only controller reference for verification; never a model capability.
  ctx.provide("mcfRelayHost", service);
}
export default { name, inject, apply };
