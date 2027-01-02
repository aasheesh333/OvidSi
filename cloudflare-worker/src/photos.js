// A person's own photos. Kept in Firestore, so one fits in a document (1 MiB) with room to spare.

import { ApiError, isId, randomId, readBytes } from './http.js';
import { create, remove } from './google/firestore.js';
import { forgetImage, imageType } from './images.js';
import { PHOTOS } from './limits.js';

/** POST /v1/photos, the picture itself as the body. Its first bytes decide the type, whatever the header says. */
export async function addPhoto({ request, db, user }) {
  const full = new ApiError(409, 'too_many_photos', `An account can keep ${PHOTOS.perAccount} photos. Please delete one first.`);
  const bytes = await readBytes(request, PHOTOS.bytes);
  const mime = imageType(bytes);
  if (!mime) throw new ApiError(415, 'not_an_image', 'Please use a JPEG, PNG or WebP picture.');
  const mine = { from: 'site_photos', where: { userId: user.uid } };
  const [own, all] = await Promise.all([db.count(mine), db.count({ from: 'site_photos' })]);
  if (own >= PHOTOS.perAccount) throw full;
  if (all >= PHOTOS.inAll) {
    console.error('no room for more photos', all);
    throw new ApiError(409, 'too_many_photos', 'OvidSi has no room for more photos right now. Your invitation works without this one.');
  }
  const id = randomId();
  await db.commit([create(db.photo(id), { userId: user.uid, mime, bytes, createdAt: new Date() })]);
  // Several uploads at once may all have seen room for one more. If this cannot be counted now, the photo is still stored.
  if ((await db.count(mine).catch(() => 0)) > PHOTOS.perAccount) {
    await db.commit([remove(db.photo(id))]);
    throw full;
  }
  return [{ id }, 201];
}

/** DELETE /v1/photos/:id */
export async function removePhoto({ db, env, user, params }) {
  const name = isId(params.id) ? db.photo(params.id) : '';
  const photo = name && (await db.get(name, ['userId']));
  if (!photo || photo.data.userId !== user.uid) throw new ApiError(404, 'photo_not_found', 'This photo was not found.');
  await db.commit([remove(name)]);
  await forgetImage('photos', params.id, env);
  return { id: params.id };
}
