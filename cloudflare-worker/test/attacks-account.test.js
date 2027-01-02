// Attacks on what an account may have: Pro without paying for it, more pages than were paid or watched for,
// and an account that goes on living after it was deleted.
import { passthrough } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteAccount } from '../src/account.js';
import { cleanUp } from '../src/clean-up.js';
import { create } from '../src/google/firestore.js';
import { api, db, details, edit, env, http, HttpResponse, invitation, network, ownDatabase, publish, put, read, seconds, startPublish, unique, visit, watchFirestore, WEBSITE } from './helpers.js';

const MINUTE = 60_000;
const PRO_TEMPLATE = 'udaipur_lakeside_resort';
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const pagesOf = (uid) => db.query({ from: 'published_sites', where: { userId: uid } });
const isLive = (page) => page.data.status !== 'down';

afterEach(() => { vi.useRealTimers(); });

const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const SERVICE_KEY = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toBase64();

describe('one invitation', () => {
  const HELD = 2500;
  /**
   * Holds back the first write of a page for a while. The wait runs inside the request that writes, because a request
   * that is woken by another one can hang in workerd. waiting(): resolves when that write is being held.
   */
  function holdFirstPage() {
    let held = false;
    network.use(http.post(`${env.FIRESTORE_EMULATOR}/*`, async ({ request }) => {
      if (!held && request.url.endsWith(':commit') && (await request.clone().text()).includes('/published_sites/')) {
        held = true;
        await new Promise((done) => { setTimeout(done, HELD); });
      }
      return passthrough();
    }));
    return { waiting: () => vi.waitFor(() => expect(held).toBe(true), { timeout: 5000 }) };
  }

  it('has one page, also when it is published to two addresses at the same moment', async () => {
    const inv = await invitation({ paid: true, paidSource: 'razorpay', templateId: PRO_TEMPLATE });
    const intents = [await startPublish(inv), await startPublish(inv)];
    const go = (intent) => api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: intent.body.intentId } });

    const { waiting } = holdFirstPage();
    const began = Date.now();
    const first = go(intents[0]);
    await waiting();
    // The second request reads the invitation after it was given another address and other names.
    const elsewhere = unique('second-address');
    await edit(inv, { slug: elsewhere, name1: 'Zoya' });
    const second = await go(intents[1]);
    // Otherwise the two did not overlap and nothing was tried.
    expect(Date.now() - began).toBeLessThan(HELD);
    const answers = [await first, second];

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    const live = (await pagesOf(inv.uid)).filter(isLive);
    expect(live.map(({ id }) => id)).toEqual([elsewhere]);
    // Whoever was told that a page is live can open it, and it shows what the invitation says now.
    for (const { body } of answers) expect(body.slug).toBe(elsewhere);
    expect(await (await visit(elsewhere)).text()).toContain('Zoya');
  });
});

