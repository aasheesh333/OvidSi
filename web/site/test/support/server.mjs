// The website as the real Worker serves it, security headers included, with a pretend API behind /v1/.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

// Newer JavaScript that the Worker's runtime has and Node 22 does not.
Uint8Array.prototype.toBase64 ??= function toBase64() { return Buffer.from(this).toString('base64'); };
const { serveStatic } = await import('../../../../cloudflare-worker/src/static.js');

const SITE = join(import.meta.dirname, '../../dist');
const ASSETS = join(import.meta.dirname, '../../../assets');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml' };

function file(path) {
  if (path.includes('..') || !existsSync(path) || !statSync(path).isFile()) return new Response('Not found', { status: 404 });
  return new Response(readFileSync(path), { headers: { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' } });
}
const env = {
  ROOT_DOMAIN: 'ovidsi.com', FIREBASE_PROJECT_ID: 'ovidsi-app',
  ASSETS: { fetch: async (request) => file(join(SITE, new URL(request.url).pathname.replace('/_site', ''))) },
};

async function answer(request, api) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith('/_a/site/')) return file(join(SITE, pathname));
  if (pathname.startsWith('/_a/')) return file(join(ASSETS, pathname.slice(3)));
  if (pathname.startsWith('/v1/')) return api(request);
  return serveStatic({ request, env }, 'site', pathname);
}

/** { origin, close }. api: (Request) => Promise<Response> */
export async function startServer(api, port = 0) {
  const server = createServer(async (incoming, outgoing) => {
    const chunks = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const request = new Request(`http://localhost${incoming.url}`, { method: incoming.method, headers: incoming.headers, ...(chunks.length && { body: Buffer.concat(chunks) }) });
    const response = await answer(request, api).catch((error) => { console.error(error); return new Response('error', { status: 500 }); });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((done) => { server.listen(port, '127.0.0.1', done); });
  return { origin: `http://localhost:${server.address().port}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}
