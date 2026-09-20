import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyDist } from '../scripts/verify-dist.mjs';

const slugs = [
  '01-o-problema','02-mcp-do-zero','03-arquitetura-governada','04-registrar-projeto-mcf',
  '05-memoria-e-continuidade','06-oauth-para-agentes','07-protecao-http-mcp','08-testes-e-falhas',
  '09-subagentes-e-revisao','10-infraestrutura-e-diagnostico','11-ci-pr-e-evidencia','12-workstation-governada',
];

test('verifyDist rejects a release with a missing episode route', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mcf-forge-dist-'));
  try {
    await writeFile(join(root, 'index.html'), '<a href="/episodes/01-o-problema/">ok</a>');
    for (const slug of slugs.slice(0, -1)) {
      const dir = join(root, 'episodes', slug);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'index.html'), '<p>ok</p>');
    }
    await assert.rejects(() => verifyDist(root), /12-workstation-governada/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
