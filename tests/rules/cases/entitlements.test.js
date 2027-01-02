// Nobody unlocks anything, becomes someone else or backdates consent from a client.

import { beforeEach, test } from 'node:test';
import { deleteDoc, deleteField, doc, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { allowed, clear, connect, denied, people, server } from '../support/emulator.js';
import { EARLIER, account, details, fullDetails, invitation, legacyInvitation, oldStamps, touched } from '../support/fixtures.js';

const { owner } = people;
const ACCOUNT = 'users/asha';
const INVITATION = 'users/asha/invitations/inv1';
const at = (path, db = owner) => doc(db, path);
const stored = (path, data) => setDoc(at(path, server), data);
const me = (change) => account('asha', 'asha@example.com', change);

beforeEach(clear);

/** Every attempt must be refused, each on a fresh copy of the stored document. */
async function allDenied(path, attempts) {
  for (const [name, attempt] of Object.entries(attempts)) await denied(attempt(at(path)), name);
}

test('an account cannot be created with anything unlocked', async () => {
  await allDenied(ACCOUNT, {
    'Pro on': (ref) => setDoc(ref, me({ proActive: true })),
    'Pro as text': (ref) => setDoc(ref, me({ proActive: 'yes' })),
    'Pro as null': (ref) => setDoc(ref, me({ proActive: null })),
    'an unlocked template': (ref) => setDoc(ref, me({ unlockedTemplateIds: ['kailash'] })),
    'unlocked as a map': (ref) => setDoc(ref, me({ unlockedTemplateIds: { 0: 'kailash' } })),
  });
  await allowed(setDoc(at(ACCOUNT), me()));
});

test('an account can be created without the entitlement keys', async () => {
  const { proActive, unlockedTemplateIds, ...rest } = me();
  await allowed(setDoc(at(ACCOUNT), rest));
  await denied(updateDoc(at(ACCOUNT), { proActive: true, ...touched() }));
  await denied(updateDoc(at(ACCOUNT), { proActive: false, ...touched() }), 'not even the empty value later');
});

test('the entitlements of an account cannot be changed', async () => {
  await stored(ACCOUNT, me({ ...oldStamps(), proActive: true, unlockedTemplateIds: ['kailash'] }));
  await allDenied(ACCOUNT, {
    'switch off': (ref) => updateDoc(ref, { proActive: false, ...touched() }),
    'remove the key': (ref) => updateDoc(ref, { proActive: deleteField(), ...touched() }),
    'unlock more': (ref) => updateDoc(ref, { unlockedTemplateIds: ['kailash', 'mahal'], ...touched() }),
    'merge': (ref) => setDoc(ref, { unlockedTemplateIds: ['mahal'], ...touched() }, { merge: true }),
    'overwrite without the keys': (ref) => setDoc(ref, { userId: 'asha', displayName: 'A', email: '', createdAt: EARLIER, ...touched() }),
    'nested path': (ref) => updateDoc(ref, { 'proActive.now': true, ...touched() }),
    'delete': (ref) => deleteDoc(ref),
    'delete and create in one batch': (ref) => {
      const batch = writeBatch(owner);
      batch.delete(ref);
      batch.set(ref, me());
      return batch.commit();
    },
    'transaction': (ref) => runTransaction(owner, async (t) => {
      await t.get(ref);
      t.update(ref, { proActive: false, ...touched() });
    }),
  });
  await allowed(updateDoc(at(ACCOUNT), { displayName: 'Asha S', ...touched() }), 'the rest stays editable');
  await allowed(setDoc(at(ACCOUNT), { displayName: 'Asha', ...touched() }, { merge: true }));
});

test('an invitation cannot be created as paid', async () => {
  await allDenied(INVITATION, {
    'paid': (ref) => setDoc(ref, invitation({ paid: true })),
    'paid as text': (ref) => setDoc(ref, invitation({ paid: 'true' })),
    'paid as a number': (ref) => setDoc(ref, invitation({ paid: 1 })),
    'a source': (ref) => setDoc(ref, invitation({ paidSource: 'admin' })),
    'a server-only key': (ref) => setDoc(ref, invitation({ watermark: false })),
  });
  const { paid, paidSource, ...rest } = invitation();
  await allowed(setDoc(at(INVITATION), rest), 'without the keys');
  await denied(updateDoc(at(INVITATION), { paid: true, ...touched() }), 'added later');
});

test('the paid state of an invitation cannot be changed or brought back', async () => {
  await stored(INVITATION, invitation({ ...oldStamps(), paid: true, paidSource: 'razorpay' }));
  await allDenied(INVITATION, {
    'unset': (ref) => updateDoc(ref, { paid: false, ...touched() }),
    'remove': (ref) => updateDoc(ref, { paid: deleteField(), ...touched() }),
    'source': (ref) => updateDoc(ref, { paidSource: 'apple', ...touched() }),
    'remove the source': (ref) => updateDoc(ref, { paidSource: deleteField(), ...touched() }),
    'merge': (ref) => setDoc(ref, { paidSource: 'apple', ...touched() }, { merge: true }),
    'overwrite without the keys': (ref) => setDoc(ref, { ...details(), userId: 'asha', templateId: 'x', slug: '', createdAt: EARLIER, ...touched() }),
  });
  await allowed(updateDoc(at(INVITATION), { templateId: 'another', ...touched() }), 'the rest stays editable');
  await allowed(deleteDoc(at(INVITATION)));
  await denied(setDoc(at(INVITATION), invitation({ paid: true, paidSource: 'razorpay' })), 'created again as paid');
  await allowed(setDoc(at(INVITATION), invitation()), 'created again as unpaid');
});

test('an invitation of the old app is updated into the new shape', async () => {
  const fields = { ...details(), templateId: 'blush_peony', slug: 'ananya-rohan', ...touched() };
  const old = legacyInvitation();
  await stored(INVITATION, old);
  await denied(updateDoc(at(INVITATION), { brideName: 'Zoya', ...touched() }), 'the old shape is closed');
  await denied(updateDoc(at(INVITATION), { ...fields, paid: true }), 'paid on the way');
  await denied(updateDoc(at(INVITATION), { ...fields, templateTier: 'pro' }), 'an old key with a new value');
  await allowed(updateDoc(at(INVITATION), fields), 'old keys left as they were');
  const left = ['brideName', 'groomName', 'templateTier', 'openingStyle', 'showCountdown', 'coverPhotoUri'];
  await allowed(updateDoc(at(INVITATION), { ...fields, ...Object.fromEntries(left.map((key) => [key, deleteField()])) }), 'old keys removed');
});

test('an account of the old app keeps working', async () => {
  const { emailUpdates, emailUpdatesAt, ...old } = me(oldStamps());
  await stored(ACCOUNT, { ...old, email: 'old-address@example.com' });
  await allowed(updateDoc(at(ACCOUNT), { displayName: 'Asha', ...touched() }), 'an old email may stay');
});

test('nobody writes in another name', async () => {
  const asRavi = { userId: 'ravi' };
  await denied(setDoc(at(ACCOUNT), me(asRavi)));
  await denied(setDoc(at(INVITATION), invitation(asRavi)));
  await denied(setDoc(at(INVITATION, people.other), invitation()), 'into another account');
  await denied(setDoc(at(ACCOUNT, people.adminByEmail), me()), 'an admin has no special access to accounts');
  await stored(INVITATION, invitation(oldStamps()));
  await denied(updateDoc(at(INVITATION), { ...asRavi, ...touched() }));
});

test('an account holds short, known fields only', async () => {
  await allDenied(ACCOUNT, {
    'a long name': (ref) => setDoc(ref, me({ displayName: 'अ'.repeat(81) })),
    'a name that is no text': (ref) => setDoc(ref, me({ displayName: 5 })),
    'a role': (ref) => setDoc(ref, me({ role: 'admin' })),
  });
  const longEmail = `${'a'.repeat(150)}@example.com`;
  await denied(setDoc(doc(connect({ sub: 'asha', email: longEmail }), ACCOUNT), me({ email: longEmail })), 'a long email');
  await allowed(setDoc(at(ACCOUNT), me({ displayName: 'अ'.repeat(80) })));
});

test('the email of an account is the one that was signed in with', async () => {
  await denied(setDoc(at(ACCOUNT), me({ email: 'someone-else@example.com' })));
  await allowed(setDoc(at(ACCOUNT), me({ email: '' })));
  await denied(updateDoc(at(ACCOUNT), { email: 'someone-else@example.com', ...touched() }));
  await allowed(updateDoc(at(ACCOUNT), { email: 'asha@example.com', ...touched() }));
});

test('agreeing to email carries the time of the server', async () => {
  await allowed(setDoc(at(ACCOUNT), me({ emailUpdates: false })));
  await denied(updateDoc(at(ACCOUNT), { emailUpdates: true, ...touched() }), 'no time');
  await denied(updateDoc(at(ACCOUNT), { emailUpdates: true, emailUpdatesAt: EARLIER, ...touched() }), 'another time');
  await denied(updateDoc(at(ACCOUNT), { emailUpdates: 'yes', emailUpdatesAt: serverTimestamp(), ...touched() }), 'not a yes or no');
  await allowed(updateDoc(at(ACCOUNT), { emailUpdates: true, emailUpdatesAt: serverTimestamp(), ...touched() }));
  await allowed(updateDoc(at(ACCOUNT), { emailUpdates: false, emailUpdatesAt: serverTimestamp(), ...touched() }));
});

test('nobody agrees to email for an address they have not confirmed', async () => {
  // Anybody can make an account with somebody else's address. Only the link in our message proves whose it is.
  const unconfirmed = connect({ sub: 'asha', email: 'asha@example.com', email_verified: false });
  const yes = { emailUpdates: true, emailUpdatesAt: serverTimestamp() };
  await denied(setDoc(at(ACCOUNT, unconfirmed), me(yes)), 'with a new account');
  await allowed(setDoc(at(ACCOUNT, unconfirmed), me()));
  await denied(updateDoc(at(ACCOUNT, unconfirmed), { ...yes, ...touched() }), 'later');
  await allowed(updateDoc(at(ACCOUNT, unconfirmed), { emailUpdates: false, emailUpdatesAt: serverTimestamp(), ...touched() }), 'saying no');
  await allowed(updateDoc(at(ACCOUNT, unconfirmed), { displayName: 'Asha Rao', ...touched() }), 'everything else');
  await allowed(updateDoc(at(ACCOUNT), { ...yes, ...touched() }), 'once confirmed');
  // A yes that was given stays when the same person saves something else from a phone that has not refreshed its pass.
  await allowed(updateDoc(at(ACCOUNT, unconfirmed), { displayName: 'Asha', ...touched() }));
});

test('times come from the server and createdAt never changes', async () => {
  await denied(setDoc(at(ACCOUNT), me({ createdAt: EARLIER })));
  await denied(setDoc(at(ACCOUNT), me({ updatedAt: EARLIER })));
  await denied(setDoc(at(INVITATION), invitation({ createdAt: EARLIER })));
  await denied(setDoc(at(INVITATION), invitation({ updatedAt: EARLIER })));
  await stored(INVITATION, invitation(oldStamps()));
  await denied(updateDoc(at(INVITATION), { slug: 'new-slug' }), 'updatedAt left behind');
  await denied(updateDoc(at(INVITATION), { createdAt: serverTimestamp(), ...touched() }));
});

test('an admin claim or an unverified admin address is worth nothing', async () => {
  const forged = connect({ sub: 'mallory', email: 'mallory@example.com', email_verified: true, admin: true });
  for (const db of [forged, people.unverifiedAdminEmail]) {
    await denied(setDoc(at('admins/mallory', db), {}));
    await denied(setDoc(at('config/app', db), { glassAndroid: 'full' }));
  }
});

test('an account without an email can use the app', async () => {
  const db = connect({ sub: 'nomail' });
  await allowed(setDoc(at('users/nomail', db), account('nomail', '')));
  await allowed(setDoc(at('users/nomail/invitations/a', db), invitation({ userId: 'nomail' }, fullDetails())));
  await denied(setDoc(at('config/app', db), { glassAndroid: 'full' }));
});
