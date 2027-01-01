// Who may do what on every path of the contract. Whoever is not named is refused.

import { before, test } from 'node:test';
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { allowed, clear, denied, people, server } from '../support/emulator.js';
import {
  EARLIER, account, asset, category, details, invitation, legacyInvitation, oldStamps, site, spec, template, touched,
} from '../support/fixtures.js';

const ADMINS = ['adminByEmail', 'adminByDocument'];
const SIGNED_IN = Object.keys(people).filter((name) => name !== 'signedOut');
const UID = { owner: 'asha', other: 'ravi', unverifiedAdminEmail: 'mallory', adminByEmail: 'chief', adminByDocument: 'helper' };

const at = (db, path) => doc(db, path);
const get = (path) => (db) => getDoc(at(db, path));
const list = (path, ...filters) => (db) => getDocs(query(collection(db, path), ...filters));
const write = (path, data) => (db, name) => setDoc(at(db, path), data(UID[name]));
const remove = (path) => (db) => deleteDoc(at(db, path));

const INVITATION = 'users/asha/invitations/inv1';
const RSVP = `${INVITATION}/rsvps/r1`;
const rsvp = () => ({ userId: 'asha', guestName: 'Kavita', attending: true, guestCount: 2, message: 'Coming', createdAt: EARLIER });
const intent = () => ({ userId: 'asha', invitationId: 'inv1', needsAd: true, rewarded: false, createdAt: EARLIER, expiresAt: EARLIER });
const ownOnly = (path) => list(path, where('userId', '==', 'asha'));

const STORED = {
  'admins/helper': () => ({}),
  'users/asha': () => account('asha', 'asha@example.com', oldStamps()),
  'users/asha/profile/wedding': () => ({ ...details(), updatedAt: EARLIER }),
  [INVITATION]: () => invitation(oldStamps()),
  'users/asha/invitations/legacy': legacyInvitation,
  [RSVP]: rsvp,
  'published_sites/ananya-rohan': site,
  'templates/live_one': () => template('chief', { ...oldStamps(), id: 'live_one' }),
  'templates/draft_one': () => template('chief', { ...oldStamps(), id: 'draft_one', status: 'draft' }),
  'categories/live_one': () => category({ id: 'live_one' }),
  'categories/draft_one': () => category({ id: 'draft_one', status: 'draft' }),
  'template_assets/a1': () => asset('chief', { createdAt: EARLIER }),
  'site_photos/p1': () => ({ userId: 'asha', mime: 'image/jpeg', createdAt: EARLIER }),
  'deploy_intents/i1': intent,
  'orders/o1': () => ({ userId: 'asha', invitationId: 'inv1', amount: 49900, currency: 'INR', status: 'created' }),
  'ad_rewards/t1': () => ({ intentId: 'i1' }),
  'slug_tombstones/old-page': () => ({ createdAt: EARLIER }),
  'counters/c1': () => ({ userId: 'asha', count: 1 }),
  'config/app': () => ({ glassAndroid: 'balanced', softWebViewHardware: [] }),
  'config/secret': () => ({ note: 'not for clients' }),
};

