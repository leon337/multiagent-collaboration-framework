import test from "node:test";
import assert from "node:assert/strict";
import { apply } from "./preset.mjs";
import { RelayQueue } from "./policy.mjs";
test("preset exposes only relay status/dispatch and execution guard denies inherited tools", async () => {
  const tools = new Map();
  let guard, restriction, prompt;
  const q = new RelayQueue();
  const ctx = {
    effect: (f) => f(),
    tools: {
      presentAs: () => {},
      schemas: () => [{ name: "bash" }],
      guard: (f) => {
        guard = f;
        return () => {};
      },
      restrict: (v) => {
        restriction = v;
        return () => {};
      },
      register: (d) => {
        tools.set(d.name, d);
        return () => {};
      },
    },
    systemPrompt: {
      section: (v) => {
        prompt = v.text;
        return () => {};
      },
      getSectionOrder: () => 0,
    },
    mcfRelay: { status: () => q.status(), dispatch: (id) => q.dispatch(id) },
  };
  apply(ctx);
  assert.deepEqual([...tools.keys()].sort(), [
    "relay_dispatch",
    "relay_status",
  ]);
  assert.deepEqual(restriction, { deny: ["bash"] });
  assert.equal(guard({ name: "bash" }), "MCF_RELAY_TOOL_DENIED");
  assert.equal(guard({ name: "relay_dispatch" }), undefined);
  assert.match(prompt, /LEANDRO/);
  assert.match(prompt, /BLOCKED_CHANNEL/);
});
