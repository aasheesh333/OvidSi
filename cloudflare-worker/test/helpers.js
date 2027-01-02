import { setupNetwork } from '@msw/cloudflare';
import { http, HttpResponse, passthrough } from 'msw';
import { env, exports } from 'cloudflare:workers';
import { REGISTRY, resolveTemplate } from '../src/engine.js';
import { create } from '../src/google/firestore.js';
import { openStore } from '../src/store.js';

export { http, HttpResponse, env };
export const network = setupNetwork();
export const db = openStore(env);

const encoder = new TextEncoder();
export const b64url = (bytes) => new Uint8Array(bytes).toBase64({ alphabet: 'base64url', omitPadding: true });
const jsonPart = (value) => b64url(encoder.encode(JSON.stringify(value)));
const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };

const good = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const stranger = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };

export const keySets = () => [
  http.all(`${env.FIRESTORE_EMULATOR}/*`, () => passthrough()),
  http.get('https://www.googleapis.com/service_accounts/v1/jwk/*', () => HttpResponse.json({ keys: [jwk] }, { headers: { 'cache-control': 'public, max-age=3600' } })),
  http.get('https://firebaseappcheck.googleapis.com/v1/jwks', () => HttpResponse.json({ keys: [jwk] })),
];

/** A database of its own, for tests that look at whole collections: all test files share one emulator. */
export function ownDatabase(name) {
  const own = { ...env, FIRESTORE_DATABASE_ID: name };
  return { env: own, db: openStore(own) };
}

/** Firestore refuses everything from now on: a used up daily limit, or with 'UNAVAILABLE' an outage. */
export const refuse = (status = 'RESOURCE_EXHAUSTED') => network.use(http.all(`${env.FIRESTORE_EMULATOR}/*`, () =>
  HttpResponse.json({ error: { status, message: 'Quota exceeded.' } }, { status: status === 'RESOURCE_EXHAUSTED' ? 429 : 503 })));
export const recover = () => { network.resetHandlers(); network.use(...keySets()); };

/** Everything asked of Firestore from now on: [{ verb: 'batchGet', size: 3, body }]. size counts documents or writes. */
export function watchFirestore() {
  const calls = [];
  network.use(http.all(`${env.FIRESTORE_EMULATOR}/*`, async ({ request }) => {
    const body = await request.clone().json();
    calls.push({ verb: request.url.slice(request.url.lastIndexOf(':') + 1), size: (body.documents ?? body.writes ?? [0]).length, body });
    return passthrough();
  }));
  return calls;
}

export async function signToken(claims, { header = {}, forged = false } = {}) {
  const unsigned = `${jsonPart({ alg: 'RS256', typ: 'JWT', kid: 'k1', ...header })}.${jsonPart(claims)}`;
  const key = forged ? stranger.privateKey : good.privateKey;
  return `${unsigned}.${b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(unsigned)))}`;
}

