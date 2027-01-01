// POST /v1/account/delete. Every step can be repeated, so if one fails the person simply tries again:
// the sign-in goes last, and until then the account still works.

import { requireRecentSignIn } from './auth/user.js';
import { create, patch, remove } from './google/firestore.js';
import { deleteAuthUser } from './google/auth-users.js';
import { forgetImage } from './images.js';
import { forgetPage } from './page-cache.js';

const owned = (from, uid) => ({ from, where: { userId: uid }, fields: ['userId'] });

/** The address is kept with nothing about the person, so that an old link never opens a stranger's invitation. */
async function retirePages(db, env, uid) {
  for (const site of await db.query(owned('published_sites', uid))) {
    const tombstone = await db.get(db.tombstone(site.id));
    await db.commit([remove(site.name), ...(tombstone ? [] : [create(db.tombstone(site.id), { createdAt: new Date() })])]);
    await forgetPage(site.id, env);
  }
}

async function deletePhotos(db, env, uid) {
  const photos = await db.query(owned('site_photos', uid));
  if (photos.length) await db.commit(photos.map((photo) => remove(photo.name)));
  await Promise.all(photos.map((photo) => forgetImage('photos', photo.id, env)));
}

/** Payments must stay in the books. Amount, date and Razorpay's id are kept; the link to the person is cut. */
async function stripOrders(db, uid) {
  const orders = await db.query(owned('orders', uid));
  if (orders.length) await db.commit(orders.map((order) => patch(order.name, { userId: '', invitationId: '', updatedAt: new Date() })));
}

export async function deleteAccount({ db, env, user }) {
  requireRecentSignIn(user);
  const { uid } = user;
  await retirePages(db, env, uid);
  await Promise.all([
    deletePhotos(db, env, uid),
    stripOrders(db, uid),
    db.deleteMatching(owned('deploy_intents', uid)),
    db.deleteMatching(owned('counters', uid)),
    db.deleteMatching({ under: db.user(uid) }),
  ]);
  await db.commit([remove(db.user(uid))]);
  await deleteAuthUser(uid, env);
  return { deleted: true };
}
