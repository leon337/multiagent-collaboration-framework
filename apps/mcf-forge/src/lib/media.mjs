export function selectMedia({ localMediaPath, explainerEmbedUrl, explainerUrl }) {
  if (localMediaPath) return { kind: 'local', src: localMediaPath };
  if (explainerEmbedUrl) return { kind: 'embed', src: explainerEmbedUrl };
  if (explainerUrl) return { kind: 'link', src: explainerUrl };
  return { kind: 'unavailable', src: null };
}
