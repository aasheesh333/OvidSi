import { describe, expect, it } from 'vitest';
import { api, db, edit, env, http, HttpResponse, invitation, network, publish, put, read, send, unique, visit, WEBSITE } from './helpers.js';
import { isWebhookSigned } from '../src/razorpay.js';
import { proPrice } from '../src/payments.js';

const hmac = async (secret, text) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))).toHex();
};
const json = (body) => JSON.stringify(body);

/** Razorpay's side. orders can be changed by a test, as a payment would. */
function razorpay() {
  const orders = new Map();
  const asked = [];
  network.use(
    http.post('https://api.razorpay.com/v1/orders', async ({ request }) => {
      const body = await request.json();
      asked.push({ body, authorization: request.headers.get('authorization') });
      const order = { id: `order_${crypto.randomUUID().slice(0, 12).replace('-', '')}`, amount: body.amount, amount_paid: 0, currency: body.currency, status: 'created' };
      orders.set(order.id, order);
      return HttpResponse.json(order);
    }),
    http.get('https://api.razorpay.com/v1/orders/:id', ({ params }) => (orders.has(params.id) ? HttpResponse.json(orders.get(params.id)) : new HttpResponse(null, { status: 404 }))),
  );
  const pay = (id) => Object.assign(orders.get(id), { status: 'paid', amount_paid: orders.get(id).amount });
  return { orders, asked, pay };
}

const order = (inv, body = {}) => api('POST', '/v1/orders', { user: inv.uid, ...WEBSITE, body: { invitationId: inv.id, ...body } });
const webhook = async (body, { secret = env.RAZORPAY_WEBHOOK_SECRET, signature } = {}) => {
  const raw = typeof body === 'string' ? body : json(body);
  return api('POST', '/v1/razorpay/webhook', { body: raw, headers: { 'x-razorpay-signature': signature ?? await hmac(secret, raw) } });
};
const paidEvent = (id, over = {}) => ({ event: 'order.paid', payload: { order: { entity: { id, status: 'paid', amount_paid: 14900, currency: 'INR', ...over } }, payment: { entity: { id: 'pay_1', order_id: id } } } });
const captured = (id, over = {}) => ({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: id, status: 'captured', amount: 14900, currency: 'INR', ...over } } } });
const refunded = (id, amount) => ({ event: 'refund.processed', payload: { refund: { entity: { amount } }, payment: { entity: { id: 'pay_1', order_id: id, amount: 14900, amount_refunded: amount } } } });
const isPaid = async (inv) => (await read(db.invitation(inv.uid, inv.id))).paid;

describe('an order', () => {
  it('is made at our own price and written down', async () => {
    const { asked } = razorpay();
    const inv = await invitation();
    const { status, body } = await order(inv, { amount: 100, price: 1 });
    expect([status, body]).toEqual([200, { orderId: expect.stringMatching(/^order_/), amount: 14900, currency: 'INR', keyId: 'rzp_test_key' }]);
    expect(asked[0]).toEqual({ authorization: `Basic ${btoa('rzp_test_key:test-key-secret')}`, body: { amount: 14900, currency: 'INR', receipt: expect.any(String), notes: { invitationId: inv.id } } });
    expect(asked[0].body.receipt.length).toBeLessThanOrEqual(40);
    expect(await read(db.order(body.orderId))).toMatchObject({ userId: inv.uid, invitationId: inv.id, amount: 14900, currency: 'INR', status: 'created', paymentId: '' });
    expect((await order(inv)).body.orderId).toBe(body.orderId);
    expect(asked).toHaveLength(1);
  });

  it('is only for one\'s own invitation, from the website, and not when it is unlocked already', async () => {
    razorpay();
    const [mine, theirs] = [await invitation(), await invitation()];
    expect((await order({ uid: mine.uid, id: theirs.id })).body.error.code).toBe('invitation_not_found');
    expect((await api('POST', '/v1/orders', { user: mine.uid, body: { invitationId: mine.id } })).status).toBe(403);
    expect((await api('POST', '/v1/orders', { ...WEBSITE, body: { invitationId: mine.id } })).status).toBe(401);
    await edit(mine, { paid: true });
    expect((await order(mine)).body.error.code).toBe('already_unlocked');
    await put(db.user(theirs.uid), { proActive: true });
    expect((await order(theirs)).status).toBe(409);
  });

  it('fails cleanly when Razorpay does', async () => {
    network.use(http.post('https://api.razorpay.com/v1/orders', () => new HttpResponse('secret details', { status: 500 })));
    const { status, body } = await order(await invitation());
    expect([status, body]).toEqual([503, { error: { code: 'unavailable', message: expect.any(String) } }]);
  });

  it('never uses a price that is not whole paise', () => {
    expect(proPrice({ PRO_PRICE_PAISE: '19900' })).toBe(19900);
    for (const price of ['149.5', '', '99', '-14900', 'free', undefined]) expect(() => proPrice({ PRO_PRICE_PAISE: price })).toThrow();
  });
});

