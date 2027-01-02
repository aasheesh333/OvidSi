// Pro for one invitation, paid on the website. The price, the order and the unlock are all decided here.

import { ApiError, requireId, readBytes, text } from './http.js';
import { create, isConflict, patch } from './google/firestore.js';
import { hasPro } from './entitlement.js';
import { forgetPage } from './page-cache.js';
import { createOrder, fetchOrder, isCheckoutSigned, isWebhookSigned } from './razorpay.js';
import { tierOf } from './templates.js';

const CURRENCY = 'INR';
const ATTEMPTS = 5;

/** In paise; Razorpay takes nothing below one rupee. */
export function proPrice(env) {
  const price = Number(env.PRO_PRICE_PAISE);
  if (!Number.isInteger(price) || price < 100) throw new Error('PRO_PRICE_PAISE must be whole paise, at least 100');
  return price;
}

/** POST /v1/orders */
export async function startOrder({ db, env, user, body }) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new ApiError(503, 'payments_unavailable', 'Payments are not available right now. Please try again later.');
  const invitationId = requireId(body, 'invitationId');
  const [invitation, account] = await db.getAll([db.invitation(user.uid, invitationId), db.user(user.uid)], ['paid', 'proActive']);
  if (!invitation) throw new ApiError(404, 'invitation_not_found', 'This invitation was not found.');
  if (invitation.data.paid === true || account?.data.proActive === true) throw new ApiError(409, 'already_unlocked', 'Pro is already active for this invitation.');

  const amount = proPrice(env);
  const answer = (orderId) => ({ orderId, amount, currency: CURRENCY, keyId: env.RAZORPAY_KEY_ID });
  const open = await db.query({ from: 'orders', where: { userId: user.uid, invitationId, status: 'created', amount }, fields: ['status'], limit: 1 });
  if (open.length) return answer(open[0].id);

  const order = await createOrder(env, { amount, receipt: `inv_${invitationId}`, notes: { invitationId } });
  if (order.amount !== amount || order.currency !== CURRENCY) throw new Error('razorpay order does not match the price');
  const now = new Date();
  await db.commit([create(db.order(order.id), { userId: user.uid, invitationId, amount, currency: CURRENCY, status: 'created', paymentId: '', createdAt: now, updatedAt: now })]);
  return answer(order.id);
}

const pagesOf = (db, { userId, invitationId }) => db.query({ from: 'published_sites', where: { userId, invitationId }, fields: ['watermark'] });

/**
 * Marks the order paid and unlocks its invitation, and takes the signature off the live page. Any number of calls unlock once.
 * 'paid' | 'already' | 'refunded' | 'unknown' | 'mismatch'
 */
