// What expires, and the daily job that deletes it. Firestore can do this by itself only on a paid plan.
// The job may come a day late, so whoever reads such a document asks isExpired() first. Counters need not:
// their name holds the day they are for, and they outlive it.

import { remove } from './google/firestore.js';

const KINDS = ['deploy_intents', 'counters'];
const STEP = 200;

export const isExpired = ({ data }, now = Date.now()) => data.expiresAt.getTime() <= now;

/**
 * One step, because a run may use only 10 ms of processor time. There are twelve runs each morning (wrangler.toml), so
 * 2,400 of each kind a day; what is left waits for the next one. Answers { kind: how many }.
 */
export async function cleanUp(db) {
  const now = new Date();
  const removed = {};
  for (const from of KINDS) {
    const docs = await db.query({ from, before: { expiresAt: now }, fields: ['__name__'], limit: STEP });
    if (docs.length) await db.commit(docs.map((doc) => remove(doc.name)));
    removed[from] = docs.length;
  }
  return removed;
}
