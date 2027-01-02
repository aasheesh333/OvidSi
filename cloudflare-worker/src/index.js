// OvidSi's only server: ovidsi.com, the admin panel, the API and every couple's page.

import { api } from './api.js';
import { cleanUp } from './clean-up.js';
import { FirestoreError, isOverLimit } from './google/firestore.js';
import { guestHost } from './guest-page.js';
import { belongsElsewhere, route } from './hosts.js';
import { ApiError, errorResponse, outage, text } from './http.js';
import { screen } from './screens.js';
import { serveStatic } from './static.js';
import { openStore } from './store.js';
import './warm-up.js';

async function answer(context) {
  const { url, env } = context;
  // Files under /_a/ are answered before the Worker runs. Getting here means there is no such file.
  if (url.pathname.startsWith('/_a/')) return text('Not found', 404);
  const target = route(url, env.ROOT_DOMAIN);
  switch (target.kind) {
    case 'api': return api(context, target.path);
    case 'page': return guestHost(context, target);
    case 'redirect': return new Response(null, { status: 308, headers: { location: target.to + url.search } });
    case 'none': return screen('nowhere');
    default: return serveStatic(context, target.kind, target.path);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (belongsElsewhere(url, env)) return fetch(request);
    const context = { request, env, ctx, url, db: openStore(env) };
    try {
      return await answer(context);
    } catch (error) {
      if (error instanceof ApiError) return errorResponse(error);
      // A refusal by Firestore comes for every request of that hour: one line each is enough for the log.
      console.error(url.pathname, error instanceof FirestoreError ? error.message : error?.stack ?? error);
      if (request.method !== 'GET' && request.method !== 'HEAD') return errorResponse(outage(error));
      return screen(isOverLimit(error) ? 'full' : 'busy');
    }
  },

  /** Every morning, see wrangler.toml. */
  async scheduled(controller, env) {
    console.log('cleaned up', JSON.stringify(await cleanUp(openStore(env))));
  },
};
