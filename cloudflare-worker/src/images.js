// Pictures kept in Firestore: guests' view of photos, and art uploaded in the admin panel.

import { baseHeaders, isId, text } from './http.js';

const DAY = 86_400;
// days: how long a data centre keeps a picture. Each time it fetches one again costs a read and the picture's size in
// Firestore's monthly 10 GiB. A deleted photo can stay that long in data centres other than its owner's.
const KINDS = {
  photos: { nameOf: (db, id) => db.photo(id), days: 7 },
  assets: { nameOf: (db, id) => db.templateAsset(id), days: 30 },
};
const startsWith = (bytes, signature, at = 0) => signature.every((byte, i) => bytes[at + i] === byte);

/** The real type of a picture from its first bytes; '' for anything but JPEG, PNG and WebP. */
export function imageType(bytes) {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return '';
}

const cacheKey = (kind, id, env) => new Request(`https://pages.${env.ROOT_DOMAIN}/_${kind}/${id}`);
export const forgetImage = (kind, id, env) => caches.default.delete(cacheKey(kind, id, env));

/** GET /v1/photos/:id and GET /v1/assets/:id, on every host. */
export async function serveImage({ request, env, ctx, db }, kind, id) {
  const { nameOf, days } = KINDS[kind];
  const missing = () => text('Not found', 404, { 'cache-control': 'no-store' });
  if (!isId(id)) return missing();
  const key = cacheKey(kind, id, env);
  let response = await caches.default.match(key);
  if (!response) {
    const doc = await db.get(nameOf(db, id), ['bytes']);
    const bytes = doc?.data.bytes;
    const type = bytes instanceof Uint8Array ? imageType(bytes) : '';
    if (!type) return missing();
    response = new Response(bytes, { headers: {
      ...baseHeaders(),
      'content-type': type,
      // An id never gets another picture, so a browser need not ask twice. s-maxage is for the data centre.
      'cache-control': `public, max-age=${365 * DAY}, s-maxage=${days * DAY}, immutable`,
      'content-security-policy': "default-src 'none'; sandbox",
      'cross-origin-resource-policy': 'cross-origin',
      'x-robots-tag': 'noindex',
    } });
    ctx.waitUntil(caches.default.put(key, response.clone()));
  }
  return request.method === 'HEAD' ? new Response(null, response) : response;
}