/** [what, who may, the operation] */
const MATRIX = [
  ['users: read', ['owner'], get('users/asha')],
  ['users: list', [], list('users')],
  ['users: update', ['owner'], write('users/asha', () => account('asha', 'asha@example.com', { createdAt: EARLIER, ...touched() }))],
  ['users: delete', [], remove('users/asha')],

  ['profile: read', ['owner'], get('users/asha/profile/wedding')],
  ['profile: list', ['owner'], list('users/asha/profile')],
  ['profile: create', ['owner'], write('users/asha/profile/birthday', () => ({ ...details({ occasion: 'birthday', hosts: 'single' }), ...touched() }))],
  ['profile: update', ['owner'], write('users/asha/profile/wedding', () => ({ ...details({ name1: 'Zoya' }), ...touched() }))],
  ['profile: delete', ['owner'], remove('users/asha/profile/wedding')],

  ['invitations: read', ['owner'], get(INVITATION)],
  ['invitations: read an old document', ['owner'], get('users/asha/invitations/legacy')],
  ['invitations: list', ['owner'], list('users/asha/invitations')],
  ['invitations: create', ['owner'], write('users/asha/invitations/inv2', () => invitation())],
  ['invitations: update', ['owner'], write(INVITATION, () => invitation({ createdAt: EARLIER, ...touched(), slug: 'new-slug' }))],
  ['invitations: delete', ['owner'], remove(INVITATION)],
  ['invitations: collection group', [], (db) => getDocs(query(collectionGroup(db, 'invitations'), where('userId', '==', 'asha')))],

  ['rsvps: read', ['owner'], get(RSVP)],
  ['rsvps: list', ['owner'], list(`${INVITATION}/rsvps`)],
  ['rsvps: create', [], write(`${INVITATION}/rsvps/r2`, rsvp)],
  ['rsvps: update', [], write(RSVP, () => ({ ...rsvp(), guestCount: 5 }))],
  ['rsvps: delete', ['owner'], remove(RSVP)],
  ['rsvps: collection group', [], (db) => getDocs(query(collectionGroup(db, 'rsvps'), where('userId', '==', 'asha')))],

  ['published_sites: read', ['owner'], get('published_sites/ananya-rohan')],
  ['published_sites: list own', ['owner'], ownOnly('published_sites')],
  ['published_sites: list all', [], list('published_sites')],
  ['published_sites: probe a free slug', [], get('published_sites/nobody-has-this')],
  ['published_sites: create', [], write('published_sites/pro-page', (uid) => site({ userId: uid ?? 'asha', slug: 'pro-page', watermark: false }))],
  ['published_sites: update', [], write('published_sites/ananya-rohan', () => site({ watermark: false }))],
  ['published_sites: delete', [], remove('published_sites/ananya-rohan')],

  ['deploy_intents: read', ['owner'], get('deploy_intents/i1')],
  ['deploy_intents: list own', ['owner'], ownOnly('deploy_intents')],
  ['deploy_intents: list all', [], list('deploy_intents')],
  ['deploy_intents: create', [], write('deploy_intents/i2', (uid) => ({ ...intent(), userId: uid ?? 'asha', rewarded: true }))],
  ['deploy_intents: update', [], write('deploy_intents/i1', () => ({ ...intent(), rewarded: true }))],
  ['deploy_intents: delete', [], remove('deploy_intents/i1')],

  ['templates: read a live one', SIGNED_IN, get('templates/live_one')],
  ['templates: read a draft', ADMINS, get('templates/draft_one')],
  ['templates: list live ones', SIGNED_IN, list('templates', where('status', '==', 'live'))],
  ['templates: list all', ADMINS, list('templates')],
  ['templates: list drafts', ADMINS, list('templates', where('status', '==', 'draft'))],
  ['templates: create', ADMINS, write('templates/moonlit_gate', (uid) => template(uid ?? 'chief'))],
  ['templates: update', ADMINS, write('templates/live_one', () => ({ ...spec({ id: 'live_one', name: 'New name' }), status: 'draft', createdBy: 'chief', createdAt: EARLIER, ...touched() }))],
  ['templates: delete', ADMINS, remove('templates/live_one')],

  ['categories: read a live one', SIGNED_IN, get('categories/live_one')],
  ['categories: read a draft', ADMINS, get('categories/draft_one')],
  ['categories: list live ones', SIGNED_IN, list('categories', where('status', '==', 'live'))],
  ['categories: list all', ADMINS, list('categories')],
  ['categories: create', ADMINS, write('categories/kitty', () => category())],
  ['categories: update', ADMINS, write('categories/live_one', () => category({ id: 'live_one', status: 'draft' }))],
  ['categories: delete', ADMINS, remove('categories/live_one')],

  ['template_assets: read', ADMINS, get('template_assets/a1')],
  ['template_assets: list', ADMINS, list('template_assets')],
  ['template_assets: create', ADMINS, write('template_assets/a2', (uid) => asset(uid ?? 'chief'))],
  ['template_assets: update', [], write('template_assets/a1', (uid) => asset(uid ?? 'chief'))],
  ['template_assets: delete', ADMINS, remove('template_assets/a1')],

  ['config/app: read', SIGNED_IN, get('config/app')],
  ['config/app: update', ADMINS, write('config/app', () => ({ glassAndroid: 'full', softWebViewHardware: ['mt6855'] }))],
  ['config/app: delete', ADMINS, remove('config/app')],
  ['config: list', [], list('config')],
  ['config: read another document', [], get('config/secret')],
  ['config: create another document', [], write('config/other', () => ({ glassAndroid: 'full' }))],

  ['admins: read', [], get('admins/helper')],
  ['admins: list', [], list('admins')],
  ['admins: make yourself an admin', [], (db, name) => setDoc(at(db, `admins/${UID[name] ?? 'asha'}`), {})],
  ['admins: delete', [], remove('admins/helper')],

  ...Object.entries({
    site_photos: 'p1', orders: 'o1', ad_rewards: 't1', slug_tombstones: 'old-page', counters: 'c1', anything_else: 'x1',
  }).flatMap(([name, id]) => [
    [`${name}: read`, [], get(`${name}/${id}`)],
    [`${name}: list own`, [], ownOnly(name)],
    [`${name}: create`, [], write(`${name}/new`, () => ({ userId: 'asha', status: 'paid' }))],
    [`${name}: update`, [], write(`${name}/${id}`, () => ({ userId: 'asha', status: 'paid' }))],
    [`${name}: delete`, [], remove(`${name}/${id}`)],
  ]),
];

const CREATED = ['users/asha/profile/birthday', 'users/asha/invitations/inv2', 'templates/moonlit_gate', 'categories/kitty', 'template_assets/a2'];

async function reset() {
  const batch = writeBatch(server);
  for (const [path, data] of Object.entries(STORED)) batch.set(at(server, path), data());
  for (const path of CREATED) batch.delete(at(server, path));
  await batch.commit();
}

before(async () => {
  await clear();
  await reset();
});

for (const [what, who, operation] of MATRIX) {
  test(`${what}: ${who.length ? who.join(', ') : 'nobody'}`, async () => {
    // One after the other: writes to the same document at once wait seconds for its lock.
    for (const [name, db] of Object.entries(people)) {
      await (who.includes(name) ? allowed : denied)(operation(db, name), name);
      if (who.includes(name)) await reset();
    }
  });
}

test('users: a person can create only their own account', async () => {
  const path = 'users/ravi';
  for (const [name, db] of Object.entries(people)) {
    const attempt = setDoc(at(db, path), account('ravi', 'ravi@example.com'));
    await (name === 'other' ? allowed : denied)(attempt, name);
    await deleteDoc(at(server, path));
  }
});
