// Decides what a request is for, from its hostname, or from its path where there is no own hostname yet.

const INFRASTRUCTURE = new Set(['www', 'api', 'admin']);
const SLUG = /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/;

export const isSlug = (value) => typeof value === 'string' && SLUG.test(value) && !INFRASTRUCTURE.has(value);

/**
 * Names of this domain that belong to another service. Our route covers *.ovidsi.com, so their requests
 * arrive here too and have to go on to where they were going.
 */
export function belongsElsewhere(url, env) {
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  return (env.PASS_THROUGH ?? '').split(',').map((name) => name.trim()).filter(Boolean).some((name) => host === `${name}.${env.ROOT_DOMAIN}`);
}

const isTrialHost = (host) => host.endsWith('.workers.dev') || host === 'localhost' || host === '127.0.0.1';
const isApiPath = (path) => path === '/v1' || path.startsWith('/v1/');

/**
 * { kind: 'site' | 'admin' | 'api', path }, { kind: 'page', slug, path }, { kind: 'redirect', to } or { kind: 'none' }.
 */
export function route(url, rootDomain) {
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const root = rootDomain.toLowerCase();
  const path = url.pathname;
  if (isTrialHost(host)) return routeByPath(path);

  const site = host === root || host === `www.${root}`;
  const admin = host === `admin.${root}`;
  if ((site || admin) && isApiPath(path)) return { kind: 'api', path };
  if (site) return { kind: 'site', path };
  if (admin) return { kind: 'admin', path };
  if (!host.endsWith(`.${root}`)) return { kind: 'none' };
  const slug = host.slice(0, -(root.length + 1));
  return isSlug(slug) ? { kind: 'page', slug, path } : { kind: 'none' };
}

function routeByPath(path) {
  if (isApiPath(path)) return { kind: 'api', path };
  if (path === '/admin') return { kind: 'redirect', to: '/admin/' };
  if (path.startsWith('/admin/')) return { kind: 'admin', path: path.slice('/admin'.length) };
  const page = /^\/s\/([^/]+)(\/.*)?$/.exec(path);
  if (!page) return { kind: 'site', path };
  if (!isSlug(page[1])) return { kind: 'none' };
  return page[2] ? { kind: 'page', slug: page[1], path: page[2] } : { kind: 'redirect', to: `/s/${page[1]}/` };
}

/** The public address of a page. */
export const liveUrl = (slug, env) => `https://${slug}.${env.ROOT_DOMAIN}`;

/** The address that works for whoever is asking: before DNS is set up that is a path on this same host. */
export function reachableUrl(slug, url, env) {
  return isTrialHost(url.hostname) ? `${url.origin}/s/${slug}/` : liveUrl(slug, env);
}

/** True when the browser sent this from our own website, or from the same trial host. */
export function isFromWebsite(request, url, env) {
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === `https://${env.ROOT_DOMAIN}` || origin === `https://www.${env.ROOT_DOMAIN}` || (isTrialHost(url.hostname) && origin === url.origin);
  }
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

/** The origins that may read API answers from a browser. */
export const allowedOrigins = (env) => ['', 'www.', 'admin.'].map((prefix) => `https://${prefix}${env.ROOT_DOMAIN}`);