describe('coming back from the checkout', () => {
  const verify = async (inv, orderId, over = {}) => api('POST', '/v1/payments/verify', { user: inv.uid, ...WEBSITE, body: { orderId, paymentId: 'pay_1', signature: await hmac(env.RAZORPAY_KEY_SECRET, `${orderId}|pay_1`), ...over } });

  it('unlocks the invitation and takes the signature off the live page at once', async () => {
    const { pay } = razorpay();
    const inv = await invitation();
    await publish(inv);
    expect(await (await visit(inv.slug)).text()).toContain('class="ov-sign"');
    const { body: { orderId } } = await order(inv);
    pay(orderId);
    expect((await verify(inv, orderId)).body).toEqual({ status: 'paid', invitationId: inv.id });
    expect(await read(db.invitation(inv.uid, inv.id))).toMatchObject({ paid: true, paidSource: 'razorpay' });
    expect(await read(db.order(orderId))).toMatchObject({ status: 'paid', paymentId: 'pay_1' });
    expect(await (await visit(inv.slug)).text()).not.toContain('class="ov-sign"');
    expect((await verify(inv, orderId)).status).toBe(200);
  });

  it('waits while the bank is still busy', async () => {
    razorpay();
    const inv = await invitation();
    const { body: { orderId } } = await order(inv);
    const answer = await verify(inv, orderId);
    expect([answer.status, answer.body.status]).toEqual([202, 'confirming']);
    expect(await isPaid(inv)).toBe(false);
  });

  it('refuses a forged signature, another person\'s order and a wrong amount', async () => {
    const { orders, pay } = razorpay();
    const inv = await invitation();
    const { body: { orderId } } = await order(inv);
    pay(orderId);
    for (const signature of ['', 'zz', 'a'.repeat(64), await hmac('wrong', `${orderId}|pay_1`), await hmac(env.RAZORPAY_KEY_SECRET, `${orderId}|pay_2`)]) {
      expect((await verify(inv, orderId, { signature })).body.error.code).toBe('bad_signature');
    }
    expect((await verify(await invitation(), orderId)).status).toBe(404);
    orders.get(orderId).amount_paid = 100;
    expect((await verify(inv, orderId)).body.error.code).toBe('payment_mismatch');
    expect(await isPaid(inv)).toBe(false);
  });
});

