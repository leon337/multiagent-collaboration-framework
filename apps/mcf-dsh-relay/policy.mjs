import { createHash, timingSafeEqual } from "node:crypto";
const recipients = new Set(["Gabriel", "Ricardo", "Renato"]);
const states = new Set(["QUEUED", "BLOCKED_CHANNEL", "EXPIRED"]);
const keys = ["id", "missionId", "to", "text", "expiresAt", "hopCount"];
const clone = (v) => structuredClone(v);
const digest = (v) =>
  createHash("sha256")
    .update(JSON.stringify(keys.map((k) => v[k])))
    .digest("hex");
function check(v, time) {
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    Object.keys(v).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(v, k))
  )
    throw Error("INVALID_ENVELOPE");
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      v.id,
    ) ||
    v.missionId !== "MCF-DSH-RELAY-001" ||
    !recipients.has(v.to)
  )
    throw Error("INVALID_SCOPE");
  if (
    typeof v.text !== "string" ||
    !v.text.trim() ||
    Buffer.byteLength(v.text) > 8000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v.text)
  )
    throw Error("INVALID_MESSAGE");
  if (
    /Bearer\s+\S+|\bsk-[A-Za-z0-9_-]{16,}|(?:DATABASE_URL|API_KEY|PASSWORD|SECRET|TOKEN)\s*[:=]|postgres(?:ql)?:\/\/[^\s]+:[^\s]+@/i.test(
      v.text,
    )
  )
    throw Error("SECRET_SHAPED_MESSAGE");
  const expiry = Date.parse(v.expiresAt);
  if (
    typeof v.expiresAt !== "string" ||
    !Number.isFinite(expiry) ||
    expiry <= time ||
    expiry > time + 600000 ||
    !Number.isInteger(v.hopCount) ||
    v.hopCount < 0 ||
    v.hopCount > 1
  )
    throw Error("INVALID_TTL_OR_HOPS");
}
export function allowedTool(name) {
  return name === "relay_status" || name === "relay_dispatch";
}
export function authorized(req, token, port) {
  const supplied = req.headers["x-mcf-relay"];
  return (
    req.socket.remoteAddress === "127.0.0.1" &&
    req.headers.host === "127.0.0.1:" + port &&
    !Object.hasOwn(req.headers, "origin") &&
    !req.url.includes("?") &&
    typeof supplied === "string" &&
    typeof token === "string" &&
    /^[a-f0-9]{64}$/.test(supplied) &&
    /^[a-f0-9]{64}$/.test(token) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(token))
  );
}
export class RelayQueue {
  #now;
  #data;
  constructor({ now = Date.now, snapshot } = {}) {
    this.#now = now;
    this.#data = { version: 1, mode: "RUNNING", messages: [] };
    if (snapshot !== undefined) {
      if (
        !snapshot ||
        Object.keys(snapshot).sort().join() !== "messages,mode,version" ||
        snapshot.version !== 1 ||
        !["RUNNING", "STOPPED"].includes(snapshot.mode) ||
        !Array.isArray(snapshot.messages) ||
        snapshot.messages.length > 100
      )
        throw Error("INVALID_SNAPSHOT");
      const ids = new Set();
      for (const m of snapshot.messages) {
        if (
          !m ||
          Object.keys(m).sort().join() !==
            [
              "id",
              "missionId",
              "to",
              "text",
              "expiresAt",
              "hopCount",
              "from",
              "createdAt",
              "digest",
              "state",
              "deliveryConfirmed",
            ]
              .sort()
              .join() ||
          !states.has(m.state) ||
          m.deliveryConfirmed !== false ||
          m.from !== "MESTRE" ||
          !Number.isFinite(Date.parse(m.createdAt)) ||
          ids.has(m.id)
        )
          throw Error("INVALID_SNAPSHOT");
        check(
          Object.fromEntries(keys.map((k) => [k, m[k]])),
          Date.parse(m.createdAt),
        );
        if (m.digest !== digest(m)) throw Error("INVALID_SNAPSHOT_DIGEST");
        ids.add(m.id);
      }
      this.#data = clone(snapshot);
    }
  }
  enqueue(v) {
    if (this.#data.mode === "STOPPED") throw Error("STOPPED");
    check(v, this.#now());
    const old = this.#data.messages.find((m) => m.id === v.id);
    if (old) {
      if (old.digest !== digest(v)) throw Error("ID_CONFLICT");
      return clone(old);
    }
    if (this.#data.messages.length >= 100) throw Error("QUEUE_FULL");
    const row = {
      ...clone(v),
      from: "MESTRE",
      createdAt: new Date(this.#now()).toISOString(),
      digest: digest(v),
      state: "QUEUED",
      deliveryConfirmed: false,
    };
    this.#data.messages.push(row);
    return clone(row);
  }
  dispatch(id) {
    if (this.#data.mode === "STOPPED") throw Error("STOPPED");
    const row = this.#data.messages.find((m) => m.id === id);
    if (!row) throw Error("MESSAGE_NOT_FOUND");
    row.state =
      Date.parse(row.expiresAt) <= this.#now() ? "EXPIRED" : "BLOCKED_CHANNEL";
    // No permitted CHAT connector has been registered. Never infer delivery.
    return clone(row);
  }
  stop() {
    this.#data.mode = "STOPPED";
    return this.status();
  }
  status() {
    return clone(this.#data);
  }
}
