import { expect, it } from 'vitest';
import { create } from '../src/google/firestore.js';
import { signOutEverywhere } from '../src/my-account.js';
import { siteConfig } from '../src/site-config.js';
import { api, db, env, http, HttpResponse, invitation, network, publish, put, read, unique, visit, WEBSITE } from './helpers.js';

const get = (path, user) => api('GET', path, { user, ...WEBSITE });
const post = (path, user, body) => api('POST', path, { user, body, ...WEBSITE });
const order = (uid, over = {}) => ({ userId: uid, invitationId: 'inv', amount: 14900, currency: 'INR', status: 'paid', paymentId: 'pay_1', createdAt: new Date(), updatedAt: new Date(), ...over });
const reply = (uid, over = {}) => ({ userId: uid, guestName: 'Kavita', attending: true, guestCount: 2, message: 'Congratulations', createdAt: new Date(), ...over });

it('is closed to anyone who is not signed in, and to anything but the website', async () => {
  for (const [method, path, body] of [['GET', '/v1/me/account'], ['POST', '/v1/me/account', {}], ['GET', '/v1/me/orders'], ['GET', '/v1/me/pages/x/rsvps'], ['POST', '/v1/me/pages/x/live', {}], ['POST', '/v1/me/sign-out']]) {
    expect((await api(method, path, { ...WEBSITE, body })).status, path).toBe(401);
    expect((await api(method, path, { user: 'someone', body })).status, path).toBe(403);
    expect((await api(method, path, { user: 'someone', body, headers: { origin: 'https://asha-rohan.ovidsi.com' } })).status, path).toBe(403);
  }
});

it('shows the account and changes only what belongs to the person', async () => {
  const uid = unique('user');
  expect((await get('/v1/me/account', uid)).body).toEqual({ displayName: '', email: '', pro: false, unlockedTemplateIds: [], emailUpdates: false });
  await put(db.user(uid), { userId: uid, displayName: 'Asha', email: 'asha@example.com', proActive: true, unlockedTemplateIds: ['destination_sunset_pro'], createdAt: new Date() });
  expect((await get('/v1/me/account', uid)).body).toEqual({ displayName: 'Asha', email: 'asha@example.com', pro: true, unlockedTemplateIds: ['udaipur_lakeside_resort'], emailUpdates: false });

  const { status, body } = await post('/v1/me/account', uid, { displayName: '  Asha\u202E Rao ', emailUpdates: true, proActive: false, unlockedTemplateIds: ['x'], email: 'new@example.com' });
  expect([status, body]).toEqual([200, { displayName: 'Asha  Rao', email: 'asha@example.com', pro: true, unlockedTemplateIds: ['udaipur_lakeside_resort'], emailUpdates: true }]);
  expect(await read(db.user(uid))).toMatchObject({ displayName: 'Asha  Rao', email: 'asha@example.com', proActive: true, unlockedTemplateIds: ['destination_sunset_pro'], emailUpdates: true, emailUpdatesAt: expect.any(Date) });

  expect((await post('/v1/me/account', uid, { displayName: 'x'.repeat(81) })).body.error.code).toBe('invalid_name');
  expect((await post('/v1/me/account', uid, { emailUpdates: 'yes' })).status).toBe(400);
});

it('makes the account document for somebody who starts on the website, without Pro', async () => {
  const uid = unique('user');
  await post('/v1/me/account', uid, { displayName: 'Dev', proActive: true });
  expect(await read(db.user(uid))).toMatchObject({ userId: uid, displayName: 'Dev', email: '', proActive: false, unlockedTemplateIds: [], createdAt: expect.any(Date) });
});

it('lists only one\'s own payments, newest first', async () => {
  const mine = await invitation();
  const other = unique('user');
  const ids = [unique('order'), unique('order'), unique('order')];
  await db.commit([
    create(db.order(ids[0]), order(mine.uid, { invitationId: mine.id, createdAt: new Date('2027-01-01T10:00:00Z') })),
    create(db.order(ids[1]), order(mine.uid, { invitationId: 'deleted', status: 'created', paymentId: '', createdAt: new Date('2027-01-02T10:00:00Z') })),
    create(db.order(ids[2]), order(other)),
  ]);
  expect((await get('/v1/me/orders', mine.uid)).body).toEqual([
    { orderId: ids[1], invitationId: 'deleted', pageName: '', amount: 14900, currency: 'INR', status: 'created', paymentId: '', createdAt: '2027-01-02T10:00:00.000Z' },
    { orderId: ids[0], invitationId: mine.id, pageName: 'Asha and Rohan', amount: 14900, currency: 'INR', status: 'paid', paymentId: 'pay_1', createdAt: '2027-01-01T10:00:00.000Z' },
  ]);
  expect((await get('/v1/me/orders', unique('user'))).body).toEqual([]);
});

