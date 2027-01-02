// The API (contract section 8): which handler answers, and what must be true before it does.

import { checkApp } from './auth/app-check.js';
import { requireUser } from './auth/user.js';
import { FirestoreError } from './google/firestore.js';
import { allowedOrigins, isFromWebsite } from './hosts.js';
import { ApiError, errorResponse, json, outage, readJson } from './http.js';
import { deleteAccount } from './account.js';
import { catalog } from './catalog.js';
import { health } from './health.js';
import { serveImage } from './images.js';
import { myAccount, myOrders, pageReplies, signOutEverywhere, updateAccount } from './my-account.js';
import { myPages, setLive } from './my-pages.js';
import { paymentWebhook, startOrder, verifyPayment } from './payments.js';
import { addPhoto, removePhoto } from './photos.js';
import { createIntent, deploy, undeploy } from './publish.js';
import { adCallback } from './rewards.js';
import { siteConfig } from './site-config.js';
import { checkSlug } from './slugs.js';

// app: the request must come from our app when App Check is on. website: only our own website may ask. body: JSON is read first.
const APP = { user: true, app: true };
const WEBSITE = { user: true, website: true };
const ROUTES = [
  ['GET', '/v1/health', health],
  ['GET', '/v1/slug/:slug', checkSlug, APP],
  ['POST', '/v1/deploy/intent', createIntent, { ...APP, body: true }],
  ['POST', '/v1/deploy', deploy, { ...APP, body: true }],
  ['POST', '/v1/undeploy', undeploy, { ...APP, body: true }],
  ['GET', '/v1/ads/ssv', adCallback],
  ['POST', '/v1/photos', addPhoto, APP],
  ['GET', '/v1/photos/:id', (context) => serveImage(context, 'photos', context.params.id)],
  ['DELETE', '/v1/photos/:id', removePhoto, APP],
  ['GET', '/v1/assets/:id', (context) => serveImage(context, 'assets', context.params.id)],
  ['POST', '/v1/orders', startOrder, { ...WEBSITE, body: true }],
  ['POST', '/v1/payments/verify', verifyPayment, { ...WEBSITE, body: true }],
  ['GET', '/v1/site-config', siteConfig],
  ['GET', '/v1/catalog', catalog],
  ['GET', '/v1/me/pages', myPages, WEBSITE],
  ['POST', '/v1/me/pages/:invitationId/live', setLive, { ...WEBSITE, body: true }],
  ['GET', '/v1/me/pages/:invitationId/rsvps', pageReplies, WEBSITE],
  ['GET', '/v1/me/account', myAccount, WEBSITE],
  ['POST', '/v1/me/account', updateAccount, { ...WEBSITE, body: true }],
  ['GET', '/v1/me/orders', myOrders, WEBSITE],
  ['POST', '/v1/me/sign-out', signOutEverywhere, WEBSITE],
  ['POST', '/v1/razorpay/webhook', paymentWebhook],
  ['POST', '/v1/account/delete', deleteAccount, { user: true }],
].map(([method, path, handler, needs = {}]) => ({ method, handler, needs, pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`) }));

function match(method, path) {
  const here = ROUTES.map((route) => ({ ...route, found: route.pattern.exec(path) })).filter((route) => route.found);
  if (!here.length) throw new ApiError(404, 'not_found', 'There is nothing at this address.');
  const route = here.find((candidate) => candidate.method === (method === 'HEAD' ? 'GET' : method));
  if (!route) throw new ApiError(405, 'method_not_allowed', 'This address does not accept that.', { headers: { allow: here.map((candidate) => candidate.method).join(', ') } });
  try {
    const params = Object.fromEntries(Object.entries(route.found.groups ?? {}).map(([key, value]) => [key, decodeURIComponent(value)]));
    return { route, params };
  } catch {
    throw new ApiError(400, 'bad_request', 'The address is not valid.');
  }
}

async function answer(context, path) {
  const { request, env, url } = context;
  const { route, params } = match(request.method, path);
  const { needs } = route;
  if (needs.website && !isFromWebsite(request, url, env)) throw new ApiError(403, 'forbidden', 'This is only available on our website.');
  if (needs.app) await checkApp(request, env);
  const user = needs.user ? await requireUser(request, env) : null;
  if (user) {
    const { success } = await env.API_LIMIT.limit({ key: user.uid });
    if (!success) throw new ApiError(429, 'slow_down', 'That was a lot at once. Please wait a minute.', { headers: { 'retry-after': '60' } });
  }
  const body = needs.body ? await readJson(request) : undefined;
  const result = await route.handler({ ...context, params, user, body });
  if (result instanceof Response) return result;
  return Array.isArray(result) ? json(...result) : json(result);
}

/** Every answer says that it depends on the origin, so a cache never hands one origin's answer to another. */
function corsHeaders(request, env) {
  const origin = request.headers.get('origin');
  return { vary: 'Origin', ...(allowedOrigins(env).includes(origin) && { 'access-control-allow-origin': origin }) };
}

function preflight(request, env) {
  const headers = corsHeaders(request, env);
  if (!headers['access-control-allow-origin']) return new Response(null, { status: 403, headers });
  return new Response(null, { status: 204, headers: {
    ...headers,
    'access-control-allow-methods': 'GET, POST, DELETE',
    'access-control-allow-headers': 'authorization, content-type, x-firebase-appcheck',
    'access-control-max-age': '86400',
  } });
}

/** An outage somewhere else becomes one plain sentence for the reader and one line in the log for us. */
function toResponse(error, path) {
  if (error instanceof ApiError) return errorResponse(error);
  console.error(path, error instanceof FirestoreError ? error.message : error?.stack ?? error);
  return errorResponse(outage(error));
}

export async function api(context, path) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return preflight(request, env);
  const response = await answer(context, path).catch((error) => toResponse(error, path));
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(corsHeaders(request, env))) copy.headers.set(name, value);
  return copy;
}
