import { expect, it } from 'vitest';
import { api, db, edit, invitation, oldSite, publish, put, read, recover, refuse, unique, visit, watchFirestore } from './helpers.js';
import { today } from '../src/counters.js';

let visitors = 0;
const reply = (slug, body, headers = {}) => visit(slug, '/rsvp', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { 'content-type': 'application/json', 'cf-connecting-ip': `10.0.0.${visitors += 1}`, ...headers },
});
const coming = { guestName: 'Neha Verma', attending: true, guestCount: 3, message: 'So happy for you both' };
const stored = (inv) => db.query({ under: db.invitation(inv.uid, inv.id), from: 'rsvps' });
const live = async (over) => {
  const inv = await invitation(over);
  await publish(inv);
  return inv;
};

it('keeps a reply under the owner\'s invitation', async () => {
  const inv = await live();
  const response = await reply(inv.slug, coming, { origin: `https://${inv.slug}.ovidsi.com`, 'sec-fetch-site': 'same-origin' });
  expect([response.status, await response.json()]).toEqual([201, { ok: true }]);
  expect((await reply(inv.slug, { guestName: '  Ravi\u202E  K ', attending: false, guestCount: 9, message: '' })).status).toBe(201);
  const rows = (await stored(inv)).map(({ data }) => data).sort((a, b) => a.guestName.localeCompare(b.guestName));
  expect(rows).toEqual([
    { userId: inv.uid, ...coming, createdAt: expect.any(Date) },
    { userId: inv.uid, guestName: 'Ravi K', attending: false, guestCount: 1, message: '', createdAt: expect.any(Date) },
  ]);
});

it('works on pages of the old app and by path', async () => {
  const inv = await invitation();
  const slug = unique('meera-dev');
  await put(db.site(slug), oldSite(inv.uid, slug, { invitationId: inv.id }));
  expect((await reply(slug, coming)).status).toBe(201);
  expect((await api('POST', `/s/${slug}/rsvp`, { host: 'https://x.workers.dev', body: coming })).status).toBe(201);
  expect(await stored(inv)).toHaveLength(2);
});

it('counts a repeated reply once', async () => {
  const inv = await live();
  const body = { ...coming, replyId: crypto.randomUUID() };
  expect((await reply(inv.slug, body)).status).toBe(201);
  expect((await reply(inv.slug, body)).status).toBe(201);
  expect(await stored(inv)).toHaveLength(1);
});

it('replaces a reply when the guest changes it', async () => {
  const inv = await live();
  const replyId = crypto.randomUUID();
  await reply(inv.slug, { ...coming, replyId });
  expect((await reply(inv.slug, { ...coming, replyId, attending: false, message: 'Sorry, we cannot come' })).status).toBe(201);
  expect((await stored(inv)).map(({ data }) => data)).toMatchObject([{ guestName: 'Neha Verma', attending: false, guestCount: 1, message: 'Sorry, we cannot come' }]);
});

it('says so when the daily limit is the reason, and never thanks for a reply that was not stored', async () => {
  const inv = await live();
  for (const [status, code] of [['RESOURCE_EXHAUSTED', 'daily_limit'], ['UNAVAILABLE', 'unavailable']]) {
    refuse(status);
    const response = await reply(inv.slug, coming);
    const { error } = await response.json();
    expect([response.status, error.code]).toEqual([503, code]);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
    if (code === 'daily_limit') expect(error.message).toMatch(/full for today.*did not go through.*after 2 pm, India time/);
  }
  recover();
  expect(await stored(inv)).toHaveLength(0);
});

it('costs three reads and two writes', async () => {
  const inv = await live();
  const calls = watchFirestore();
  await reply(inv.slug, coming);
  expect(calls.map(({ verb, size }) => [verb, size])).toEqual([['batchGet', 1], ['batchGet', 2], ['commit', 2]]);
});

it('refuses what does not fit, field by field', async () => {
  const inv = await live();
  const cases = [
    [{ guestName: '' }, 'guestName'], [{ guestName: 'x'.repeat(81) }, 'guestName'], [{ guestName: { a: 1 } }, 'guestName'], [{ attending: 'yes' }, 'attending'],
    [{ guestCount: 0 }, 'guestCount'], [{ guestCount: 21 }, 'guestCount'], [{ guestCount: 1.5 }, 'guestCount'], [{ message: 'x'.repeat(401) }, 'message'], [{ replyId: '../x' }, 'replyId'],
  ];
  for (const [over, field] of cases) {
    const response = await reply(inv.slug, { ...coming, ...over });
    expect(response.status).toBe(422);
    expect((await response.json()).error.fields, field).toHaveProperty(field);
  }
  expect((await reply(inv.slug, 'not json')).status).toBe(400);
  expect((await reply(inv.slug, { ...coming, more: 'x'.repeat(5000) })).status).toBe(413);
  expect(await stored(inv)).toHaveLength(0);
});

it('pretends to accept a reply from a program', async () => {
  const inv = await live();
  expect((await reply(inv.slug, { ...coming, website: 'https://spam.example' })).status).toBe(201);
  expect(await stored(inv)).toHaveLength(0);
});

it('only takes replies from the page itself', async () => {
  const inv = await live();
  for (const headers of [{ origin: 'https://evil.com' }, { origin: 'https://another-couple.ovidsi.com' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }]) {
    expect((await reply(inv.slug, coming, headers)).status).toBe(403);
  }
});

it('slows down one visitor of one page', async () => {
  const inv = await live();
  let status = 201;
  for (let i = 0; i < 12 && status === 201; i += 1) ({ status } = await reply(inv.slug, coming, { 'cf-connecting-ip': '7.7.7.7' }));
  expect(status).toBe(429);
  expect((await reply(inv.slug, coming, { 'cf-connecting-ip': '8.8.8.8' })).status).toBe(201);
});

it('stops for the day after 300 replies', async () => {
  const inv = await live();
  await put(db.counter(`rsvp_${inv.slug}_${today()}`), { userId: inv.uid, count: 299, expiresAt: new Date() });
  expect((await reply(inv.slug, coming)).status).toBe(201);
  const response = await reply(inv.slug, coming);
  expect([response.status, (await response.json()).error.code]).toEqual([429, 'too_many_replies']);
  expect((await read(db.counter(`rsvp_${inv.slug}_${today()}`))).count).toBe(300);
});

it('is closed when the page is', async () => {
  expect((await reply(unique('nobody'), coming)).status).toBe(404);

  const off = await live({ modules: { rsvp: false } });
  expect((await reply(off.slug, coming)).status).toBe(403);
  const old = unique('meera-dev');
  await put(db.site(old), oldSite(off.uid, old, { invitationId: off.id, showRsvpSection: false }));
  expect((await reply(old, coming)).status).toBe(403);

  const down = await live();
  await api('POST', '/v1/undeploy', { user: down.uid, body: { slug: down.slug } });
  expect((await reply(down.slug, coming)).status).toBe(410);

  const deleted = await live();
  await db.commit([{ delete: db.invitation(deleted.uid, deleted.id) }]);
  expect((await reply(deleted.slug, coming)).status).toBe(410);
  expect(await stored(deleted)).toHaveLength(0);

  await edit(off, { modules: {} });
  await publish(off, {});
  expect((await reply(off.slug, coming)).status).toBe(201);
});

it('does not open as a page', async () => {
  const response = await visit('asha-rohan', '/rsvp');
  expect(response.status).toBe(404);
});
