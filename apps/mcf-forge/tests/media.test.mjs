import test from 'node:test';
import assert from 'node:assert/strict';
import { selectMedia } from '../src/lib/media.mjs';

test('local verified media wins', () => {
  assert.deepEqual(selectMedia({ localMediaPath: '/media/ep01.mp4', explainerEmbedUrl: 'https://e.test/embed', explainerUrl: 'https://e.test/a' }), { kind: 'local', src: '/media/ep01.mp4' });
});

test('embed wins when no local media exists', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: 'https://e.test/embed', explainerUrl: 'https://e.test/a' }), { kind: 'embed', src: 'https://e.test/embed' });
});

test('hosted link is next fallback', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: null, explainerUrl: 'https://e.test/a' }), { kind: 'link', src: 'https://e.test/a' });
});

test('missing media is explicit', () => {
  assert.deepEqual(selectMedia({ localMediaPath: null, explainerEmbedUrl: null, explainerUrl: null }), { kind: 'unavailable', src: null });
});