describe('the webhook', () => {
  const started = async () => {
    razorpay();
    const inv = await invitation();
    return { ...inv, orderId: (await order(inv)).body.orderId };
  };

  it('unlocks once, however often and in whatever order the calls come', async () => {
    const inv = await started();
    const calls = await Promise.all([paidEvent(inv.orderId), captured(inv.orderId), paidEvent(inv.orderId), captured(inv.orderId), paidEvent(inv.orderId)].map((event) => webhook(event)));
    expect(calls.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200]);
    expect(calls.filter(({ body }) => body === 'paid')).toHaveLength(1);
    expect(await isPaid(inv)).toBe(true);
  });

  it('refuses a signature that is wrong, missing, or made with the other secret', async () => {
    const inv = await started();
    const event = paidEvent(inv.orderId);
    expect((await webhook(event, { secret: env.RAZORPAY_KEY_SECRET })).status).toBe(400);
    expect((await webhook(event, { signature: '' })).status).toBe(400);
    const signature = await hmac(env.RAZORPAY_WEBHOOK_SECRET, json(event));
    expect((await webhook(`${json(event)} `, { signature })).status).toBe(400);
    expect((await send('https://ovidsi.com/v1/razorpay/webhook', { method: 'POST', body: json(event) })).status).toBe(400);
    expect(await isPaid(inv)).toBe(false);
  });

  it('accepts the previous secret while it is being changed, and never an empty one', async () => {
    const body = new TextEncoder().encode('{}');
    const both = { RAZORPAY_WEBHOOK_SECRET: 'new', RAZORPAY_WEBHOOK_SECRET_PREVIOUS: 'old' };
    expect(await isWebhookSigned(both, body, await hmac('old', '{}'))).toBe(true);
    expect(await isWebhookSigned({ RAZORPAY_WEBHOOK_SECRET: 'new', RAZORPAY_WEBHOOK_SECRET_PREVIOUS: '' }, body, await hmac('new', '{}'))).toBe(true);
    expect(await isWebhookSigned({ RAZORPAY_WEBHOOK_SECRET: 'new' }, body, await hmac('old', '{}'))).toBe(false);
  });

  it('answers 200 to what it does not need, so Razorpay keeps calling', async () => {
    const inv = await started();
    for (const event of [{ event: 'payment.failed', payload: {} }, { event: 'something.new' }, paidEvent('order_unknown'), paidEvent(inv.orderId, { amount_paid: 100 }), paidEvent(inv.orderId, { currency: 'USD' }), captured(inv.orderId, { status: 'authorized' })]) {
      expect((await webhook(event)).status).toBe(200);
    }
    expect(await isPaid(inv)).toBe(false);
  });

  it('keeps the payment on record when the invitation is gone', async () => {
    const inv = await started();
    await db.commit([{ delete: db.invitation(inv.uid, inv.id) }]);
    expect((await webhook(paidEvent(inv.orderId))).body).toBe('paid');
    expect((await read(db.order(inv.orderId))).status).toBe('paid');
    expect(await read(db.invitation(inv.uid, inv.id))).toBeNull();
  });

  it('asks Razorpay to call again during an outage', async () => {
    const inv = await started();
    network.use(http.all(`${env.FIRESTORE_EMULATOR}/*`, () => HttpResponse.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 })));
    expect((await webhook(paidEvent(inv.orderId))).status).toBe(503);
  });

  it('takes Pro back after a full refund, not after a part of it', async () => {
    const inv = await started();
    await publish(inv);
    await webhook(paidEvent(inv.orderId));
    expect((await webhook(refunded(inv.orderId, 5000))).body).toBe('ignored');
    expect(await isPaid(inv)).toBe(true);
    expect((await webhook(refunded(inv.orderId, 14900))).body).toBe('refunded');
    expect(await isPaid(inv)).toBe(false);
    expect((await read(db.site(inv.slug))).watermark).toBe(true);
    // A late copy of the first event must not unlock it again.
    expect((await webhook(captured(inv.orderId))).body).toBe('refunded');
    expect(await isPaid(inv)).toBe(false);
  });
});

it('lists one\'s own invitations for the unlock page', async () => {
  const live = await invitation({ hostSide: 'second', paid: true });
  await publish(live, {});
  await invitation({ occasion: 'birthday', hosts: 'single', name1: 'Kabir', name2: '', templateId: 'udaipur_lakeside_resort' }, { uid: live.uid, id: unique('zz') });
  await invitation();
  const { body } = await api('GET', '/v1/me/pages', { user: live.uid, ...WEBSITE });
  expect(body).toMatchObject({ price: { amount: 14900, currency: 'INR' }, proActive: false });
  expect(body.pages).toHaveLength(2);
  expect(body.pages[0]).toEqual({
    invitationId: live.id, title: 'Rohan and Asha', occasion: 'wedding', date: '2027-12-18', templateId: 'blush_peony', templateName: expect.any(String), unlocked: true, status: 'live', live: true,
    slug: live.slug, url: `https://${live.slug}.ovidsi.com`, signature: false, views: 0,
  });
  expect(body.pages[1]).toMatchObject({ title: 'Kabir', occasion: 'birthday', unlocked: false, status: 'draft', live: false, url: '' });
});
