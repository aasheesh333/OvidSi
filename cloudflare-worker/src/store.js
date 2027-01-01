// Names of the documents this Worker touches (contract section 5), and the client for them.

import { Firestore } from './google/firestore.js';
import { getAccessToken } from './google/token.js';

export function openStore(env) {
  const emulator = env.FIRESTORE_EMULATOR;
  const db = new Firestore({
    projectId: env.FIREBASE_PROJECT_ID,
    databaseId: env.FIRESTORE_DATABASE_ID,
    token: emulator ? async () => 'owner' : () => getAccessToken(env),
    ...(emulator && { origin: emulator }),
  });
  return Object.assign(db, {
    user: (uid) => db.name('users', uid),
    invitation: (uid, id) => db.name('users', uid, 'invitations', id),
    rsvp: (uid, invitationId, id) => db.name('users', uid, 'invitations', invitationId, 'rsvps', id),
    site: (slug) => db.name('published_sites', slug),
    tombstone: (slug) => db.name('slug_tombstones', slug),
    template: (id) => db.name('templates', id),
    category: (id) => db.name('categories', id),
    templateAsset: (id) => db.name('template_assets', id),
    photo: (id) => db.name('site_photos', id),
    intent: (id) => db.name('deploy_intents', id),
    reward: (id) => db.name('ad_rewards', id),
    order: (id) => db.name('orders', id),
    counter: (id) => db.name('counters', id),
  });
}
