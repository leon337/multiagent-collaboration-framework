// Relay vercel.app da MCF Computer Bridge (#657): Gemini recusa app
// MCP novo no dominio ts.net do Funnel (licao Multichat 2026-12-17).
// So repassa HTTP ao servidor no Windows; sem estado, sem segredos.
const UPSTREAM = 'https://desktop-35k3nom.tail582305.ts.net/mcf-bridge';
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  const path = req.url || '/';
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    const lk = k.toLowerCase();
    if (['host','connection','content-length','transfer-encoding',
         'x-forwarded-host','x-forwarded-for','x-forwarded-proto',
         'x-vercel-id','x-vercel-forwarded-for'].includes(lk)) continue;
    headers[k] = v;
  }
  headers['x-mcf-public-host'] = req.headers.host || '';
  let body;
  if (!['GET','HEAD'].includes(req.method)) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    body = Buffer.concat(chunks);
  }
  let upstream;
  try {
    upstream = await fetch(UPSTREAM + path, {
      method: req.method, headers,
      body: body && body.length ? body : undefined,
      redirect: 'manual',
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
