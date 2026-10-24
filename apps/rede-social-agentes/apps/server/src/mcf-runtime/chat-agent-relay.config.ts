import {
  openSync,
  fstatSync,
  readFileSync,
  closeSync,
  constants,
  realpathSync,
  statSync,
} from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { RelayError, relayConfigSchema, type RelayConfig } from './chat-agent-relay.contracts.js';
export function loadChatRelayConfig(env: NodeJS.ProcessEnv = process.env): RelayConfig | null {
  if (env.MCF_CHAT_RELAY_ENABLED !== 'true' || env.NODE_ENV !== 'test') return null;
  const file = env.MCF_CHAT_RELAY_CONFIG_FILE;
  let fd: number | undefined;
  try {
    if (!file || !isAbsolute(file) || realpathSync(file) !== file) throw new Error();
    const parent = statSync(dirname(file));
    if (!parent.isDirectory() || parent.uid !== process.getuid?.() || (parent.mode & 0o077) !== 0)
      throw new Error();
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.uid !== process.getuid?.() ||
      (stat.mode & 0o077) !== 0 ||
      stat.size > 16384
    )
      throw new Error();
    return relayConfigSchema.parse(JSON.parse(readFileSync(fd, 'utf8')));
  } catch {
    throw new RelayError(503, 'RELAY_CONFIGURATION_INVALID');
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}
