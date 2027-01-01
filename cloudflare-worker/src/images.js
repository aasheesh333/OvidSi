// Pictures kept in Firestore: guests' view of photos, and art uploaded in the admin panel.

import { baseHeaders, isId, text } from './http.js';

const KINDS = {
  photos: { nameOf: (db, id) => db.photo(id), seconds: 3600 },
  assets: { nameOf: (db, id) => db.templateAsset(id), seconds: 30 * 86_400 },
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
  const { nameOf, seconds } = KINDS[kind];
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
      'cache-control': `public, max-age=${seconds}`,
      'content-security-policy': "default-src 'none'; sandbox",
      'cross-origin-resource-policy': 'cross-origin',
      'x-robots-tag': 'noindex',
    } });
    ctx.waitUntil(caches.default.put(key, response.clone()));
  }
  return request.method === 'HEAD' ? new Response(null, response) : response;
}
