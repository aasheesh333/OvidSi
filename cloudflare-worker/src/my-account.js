// The account area of the website: who I am, what I paid, who replied. Everything is looked up under the person's own uid.

import { revokeSignIns } from './google/auth-users.js';
import { create, patch } from './google/firestore.js';
import { normalizeDetails, resolveTemplate } from './engine.js';
import { ApiError, isId, json } from './http.js';
import { titleOf } from './my-pages.js';

const NAME_LENGTH = 80;
const MOST_ORDERS = 100;
const REPLIES_AT_ONCE = 300;
const TITLE_FIELDS = ['schema', 'occasion', 'hosts', 'hostSide', 'name1', 'name2', 'brideName', 'groomName'];
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

const shown = (data = {}) => ({
  displayName: data.displayName ?? '',
  email: data.email ?? '',
  pro: data.proActive === true,
  unlockedTemplateIds: (Array.isArray(data.unlockedTemplateIds) ? data.unlockedTemplateIds : []).map((id) => resolveTemplate(id)?.id ?? id),
  emailUpdates: data.emailUpdates === true,
});

/** GET /v1/me/account */
export const myAccount = async ({ db, user }) => shown((await db.get(db.user(user.uid)))?.data);

/** POST /v1/me/account { displayName?, emailUpdates? } */
export async function updateAccount({ db, user, body }) {
  const now = new Date();
  const changes = {};
  if (typeof body.displayName === 'string') {
    changes.displayName = body.displayName.replace(INVISIBLE, ' ').trim();
    if ([...changes.displayName].length > NAME_LENGTH) throw new ApiError(422, 'invalid_name', `Use at most ${NAME_LENGTH} characters for your name.`);
  }
  // Anybody can make an account with somebody else's address. Only a confirmed one gets email from us.
  if (body.emailUpdates === true && !user.emailConfirmed) throw new ApiError(403, 'email_not_confirmed', 'Please confirm your email address first. Then you can switch this on.');
  if (typeof body.emailUpdates === 'boolean') Object.assign(changes, { emailUpdates: body.emailUpdates, emailUpdatesAt: now });
  if (!Object.keys(changes).length) throw new ApiError(400, 'bad_request', 'There is nothing to change.');

  const name = db.user(user.uid);
  const before = await db.get(name);
  // The app makes this document on the first sign-in. Somebody who starts on the website gets the same one.
  const fresh = { userId: user.uid, displayName: '', email: '', proActive: false, unlockedTemplateIds: [], createdAt: now };
  await db.commit([before ? patch(name, { ...changes, updatedAt: now }) : create(name, { ...fresh, ...changes, updatedAt: now })]);
  return shown({ ...before?.data, ...changes });
}

/** POST /v1/me/sign-out: every device has to sign in again once its current pass runs out, within an hour. */
export async function signOutEverywhere({ env, user }) {
  await revokeSignIns(user.uid, env);
  return { signedOut: true };
}

/** GET /v1/me/orders, newest first. */
export async function myOrders({ db, user }) {
  const orders = await db.query({
    from: 'orders', where: { userId: user.uid }, limit: MOST_ORDERS,
    fields: ['invitationId', 'amount', 'currency', 'status', 'paymentId', 'createdAt'],
  });
  const invitations = await db.getAll(orders.map(({ data }) => db.invitation(user.uid, data.invitationId)), TITLE_FIELDS);
  return json(orders.map(({ id, data }, i) => ({
    orderId: id, invitationId: data.invitationId, pageName: invitations[i] ? titleOf(normalizeDetails(invitations[i].data)) : '',
    amount: data.amount, currency: data.currency, status: data.status, paymentId: data.paymentId ?? '', createdAt: data.createdAt,
  })).sort((a, b) => b.createdAt - a.createdAt));
}

/** GET /v1/me/pages/:invitationId/rsvps?after=<id>. { rsvps, next }: ask again with after=next until next is ''. */
export async function pageReplies({ db, user, params, url }) {
  const { invitationId } = params;
  const after = url.searchParams.get('after') ?? '';
  if (!isId(invitationId) || (after && !isId(after))) throw new ApiError(400, 'bad_request', 'The address is not valid.');
  const invitation = db.invitation(user.uid, invitationId);
  const [page, rows] = await Promise.all([
    db.get(invitation, ['templateId']),
    db.query({ under: invitation, from: 'rsvps', limit: REPLIES_AT_ONCE, ...(after && { after: db.rsvp(user.uid, invitationId, after) }) }),
  ]);
  if (!page) throw new ApiError(404, 'invitation_not_found', 'This invitation was not found.');
  return {
    rsvps: rows.map(({ id, data }) => ({ id, guestName: data.guestName, attending: data.attending, guestCount: data.guestCount, message: data.message ?? '', createdAt: data.createdAt })),
    next: rows.length === REPLIES_AT_ONCE ? rows.at(-1).id : '',
  };
}
