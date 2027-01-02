// What guests see at <slug>.ovidsi.com.

import { increment } from './google/firestore.js';
import { renderPage, resolveTemplate } from './engine.js';
import { liveUrl } from './hosts.js';
import { html, isId, makeNonce, text } from './http.js';
import { cached } from './page-cache.js';
import { receiveReply } from './rsvp.js';
import { screen } from './screens.js';
import { serveImage } from './images.js';
import { templateOf } from './templates.js';

// A kept page holds a mark where the nonce belongs. The mark is made anew for every drawing: were it a fixed word, text
// that ever slipped through as markup could carry it and be given the real nonce.
const nonceAttribute = (value) => ` nonce="${value}"`;
const ASSETS = '/_a';
const ROBOTS = 'User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nUser-agent: Google-Extended\nUser-agent: Bytespider\nDisallow: /\n\nUser-agent: *\nDisallow:\n';
// Link previews and crawlers are not guests.
const NOT_A_GUEST = /bot|crawl|spider|preview|scan|fetch|curl|wget|python|java\/|headless|facebookexternalhit|facebot|whatsapp|slack|discord|skype|embedly|pinterest|vkshare/i;

// For a minute a page is shown without asking Firestore. When Firestore refuses, the last good copy may be a day old,
// because that is the longest its daily limit can last. Both numbers are promises of the contract (section 8).
const COPY = { fresh: 60_000, lasts: 86_400_000 };
// An unchanged page is not drawn again, except now and then: the morning after the last function it says goodbye by itself.
const REDRAW = 6 * 3_600_000;
const VIEWS_AT_ONCE = 10;

const photoUrl = (id) => `/v1/photos/${encodeURIComponent(id)}`;
const assetUrl = (id) => `/v1/assets/${encodeURIComponent(id)}`;

/**
 * The picture of a shared link: the cover photo, else the template's poster, else the poster whose art it borrows.
 * '' for a design from the admin panel that has no picture at all.
 */
function previewImage({ cover }, spec) {
  if (cover) return photoUrl(cover);
  const src = spec.art.layers[0]?.src ?? '';
  if (src.startsWith('db:')) return assetUrl(src.slice(3));
  const poster = resolveTemplate(spec.id)?.id === spec.id ? spec.id : src.split('/')[0];
  return poster && `${ASSETS}/posters/${poster}.webp`;
}

/** Pages published by the old app have no details map: there the document itself holds the details. */
const detailsOf = (site) => site.details ?? site;
const hasOwner = (site) => isId(site.userId) && isId(site.invitationId);

function render(slug, site, env, slot) {
  const spec = templateOf(site);
  const details = detailsOf(site);
  const address = liveUrl(slug, env);
  const image = previewImage(details, spec);
  return renderPage({
    template: spec, details, slug, mode: 'live', nonce: slot, assetBase: ASSETS, photoUrl, assetUrl,
    watermark: site.details ? site.watermark !== false : site.watermarkEnabled !== false,
    rsvpUrl: hasOwner(site) ? 'rsvp' : '',
    canonicalUrl: `${address}/`,
    ogImage: image && address + image,
    // A category from the database, as it was when the page went live. Without one the engine knows the built-in ones.
    categories: site.category && [site.category],
  });
}

/** One view in ten is written down, and counts for ten: right on average, rough for a page with few guests. */
async function countView({ request, env, db }, slug) {
  const agent = request.headers.get('user-agent') ?? '';
  if (env.COUNT_VIEWS !== 'on' || !agent || NOT_A_GUEST.test(agent) || request.headers.has('sec-purpose')) return;
  const { success } = await env.VIEW_LIMIT.limit({ key: `${slug}:${request.headers.get('cf-connecting-ip') ?? ''}` });
  if (!success || Math.random() * VIEWS_AT_ONCE >= 1) return;
  await db.commit([{ ...increment(db.site(slug), 'views', {}, VIEWS_AT_ONCE), currentDocument: { exists: true } }]);
}

/** Differs when the page would look different. Only deploying changes what it says and only payments its signature; views change neither. */
const versionOf = ({ deployedAt, watermark }, env) => `${env.VERSION?.id} ${+deployedAt} ${watermark}`;
const GLANCE = ['status', 'deployedAt', 'watermark'];
const stateOf = (site) => (!site ? 'missing' : site.data.status === 'down' ? 'down' : 'live');

/** What is at an address now: { state: 'missing' | 'down' } or { state: 'live', body }. copy: what was there before. */
async function lookUp({ env, db }, slug, copy) {
  const name = db.site(slug);
  if (copy) {
    // What is known here is only asked whether it has changed: with a layout of its own, a page is up to 130 KB to read.
    const now = await db.get(name, GLANCE);
    if (stateOf(now) !== 'live') return { state: stateOf(now) };
    if (copy.version === versionOf(now.data, env) && Date.now() - copy.drawnAt < REDRAW) return copy;
  }
  const site = await db.get(name);
  if (stateOf(site) !== 'live') return { state: stateOf(site) };
  const slot = makeNonce();
  return { state: 'live', body: render(slug, site.data, env, slot), slot, version: versionOf(site.data, env), drawnAt: Date.now() };
}

async function showPage(context, slug) {
  const { request, ctx } = context;
  const page = await cached(slug, COPY, context, (copy) => lookUp(context, slug, copy));
  if (page.state !== 'live') return screen(page.state);
  if (request.method === 'GET') ctx.waitUntil(countView(context, slug).catch((error) => console.warn('view not counted', error.message)));
  const nonce = makeNonce();
  return html(page.body.replaceAll(nonceAttribute(page.slot), nonceAttribute(nonce)), { nonce });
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
