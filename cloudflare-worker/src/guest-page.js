// What guests see at <slug>.ovidsi.com.

import { increment } from './google/firestore.js';
import { renderPage, resolveTemplate } from './engine.js';
import { liveUrl } from './hosts.js';
import { html, isId, makeNonce, text } from './http.js';
import { keepPage, recallPage } from './page-cache.js';
import { receiveReply } from './rsvp.js';
import { screen } from './screens.js';
import { serveImage } from './images.js';
import { templateOf } from './templates.js';

const NONCE_SLOT = 'nonce_goes_here_on_every_answer';
const NONCE_ATTRIBUTE = ` nonce="${NONCE_SLOT}"`;
const ASSETS = '/_a';
const ROBOTS = 'User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nUser-agent: Google-Extended\nUser-agent: Bytespider\nDisallow: /\n\nUser-agent: *\nDisallow:\n';
// Link previews and crawlers are not guests.
const NOT_A_GUEST = /bot|crawl|spider|preview|scan|fetch|curl|wget|python|java\/|headless|facebookexternalhit|facebot|whatsapp|slack|discord|skype|embedly|pinterest|vkshare/i;

const photoUrl = (id) => `/v1/photos/${encodeURIComponent(id)}`;
const assetUrl = (id) => `/v1/assets/${encodeURIComponent(id)}`;

/** The picture of a shared link: the cover photo, else the template's poster, else the poster whose art it borrows. */
function previewImage({ cover }, spec) {
  if (cover) return photoUrl(cover);
  const [{ src }] = spec.art.layers;
  if (src.startsWith('db:')) return assetUrl(src.slice(3));
  return `${ASSETS}/posters/${resolveTemplate(spec.id)?.id === spec.id ? spec.id : src.split('/')[0]}.webp`;
}

/** Pages published by the old app have no details map: there the document itself holds the details. */
const detailsOf = (site) => site.details ?? site;
const takesReplies = (site) => isId(site.userId) && isId(site.invitationId);

function render(slug, site, env) {
  const spec = templateOf(site);
  const details = detailsOf(site);
  const address = liveUrl(slug, env);
  return renderPage({
    template: spec, details, slug, mode: 'live', nonce: NONCE_SLOT, assetBase: ASSETS, photoUrl, assetUrl,
    watermark: site.details ? site.watermark !== false : site.watermarkEnabled !== false,
    rsvpUrl: takesReplies(site) ? 'rsvp' : '',
    canonicalUrl: `${address}/`,
    ogImage: address + previewImage(details, spec),
  });
}

async function countView({ request, env, db }, slug) {
  const agent = request.headers.get('user-agent') ?? '';
  if (env.COUNT_VIEWS !== 'on' || !agent || NOT_A_GUEST.test(agent) || request.headers.has('sec-purpose')) return;
  const { success } = await env.VIEW_LIMIT.limit({ key: `${slug}:${request.headers.get('cf-connecting-ip') ?? ''}` });
  if (!success) return;
  await db.commit([{ ...increment(db.site(slug), 'views'), currentDocument: { exists: true } }]);
}

async function showPage(context, slug) {
  const { request, env, ctx, db } = context;
  let body = await recallPage(slug, env);
  if (!body) {
    const site = await db.get(db.site(slug));
    if (!site) return screen('missing');
    if (site.data.status === 'down') return screen('down');
    body = render(slug, site.data, env);
    ctx.waitUntil(keepPage(slug, body, env));
  }
  if (request.method === 'GET') ctx.waitUntil(countView(context, slug).catch((error) => console.warn('view not counted', error.message)));
  const nonce = makeNonce();
  return html(body.replaceAll(NONCE_ATTRIBUTE, ` nonce="${nonce}"`), { nonce });
}

/** Everything on a couple's own address. Files of the site or the admin panel are never looked up here. */
export async function guestHost(context, { slug, path }) {
  const { request } = context;
  const reading = request.method === 'GET' || request.method === 'HEAD';
  if (path === '/rsvp') {
    if (request.method === 'POST') return receiveReply(context, slug);
    return reading ? screen('missing') : text('Method not allowed', 405, { allow: 'POST' });
  }
  if (!reading) return text('Method not allowed', 405, { allow: 'GET, HEAD' });
  if (path === '/') return showPage(context, slug);
  if (path === '/robots.txt') return text(ROBOTS);
  const image = /^\/v1\/(photos|assets)\/([^/]+)$/.exec(path);
  if (image) return serveImage(context, image[1], image[2]);
  return screen('missing');
}
