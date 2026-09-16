import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';

test('season 1 has exactly 12 episode documents', async () => {
  const files = (await readdir(new URL('../src/content/episodes/', import.meta.url)))
    .filter((name) => name.endsWith('.md'));
  assert.equal(files.length, 12);
});
