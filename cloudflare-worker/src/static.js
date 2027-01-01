// The website and the admin panel: built files, looked up under their own folder so that one never answers for the other.

import { baseHeaders, cspText, text } from './http.js';
import { screen } from './screens.js';

const ROOTS = { site: '/_site', admin: '/_admin' };
const GOOGLE = 'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com';
const RAZORPAY = 'https://*.razorpay.com';

const ROBOTS = { site: 'User-agent: *\nDisallow: /unlock\nDisallow: /account\nDisallow: /v1/\n', admin: 'User-agent: *\nDisallow: /\n' };

function policyFor(kind, path, env) {
  const own = `https://${env.ROOT_DOMAIN}`;
  const signIn = `https://${env.FIREBASE_PROJECT_ID}.firebaseapp.com https://accounts.google.com`;
  const pay = kind === 'site' && /^\/unlock(?:[./]|$)/.test(path) ? ` ${RAZORPAY}` : '';
  return {
    'default-src': "'self'",
    'script-src': `'self' https://apis.google.com https://www.gstatic.com/firebasejs/${pay}`,
    'style-src': "'self' 'unsafe-inline'",
    'img-src': `'self' data: blob: ${own} https://*.googleusercontent.com${pay}`,
    'font-src': "'self' data:",
    'connect-src': `'self' ${own} ${GOOGLE}${kind === 'admin' ? ' https://firestore.googleapis.com' : ''}${pay}`,
    'frame-src': `'self' blob: ${signIn}${pay}`,
    'form-action': `'self'${pay}`,
    'base-uri': "'self'",
    'object-src': "'none'",
    'frame-ancestors': "'none'",
  };
}

/**
 * The admin panel shows a template in a frame, and a page made by the engine carries its script inside it.
 * That page is called preview.html. It may run inline script, but as a stranger to the panel: no sign-in, no storage, no requests.
 */
const previewPolicy = (env) => ({
  sandbox: 'allow-scripts',
  'default-src': "'none'",
  'script-src': "'self' 'unsafe-inline'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': `'self' data: blob: https://${env.ROOT_DOMAIN}`,
  'font-src': "'self'",
  'base-uri': "'none'",
  'frame-ancestors': "'self'",
});

/** The files a clean address can mean: /privacy is privacy.html or privacy/index.html. */
function candidates(path) {
  if (path.endsWith('/')) return [`${path}index.html`];
  return /\.[a-z0-9]+$/i.test(path) ? [path] : [`${path}.html`, `${path}/index.html`];
}

async function findFile(request, env, root, path) {
  for (const file of candidates(path)) {
    const response = await env.ASSETS.fetch(new Request(`https://files.internal${root}${file}`, { method: request.method, headers: request.headers }));
    if (response.status !== 404) return { response, file };
  }
  return null;
}

export async function serveStatic({ request, env }, kind, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405, { allow: 'GET, HEAD' });
  if (path === '/robots.txt') return text(ROBOTS[kind]);
  const found = await findFile(request, env, ROOTS[kind], path);
  if (!found) return screen('nowhere');

  const { response, file } = found;
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(baseHeaders())) headers.set(name, value);
  if (kind === 'admin') headers.set('x-robots-tag', 'noindex, nofollow');
  if (!file.endsWith('.html')) {
    headers.set('cache-control', 'public, max-age=300, stale-while-revalidate=86400');
    return new Response(response.body, { status: response.status, headers });
  }
  const preview = kind === 'admin' && file === '/preview.html';
  const policy = preview ? previewPolicy(env) : policyFor(kind, path, env);
  headers.set('content-security-policy', cspText(policy));
  headers.set('cache-control', 'no-cache');
  headers.set('cross-origin-opener-policy', 'same-origin-allow-popups');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  if (!preview) headers.set('x-frame-options', 'DENY');
  if (policy['script-src'].includes(RAZORPAY)) headers.delete('permissions-policy');
  return new Response(response.body, { status: response.status, headers });
}
