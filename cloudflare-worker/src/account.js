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
// A phone that is still signed in can go on writing for as long as its pass works: an hour, and a minute for clocks.
// So every deleted account leaves a note that holds nothing about the person, and the daily job sweeps once more after that.
const NOTE = 'gone_';
const PASS_WORKS = 65 * 60_000;
const noteOf = (db, uid) => db.counter(`${NOTE}${uid}`);
/** The uid a counter stands for when it is such a note, else ''. */
export const goneAccount = (counterId) => (counterId.startsWith(NOTE) ? counterId.slice(NOTE.length) : '');

/**
 * Removes one step's worth of what a person owns. account: the document users/<uid> too.
 * { more, pages, photos }: more is true when there may be something left.
 */
async function takeApart(db, uid, { account = false } = {}) {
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
    ...(account ? [remove(db.user(uid))] : []),
  ];
  if (writes.length) await db.commit(writes);
  return { pages, photos, more: below.length === BELOW || owned.some((docs) => docs.length === OF_EACH) };
}

/** For the daily job: whatever was written in the name of a deleted account since. True when nothing is left. */
export const sweepAccount = async (db, uid) => !(await takeApart(db, uid, { account: true })).more;

export async function deleteAccount({ db, env, user }) {
  requireRecentSignIn(user);
  const { uid } = user;
  const { more, pages, photos } = await takeApart(db, uid);
  const copies = [...pages.map((page) => () => forgetPage(page.id, env)), ...photos.map((photo) => () => forgetImage('photos', photo.id, env))];
  await Promise.all(copies.slice(0, COPIES).map((forget) => forget()));
  if (more) {
    throw new ApiError(503, 'not_finished', 'Your account is being deleted, but there is more to remove. Please ask once more.', { headers: { 'retry-after': '1' } });
  }
  await db.commit([remove(db.user(uid))]);
  await deleteAuthUser(uid, env);
  // Written last: only an account whose sign-in is gone for good is ever swept.
  await db.commit([put(noteOf(db, uid), { userId: '', count: 0, expiresAt: new Date(Date.now() + PASS_WORKS) })]);
  return { deleted: true };
}
