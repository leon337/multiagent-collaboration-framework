import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, access } from 'node:fs/promises';
const dist = new URL('../dist/', import.meta.url);
test('build emits home and exactly 12 episode routes', async () => {
  await access(new URL('index.html', dist));
  const entries = await readdir(new URL('episodes/', dist), { withFileTypes: true });
  const dirs = entries.filter((entry) => entry.isDirectory());
  assert.equal(dirs.length, 12);
  for (const entry of dirs) await access(new URL(`episodes/${entry.name}/index.html`, dist));
});
