import { createExecutionContext, createScheduledController, waitOnExecutionContext } from 'cloudflare:test';
import { expect, it } from 'vitest';
import worker from '../src/index.js';
import { cleanUp } from '../src/clean-up.js';
import { today } from '../src/counters.js';
import { create } from '../src/google/firestore.js';
import { ownDatabase, unique, watchFirestore } from './helpers.js';

const { env, db } = ownDatabase('clean-up');
const put = (name, data) => db.commit([create(name, data)]);
const ago = (minutes) => new Date(Date.now() - minutes * 60_000);
const intents = (mark, count, expiresAt) => db.commit(Array.from({ length: count }, (_, i) => create(db.intent(`${mark}-${i}`), { userId: 'someone', needsAd: true, expiresAt })));
const names = async (from) => (await db.query({ from, fields: ['__name__'] })).map(({ id }) => id);

it('deletes what has expired every day, and nothing else', async () => {
  const mark = unique('intent');
  const others = [db.site(mark), db.invitation(mark, 'one'), db.photo(mark)];
  // A field of the same name in any other collection means nothing.
  for (const name of others) await put(name, { userId: mark, expiresAt: ago(60) });
  await intents(mark, 3, ago(1));
  await intents(`${mark}-open`, 2, ago(-30));
  await put(db.counter(`rsvp_${mark}_2026-01-01`), { userId: 'someone', count: 300, expiresAt: ago(60) });
  await put(db.counter(`rsvp_${mark}_${today()}`), { userId: 'someone', count: 7, expiresAt: ago(-60 * 24) });
  await put(db.reward(`${mark}-seen`), { intentId: 'x', adUnit: '1', createdAt: ago(3 * 60 * 24), expiresAt: ago(60 * 24) });
  await put(db.reward(`${mark}-new`), { intentId: 'x', adUnit: '1', createdAt: ago(1), expiresAt: ago(-2 * 60 * 24) });

  const context = createExecutionContext();
  await worker.scheduled(createScheduledController({ cron: '*/5 8 * * *' }), env, context);
  await waitOnExecutionContext(context);

  expect((await names('deploy_intents')).filter((id) => id.startsWith(mark)).sort()).toEqual([`${mark}-open-0`, `${mark}-open-1`]);
  expect((await names('counters')).filter((id) => id.includes(mark))).toEqual([`rsvp_${mark}_${today()}`]);
  expect((await names('ad_rewards')).filter((id) => id.startsWith(mark))).toEqual([`${mark}-new`]);
  expect(await db.getAll(others)).not.toContain(null);
});

it('takes one small step at a time and leaves the rest for the next run', async () => {
  const mark = unique('many');
  await intents(mark, 450, ago(1));
  const calls = watchFirestore();
  expect((await cleanUp(db)).deploy_intents).toBe(200);
  // A query for each kind, and a commit for the one that had something.
  expect(calls.map(({ verb }) => verb)).toEqual(['runQuery', 'commit', 'runQuery', 'runQuery']);
  // Only names are fetched.
  expect(calls[0].body.structuredQuery).toMatchObject({ limit: 200, select: { fields: [{ fieldPath: '__name__' }] } });

  expect(await cleanUp(db)).toEqual({ deploy_intents: 200, counters: 0, ad_rewards: 0 });
  expect(await cleanUp(db)).toEqual({ deploy_intents: 50, counters: 0, ad_rewards: 0 });
  expect(await cleanUp(db)).toEqual({ deploy_intents: 0, counters: 0, ad_rewards: 0 });
});

it('deletes 400 documents in one run at most, whatever kinds they are', async () => {
  const mark = unique('much');
  await intents(mark, 200, ago(1));
  for (const kind of ['counter', 'reward']) await db.commit(Array.from({ length: 200 }, (_, i) => create(db[kind](`${mark}-${i}`), { userId: 'someone', expiresAt: ago(1) })));
  expect(await cleanUp(db)).toEqual({ deploy_intents: 200, counters: 200, ad_rewards: 0 });
  expect(await cleanUp(db)).toEqual({ deploy_intents: 0, counters: 0, ad_rewards: 200 });
});

it('puts a fault into the log of the run', async () => {
  const broken = { query: async () => { throw new Error('no'); } };
  await expect(cleanUp(broken)).rejects.toThrow('no');
});
