// What expires, and the daily job that deletes it. Firestore can do this by itself only on a paid plan.
// The job may come a day late, so whoever reads such a document asks isExpired() first. Counters need not:
// their name holds the day they are for, and they outlive it.

import { goneAccount, sweepAccount } from './account.js';
import { remove } from './google/firestore.js';

const KINDS = ['deploy_intents', 'counters', 'ad_rewards'];
const STEP = 200;
// What one run deletes of all kinds together. This is what the processor time below was measured with.
const IN_ALL = 400;
// Sweeping one deleted account takes seven calls, and a run may make 50. Processor time is the tighter limit: a run
// that also deletes 400 documents took 5.8 ms without a sweep where we measured, 8.2 with one account, 9.8 with two
// and 11.3 to 14.5 with five, and it may use 10.
const ACCOUNTS = 2;

export const isExpired = ({ data }, now = Date.now()) => data.expiresAt.getTime() <= now;

/**
 * Among the counters that have run out are the notes of deleted accounts (account.js). Each of those is an account to
 * sweep, a few in one run. A note is kept until its account was swept to the end. Answers what can be deleted now.
 */
async function sweepAccounts(db, counters) {
  const due = [];
  let swept = 0;
  for (const counter of counters) {
    const uid = goneAccount(counter.id);
    if (!uid) due.push(counter);
    else if (swept < ACCOUNTS) {
      swept += 1;
      if (await sweepAccount(db, uid)) due.push(counter);
    }
  }
  return due;
}

/**
 * One step, because a run may use only 10 ms of processor time. There are twelve runs each morning (wrangler.toml), so
 * up to 4,800 documents a day; what is left waits for the next one. Answers { kind: how many }.
 */
export async function cleanUp(db) {
  const now = new Date();
  const removed = {};
  let room = IN_ALL;
  for (const from of KINDS) {
    const expired = room ? await db.query({ from, before: { expiresAt: now }, fields: ['__name__'], limit: Math.min(STEP, room) }) : [];
    const docs = from === 'counters' ? await sweepAccounts(db, expired) : expired;
    if (docs.length) await db.commit(docs.map((doc) => remove(doc.name)));
    removed[from] = docs.length;
    room -= docs.length;
  }
  return removed;
}
