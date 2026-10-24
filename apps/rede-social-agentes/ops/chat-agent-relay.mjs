#!/usr/bin/env node
/* global fetch, AbortSignal */
// Connector client only: transports JSON; never executes a task or opens a browser.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import { setTimeout } from 'node:timers';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const hex = /^[a-f0-9]{64}$/;
function privateJSON(file, missing = false) {
  let fd;
  try {
    if (!path.isAbsolute(file) || fs.realpathSync(file) !== file) throw Error();
    const parent = fs.statSync(path.dirname(file));
    if (!parent.isDirectory() || parent.uid !== process.getuid() || (parent.mode & 0o077) !== 0)
      throw Error();
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    const s = fs.fstatSync(fd);
    if (!s.isFile() || s.uid !== process.getuid() || (s.mode & 0o077) !== 0 || s.size > 65536)
      throw Error();
    return JSON.parse(fs.readFileSync(fd, 'utf8'));
  } catch (e) {
    if (missing && e.code === 'ENOENT') return Object.create(null);
    throw Error('PRIVATE_FILE_INVALID', { cause: e });
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}
function saveCache(file, value) {
  const temp = file + '.tmp-' + crypto.randomBytes(8).toString('hex');
  try {
    fs.writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, file);
  } finally {
    try {
      fs.unlinkSync(temp);
    } catch {
      /* temporary file already removed */
    }
  }
}
async function stdin() {
  let text = '',
    bytes = 0;
  for await (const b of process.stdin) {
    bytes += b.length;
    if (bytes > 32768) throw Error('INPUT_TOO_LARGE');
    text += b.toString();
  }
  const obj = JSON.parse(text || '{}');
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('INPUT_INVALID');
  return obj;
}
async function main() {
  const args = process.argv.slice(2);
  if (args[0] !== '--config' || !args[1] || !args[2]) throw Error('USAGE_INVALID');
  const file = args[1],
    op = args[2],
    config = privateJSON(file);
  if (
    Object.keys(config).sort().join(',') !== 'expiresAt,role,runId,token,url' ||
    !hex.test(config.token) ||
    !uuid.test(config.runId) ||
    !['coordinator', 'implementation', 'review', 'validation'].includes(config.role)
  )
    throw Error('CONFIG_INVALID');
  const ttl = Date.parse(config.expiresAt) - Date.now();
  if (!Number.isFinite(ttl) || ttl <= 0 || ttl > 86400000) throw Error('CONFIG_EXPIRED');
  const url = new URL(config.url);
  if (
    url.protocol !== 'http:' ||
    url.hostname !== '127.0.0.1' ||
    Number(url.port) <= 1024 ||
    Number(url.port) > 65535 ||
    url.pathname !== '/v1/mcf/chat-relay/command' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw Error('ENDPOINT_INVALID');
  const permitted =
    config.role === 'coordinator'
      ? ['status', 'enqueue', 'accept', 'requeue', 'control']
      : ['status', 'claim', 'poll', 'heartbeat', 'submit', 'block'];
  if (!permitted.includes(op)) throw Error('ROLE_OPERATION_FORBIDDEN');
  let seconds = 0;
  if (op === 'poll') {
    if (args.length === 3) seconds = 60;
    else if (args.length === 5 && args[3] === '--seconds' && /^[0-9]+$/.test(args[4]))
      seconds = Number(args[4]);
    else throw Error('POLL_LIMIT_INVALID');
    if (seconds > 300) throw Error('POLL_LIMIT_INVALID');
  } else if (args.length !== 3) throw Error('USAGE_INVALID');
  const cacheFile = file + '.leases.json',
    cache = privateJSON(cacheFile, true);
  if (
    !cache ||
    typeof cache !== 'object' ||
    Array.isArray(cache) ||
    Object.keys(cache).length > 200
  )
    throw Error('LEASE_CACHE_INVALID');
  for (const [id, entry] of Object.entries(cache)) {
    if (
      !uuid.test(id) ||
      !entry ||
      !Number.isSafeInteger(entry.version) ||
      entry.version < 1 ||
      !hex.test(entry.leaseToken)
    )
      throw Error('LEASE_CACHE_INVALID');
  }
  const input = await stdin();
  if (
    Object.hasOwn(input, 'op') ||
    Object.hasOwn(input, 'leaseToken') ||
    (Object.hasOwn(input, 'version') && config.role !== 'coordinator')
  )
    throw Error('INPUT_CAPABILITY_FORBIDDEN');
  if (['claim', 'poll', 'status'].includes(op) && Object.keys(input).length)
    throw Error('INPUT_INVALID');
  let command = { op: op === 'poll' ? 'claim' : op, ...input };
  if (['heartbeat', 'submit', 'block'].includes(op)) {
    const lease = cache[input.taskId];
    if (!lease) throw Error('LEASE_NOT_CACHED');
    command = { ...command, version: lease.version, leaseToken: lease.leaseToken };
  }
  async function request() {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + config.token },
      body: JSON.stringify(command),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    let length = 0,
      chunks = [];
    for await (const chunk of response.body) {
      length += chunk.length;
      // Bounded for 200 tasks with separate 32 KiB specs and results.
      if (length > 16 * 1024 * 1024) throw Error('RESPONSE_TOO_LARGE');
      chunks.push(Buffer.from(chunk));
    }
    if (!response.ok) throw Error('RELAY_REQUEST_REJECTED');
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('RESPONSE_INVALID');
    if (command.op === 'claim' && data.task !== null) {
      const t = data.task;
      if (
        !t ||
        !uuid.test(t.id) ||
        !Number.isSafeInteger(t.version) ||
        t.version < 1 ||
        !hex.test(t.leaseToken)
      )
        throw Error('CLAIM_INVALID');
      cache[t.id] = { version: t.version, leaseToken: t.leaseToken };
      saveCache(cacheFile, cache);
    }
    return data;
  }
  let data;
  const deadline = Date.now() + seconds * 1000;
  do {
    data = await request();
    if (op !== 'poll' || data.task || Date.now() >= deadline) break;
    await new Promise((r) => setTimeout(r, Math.min(1500, Math.max(0, deadline - Date.now()))));
  } while (Date.now() <= deadline);
  const secrets = [config.token, ...Object.values(cache).map((x) => x.leaseToken)];
  function redact(value) {
    if (Array.isArray(value)) return value.map(redact);
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value)
          .filter(
            ([k]) =>
              !['leaseToken', 'token', 'credentials', 'authorization', 'lease_hash'].includes(k),
          )
          .map(([k, v]) => [k, redact(v)]),
      );
    if (typeof value === 'string') {
      for (const secret of secrets) value = value.split(secret).join('[REDACTED]');
    }
    return value;
  }
  process.stdout.write(JSON.stringify(redact(data)) + '\n');
}
main().catch(() => {
  process.stderr.write(
    JSON.stringify({
      code: 'RELAY_CLIENT_REJECTED',
      message: 'Request failed closed; verify private configuration, lease and channel status.',
    }) + '\n',
  );
  process.exitCode = 1;
});
