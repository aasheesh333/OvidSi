import { expect, it, vi } from 'vitest';
import { create } from '../src/google/firestore.js';
import { api, db, env, http, HttpResponse, invitation, network, publish, put, read, seconds, unique, visit } from './helpers.js';
import { deleteAccount } from '../src/account.js';

const token = () => http.post('https://oauth2.googleapis.com/token', () => HttpResponse.json({ access_token: 'access', expires_in: 3600 }));
const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const account = { ...env, FIREBASE_CLIENT_EMAIL: 'worker@demo', FIREBASE_PRIVATE_KEY: new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toBase64() };
const remove = (uid) => deleteAccount({ db, env: account, user: { uid, authTime: seconds() - 20 } });

/** The sign-in service. answer: what it says when asked to delete somebody. */
function signIns(answer = () => HttpResponse.json({})) {
  const deleted = [];
  network.use(token(), http.post('https://identitytoolkit.googleapis.com/v1/projects/demo-ovidsi/accounts\\:delete', async ({ request }) => {
    deleted.push((await request.json()).localId);
    return answer();
  }));
  return deleted;
}

async function busyAccount() {
  const inv = await invitation();
  await publish(inv);
  const { uid } = inv;
  await db.commit([
    create(db.user(uid), { userId: uid, displayName: 'Asha', email: 'asha@example.com', proActive: false }),
    create(db.name('users', uid, 'profile', 'wedding'), { name1: 'Asha' }),
    create(db.photo(`p-${uid}`), { userId: uid, mime: 'image/png', bytes: new Uint8Array([1]), createdAt: new Date() }),
    create(db.order(`order-${uid}`), { userId: uid, invitationId: inv.id, amount: 14900, currency: 'INR', status: 'paid', paymentId: 'pay_9', createdAt: new Date(), updatedAt: new Date() }),
    create(db.counter(`c-${uid}`), { userId: uid, count: 1, expiresAt: new Date() }),
    ...Array.from({ length: 30 }, (_, i) => create(db.rsvp(uid, inv.id, `guest-${i}`), { userId: uid, guestName: 'Guest', attending: true, guestCount: 1, message: '', createdAt: new Date() })),
    // Replies whose invitation was deleted in the app are still there, and must go as well.
    create(db.rsvp(uid, 'long-gone', 'guest'), { userId: uid, guestName: 'Guest', attending: true, guestCount: 1, message: '', createdAt: new Date() }),
  ]);
  return inv;
}

it('removes everything about a person and keeps only what the books need', async () => {
  const [inv, other] = [await busyAccount(), await busyAccount()];
  const deleted = signIns();
  expect(await remove(inv.uid)).toEqual({ deleted: true });
  expect(deleted).toEqual([inv.uid]);

  expect(await db.query({ under: db.user(inv.uid) })).toEqual([]);
  expect(await read(db.user(inv.uid))).toBeNull();
  for (const from of ['published_sites', 'site_photos', 'deploy_intents', 'orders', 'counters']) expect(await db.query({ from, where: { userId: inv.uid } }), from).toEqual([]);
  expect(await read(db.order(`order-${inv.uid}`))).toMatchObject({ userId: '', invitationId: '', amount: 14900, status: 'paid', paymentId: 'pay_9' });
  expect(Object.keys(await read(db.tombstone(inv.slug)))).toEqual(['createdAt']);
  expect((await visit(inv.slug)).status).toBe(404);

  // Nobody else is touched, and nobody gets the address.
  expect((await visit(other.slug)).status).toBe(200);
  expect(await db.query({ under: db.invitation(other.uid, other.id), from: 'rsvps' })).toHaveLength(30);
  expect((await publish(await invitation({ slug: inv.slug }))).body.error.code).toBe('slug_taken');
  expect((await api('GET', `/v1/slug/${inv.slug}`, { user: 'someone' })).body).toMatchObject({ available: false, reason: 'taken' });
});

it('takes a very large account apart in steps that each fit the free plan', async () => {
  const inv = await busyAccount();
  const { uid } = inv;
  const page = (i) => `${inv.slug}-${i}`;
  await db.commit(Array.from({ length: 59 }, (_, i) => create(db.site(page(i)), { userId: uid, invitationId: `i${i}`, status: 'down' })));
  await db.commit(Array.from({ length: 500 }, (_, i) => create(db.rsvp(uid, inv.id, `more-${i}`), { userId: uid, guestName: 'Guest' })));
  const deleted = signIns();

  const fetches = vi.spyOn(globalThis, 'fetch');
  const forgets = vi.spyOn(caches.default, 'delete');
  let steps = 0;
  try {
    for (let done = false; !done; steps += 1) {
      fetches.mockClear();
      forgets.mockClear();
      done = await remove(uid).then(({ deleted: gone }) => gone, (error) => {
        // An app that does not know about steps shows this as a passing fault, never as done.
        expect([error.status, error.code]).toEqual([503, 'not_finished']);
        return false;
      });
      expect(fetches.mock.calls.length + forgets.mock.calls.length).toBeLessThanOrEqual(45);
      expect(deleted).toEqual(done ? [uid] : []);
      expect(steps).toBeLessThan(10);
    }
  } finally {
    fetches.mockRestore();
    forgets.mockRestore();
  }
  expect(steps).toBeGreaterThan(1);
  expect(await db.query({ under: db.user(uid) })).toEqual([]);
  expect(await db.query({ from: 'published_sites', where: { userId: uid } })).toEqual([]);
  expect(await db.getAll([db.tombstone(inv.slug), db.tombstone(page(0)), db.tombstone(page(58))])).not.toContain(null);
});

it('can be repeated when the last step failed', async () => {
  const inv = await busyAccount();
  signIns(() => new HttpResponse('{}', { status: 500 }));
  await expect(remove(inv.uid)).rejects.toThrow('delete sign-in 500');
  signIns(() => HttpResponse.json({ error: { message: 'USER_NOT_FOUND' } }, { status: 400 }));
  expect(await remove(inv.uid)).toEqual({ deleted: true });
});

it('needs a fresh sign-in', async () => {
  const uid = unique('user');
  await put(db.user(uid), { userId: uid });
  const answer = await api('POST', '/v1/account/delete', { user: uid, claims: { auth_time: seconds() - 600 } });
  expect([answer.status, answer.body.error.code]).toEqual([401, 'recent_sign_in_required']);
  expect(await read(db.user(uid))).not.toBeNull();
  expect((await api('POST', '/v1/account/delete')).status).toBe(401);
});
