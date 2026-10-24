import { mkdtempSync, writeFileSync, chmodSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadChatRelayConfig } from './chat-agent-relay.config.js';
describe('CHAT relay private configuration', () => {
  let root: string, file: string, config: Record<string, unknown>;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mcf-relay-config-'));
    chmodSync(root, 0o700);
    file = join(root, 'server.json');
    config = {
      runId: randomUUID(),
      missionId: randomUUID(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      leaseMs: 30000,
      maxLeaseMs: 60000,
      workspaceRoots: { implementation: root, review: root, validation: root },
      roleAgents: { implementation: 'Gabriel', review: 'Ricardo', validation: 'Renato' },
      credentials: {
        coordinator: randomBytes(32).toString('hex'),
        implementation: randomBytes(32).toString('hex'),
        review: randomBytes(32).toString('hex'),
        validation: randomBytes(32).toString('hex'),
      },
    };
    writeFileSync(file, JSON.stringify(config), { mode: 0o600 });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const env = (file: string) => ({
    NODE_ENV: 'test',
    MCF_CHAT_RELAY_ENABLED: 'true',
    MCF_CHAT_RELAY_CONFIG_FILE: file,
  });
  it('reads only an explicitly enabled private configuration', () => {
    expect(loadChatRelayConfig(env(file))).toEqual(config);
    expect(loadChatRelayConfig({ MCF_CHAT_RELAY_CONFIG_FILE: '/nonexistent' })).toBeNull();
    expect(loadChatRelayConfig({ ...env(file), NODE_ENV: 'production' })).toBeNull();
  });
  it('rejects world-readable files and directories', () => {
    chmodSync(file, 0o644);
    expect(() => loadChatRelayConfig(env(file))).toThrow('RELAY_CONFIGURATION_INVALID');
    chmodSync(file, 0o600);
    chmodSync(root, 0o755);
    expect(() => loadChatRelayConfig(env(file))).toThrow('RELAY_CONFIGURATION_INVALID');
  });
  it('rejects symlinks and extra configuration properties without printing content', () => {
    const link = join(root, 'link.json');
    symlinkSync(file, link);
    expect(() => loadChatRelayConfig(env(link))).toThrow('RELAY_CONFIGURATION_INVALID');
    writeFileSync(file, JSON.stringify({ ...config, arbitraryCommand: 'never-execute' }));
    expect(() => loadChatRelayConfig(env(file))).toThrow('RELAY_CONFIGURATION_INVALID');
  });
  it('rejects malformed and oversized files', () => {
    writeFileSync(file, 'not JSON');
    expect(() => loadChatRelayConfig(env(file))).toThrow('RELAY_CONFIGURATION_INVALID');
    writeFileSync(file, 'x'.repeat(17000));
    expect(() => loadChatRelayConfig(env(file))).toThrow('RELAY_CONFIGURATION_INVALID');
  });
});
