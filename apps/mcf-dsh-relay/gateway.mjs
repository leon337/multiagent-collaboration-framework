import { createServer } from "node:http";
import { authorized } from "./policy.mjs";
export function createGateway({ token, port, controller }) {
  const server = createServer(async (req, res) => {
    const reply = (status, value) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store, private",
        "x-content-type-options": "nosniff",
      });
      res.end(JSON.stringify(value));
    };
    if (!authorized(req, token, port || server.address().port))
      return reply(403, { error: "ACCESS_DENIED" });
    try {
      if (req.method === "GET" && req.url === "/status")
        return reply(200, await controller.status());
      const op = {
        "/setup": "setup",
        "/enqueue": "enqueue",
        "/train": "train",
        "/stop": "stop",
      }[req.url];
      if (req.method !== "POST" || !op || typeof controller[op] !== "function")
        return reply(404, { error: "ROUTE_NOT_FOUND" });
      if (req.headers["content-type"] !== "application/json")
        return reply(415, { error: "JSON_REQUIRED" });
      let chunks = [],
        size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16384) {
          reply(413, { error: "BODY_TOO_LARGE" });
          req.resume();
          return;
        }
        chunks.push(chunk);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
      } catch {
        return reply(400, { error: "INVALID_JSON" });
      }
      if (
        op !== "enqueue" &&
        (!body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          Object.keys(body).length)
      )
        return reply(400, { error: "EMPTY_BODY_REQUIRED" });
      return reply(200, await controller[op](body));
    } catch (error) {
      const code = /^[A-Z_]+$/.test(error.message)
        ? error.message
        : "RELAY_OPERATION_FAILED";
      return reply(
        ["STOPPED", "ID_CONFLICT", "QUEUE_FULL", "AGENT_BUSY"].includes(code)
          ? 409
          : 422,
        { error: code },
      );
    }
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 5000;
  server.maxRequestsPerSocket = 100;
  return server;
}