export const seconds = () => Math.floor(Date.now() / 1000);
export const idToken = (uid, claims = {}, options) => signToken({
  aud: env.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`, sub: uid,
  iat: seconds() - 5, auth_time: seconds() - 30, exp: seconds() + 3600, email_verified: true, ...claims,
}, options);

export const unique = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export const send = (url, init) => exports.default.fetch(url, { redirect: 'manual', ...init });

/** Calls the API. user: uid. body: an object becomes JSON. */
export async function api(method, path, { user, body, headers = {}, host = 'https://ovidsi.com', claims } = {}) {
  const raw = body instanceof Uint8Array || typeof body === 'string' || body === undefined;
  const response = await send(host + path, {
    method,
    body: raw ? body : JSON.stringify(body),
    headers: { ...(user && { authorization: `Bearer ${await idToken(user, claims)}` }), ...headers },
  });
  const type = response.headers.get('content-type') ?? '';
  return { status: response.status, headers: response.headers, body: type.includes('json') ? await response.json() : await response.text() };
}

export const WEBSITE = { headers: { origin: 'https://ovidsi.com' } };

export const details = (over = {}) => ({
  schema: 2, occasion: 'wedding', hosts: 'couple', name1: 'Asha', name2: 'Rohan', hostSide: 'both', date: '2027-12-18', time: '19:30', tz: 'Asia/Kolkata',
  venueName: 'Lake Pavilion', welcome: 'Come and celebrate with us', language: 'en', reveal: 'doors', photos: [], cover: '',
  modules: { countdown: true, scratch: true, rsvp: true, gallery: true, story: true, nearby: true }, events: [], ...over,
});

/** A saved invitation of a fresh person. */
export async function invitation(over = {}, { uid = unique('user'), id = unique('inv') } = {}) {
  const slug = over.slug ?? unique('asha-rohan');
  await db.commit([create(db.invitation(uid, id), { ...details(), userId: uid, templateId: 'blush_peony', paid: false, paidSource: '', createdAt: new Date(), updatedAt: new Date(), ...over, slug })]);
  return { uid, id, slug };
}

export async function edit({ uid, id }, data) {
  const { patch } = await import('../src/google/firestore.js');
  await db.commit([patch(db.invitation(uid, id), data)]);
}

export const put = (name, data) => db.commit([create(name, data)]);
export const read = async (name) => (await db.get(name))?.data ?? null;

/** False with the small stand-in of test/fixtures/engine.js, which knows no categories and checks no templates. */
export const realEngine = Array.isArray(REGISTRY.categories);

const SAVED = { status: 'live', createdBy: 'admin-uid', createdAt: new Date(), updatedAt: new Date() };
/** A template as the admin panel saves it: complete, and nothing wrong with it. */
export const templateDoc = (id, over = {}) => ({ ...resolveTemplate('blush_peony'), id, name: 'Ours', ...SAVED, ...over });
/** The same with a layout of its own. */
export const customDoc = (id, html = '<ov-names></ov-names><ov-rest></ov-rest>', css = '', over = {}) => templateDoc(id, { kind: 'custom', layout: { html, css }, ...over });
/** A category as the admin panel saves it: a party under another name. */
export const categoryDoc = (id, over = {}) => ({ ...REGISTRY.category('party'), id, label: { en: 'Kitty party', hi: 'किटी पार्टी' }, ...SAVED, ...over });

export async function startPublish(inv) {
  return api('POST', '/v1/deploy/intent', { user: inv.uid, body: { invitationId: inv.id } });
}

/** Intent and deploy in one go, with the ad watched. */
export async function publish(inv, extra = { adWatched: true }) {
  const intent = await startPublish(inv);
  if (intent.status !== 200) return intent;
  return api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: intent.body.intentId, ...extra } });
}

export const visit = (slug, path = '/', init = {}) => send(`https://${slug}.ovidsi.com${path}`, init);

/** A page exactly as the old Android app wrote it. */
export const oldSite = (uid, slug, over = {}) => ({
  userId: uid, slug, liveUrl: `https://${slug}.ovidsi.com`, invitationId: 'oldInvitation1', templateId: 'ayodhya_mandir_classic', templateName: 'Mandir Classic',
  brideName: 'Meera', groomName: 'Dev', hostSide: 'bride', familyBlessing: 'With the blessings of our elders', weddingDateMillis: 1797552000000, weddingDateLabel: '18 December 2026',
  primaryVenueName: 'Old Fort', primaryVenueMapQuery: 'Old Fort', welcomeMessage: 'Please join us', wardrobeGuide: '', nearbyPlaces: '', videoLink: '',
  primaryHex: '#5C1124', accentHex: '#C6922E', surfaceHex: '#FAF6F0', openingStyle: 'doors', ambientEffect: 'petals', fontStyle: 'playfair',
  showCountdown: true, showScratchDate: true, showRsvpSection: true, events: [{ title: 'Haldi', dateLabel: '17 December 2026', timeLabel: '10:30 AM', venue: 'Courtyard', mapQuery: '', dressCode: '' }],
  watermarkEnabled: true, deployedAt: new Date(), ...over,
});
