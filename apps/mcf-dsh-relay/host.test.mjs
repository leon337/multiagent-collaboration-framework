import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply } from "./host.mjs";
test("host creates only its native preset session and refuses unverified model cost without prompt", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mcf-dsh-relay-test-"));
  let api,
    prompts = 0,
    created;
  const disposers = [];
  const ctx = {
    provide: (name, value) => {
      if (name === "mcfRelayHost") api = value;
    },
    effect: (f) => {
      const v = f();
      if (typeof v === "function") disposers.push(v);
    },
    agentPresets: { list: async () => [{ id: "mcf-relay" }] },
    sessionController: {
      list: async () => ({ items: [] }),
      create: async (v) => {
        created = v;
        return { sessionId: "session-own", agentPreset: v.agentPreset };
      },
      prompt: async () => {
        prompts++;
      },
    },
    workspaceController: {
      create: async () => ({ workspace: { workspaceId: "workspace-own" } }),
    },
    agentDefaultModel: {
      currentSelection: () => ({
        provider: "test-provider",
        model: "not-proven-free",
      }),
    },
  };
  try {
    apply(ctx, { dataDir: dir, port: 0 });
    assert.ok(api);
    const setup = await api.setup();
    assert.equal(setup.agentPreset, "mcf-relay");
    assert.equal(created.agentPreset, "mcf-relay");
    assert.equal(created.workspaceId, "workspace-own");
    const training = await api.train();
    assert.equal(training.status, "BLOCKED_COST_UNVERIFIED");
    assert.equal(prompts, 0);
    assert.equal((await api.status()).realChatSessionsVerified, 0);
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(readFileSync(join(dir, "client.json")).length > 0);
  } finally {
    for (const f of disposers.reverse()) await f();
    rmSync(dir, { recursive: true, force: true });
  }
});

import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
test("durable persistence fsyncs files and directory before acknowledging STOP", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mcf-dsh-relay-test-"));
  let api;
  const dispose = [];
  const original = fs.fsyncSync;
  const kinds = [];
  const ctx = {
    provide: (n, v) => {
      if (n === "mcfRelayHost") api = v;
    },
    effect: (f) => {
      const v = f();
      if (typeof v === "function") dispose.push(v);
    },
    agentPresets: { list: async () => [{ id: "mcf-relay" }] },
    sessionController: { list: async () => ({ items: [] }) },
    workspaceController: {},
    agentDefaultModel: {
      currentSelection: () => ({ provider: "test", model: "test" }),
    },
  };
  try {
    apply(ctx, { dataDir: dir, port: 0 });
    await new Promise((r) => setTimeout(r, 20));
    fs.fsyncSync = (fd) => {
      kinds.push(fs.fstatSync(fd).isDirectory() ? "directory" : "file");
      return original(fd);
    };
    syncBuiltinESMExports();
    api.stop();
    assert.deepEqual(kinds, ["file", "directory"]);
    assert.equal(
      JSON.parse(readFileSync(join(dir, "queue.json"))).mode,
      "STOPPED",
    );
  } finally {
    fs.fsyncSync = original;
    syncBuiltinESMExports();
    for (const f of dispose.reverse()) await f();
    rmSync(dir, { recursive: true, force: true });
  }
});
