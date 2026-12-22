// Provisiona a senha humana da rede social (#674) guardando SO o hash
// scrypt em arquivo 600 fora do repo. A senha entra por stdin (cofre ou
// terminal local seguro), nunca por argv, chat, MCP ou GitHub.
// Uso no servidor:  <fonte-segura> | node set-human-password.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { hashHumanPassword } from './server.mjs';

const file =
  process.env.HUMAN_PASSWORD_HASH_FILE ||
  path.join(os.homedir(), '.config/mcf-rede-social/human-password-hash');

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
const password = input.replace(/\r?\n$/, '');
if (password.length < 6) {
  process.stderr.write('senha curta demais (minimo 6 caracteres); nada gravado\n');
  process.exit(1);
}
fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
const tmp = file + '.tmp';
fs.writeFileSync(tmp, hashHumanPassword(password) + '\n', { mode: 0o600 });
fs.renameSync(tmp, file);
fs.chmodSync(file, 0o600);
process.stdout.write('hash da senha humana gravado (600); sessoes anteriores revogadas\n');
