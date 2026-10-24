import test from "node:test";
import assert from "node:assert/strict";
import { Context } from "/home/leo/Aplicativos/dsh/node_modules/@deepseek-ai/cordis/lib/index.js";
import {
  createScope,
  bindScopeParent,
} from "/home/leo/Aplicativos/dsh/node_modules/@deepseek-ai/dsh-scope/lib/index.js";
import { SystemPrompt } from "/home/leo/Aplicativos/dsh/node_modules/@deepseek-ai/dsh-system-prompt/lib/index.js";
import {
  ToolRuntime,
  defineTool,
} from "/home/leo/Aplicativos/dsh/node_modules/@deepseek-ai/dsh-tools/lib/index.js";
import { apply } from "./preset.mjs";
test("real DSH parent-child scopes preserve relay tools and isolate other agents", async () => {
  const ctx = new Context();
  new SystemPrompt(ctx, {});
  new ToolRuntime(ctx, { mode: "native" });
  ctx.provide("mcfRelay", {
    status: () => ({ mode: "RUNNING", messages: [] }),
    dispatch: () => {
      throw Error("MESSAGE_NOT_FOUND");
    },
  });
  const fixture = (name) =>
    defineTool({
      name,
      description: "Harmless forbidden fixture",
      parameters: {},
      output: {
        schema: { type: "json" },
        render: (_a, v) => [{ type: "text", text: JSON.stringify(v) }],
      },
      async execute() {
        return { executed: true };
      },
    });
  ctx.tools.register(fixture("forbidden_fixture"));
  const pk = {},
    ck = {},
    uk = {};
  const p = createScope(ctx, pk),
    c = createScope(ctx, ck),
    u = createScope(ctx, uk);
  bindScopeParent(ck, pk);
  try {
    apply(p.ctx);
    assert.deepEqual(
      ctx.tools
        .schemas(ck)
        .map((x) => x.name)
        .sort(),
      ["relay_dispatch", "relay_status"],
    );
    assert.ok(ctx.tools.get("relay_status", ck));
    assert.ok(ctx.tools.get("relay_dispatch", ck));
    assert.equal(ctx.tools.get("forbidden_fixture", ck), undefined);
    assert.equal(
      ctx.tools.guardReason({ name: "forbidden_fixture", agent: ck }),
      "MCF_RELAY_TOOL_DENIED",
    );
    assert.equal(
      ctx.tools.guardReason({ name: "relay_status", agent: ck }),
      undefined,
    );
    assert.ok(ctx.tools.get("forbidden_fixture", uk));
    assert.equal(
      ctx.tools.guardReason({ name: "forbidden_fixture", agent: uk }),
      undefined,
    );
    ctx.tools.register(fixture("late_fixture"));
    assert.equal(
      ctx.tools.guardReason({ name: "late_fixture", agent: ck }),
      "MCF_RELAY_TOOL_DENIED",
    );
  } finally {
    await u.dispose();
    await c.dispose();
    await p.dispose();
  }
});
