import { access, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const EXPECTED_EPISODE_SLUGS = ['01-o-problema','02-mcp-do-zero','03-arquitetura-governada','04-registrar-projeto-mcf','05-memoria-e-continuidade','06-oauth-para-agentes','07-protecao-http-mcp','08-testes-e-falhas','09-subagentes-e-revisao','10-infraestrutura-e-diagnostico','11-ci-pr-e-evidencia','12-workstation-governada'];
const SECRET_PATTERNS = [/BEGIN OPENSSH PRIVATE KEY/, /sk-/, /ghp_/, /Bearer /, /client_secret=/];

async function mustExist(path, label) {
  try { await access(path); } catch { throw new Error(`Missing ${label}: ${path}`); }
}

function hrefTarget(root, href) {
  if (href === '/') return join(root, 'index.html');
  const clean = href.split(/[?#]/, 1)[0];
  if (clean.endsWith('/')) return join(root, clean.replace(/^\//, ''), 'index.html');
  return join(root, clean.replace(/^\//, ''));
}

export async function verifyDist(rootInput) {
  const root = resolve(rootInput);
  const htmlFiles = [join(root, 'index.html')];
  await mustExist(htmlFiles[0], 'home route');
  for (const slug of EXPECTED_EPISODE_SLUGS) {
    const path = join(root, 'episodes', slug, 'index.html');
    await mustExist(path, `episode route ${slug}`);
    htmlFiles.push(path);
  }
  let allText = '';
  for (const file of htmlFiles) {
    const html = await readFile(file, 'utf8');
    allText += `\n${html}`;
    for (const match of html.matchAll(/href=["'](\/[^"'#]*)["']/g)) {
      const href = match[1];
      await mustExist(hrefTarget(root, href), `internal link ${href}`);
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(allText)) throw new Error(`Sensitive pattern found: ${pattern}`);
  }
  return { routesChecked: EXPECTED_EPISODE_SLUGS.length + 1, sensitivePatternsChecked: SECRET_PATTERNS.length };
}

const invoked = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invoked) {
  verifyDist(process.argv[2] ?? 'dist')
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
