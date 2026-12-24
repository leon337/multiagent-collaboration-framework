import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

export interface CockpitMcpTransport {
  call(
    instanceId: string,
    name: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
}

/** MCP stdio local: never prints or persists the ephemeral LocalAgentBridge bearer. */
export class LocalCockpitMcpTransport implements CockpitMcpTransport {
  async call(
    instanceId: string,
    name: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    if (!/^[a-z0-9][a-z0-9-]{0,47}$/u.test(instanceId)) throw new Error('invalid instance');
    const script = process.env.MCF_COCKPIT_MCP_SCRIPT || '';
    if (!isAbsolute(script) || !(await stat(script)).isFile()) {
      throw new Error('MCF_COCKPIT_MCP_SCRIPT must be a local absolute file path');
    }
    const descriptorPath = join(
      homedir(),
      '.config',
      'mcf-dual-browser-cockpit',
      'instances',
      instanceId,
      'agent-bridge.json',
    );
    const descriptor = JSON.parse(await readFile(descriptorPath, 'utf8')) as Record<
      string,
      unknown
    >;
    if (
      descriptor.instanceId !== instanceId ||
      descriptor.host !== '127.0.0.1' ||
      !Number.isInteger(descriptor.port) ||
      (descriptor.port as number) < 1 ||
      (descriptor.port as number) > 65535 ||
      typeof descriptor.token !== 'string' ||
      descriptor.token.length < 16
    ) {
      throw new Error('untrusted LocalAgentBridge descriptor');
    }

    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const child = spawn(process.execPath, [script], {
        shell: false,
        stdio: ['pipe', 'pipe', 'ignore'],
        env: {
          HOME: homedir(),
          PATH: process.env.PATH ?? '',
          MCF_BRIDGE_URL: 'http://127.0.0.1:' + String(descriptor.port),
          MCF_BRIDGE_TOKEN: String(descriptor.token),
          MCF_INSTANCE_ID: instanceId,
          MCF_MCP_MODE: 'interactive',
        },
      });
      let complete = false;
      let received = '';
      const finish = (error?: Error, value?: Record<string, unknown>) => {
        if (complete) return;
        complete = true;
        clearTimeout(timer);
        child.kill('SIGTERM');
        if (error) reject(error);
        else resolve(value ?? {});
      };
      const timer = setTimeout(
        () => finish(new Error('MCP action timed out; external effect UNKNOWN')),
        15_000,
      );
      child.once('error', () => finish(new Error('MCP child process failed')));
      child.once('exit', () => {
        if (!complete) finish(new Error('MCP child terminated before reply; effect UNKNOWN'));
      });
      child.stdout.on('data', (part: Buffer) => {
        received += part.toString('utf8');
        if (received.length > 1_000_000) {
          finish(new Error('MCP response exceeded safety limit; effect UNKNOWN'));
          return;
        }
        for (;;) {
          const pos = received.indexOf('\n');
          if (pos < 0) break;
          const line = received.slice(0, pos);
          received = received.slice(pos + 1);
          let message: Record<string, unknown>;
          try {
            message = JSON.parse(line) as Record<string, unknown>;
          } catch {
            finish(new Error('MCP produced invalid JSON; effect UNKNOWN'));
            return;
          }
          if (message.id !== 2) continue;
          const result = message.result as Record<string, unknown> | undefined;
          const item = (result?.content as Array<Record<string, unknown>> | undefined)?.[0];
          if (result?.isError === true || item?.type !== 'text' || typeof item.text !== 'string') {
            finish(new Error('MCP tool returned an error; effect UNKNOWN'));
            return;
          }
          try {
            const payload = JSON.parse(item.text) as Record<string, unknown>;
            if (!payload || payload.ok !== true) {
              finish(new Error('Bridge tool did not confirm success; effect UNKNOWN'));
              return;
            }
            finish(undefined, payload);
          } catch {
            finish(new Error('MCP tool response could not be verified; effect UNKNOWN'));
          }
          return;
        }
      });
      const init = {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'mcf-runtime', version: '1.0' },
        },
      };
      const request = {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name, arguments: args },
      };
      child.stdin.end(JSON.stringify(init) + '\n' + JSON.stringify(request) + '\n');
    });
  }
}