it('gives the guests of a page to its owner only, in parts when there are many', async () => {
  const mine = await invitation();
  await db.commit(Array.from({ length: 301 }, (_, i) => create(db.rsvp(mine.uid, mine.id, `guest-${String(i).padStart(3, '0')}`), reply(mine.uid, { guestName: `Guest ${i}` }))));
  const path = `/v1/me/pages/${mine.id}/rsvps`;
  const first = (await get(path, mine.uid)).body;
  expect([first.rsvps.length, first.next]).toEqual([300, 'guest-299']);
  expect(first.rsvps[0]).toEqual({ id: 'guest-000', guestName: 'Guest 0', attending: true, guestCount: 2, message: 'Congratulations', createdAt: expect.any(String) });
  const second = (await get(`${path}?after=${first.next}`, mine.uid)).body;
  expect([second.rsvps.map((row) => row.id), second.next]).toEqual([['guest-300'], '']);
  expect((await get(path, unique('user'))).status).toBe(404);
  expect((await get(`${path}?after=a/b`, mine.uid)).status).toBe(400);
});

it('takes a page down and puts the same page back, for its owner only', async () => {
  const mine = await invitation();
  const path = `/v1/me/pages/${mine.id}/live`;
  expect((await post(path, mine.uid, { live: true })).body.error.code).toBe('page_not_found');
  await publish(mine);
  const before = await read(db.site(mine.slug));
  expect((await post(path, unique('user'), { live: false })).status).toBe(404);
  expect((await post(path, mine.uid, { live: 'no' })).status).toBe(400);

  expect((await post(path, mine.uid, { live: false })).body).toEqual({ status: 'down', slug: mine.slug, url: '' });
  expect((await visit(mine.slug)).status).toBe(410);
  expect((await get('/v1/me/pages', mine.uid)).body.pages[0]).toMatchObject({ status: 'down', live: false, slug: mine.slug, url: '' });

  expect((await post(path, mine.uid, { live: true })).body).toEqual({ status: 'live', slug: mine.slug, url: `https://${mine.slug}.ovidsi.com` });
  expect((await visit(mine.slug)).status).toBe(200);
  expect(await read(db.site(mine.slug))).toEqual(before);
});

it('ends the sign-in on every device', async () => {
  const asked = [];
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const key = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toBase64();
  network.use(
    http.post('https://oauth2.googleapis.com/token', () => HttpResponse.json({ access_token: 'access', expires_in: 3600 })),
    http.post('https://identitytoolkit.googleapis.com/v1/projects/demo-ovidsi/accounts\\:update', async ({ request }) => { asked.push(await request.json()); return HttpResponse.json({}); }),
  );
  expect(await signOutEverywhere({ env: { ...env, FIREBASE_CLIENT_EMAIL: 'worker@demo', FIREBASE_PRIVATE_KEY: key }, user: { uid: 'asha' } })).toEqual({ signedOut: true });
  expect(asked).toEqual([{ localId: 'asha', validSince: expect.stringMatching(/^\d{10}$/) }]);
});

it('tells the website how to sign in and what Pro costs, and nothing secret', async () => {
  const { status, headers, body } = await api('GET', '/v1/site-config');
  expect(status).toBe(200);
  expect(headers.get('cache-control')).toContain('max-age=300');
  expect(body).toEqual({
    firebase: { apiKey: env.FIREBASE_WEB_API_KEY, appId: env.FIREBASE_WEB_APP_ID, projectId: 'demo-ovidsi', authDomain: 'demo-ovidsi.firebaseapp.com' },
    razorpayKeyId: 'rzp_test_key', price: { amount: 14900, currency: 'INR' },
  });
  expect(JSON.stringify(body)).not.toMatch(/secret/i);
  const bare = await siteConfig({ env: { ...env, FIREBASE_WEB_API_KEY: '', RAZORPAY_KEY_SECRET: '' } }).json();
  expect([bare.firebase, bare.razorpayKeyId]).toEqual([null, '']);
});
