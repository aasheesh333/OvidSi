// The built panel on a local address, answered the way the Worker answers it: the Worker's own code chooses the
// security policy of every page, so a test that passes here passes under the real policy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { serveStatic } from '../../../../cloudflare-worker/src/static.js';

const ADMIN = join(import.meta.dirname, '../..');
const WEB = join(ADMIN, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
};
export const ENV = { ROOT_DOMAIN: 'ovidsi.com', FIREBASE_PROJECT_ID: 'ovidsi-app' };
export const CONFIG = { firebase: { apiKey: 'demo-key', appId: '1:1:web:1', projectId: ENV.FIREBASE_PROJECT_ID, authDomain: `${ENV.FIREBASE_PROJECT_ID}.firebaseapp.com` } };

async function file(path, headers = {}) {
  const safe = normalize(path);
  if (!safe.startsWith(WEB)) return new Response('Not found', { status: 404 });
  try {
    return new Response(await readFile(safe), { headers: { 'content-type': TYPES[extname(safe)] ?? 'application/octet-stream', ...headers } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

/** The files Cloudflare answers without the Worker, on every address. */
function freeFile(path) {
  if (path === '/_a/catalog.json') return file(join(WEB, '../mobile/assets/catalog.json'));
  if (path.startsWith('/_a/admin/')) return file(join(ADMIN, 'dist', path));
  return file(join(WEB, 'assets', path.slice('/_a/'.length)), path.startsWith('/_a/fonts/') ? { 'access-control-allow-origin': '*' } : {});
}

/**
 * state.config is what GET /v1/site-config answers; state.picture(id) gives the bytes of a picture kept in the database.
 * The panel answers at / as on admin.ovidsi.com, and at /admin/ as on the trial address.
 */
export async function serve(state) {
  const env = { ...ENV, ASSETS: { fetch: (request) => file(join(ADMIN, 'dist', new URL(request.url).pathname.slice('/_admin'.length))) } };
  async function answer(request) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/_a/')) return freeFile(pathname);
    if (pathname === '/v1/site-config') return state.config ? Response.json(state.config) : Response.json({ error: { code: 'not_found', message: 'There is nothing at this address.' } }, { status: 404 });
    const picture = /^\/v1\/assets\/([A-Za-z0-9_-]+)$/.exec(pathname);
    if (picture) {
      const bytes = await state.picture?.(picture[1]);
      return bytes ? new Response(bytes, { headers: { 'content-type': 'image/webp', 'cross-origin-resource-policy': 'cross-origin' } }) : new Response('Not found', { status: 404 });
    }
    if (pathname === '/admin') return Response.redirect(new URL('/admin/', request.url), 302);
    return serveStatic({ request, env }, 'admin', pathname.startsWith('/admin/') ? pathname.slice('/admin'.length) : pathname);
  }

  const server = createServer(async (incoming, outgoing) => {
    const request = new Request(`http://${incoming.headers.host}${incoming.url}`, { method: incoming.method, headers: incoming.headers });
    const response = await answer(request).catch((error) => new Response(String(error), { status: 500 }));
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((done) => { server.listen(state.port ?? 0, '127.0.0.1', done); });
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}
