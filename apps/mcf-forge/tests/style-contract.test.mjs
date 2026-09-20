import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('global visual system exposes required MCF Forge tokens and responsive media', async () => {
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  for (const token of ['--forge-bg', '--forge-surface', '--forge-accent', '--forge-text']) {
    assert.match(css, new RegExp(token));
  }
  assert.match(css, /@media\s*\(max-width:\s*720px\)/);
  assert.match(css, /\.media-frame/);
});
