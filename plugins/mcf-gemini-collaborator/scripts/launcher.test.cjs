'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resolveBrokerEntry, validateBrokerEntry, buildBrokerEnv } = require('./launch-broker.cjs');
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcf-gemini-plugin-'));
  fs.chmodSync(root, 0o700);
  const broker = path.join(root, 'conversation-broker-mcp.cjs');
  fs.writeFileSync(broker, '/* test fixture */\n', { mode: 0o600 });
  return { root, broker, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}
test('resolves the default broker below the current user home', () => {
  const home = path.join(os.tmpdir(), 'mcf-home');
  assert.equal(resolveBrokerEntry({}, home), path.join(home, '.local', 'share', 'mcf-dsh-browser', 'conversation-broker-mcp.cjs'));
});
test('rejects a relative override and an unexpected executable name', () => {
  assert.throws(() => resolveBrokerEntry({ MCF_GEMINI_BROKER_ENTRY: './broker.cjs' }), /ABSOLUTE/);
  assert.throws(() => resolveBrokerEntry({ MCF_GEMINI_BROKER_ENTRY: '/tmp/other.cjs' }), /NAME_INVALID/);
});
test('accepts an owned, private regular broker file', () => {
  const f = fixture();
  try { assert.equal(validateBrokerEntry(f.broker), f.broker); } finally { f.cleanup(); }
});
test('rejects symlinks but accepts a group-writable file inside a private owner-only directory', () => {
  const f = fixture();
  try {
    const link = path.join(f.root, 'conversation-broker-mcp.cjs.link');
    fs.symlinkSync(f.broker, link);
    assert.throws(() => validateBrokerEntry(link), /PRIVATE/);
    fs.chmodSync(f.broker, 0o664);
    assert.equal(validateBrokerEntry(f.broker), f.broker);
    fs.chmodSync(f.root, 0o750);
    assert.throws(() => validateBrokerEntry(f.broker), /PRIVATE/);
  } finally { f.cleanup(); }
});
test('passes only the broker runtime environment, not arbitrary secrets', () => {
  const env = buildBrokerEnv({ HOME: '/tmp/home', PATH: '/usr/bin', API_KEY: 'must-not-pass' }, 1000);
  assert.equal(env.HOME, '/tmp/home');
  assert.equal(env.MESTRE_CLIENT_ID, 'mestre-her-agent');
  assert.equal(Object.hasOwn(env, 'API_KEY'), false);
});
