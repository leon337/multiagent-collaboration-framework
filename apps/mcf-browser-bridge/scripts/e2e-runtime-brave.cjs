'use strict';
// Real-stack qualification harness (disposable): Xvfb + metacity + Brave with the unpacked extension and
// Native Messaging host, opt-in in the REAL popup driven by test automation (XTest/CDP userGesture; not a person clicking), then Vitest drives the REAL
// MissionRuntimeService/SkillExecutor/ExternalActionDispatcher/McfBrowserBridgeAdapter/CLI/broker.
// No fake transport. Synthetic local fixture only. No production imports, no dependency installs.
//
// Exit codes: 0 = PASS (both Vitest phases ran, zero skipped), 1 = FAIL, 2 = NOT_RUN (prerequisite missing).
// Unlike e2e-brave-disposable.cjs, NOT_RUN is never reported as success.
//
// Required env:
//   PUPPETEER_CORE_PATH  absolute path of an EXISTING puppeteer-core (read-only; not installed by this script)
// Optional --postgres: canonical PostgreSQL repository/ledger; requires an explicitly opted-in,
// fresh loopback lab database (mcf_lab user, mcf_browser_bridge_lab[_suffix] database).
// Set MCF_BRIDGE_POSTGRES_DISPOSABLE=1 and DATABASE_URL from a trusted disposable provisioner.
// This script never provisions a database or reads .env files.
// Optional env:
//   BRAVE_EXECUTABLE_PATH (default /usr/bin/brave-browser), VITEST_BIN (default server workspace vitest)
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const assert = require('node:assert/strict');
const exec = promisify(execFile);

const base = path.resolve(__dirname, '..');
const serverDir = path.resolve(base, '../rede-social-agentes/apps/server');
const postgres = process.argv.includes('--postgres');
const testFile = postgres ? 'src/mcf-runtime/mcf-browser-bridge.postgres-runtime.harness.test.ts' : 'src/mcf-runtime/mcf-browser-bridge.real-runtime.harness.test.ts';
const vitestBin = process.env.VITEST_BIN || path.resolve(serverDir, '../../node_modules/.bin/vitest');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const children = [];
let temporary, browser, closing = false, phase = 'prerequisites';
const evidence = { test: 'e2e-runtime-brave-disposable', status: 'FAIL', disposable: true, checks: [], vitest: {} };