describe('a refund', () => {
  const hmac = async (secret, text) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))).toHex();
  };
  const webhook = async (body) => {
    const raw = JSON.stringify(body);
    return api('POST', '/v1/razorpay/webhook', { body: raw, headers: { 'x-razorpay-signature': await hmac(env.RAZORPAY_WEBHOOK_SECRET, raw) } });
  };
  const refunded = (id) => ({ event: 'refund.processed', payload: { payment: { entity: { id: 'pay_1', order_id: id, amount: 14900, amount_refunded: 14900 } } } });
  const setLive = (inv, live) => api('POST', `/v1/me/pages/${inv.id}/live`, { user: inv.uid, ...WEBSITE, body: { live } });

  /** A paid invitation with its order, live without a signature. */
  async function paidPage(templateId, account) {
    const inv = await invitation({ paid: true, paidSource: 'razorpay', templateId });
    const orderId = unique('order');
    await put(db.order(orderId), { userId: inv.uid, invitationId: inv.id, amount: 14900, currency: 'INR', status: 'paid', paymentId: 'pay_1', createdAt: new Date(), updatedAt: new Date() });
    if (account) await put(db.user(inv.uid), { userId: inv.uid, ...account });
    expect((await publish(inv, {})).body.watermark).toBe(false);
    return { ...inv, orderId };
  }

  it('does not leave a Pro design live for somebody who took the money back', async () => {
    const inv = await paidPage(PRO_TEMPLATE);
    expect((await webhook(refunded(inv.orderId))).body).toBe('refunded');
    expect(await read(db.site(inv.slug))).toMatchObject({ status: 'down', watermark: true });
    expect((await visit(inv.slug)).status).toBe(410);

    // Nor can it be put back, by the website or by publishing again.
    const back = await setLive(inv, true);
    expect([back.status, back.body.error?.code]).toEqual([403, 'pro_required']);
    expect((await publish(inv)).body.error.code).toBe('pro_required');
    expect((await visit(inv.slug)).status).toBe(410);

    // With a free design the same page comes back, with our signature.
    await edit(inv, { templateId: 'blush_peony' });
    expect((await publish(inv)).body).toMatchObject({ slug: inv.slug, watermark: true });
    expect((await visit(inv.slug)).status).toBe(200);
  });

  it('only puts the signature back on a free design, and the page can still be taken down and put back', async () => {
    const inv = await paidPage('blush_peony');
    await webhook(refunded(inv.orderId));
    expect(await read(db.site(inv.slug))).toMatchObject({ status: 'live', watermark: true });
    expect((await setLive(inv, false)).body.status).toBe('down');
    expect((await setLive(inv, true)).body.status).toBe('live');
  });

  it('reaches the page also when its invitation was deleted first', async () => {
    const [grand, plain] = [await paidPage(PRO_TEMPLATE), await paidPage('blush_peony')];
    for (const inv of [grand, plain]) {
      // The rules let an owner delete an invitation, paid or not.
      await db.commit([{ delete: db.invitation(inv.uid, inv.id) }]);
      expect((await webhook(refunded(inv.orderId))).body).toBe('refunded');
    }
    expect(await read(db.site(grand.slug))).toMatchObject({ status: 'down', watermark: true });
    expect(await read(db.site(plain.slug))).toMatchObject({ status: 'live', watermark: true });
    expect((await setLive(grand, true)).body.error.code).toBe('pro_required');
  });

  it('is also what a payment becomes when the bank takes it back in full', async () => {
    const inv = await paidPage(PRO_TEMPLATE);
    const lost = (amount) => ({ event: 'payment.dispute.lost', payload: { payment: { entity: { id: 'pay_1', order_id: inv.orderId, amount: 14900 } }, dispute: { entity: { id: 'disp_1', payment_id: 'pay_1', amount, status: 'lost' } } } });
    expect((await webhook(lost(5000))).body).toBe('ignored');
    expect((await read(db.invitation(inv.uid, inv.id))).paid).toBe(true);
    expect((await webhook(lost(14900))).body).toBe('refunded');
    expect((await read(db.invitation(inv.uid, inv.id))).paid).toBe(false);
    expect(await read(db.site(inv.slug))).toMatchObject({ status: 'down', watermark: true });
  });

  it('changes nothing for a page that has Pro in another way', async () => {
    const whole = await paidPage(PRO_TEMPLATE, { proActive: true });
    const one = await paidPage(PRO_TEMPLATE, { unlockedTemplateIds: [PRO_TEMPLATE] });
    for (const inv of [whole, one]) {
      await webhook(refunded(inv.orderId));
      expect((await read(db.invitation(inv.uid, inv.id))).paid).toBe(false);
      expect(await read(db.site(inv.slug))).toMatchObject({ status: 'live', watermark: false });
      expect((await setLive(inv, false)).body.status).toBe('down');
      expect((await setLive(inv, true)).body.status).toBe('live');
    }
  });
});

describe('email from us', () => {
  it('cannot be switched on for an address that was never confirmed', async () => {
    const uid = unique('user');
    const choose = (emailUpdates, claims) => api('POST', '/v1/me/account', { user: uid, claims, ...WEBSITE, body: { emailUpdates } });
    // Anybody can make an account with somebody else's address. Only the link in our message proves whose it is.
    const refused = await choose(true, { email: 'someone-else@example.com', email_verified: false });
    expect([refused.status, refused.body.error.code]).toEqual([403, 'email_not_confirmed']);
    expect(await read(db.user(uid))).toBeNull();
    expect((await choose(true, { email: 'asha@example.com', email_verified: true })).body.emailUpdates).toBe(true);
    // Saying no never needs anything.
    expect((await choose(false, { email: 'asha@example.com', email_verified: false })).body.emailUpdates).toBe(false);
  });
});

