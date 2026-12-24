#!/usr/bin/env node
// Isolated Playwright MCP transport smoke test. Does not connect to Dual Browser/CDP.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { accessSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { homedir } from 'node:os';

const root = process.env.MCF_PLAYWRIGHT_MCP_STAGING_DIR || join(homedir(), '.local/share/mcf-agent-bridge/playwright-staging');
const cli = resolve(root, 'node_modules/@playwright/mcp/cli.js');
const outputDir = resolve(root, 'outputs');
accessSync(cli);
const args = [cli, '--isolated', '--headless', '--browser', 'chrome',
  '--no-webmcp', '--block-service-workers', '--output-dir', outputDir];
const proc = spawn(process.execPath, args, { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
let seq = 0;
const pending = new Map();
let stderr = '';
proc.stderr.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-1500); });
const rl = createInterface({ input: proc.stdout });
rl.on('line', line => {
  try {
    const msg = JSON.parse(line);
    if (msg.id !== undefined && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message || 'rpc_error'));
      else p.resolve(msg.result);
    }
  } catch { /* Ignore transport notices */ }
});
proc.on('exit', code => {
  for (const p of pending.values()) p.reject(new Error('server_exit_' + code));
  pending.clear();
});
function request(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
const timer = setTimeout(() => {
  console.error('SMOKE_FAIL timeout');
  proc.kill('SIGTERM');
  process.exitCode = 1;
}, 45000);
try {
  const hello = await request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'mcf-isolated-smoke', version: '0.1' }
  });
  if (!hello?.serverInfo) throw new Error('missing_server_info');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const listed = await request('tools/list');
  const names = (listed.tools || []).map(t => t.name);
  if (!names.includes('browser_navigate') || !names.includes('browser_snapshot')) {
    throw new Error('required_tools_not_found');
  }
  console.log(JSON.stringify({ stage: 'mcp_stdio', ok: true, server: hello.serverInfo.name,
    availableTools: names.length, navigationTool: true, snapshotTool: true }));
  const result = await request('tools/call', { name: 'browser_navigate',
    arguments: { url: 'https://example.com/' } });
  if (result?.isError) throw new Error('navigation_error');
  const snapshot = await request('tools/call', { name: 'browser_snapshot', arguments: {} });
  const body = JSON.stringify(snapshot);
  if (snapshot?.isError || !body.includes('Example Domain')) throw new Error('snapshot_missing_expected_text');
  console.log(JSON.stringify({ stage: 'isolated_navigation', ok: true, url: 'https://example.com/',
    expectedTitleFound: true, cockpitAttached: false }));
} catch (error) {
  process.exitCode = 1;
  console.error('SMOKE_FAIL ' + error.message + ' stderr=' + stderr.slice(-300));
} finally {
  clearTimeout(timer);
  proc.kill('SIGTERM');
  setTimeout(() => proc.kill('SIGKILL'), 1000).unref();
}
