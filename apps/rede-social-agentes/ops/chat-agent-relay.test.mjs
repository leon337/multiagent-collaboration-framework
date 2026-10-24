import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
const cli = fileURLToPath(new URL('./chat-agent-relay.mjs', import.meta.url));
const token = 'a'.repeat(64),
  lease = 'b'.repeat(64),
  task = '11111111-1111-4111-8111-111111111111';
async function fixture(handler) {
  const root = mkdtempSync(join(tmpdir(), 'mcf-relay-cli-test-'));
  chmodSync(root, 0o700);
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push({ headers: req.headers, body: JSON.parse(body || '{}'), url: req.url });
    handler(req, res, requests.at(-1));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const config = {
    url: 'http://127.0.0.1:' + server.address().port + '/v1/mcf/chat-relay/command',
    token,
    role: 'implementation',
    runId: task,
    expiresAt: new Date(Date.now() + 60000).toISOString(),
  };
  const file = join(root, 'implementation.json');
  writeFileSync(file, JSON.stringify(config), { mode: 0o600 });
  async function run(op, input = {}, extra = []) {
    return new Promise((resolve, reject) => {
      const p = spawn(process.execPath, [cli, '--config', file, op, ...extra], {
        env: { PATH: process.env.PATH, NODE_ENV: 'test' },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      let out = '',
        err = '';
      p.stdout.on('data', (b) => (out += b));
      p.stderr.on('data', (b) => (err += b));
      p.on('error', reject);
      p.on('close', (code) => resolve({ code, out, err }));
      p.stdin.on('error', () => {});
      p.stdin.end(JSON.stringify(input));
    });
  }
  return {
    root,
    file,
    config,
    requests,
    run,
    async close() {
      await new Promise((r) => server.close(r));
      rmSync(root, { recursive: true, force: true });
    },
  };
}
function json(res, value, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
}
test('claims through HTTP, keeps tokens private and restores the lease for submission', async () => {
  const f = await fixture((_q, res, { headers, body }) => {
    assert.equal(headers.authorization, 'Bearer ' + token);
    if (body.op === 'claim')
      json(res, { task: { id: task, version: 3, leaseToken: lease, objective: 'Fixture only' } });
    else {
      assert.equal(body.leaseToken, lease);
      assert.equal(body.version, 3);
      json(res, { state: 'SUBMITTED', resultDigest: 'c'.repeat(64) });
    }
  });
  try {
    const c = await f.run('claim');
    assert.equal(c.code, 0, c.err);
    assert(!c.out.includes(lease));
    assert(!c.out.includes(token));
    assert(!c.out.includes('leaseToken'));
    const cached = JSON.parse(readFileSync(f.file + '.leases.json', 'utf8'));
    assert.equal(cached[task].leaseToken, lease);
    const s = await f.run('submit', {
      taskId: task,
      result: { summary: 'Fixture complete', commitSha: null, artifacts: [], checks: [] },
    });
    assert.equal(s.code, 0, s.err);
    assert.equal(JSON.parse(s.out).state, 'SUBMITTED');
  } finally {
    await f.close();
  }
});
test('rejects permissive credential files before making any request', async () => {
  const f = await fixture((_q, res) => json(res, {}));
  try {
    chmodSync(f.file, 0o644);
    const r = await f.run('status');
    assert.equal(r.code, 1);
    assert.equal(f.requests.length, 0);
    assert(!r.err.includes(token));
  } finally {
    await f.close();
  }
});
test('rejects non-loopback URLs and connection parameters without requests', async () => {
  const f = await fixture((_q, res) => json(res, {}));
  try {
    for (const url of [
      'http://example.test/v1/mcf/chat-relay/command',
      f.config.url + '?secret=x',
      f.config.url + '#x',
      f.config.url.replace('http://', 'http://user:pass@'),
    ]) {
      writeFileSync(f.file, JSON.stringify({ ...f.config, url }));
      const r = await f.run('status');
      assert.equal(r.code, 1);
    }
    assert.equal(f.requests.length, 0);
  } finally {
    await f.close();
  }
});
test('does not follow redirects or print remote errors containing credentials', async () => {
  const f = await fixture((_q, res) => {
    res.writeHead(302, { location: '/unexpected' });
    res.end(token);
  });
  try {
    const r = await f.run('status');
    assert.equal(r.code, 1);
    assert.equal(f.requests.length, 1);
    assert(!r.err.includes(token));
    assert(!r.out.includes(token));
  } finally {
    await f.close();
  }
});
test('rejects expired configuration and symbolic links', async () => {
  const f = await fixture((_q, res) => json(res, {}));
  try {
    writeFileSync(f.file, JSON.stringify({ ...f.config, expiresAt: '2020-01-01T00:00:00Z' }));
    assert.equal((await f.run('status')).code, 1);
    const target = join(f.root, 'real.json');
    writeFileSync(target, JSON.stringify(f.config), { mode: 0o600 });
    rmSync(f.file);
    symlinkSync(target, f.file);
    assert.equal((await f.run('status')).code, 1);
    assert.equal(f.requests.length, 0);
  } finally {
    await f.close();
  }
});
test('bounds polling and reports exhaustion without inventing a task', async () => {
  const f = await fixture((_q, res) => json(res, { task: null, reason: 'NO_READY_TASK' }));
  try {
    const r = await f.run('poll', {}, ['--seconds', '0']);
    assert.equal(r.code, 0, r.err);
    assert.equal(JSON.parse(r.out).task, null);
    assert.equal(f.requests.length, 1);
    assert.equal((await f.run('poll', {}, ['--seconds', '301'])).code, 1);
  } finally {
    await f.close();
  }
});
test('never replaces the cached lease with caller supplied capabilities', async () => {
  const f = await fixture((_q, res) =>
    json(res, { task: { id: task, version: 1, leaseToken: lease } }),
  );
  try {
    assert.equal((await f.run('claim')).code, 0);
    const r = await f.run('heartbeat', {
      taskId: task,
      version: 999,
      leaseToken: 'f'.repeat(64),
      progress: 'bad',
    });
    assert.equal(r.code, 1);
    assert.equal(f.requests.length, 1);
  } finally {
    await f.close();
  }
});

test('coordinator can accept an exact task version without worker lease capabilities', async () => {
  const f = await fixture((_q, res, { body }) => {
    assert.equal(body.op, 'accept');
    assert.equal(body.version, 2);
    json(res, { state: 'ACCEPTED' });
  });
  try {
    writeFileSync(f.file, JSON.stringify({ ...f.config, role: 'coordinator' }));
    const r = await f.run('accept', { taskId: task, version: 2, resultDigest: 'c'.repeat(64) });
    assert.equal(r.code, 0, r.err);
    assert.equal(f.requests.length, 1);
  } finally {
    await f.close();
  }
});

test('supports a legal 200-task status larger than four MiB', async () => {
  const tasks = Array.from({ length: 200 }, (_, i) => ({
    id: String(i),
    objective: 'x'.repeat(4000),
    allowedPaths: Array.from({ length: 30 }, () => 'p'.repeat(512)),
    result: { summary: 'y'.repeat(8000), commitSha: null, artifacts: [], checks: [] },
  }));
  const f = await fixture((_q, res) => json(res, { tasks }));
  try {
    writeFileSync(f.file, JSON.stringify({ ...f.config, role: 'coordinator' }));
    const r = await f.run('status');
    assert.equal(r.code, 0, r.err);
    assert.equal(JSON.parse(r.out).tasks.length, 200);
  } finally {
    await f.close();
  }
});