function bounded(promise, ms, label) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error(label + '_TIMEOUT')), ms); })]).finally(() => clearTimeout(timer));
}
function child(command, args, env, stdio = 'ignore') {
  const proc = spawn(command, args, { env, stdio, detached: true });
  children.push(proc);
  proc.on('error', error => { proc.launchError = error; });
  return proc;
}
function killTree(proc) {
  if (!proc?.pid || proc.exitCode !== null || proc.signalCode !== null) return;
  try {
    const stat = fs.readFileSync(`/proc/${proc.pid}/stat`, 'utf8');
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    if (Number(fields[2]) === proc.pid) process.kill(-proc.pid, 'SIGKILL'); else proc.kill('SIGKILL');
  } catch { try { proc.kill('SIGKILL'); } catch {} }
}
async function cleanup() {
  if (closing) return;
  closing = true;
  const browserProcess = browser?.process();
  try { if (browser) await bounded(browser.close(), 4000, 'BROWSER_CLOSE'); } catch {} finally { killTree(browserProcess); }
  for (const proc of children.reverse()) killTree(proc);
  await Promise.all(children.map(proc => proc.exitCode !== null || !proc.pid ? Promise.resolve() : bounded(new Promise(resolve => proc.once('close', resolve)), 1500, 'CHILD_EXIT').catch(() => {})));
  if (temporary) fs.rmSync(temporary, { recursive: true, force: true });
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  try { await cleanup(); } finally { console.log(JSON.stringify({ ...evidence, status: 'FAIL', phase, reason: signal })); process.exit(signal === 'SIGINT' ? 130 : 143); }
});
const deadline = setTimeout(async () => {
  try { await cleanup(); } finally { console.log(JSON.stringify({ ...evidence, status: 'FAIL', phase, reason: 'TOTAL_TIMEOUT' })); process.exit(1); }
}, 150000);
async function poll(check, label, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (closing) throw Error('CLEANUP_STARTED');
    const value = await bounded(Promise.resolve().then(check), 5000, label);
    if (value) return value;
    await delay(80);
  }
  throw Error(label + '_TIMEOUT');
}
// Runs the real-stack Vitest file in one phase; parses the JSON reporter, never prints page content.
const expectedTests = { live: postgres ? 1 : 2, 'after-stop': 1 };
async function runVitest(name, socketDir) {
  const out = path.join(temporary, `vitest-${name}.json`);
  const env = { ...process.env, MCF_REAL_BRIDGE_SOCKET_DIR: socketDir, MCF_REAL_BRIDGE_PHASE: name };
  for (const key of ['DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS', 'SESSION_MANAGER']) delete env[key];
  let code = 0;
  try {
    await exec(vitestBin, ['run', testFile, '--reporter=json', '--outputFile=' + out], { cwd: serverDir, env, timeout: 60000, maxBuffer: 1 << 20 });
  } catch (error) { code = typeof error.code === 'number' ? error.code : 1; if (error.code === 'ENOENT') throw error; }
  let report = null;
  try { report = JSON.parse(fs.readFileSync(out, 'utf8')); } catch {}
  const summary = { exitCode: code, total: report?.numTotalTests ?? null, passed: report?.numPassedTests ?? null,
    failed: report?.numFailedTests ?? null, skipped: (report?.numPendingTests ?? 0) + (report?.numTodoTests ?? 0),
    tests: (report?.testResults ?? []).flatMap(file => file.assertionResults.map(t => ({ name: t.title, status: t.status, ...(t.status === 'failed' ? { failure: String(t.failureMessages?.[0] ?? '').slice(0, 600) } : {}) }))) };
  evidence.vitest[name] = summary;
  assert.equal(code, 0, 'VITEST_' + name.toUpperCase() + '_FAILED');
  assert.ok(summary.total === expectedTests[name] && summary.skipped === 0 && summary.passed === summary.total, 'VITEST_' + name.toUpperCase() + '_SKIPPED_OR_EMPTY');
  return summary;
}
async function main() {
  if (postgres) {
    assert.equal(process.env.MCF_BRIDGE_POSTGRES_DISPOSABLE, '1', 'POSTGRES_DISPOSABLE_OPT_IN_REQUIRED');
    assert.notEqual(process.env.NODE_ENV, 'production', 'POSTGRES_PRODUCTION_FORBIDDEN');
    const url = new URL(process.env.DATABASE_URL || '');
    assert.match(url.protocol, /^postgres(ql)?:$/);
    assert.equal(url.hostname, '127.0.0.1');
    assert.ok(Number(url.port) > 1024);
    assert.equal(url.username, 'mcf_lab');
    assert.match(url.pathname, /^\/mcf_browser_bridge_lab(?:_[a-z0-9]+)?$/);
    evidence.persistence = 'canonical-postgresql';
  }
  let puppeteer;
  try { puppeteer = require(process.env.PUPPETEER_CORE_PATH || 'puppeteer-core'); }
  catch { throw Error('OPTIONAL_PUPPETEER_CORE_UNAVAILABLE'); }
  if (!fs.existsSync(vitestBin)) throw Error('VITEST_UNAVAILABLE');
  temporary = fs.mkdtempSync('/tmp/mcf-rt-');
  fs.chmodSync(temporary, 0o700);
  const xdg = path.join(temporary, 'xdg'), runtime = path.join(temporary, 'runtime');
  fs.mkdirSync(xdg); fs.mkdirSync(runtime, { mode: 0o700 });
  const socketDir = path.join(temporary, 'ipc');
  fs.mkdirSync(socketDir, { mode: 0o700 });
  const env = { ...process.env, HOME: temporary, TMPDIR: temporary, XDG_CONFIG_HOME: xdg, XDG_RUNTIME_DIR: runtime,
    XDG_CACHE_HOME: path.join(temporary, 'cache'), XDG_DATA_HOME: path.join(temporary, 'data'), XDG_STATE_HOME: path.join(temporary, 'state'),
    MCF_BRIDGE_AGENT_SOCKET_DIR: socketDir };
  for (const key of ['DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS', 'SESSION_MANAGER']) delete env[key];

  phase = 'isolated-display';
  const xvfb = child('Xvfb', ['-displayfd', '3', '-screen', '0', '1360x850x24', '-nolisten', 'tcp'], env, ['ignore', 'ignore', 'pipe', 'pipe']);
  const display = await bounded(new Promise((resolve, reject) => {
    let text = '', diagnostic = '';
    xvfb.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk.toString()).slice(0, 8192); });
    xvfb.once('error', reject);
    xvfb.once('close', () => { const error = Error('XVFB_EXITED'); if (/operation not permitted|permission denied/i.test(diagnostic)) error.code = 'EACCES'; reject(error); });
    xvfb.stdio[3].on('data', chunk => { text += chunk.toString(); if (text.length > 32) reject(Error('INVALID_DISPLAY')); if (/^\d+\n$/.test(text)) resolve(':' + text.trim()); });
  }), 5000, 'XVFB_READY');
  env.DISPLAY = display;
  await exec('python3', ['-c', 'from Xlib import display; from Xlib.ext import xtest; d=display.Display(); assert d.has_extension("XTEST"); d.close()'], { env, timeout: 5000 });
  const wm = child('metacity', ['--replace', '--sm-disable'], env);
  await poll(async () => {
    if (wm.launchError) throw wm.launchError;
    if (wm.exitCode !== null) throw Error('METACITY_EXITED');
    try { await exec('wmctrl', ['-m'], { env, timeout: 2000 }); return true; } catch { return false; }
  }, 'WINDOW_MANAGER');

  phase = 'temporary-clones';
  const extension = path.join(temporary, 'extension');
  fs.cpSync(path.join(base, 'extension'), extension, { recursive: true });
  const manifestPath = path.join(extension, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.commands = { _execute_action: { suggested_key: { default: 'Alt+Shift+M' } } }; // test clone only
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const fixture = path.join(temporary, 'fixtures', 'bridge-fixture.html');
  fs.mkdirSync(path.dirname(fixture));
  fs.copyFileSync(path.join(base, 'fixtures/bridge-fixture.html'), fixture);
  const hostRoot = path.join(temporary, 'native');
  for (const folder of ['host', 'extension']) fs.mkdirSync(path.join(hostRoot, folder), { recursive: true });
  for (const file of ['package.json', 'host/host.js', 'host/framing.js', 'host/session.js', 'host/agent-broker.js', 'extension/contract.js', 'extension/agent-contract.js']) fs.copyFileSync(path.join(base, file), path.join(hostRoot, file));
  const hostFile = path.join(hostRoot, 'host/host.js');
  assert.ok(!/[\r\n ]/.test(process.execPath), 'Node executable path must support a Linux shebang');
  fs.writeFileSync(hostFile, fs.readFileSync(hostFile, 'utf8').replace(/^#![^\n]+/, '#!' + process.execPath), { mode: 0o755 });
  fs.chmodSync(hostFile, 0o755);

  phase = 'launch-brave';
  browser = await puppeteer.launch({
    executablePath: process.env.BRAVE_EXECUTABLE_PATH || '/usr/bin/brave-browser',
    headless: false, pipe: true, timeout: 20000, protocolTimeout: 8000,
    defaultViewport: { width: 1100, height: 700 }, userDataDir: path.join(temporary, 'profile'), env,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--no-first-run', '--no-default-browser-check',
      '--disable-sync', '--disable-component-update', '--disable-background-networking', '--no-proxy-server'],
  });
  const workerTarget = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 12000 });
  const id = new URL(workerTarget.url()).host;
  assert.match(id, /^[a-p]{32}$/);
  const worker = await workerTarget.worker(); assert.ok(worker);
  const nativeManifests = path.join(xdg, 'BraveSoftware/Brave-Browser/NativeMessagingHosts');
  fs.mkdirSync(nativeManifests, { recursive: true });
  fs.writeFileSync(path.join(hostRoot, 'host/config.local.json'), JSON.stringify({ extensionId: id }), { mode: 0o600 });
  fs.writeFileSync(path.join(nativeManifests, 'com.mcf.browser_bridge.json'), JSON.stringify({
    name: 'com.mcf.browser_bridge', description: 'Disposable synthetic runtime E2E only', path: hostFile,
    type: 'stdio', allowed_origins: [`chrome-extension://${id}/`] }));
  phase = 'file-permission';
  if (!await worker.evaluate(() => chrome.extension.isAllowedFileSchemeAccess())) {
    const settings = await browser.newPage(); // disposable profile only
    await settings.goto('chrome://extensions/?id=' + id, { timeout: 8000 });
    await poll(async () => settings.evaluate(() => {
      const detail = document.querySelector('extensions-manager')?.shadowRoot?.querySelector('extensions-detail-view');
      const toggle = detail?.shadowRoot?.querySelector('#allow-on-file-urls')?.shadowRoot?.querySelector('cr-toggle');
      if (!toggle) return false;
      if (!toggle.checked) toggle.click();
      return true;
    }), 'FILE_ACCESS_CONTROL');
    await poll(() => worker.evaluate(() => chrome.extension.isAllowedFileSchemeAccess()), 'FILE_ACCESS_GRANTED');
    await settings.close();
  }

  phase = 'real-action-shortcut';
  const page = await browser.newPage();
  await page.goto(pathToFileURL(fixture).href, { timeout: 8000 });
  await page.bringToFront();
  await poll(async () => { try { await exec('wmctrl', ['-a', 'Fixture sintética MCF'], { env, timeout: 2000 }); return true; } catch { return false; } }, 'FIXTURE_WINDOW');
  await exec('python3', ['-c', `from Xlib import display, X, XK
from Xlib.ext import xtest
import time
d=display.Display()
root=d.screen().root
active=d.intern_atom('_NET_ACTIVE_WINDOW')
for attempt in range(40):
    p=root.get_full_property(active, X.AnyPropertyType)
    if p is not None and len(p.value) and int(p.value[0]) != 0: break
    time.sleep(0.05)
else: raise RuntimeError('No active disposable window')
keys=[d.keysym_to_keycode(XK.string_to_keysym(k)) for k in ['Alt_L','Shift_L','m']]
assert all(keys)
for k in keys: xtest.fake_input(d,X.KeyPress,k)
d.sync(); time.sleep(0.15)
for k in reversed(keys): xtest.fake_input(d,X.KeyRelease,k)
d.sync(); d.close()
`], { env, timeout: 5000 });
  const popup = await browser.waitForTarget(t => t.url() === `chrome-extension://${id}/popup.html`, { timeout: 8000 });
  const session = await popup.createCDPSession();
  await session.send('Runtime.enable');
  async function evaluate(expression, userGesture = false) {
    const result = await session.send('Runtime.evaluate', { expression, returnByValue: true, userGesture });
    if (result.exceptionDetails) throw Error('POPUP_EVALUATION_FAILED');
    return result.result.value;
  }
  await poll(() => evaluate('document.readyState === "complete" && !!document.querySelector("#connect")'), 'POPUP_READY');
  async function status(expected) {
    return poll(async () => {
      let result; try { result = JSON.parse(await evaluate('document.querySelector("#status").textContent')); } catch { return false; }
      if (result.status === 'DENIED') throw Error('POPUP_DENIED');
      return result.status === expected ? result : false;
    }, 'POPUP_' + expected);
  }
  phase = 'connect';
  await evaluate('document.querySelector("#consent").click(); document.querySelector("#connect").click()', true);
  await status('CONNECTED'); evidence.checks.push('CONNECTED');
  phase = 'agent-opt-in';
  assert.equal(fs.existsSync(path.join(socketDir, 'mcf-agent.sock')), false);
  await evaluate('document.querySelector("#agent-consent").click()', true);
  await poll(() => evaluate('document.querySelector("#agent-state").textContent.includes("agent read allowed: true")'), 'AGENT_ALLOWED');
  evidence.checks.push('AUTOMATED_OPT_IN_REAL_POPUP');

  phase = 'runtime-live';
  await runVitest('live', socketDir);
  evidence.checks.push('RUNTIME_LIVE_PHASE');

  phase = 'stop';
  await evaluate('document.querySelector("#stop").click()', true);
  await status('STOPPED');
  await poll(() => !fs.existsSync(path.join(socketDir, 'mcf-agent-capability.json')) && !fs.existsSync(path.join(socketDir, 'mcf-agent.sock')), 'AGENT_REVOKED');
  evidence.checks.push('STOPPED', 'AGENT_REVOKED');
  phase = 'runtime-after-stop';
  await runVitest('after-stop', socketDir);
  evidence.checks.push('RUNTIME_DENIED_AFTER_STOP');
  evidence.browser = await browser.version();
  evidence.status = 'PASS';
}
(async () => {
  try { await main(); }
  catch (error) {
    const code = error.code;
    const missing = ['EPERM', 'EACCES', 'ENOENT'].includes(code) || ['OPTIONAL_PUPPETEER_CORE_UNAVAILABLE', 'VITEST_UNAVAILABLE'].includes(error.message);
    evidence.status = missing ? 'NOT_RUN' : 'FAIL';
    evidence.phase = phase;
    evidence.reason = code || (/^[A-Z_]+$/.test(error.message) ? error.message : 'ASSERTION_OR_BROWSER_FAILURE');
    process.exitCode = missing ? 2 : 1;
  } finally {
    try { await cleanup(); } catch { evidence.status = 'FAIL'; evidence.cleanup = 'FAILED'; process.exitCode = 1; }
    clearTimeout(deadline);
    console.log(JSON.stringify(evidence, null, 2));
  }
})();
