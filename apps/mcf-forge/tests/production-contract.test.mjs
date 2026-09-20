import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const expectedKeys = ['guide','explainerUrl','explainerEmbedUrl','exportUrl','localMediaPath','sha256','generatedAt','qaStatus'].sort();

test('season 1 exposes 12 production packages with the stable metadata contract', async () => {
  for (let number = 1; number <= 12; number += 1) {
    const id = String(number).padStart(2, '0');
    const raw = await readFile(new URL(`../production/season-01/episode-${id}/production.json`, import.meta.url), 'utf8');
    const data = JSON.parse(raw);
    assert.deepEqual(Object.keys(data).sort(), expectedKeys, `episode-${id}`);
    assert.equal(data.qaStatus, 'planned', `episode-${id}`);
  }
});
