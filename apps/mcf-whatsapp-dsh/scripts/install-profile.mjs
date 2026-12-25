import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const home = homedir();
const target = join(home, '.dsh/profiles/mcf-whatsapp-dsh');
const webPatch = join(home, '.dsh/profiles/web/cordis.patch.yml');
function block(text, id) {
  const lines = text.split('\n');
  const start = lines.findIndex(x => x === '- id: ' + id);
  if (start < 0) throw Error('web_profile_missing_' + id);
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith('- id: ') && !lines[end].startsWith('- insert:')) end++;
  return lines.slice(start, end).join('\n').trimEnd() + '\n';
}
const web = await readFile(webPatch, 'utf8');
const model = block(web, 'agent-default-model');
const selectedModel = 'stepfun-ai/step-5-preview';
if (!model.includes('provider: nvidia')) throw Error('nvidia_provider_not_configured_in_dsh_web');
if (!model.includes('model: ' + selectedModel)) throw Error('nvidia_step5_not_selected_in_dsh_web');
const selected = model.match(/^\s*model:\s*([^\s#]+)/m)?.[1];
if (!selected) throw Error('dsh_web_default_model_missing');
const pinnedModel = model.replace(/^([ \t]*model:)[^\n]+/m, '$1 ' + selectedModel);
if (!pinnedModel.includes('model: ' + selectedModel)) throw Error('step5_model_patch_failed');
await mkdir(target, { recursive: true, mode: 0o700 });
await writeFile(join(target, 'package.json'), await readFile(join(app, 'dsh/package.json')), { mode: 0o600 });
const policy = await readFile(join(app, 'dsh/cordis.patch.yml'), 'utf8');
// Provider credentials stay on this computer in a mode 0600 private file; never in Git.
const provider = [
  "- id: llm-pi-ai",
  "  name: '@deepseek-ai/dsh-llm-pi-ai'",
  "  config:",
  "    providers:",
  "      nvidia:",
  "        displayName: NVIDIA NIM",
  "        apiKeyEnv: NVIDIA_API_KEY",
  "        api: openai-completions",
  "        baseURL: https://integrate.api.nvidia.com/v1",
  "        models:",
  "          - id: stepfun-ai/step-5-preview",
  "            name: Step 5 Preview (NVIDIA)",
  "            contextWindow: 1048576",
  "            maxTokens: 4096"
].join('\\n') + '\\n';
await writeFile(join(target, 'cordis.patch.yml'), policy + '\\n' + provider + pinnedModel, { mode: 0o600 });
await chmod(join(target, 'cordis.patch.yml'), 0o600);
console.log('Installed private mcf-whatsapp-dsh profile using the NVIDIA NIM Step 5 Preview route.');