async function fulfil(db, env, { orderId, paymentId, amount, currency }) {
  const name = db.order(orderId);
  for (let i = 0; i < ATTEMPTS; i += 1) {
    const order = await db.get(name);
    if (!order) return 'unknown';
    const { userId, invitationId, status } = order.data;
    if (status === 'paid') return 'already';
    if (status === 'refunded') return 'refunded';
    if (currency !== order.data.currency || amount !== order.data.amount) return 'mismatch';
    const now = new Date();
    const writes = [patch(order, { status: 'paid', paymentId, updatedAt: now })];
    // The invitation may have been deleted while the payment was on its way. The money still has to be on record.
    const invitation = userId && (await db.get(db.invitation(userId, invitationId), ['paid']));
    const pages = invitation ? await pagesOf(db, order.data) : [];
    if (invitation) writes.push(patch(invitation, { paid: true, paidSource: 'razorpay', updatedAt: now }), ...pages.map((page) => patch(page.name, { watermark: false })));
    else console.error('payment for an invitation that is gone', orderId);
    try {
      await db.commit(writes);
      await Promise.all(pages.map((page) => forgetPage(page.id, env)));
      return 'paid';
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error('order kept changing');
}

// A refunded page is judged from these alone: nothing of what its hosts wrote has to be read.
const PAGE_FIELDS = ['templateId', 'template.tier'];

/**
 * What a full refund changes: the invitation loses Pro, and each of its pages that has Pro in no other way gets our
 * signature back. A page with a Pro design is taken down as well, since it could not have been published without Pro.
 * The pages are found by themselves, so deleting the invitation first does not keep them.
 */
async function withoutPro(db, order, now) {
  const { userId, invitationId } = order.data;
  if (!userId) return { writes: [], pages: [] };
  const [paid, [invitation, account], sites] = await Promise.all([
    db.query({ from: 'orders', where: { userId, invitationId, status: 'paid' }, fields: ['status'] }),
    db.getAll([db.invitation(userId, invitationId), db.user(userId)], ['paid', 'paidSource', 'proActive', 'unlockedTemplateIds']),
    db.query({ from: 'published_sites', where: { userId, invitationId }, fields: PAGE_FIELDS }),
  ]);
  const paidOtherwise = paid.length > 1 || (invitation?.data.paid === true && invitation.data.paidSource !== 'razorpay');
  if (paidOtherwise) return { writes: [], pages: [] };
  const pages = sites.filter((site) => !hasPro({ invitation: {}, user: account?.data, templateId: site.data.templateId }));
  return {
    pages,
    writes: [
      ...(invitation?.data.paid === true ? [patch(invitation, { paid: false, paidSource: '', updatedAt: now })] : []),
      ...pages.map((page) => patch(page.name, { watermark: true, ...(tierOf(page.data) === 'pro' && { status: 'down' }) })),
    ],
  };
}

/** A full refund takes Pro back, unless the invitation has it in another way. */
async function refund(db, env, orderId) {
  for (let i = 0; i < ATTEMPTS; i += 1) {
    const order = await db.get(db.order(orderId));
    if (order?.data.status !== 'paid') return 'ignored';
    const now = new Date();
    const { writes, pages } = await withoutPro(db, order, now);
    try {
      await db.commit([patch(order, { status: 'refunded', updatedAt: now }), ...writes]);
      await Promise.all(pages.map((page) => forgetPage(page.id, env)));
      return 'refunded';
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error('order kept changing');
}

/** POST /v1/payments/verify, sent by the checkout page when Razorpay hands the buyer back. */
export async function verifyPayment({ db, env, user, body }) {
  const orderId = requireId(body, 'orderId');
  const paymentId = requireId(body, 'paymentId');
  const order = await db.get(db.order(orderId));
  if (order?.data.userId !== user.uid) throw new ApiError(404, 'order_not_found', 'This order was not found.');
  if (!(await isCheckoutSigned(env, { orderId: order.id, paymentId, signature: body.signature }))) throw new ApiError(400, 'bad_signature', 'This payment could not be confirmed.');
  if (order.data.status === 'paid') return { status: 'paid', invitationId: order.data.invitationId };

  // The signature proves that the bank agreed, not that the money was taken. Razorpay's own record does.
  const waiting = [{ status: 'confirming', invitationId: order.data.invitationId }, 202];
  const theirs = await fetchOrder(env, order.id).catch((error) => { console.warn(error.message); return null; });
  if (theirs?.status !== 'paid') return waiting;
  const outcome = await fulfil(db, env, { orderId: order.id, paymentId, amount: theirs.amount_paid, currency: theirs.currency });
  if (outcome !== 'paid' && outcome !== 'already') throw new ApiError(409, 'payment_mismatch', 'This payment does not match the order. Please write to us.');
  return { status: 'paid', invitationId: order.data.invitationId };
}

/**
 * POST /v1/razorpay/webhook. Razorpay repeats a call until it gets a 2xx and switches the webhook off after a day of failures,
 * so everything genuine gets 200 and only a real outage gets an error.
 */
export async function paymentWebhook({ request, db, env }) {
  const raw = await readBytes(request, 256 * 1024);
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new Error('RAZORPAY_WEBHOOK_SECRET is not set');
  if (!(await isWebhookSigned(env, raw, request.headers.get('x-razorpay-signature')))) return text('bad signature', 400);

  const { event, payload } = JSON.parse(new TextDecoder().decode(raw));
  const order = payload?.order?.entity;
  const payment = payload?.payment?.entity;
  let outcome = 'ignored';
  if (event === 'order.paid' && order?.status === 'paid') {
    outcome = await fulfil(db, env, { orderId: order.id, paymentId: payment?.id ?? '', amount: order.amount_paid, currency: order.currency });
  } else if (event === 'payment.captured' && payment?.status === 'captured' && payment.order_id) {
    outcome = await fulfil(db, env, { orderId: payment.order_id, paymentId: payment.id, amount: payment.amount, currency: payment.currency });
  } else if (event === 'refund.processed' && payment?.order_id && payment.amount_refunded === payment.amount) {
    outcome = await refund(db, env, payment.order_id);
  } else if (event === 'payment.dispute.lost' && payment?.order_id && payload.dispute?.entity?.amount === payment.amount) {
    // The bank took the whole payment back for the buyer. For us that is a refund.
    outcome = await refund(db, env, payment.order_id);
  }
  if (outcome === 'unknown' || outcome === 'mismatch') console.error('razorpay webhook', outcome, request.headers.get('x-razorpay-event-id'));
  return text(outcome);
}