describe('a deleted account', () => {
  // The daily job looks at whole collections, and the other test files share the usual database.
  const own = ownDatabase('attacks-deleted');
  const account = { ...own.env, FIREBASE_CLIENT_EMAIL: 'worker@demo', FIREBASE_PRIVATE_KEY: SERVICE_KEY };
  const signIns = () => network.use(
    http.post('https://oauth2.googleapis.com/token', () => HttpResponse.json({ access_token: 'access', expires_in: 3600 })),
    http.post('https://identitytoolkit.googleapis.com/v1/projects/demo-ovidsi/accounts\\:delete', () => HttpResponse.json({})),
  );
  const remove = (uid) => deleteAccount({ db: own.db, env: account, user: { uid, authTime: seconds() - 20 } });
  const save = (name, data) => own.db.commit([create(name, data)]);
  const everythingOf = async (uid) => [
    ...(await own.db.query({ under: own.db.user(uid) })), ...(await own.db.getAll([own.db.user(uid)])).filter(Boolean),
    ...(await Promise.all(['published_sites', 'site_photos', 'deploy_intents', 'counters'].map((from) => own.db.query({ from, where: { userId: uid } })))).flat(),
  ].map(({ name }) => name.split('/documents/')[1]);

  /** What a phone that was still signed in can write in the hour its pass stays valid: through the rules, and through us. */
  async function goOnWriting(uid) {
    const slug = unique('late-page');
    const now = new Date();
    await own.db.commit([
      create(own.db.user(uid), { userId: uid, displayName: 'Asha', email: 'asha@example.com', proActive: false, unlockedTemplateIds: [] }),
      create(own.db.invitation(uid, 'late'), { ...details(), userId: uid, slug }),
      create(own.db.name('users', uid, 'profile', 'wedding'), details()),
      create(own.db.rsvp(uid, 'late', 'guest'), { userId: uid, guestName: 'Guest', attending: true, guestCount: 1, message: '', createdAt: now }),
      create(own.db.site(slug), { userId: uid, slug, invitationId: 'late', status: 'live', details: details() }),
      create(own.db.photo(`photo-${uid}`), { userId: uid, mime: 'image/png', bytes: png, createdAt: now }),
      create(own.db.intent(`intent-${uid}`), { userId: uid, invitationId: 'late', expiresAt: new Date(Date.now() + 9 * 60 * MINUTE) }),
      create(own.db.counter(`noad_${uid}_2027-01-01`), { userId: uid, count: 1, expiresAt: new Date(Date.now() + 9 * 60 * MINUTE) }),
    ]);
    return slug;
  }

  it('can still be written to for the hour its pass works, which is why it is swept', async () => {
    const inv = await invitation();
    signIns();
    await deleteAccount({ db, env: { ...account, FIRESTORE_DATABASE_ID: env.FIRESTORE_DATABASE_ID }, user: { uid: inv.uid, authTime: seconds() - 20 } });
    const note = await read(db.counter(`gone_${inv.uid}`));
    // Nothing about the person is in the note, and it waits until no pass of theirs can work any more.
    expect(Object.keys(note).sort()).toEqual(['count', 'expiresAt', 'userId']);
    expect(note.userId).toBe('');
    expect(note.expiresAt - Date.now()).toBeGreaterThan(60 * MINUTE);
    expect((await api('POST', '/v1/photos', { user: inv.uid, body: png })).status).toBe(201);
  });

  it('leaves nothing behind, whatever a phone that was still signed in wrote afterwards', async () => {
    const [uid, bystander] = [unique('gone'), unique('stays')];
    await save(own.db.invitation(uid, 'first'), { userId: uid, name1: 'Asha' });
    signIns();
    expect(await remove(uid)).toEqual({ deleted: true });
    expect(await everythingOf(uid)).toEqual([]);

    const slug = await goOnWriting(uid);
    const theirs = await goOnWriting(bystander);
    expect(await everythingOf(uid)).toHaveLength(8);

    // While the pass may still work nothing is swept, so that the sweep comes after the last possible write.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 30 * MINUTE });
    await cleanUp(own.db, own.env);
    expect(await everythingOf(uid)).toHaveLength(8);

    vi.setSystemTime(Date.now() + 40 * MINUTE);
    await cleanUp(own.db, own.env);
    expect(await everythingOf(uid)).toEqual([]);
    // The address of the late page is handed to nobody else, and nobody else is touched.
    expect(await own.db.get(own.db.tombstone(slug))).not.toBeNull();
    expect(await everythingOf(bystander)).toHaveLength(8);
    expect(await own.db.get(own.db.tombstone(theirs))).toBeNull();

    // The note goes as well, so the next run has nothing to ask about this person.
    const calls = watchFirestore();
    await cleanUp(own.db, own.env);
    expect(calls.filter(({ body }) => JSON.stringify(body).includes(uid))).toEqual([]);
  });

  it('is swept in steps that fit one run, a few accounts at a time', async () => {
    signIns();
    const uids = [];
    for (let i = 0; i < 7; i += 1) {
      const uid = unique('gone');
      uids.push(uid);
      await remove(uid);
      await save(own.db.invitation(uid, 'late'), { userId: uid, name1: 'Late' });
    }
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 70 * MINUTE });
    const fetches = vi.spyOn(globalThis, 'fetch');
    const left = async () => (await own.db.getAll(uids.map((uid) => own.db.invitation(uid, 'late')))).filter(Boolean).length;
    let runs = 0;
    try {
      for (; runs < 6 && (await left()) > 0; runs += 1) {
        fetches.mockClear();
        await cleanUp(own.db, own.env);
        expect(fetches.mock.calls.length).toBeLessThanOrEqual(45);
      }
    } finally {
      fetches.mockRestore();
    }
    expect(await left()).toBe(0);
    expect(runs).toBeGreaterThan(1);
  });
});
