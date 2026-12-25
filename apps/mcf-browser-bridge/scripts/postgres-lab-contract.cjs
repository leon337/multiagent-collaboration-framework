'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function cleanEnvironment(source = process.env) {
  const env = {};
  for (const key of ['PATH', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ']) {
    if (typeof source[key] === 'string') env[key] = source[key];
  }
  return env;
}
function labConnection(env) {
  assert.equal(env.MCF_BRIDGE_POSTGRES_DISPOSABLE, '1', 'LAB_OPT_IN_REQUIRED');
  assert.equal(env.NODE_ENV, 'test', 'LAB_TEST_ENV_REQUIRED');
  const url = new URL(env.DATABASE_URL || '');
  assert.match(url.protocol, /^postgres(ql)?:$/);
  assert.equal(url.hostname, '127.0.0.1');
  assert.ok(Number(url.port) > 1024 && Number(url.port) <= 65535);
  assert.equal(url.username, 'mcf_lab');
  assert.match(url.pathname, /^\/mcf_browser_bridge_lab_[a-f0-9]{16}$/);
  assert.equal(url.search, '', 'LAB_URL_PARAMETERS_FORBIDDEN');
  assert.equal(url.hash, '', 'LAB_URL_FRAGMENT_FORBIDDEN');
  const file = env.MCF_BRIDGE_POSTGRES_ATTESTATION;
  assert.equal(typeof file, 'string', 'LAB_ATTESTATION_REQUIRED');
  assert.ok(path.isAbsolute(file));
  const root = path.dirname(file);
  assert.match(root, /^\/tmp\/mcf-pg-lab-[a-zA-Z0-9_-]+$/);
  for (const [name, directory] of [[root, true], [file, false], [path.join(root, 'data'), true]]) {
    const stat = fs.lstatSync(name);
    assert.ok(!stat.isSymbolicLink() && (directory ? stat.isDirectory() : stat.isFile()));
    assert.equal(stat.uid, process.getuid());
    assert.equal(stat.mode & 0o077, 0, 'LAB_PATH_MUST_BE_PRIVATE');
    assert.equal(fs.realpathSync(name), name);
  }
  const identity = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(identity.schemaVersion, 1);
  assert.equal(identity.root, root);
  assert.equal(identity.dataDirectory, path.join(root, 'data'));
  assert.equal(identity.databaseName, url.pathname.slice(1));
  assert.equal(identity.port, Number(url.port));
  assert.equal(identity.username, url.username);
  assert.match(identity.systemIdentifier, /^[0-9]+$/);
  assert.match(identity.databaseOid, /^[0-9]+$/);
  assert.match(identity.marker, /^MCF_BRIDGE_DISPOSABLE_[a-f0-9]{64}$/);
  const pid = fs.readFileSync(path.join(root, 'data/postmaster.pid'), 'utf8').split('\n');
  assert.equal(Number(pid[0]), identity.postmasterPid);
  assert.equal(pid[1], identity.dataDirectory);
  assert.equal(Number(pid[3]), identity.port);
  assert.ok(Number.isSafeInteger(identity.postmasterPid) && identity.postmasterPid > 1);
  process.kill(identity.postmasterPid, 0);
  return identity;
}
module.exports = { cleanEnvironment, labConnection };
