// POST /v1/account/delete. A request on the free plan may make 50 calls, so a large account goes in steps: the answer is
// 503 not_finished until nothing is left, and the same request again takes the next step. Every step can be repeated.
// The sign-in goes last, and until then the account still works.

import { requireRecentSignIn } from './auth/user.js';
import { patch, put, remove } from './google/firestore.js';
import { deleteAuthUser } from './google/auth-users.js';
import { ApiError } from './http.js';
import { forgetImage } from './images.js';
import { forgetPage } from './page-cache.js';

const KINDS = ['published_sites', 'site_photos', 'orders', 'deploy_intents', 'counters'];
// Documents of each kind in one step, and of everything below users/<uid>.
const OF_EACH = 40;
const BELOW = 200;
// Copies in other data centres run out by themselves, so the ones here are not worth more calls than this.
const COPIES = 20;

/** Removes one step's worth. True when there may be more. */
async function takeApart(db, env, uid) {
  const fields = ['__name__'];
  const [below, ...owned] = await Promise.all([
    db.query({ under: db.user(uid), fields, limit: BELOW }),
    ...KINDS.map((from) => db.query({ from, where: { userId: uid }, fields, limit: OF_EACH })),
  ]);
  const [pages, photos, orders, intents, counters] = owned;
  const now = new Date();
  const writes = [
    ...[below, pages, photos, intents, counters].flat().map((doc) => remove(doc.name)),
    // The address is kept with nothing about the person, so that an old link never opens a stranger's invitation.
    ...pages.map((page) => put(db.tombstone(page.id), { createdAt: now })),
    // Payments must stay in the books. Amount, date and Razorpay's id are kept; the link to the person is cut.
    ...orders.map((order) => patch(order.name, { userId: '', invitationId: '', updatedAt: now })),
  ];
  if (writes.length) await db.commit(writes);
  const copies = [...pages.map((page) => () => forgetPage(page.id, env)), ...photos.map((photo) => () => forgetImage('photos', photo.id, env))];
  await Promise.all(copies.slice(0, COPIES).map((forget) => forget()));
  return below.length === BELOW || owned.some((docs) => docs.length === OF_EACH);
}

export async function deleteAccount({ db, env, user }) {
  requireRecentSignIn(user);
  const { uid } = user;
  if (await takeApart(db, env, uid)) {
    throw new ApiError(503, 'not_finished', 'Your account is being deleted, but there is more to remove. Please ask once more.', { headers: { 'retry-after': '1' } });
  }
  await db.commit([remove(db.user(uid))]);
  await deleteAuthUser(uid, env);
  return { deleted: true };
}
