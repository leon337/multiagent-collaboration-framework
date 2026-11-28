'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const BROKER_FILENAME = 'conversation-broker-mcp.cjs';
const DEFAULT_BROKER_RELATIVE = path.join('.local', 'share', 'mcf-dsh-browser', BROKER_FILENAME);
function resolveBrokerEntry(env = process.env, home = os.homedir()) {
  const configured = env.MCF_GEMINI_BROKER_ENTRY;
  if (configured && !path.isAbsolute(configured)) throw new Error('BROKER_ENTRY_MUST_BE_ABSOLUTE');
  const entry = path.normalize(configured || path.join(home, DEFAULT_BROKER_RELATIVE));
  if (path.basename(entry) !== BROKER_FILENAME) throw new Error('BROKER_ENTRY_NAME_INVALID');
  return entry;
}
function validateBrokerEntry(entry, fsApi = fs, uid = process.getuid?.() ?? null) {
  const file = fsApi.lstatSync(entry);
  if (file.isSymbolicLink() || !file.isFile()) throw new Error('BROKER_ENTRY_NOT_PRIVATE');
  if (uid !== null && file.uid !== uid) throw new Error('BROKER_ENTRY_OWNER_MISMATCH');
  const parent = fsApi.lstatSync(path.dirname(entry));
  if (parent.isSymbolicLink() || !parent.isDirectory() || (parent.mode & 0o077) !== 0) throw new Error('BROKER_DIRECTORY_NOT_PRIVATE');
  if (uid !== null && parent.uid !== uid) throw new Error('BROKER_DIRECTORY_OWNER_MISMATCH');
  const real = fsApi.realpathSync(entry);
  if (real !== entry) throw new Error('BROKER_ENTRY_PATH_MISMATCH');
  return real;
}
function buildBrokerEnv(source = process.env, uid = process.getuid?.() ?? null) {
  const env = {
    PATH: source.PATH || '/usr/bin:/bin',
    HOME: source.HOME || os.homedir(),
    USER: source.USER || '',
    LOGNAME: source.LOGNAME || '',
    XDG_RUNTIME_DIR: source.XDG_RUNTIME_DIR || (uid === null ? '' : '/run/user/' + uid),
    MESTRE_CLIENT_ID: 'mestre-her-agent',
  };
  if (source.MESTRE_SESSION_ID) env.MESTRE_SESSION_ID = source.MESTRE_SESSION_ID;
  return env;
}
function launch() {
  let entry;
  try { entry = validateBrokerEntry(resolveBrokerEntry()); }
  catch (error) {
    console.error(String(error.message || 'BROKER_PREFLIGHT_FAILED').slice(0, 100));
    process.exitCode = 1;
    return;
  }
  const child = spawn(process.execPath, [entry], {
    cwd: path.dirname(entry), env: buildBrokerEnv(), stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => { if (child.exitCode === null) child.kill(signal); });
  }
  child.once('error', () => { console.error('BROKER_PROCESS_START_FAILED'); process.exitCode = 1; });
  child.once('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
}
if (require.main === module) launch();
module.exports = { resolveBrokerEntry, validateBrokerEntry, buildBrokerEnv };
