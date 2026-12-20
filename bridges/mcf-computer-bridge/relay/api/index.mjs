// Relay vercel.app da MCF Computer Bridge (#657): Gemini recusa app
// MCP novo no dominio ts.net do Funnel (licao Multichat 2026-12-17).
// So repassa HTTP ao servidor no Windows; sem estado, sem segredos,
// sem log de corpo/headers. Allowlist de caminhos + teto + timeout.
const UPSTREAM = 'https://desktop-35k3nom.tail582305.ts.net/mcf-bridge';
const RELAY_HOST = 'mcf-computer-bridge-predix-ai-br.vercel.app';
const MAX_BODY = 6 * 1024 * 1024;
export const config = { maxDuration: 60 };

function allowedPath(pathname) {
  if (pathname.includes('..') || pathname.includes('\\')) return false;
  return pathname === '/mcp' || pathname === '/health' ||
    pathname.startsWith('/oauth/') ||
    pathname.startsWith('/.well-known/');
}

export default async function handler(req, res) {
  let url;
  try { url = new URL(req.url || '/', 'https://relay.invalid'); }
  catch { res.statusCode = 400; res.end('{"error":"bad_request"}'); return; }
  if (!allowedPath(url.pathname)) {
    res.statusCode = 404;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'not_found' }));
    return;
  }
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    const lk = k.toLowerCase();
    if (['host','connection','content-length','transfer-encoding',
         'x-forwarded-host','x-forwarded-for','x-forwarded-proto',
         'x-vercel-id','x-vercel-forwarded-for',
         'x-mcf-public-host'].includes(lk)) continue;
    headers[k] = v;
  }
  headers['x-mcf-public-host'] = RELAY_HOST;
  let body;
  if (!['GET','HEAD'].includes(req.method)) {
    const chunks = [];
    let total = 0;
    for await (const c of req) {
      total += c.length;
      if (total > MAX_BODY) {
        res.statusCode = 413;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ error: 'payload_too_large' }));
        return;
      }
      chunks.push(c);
    }
    body = Buffer.concat(chunks);
  }
  let upstream;
  try {
    upstream = await fetch(UPSTREAM + url.pathname + url.search, {
      method: req.method, headers,
      body: body && body.length ? body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(55000),
    });
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'upstream_unreachable' }));
    return;
  }
  res.statusCode = upstream.status;
  upstream.headers.forEach((v, k) => {
    const lk = k.toLowerCase();
    if (['transfer-encoding','connection','content-encoding',
         'content-length'].includes(lk)) return;
    res.setHeader(k, v);
  });
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.end(req.method === 'HEAD' ? undefined : buf);
}
