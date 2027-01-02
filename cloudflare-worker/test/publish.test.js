import { describe, expect, it } from 'vitest';
import { api, db, edit, invitation, oldSite, publish, put, read, recover, refuse, startPublish, unique, visit, watchFirestore } from './helpers.js';
import { create, patch } from '../src/google/firestore.js';
import { normalizeTemplate } from '../src/engine.js';

const site = (slug) => read(db.site(slug));
const HOUR = 3_600_000;

describe('a free page', () => {
  it('goes live after an ad, with our signature, and keeps the first answer when asked twice', async () => {
    const inv = await invitation({ slug: unique('first-page') });
    const intent = await startPublish(inv);
    expect(intent.body).toEqual({ intentId: expect.stringMatching(/^[\w-]{22}$/), needsAd: true, watermark: true, slug: inv.slug });

    const body = { intentId: intent.body.intentId };
    const waiting = await api('POST', '/v1/deploy', { user: inv.uid, body });
    expect([waiting.status, waiting.body]).toEqual([202, { status: 'waiting_for_reward' }]);
    expect(await site(inv.slug)).toBeNull();

    const live = { slug: inv.slug, url: `https://${inv.slug}.ovidsi.com`, watermark: true };
    const done = await api('POST', '/v1/deploy', { user: inv.uid, body: { ...body, adWatched: true } });
    expect([done.status, done.body]).toEqual([200, live]);
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body })).body).toEqual(live);

    const stored = await site(inv.slug);
    expect(stored).toMatchObject({ userId: inv.uid, slug: inv.slug, liveUrl: live.url, invitationId: inv.id, templateId: 'blush_peony', watermark: true, status: 'live', views: 0 });
    expect(stored.details).toMatchObject({ schema: 2, name1: 'Asha', date: '2027-12-18' });
    expect(stored.details).not.toHaveProperty('userId');
    expect(stored).not.toHaveProperty('template');
    const html = await (await visit(inv.slug)).text();
    expect(html).toContain('Asha');
    expect(html).toContain('ov-sign');
  });

  it('can be edited for 24 hours without another ad, also at a new address', async () => {
    const inv = await invitation();
    await publish(inv);
    await edit(inv, { name1: 'Ashwini' });
    const again = await startPublish(inv);
    expect(again.body.needsAd).toBe(false);
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: again.body.intentId } })).status).toBe(200);
    expect(await (await visit(inv.slug)).text()).toContain('Ashwini');

    const moved = unique('moved-page');
    await edit(inv, { slug: moved });
    expect((await publish(inv, {})).status).toBe(200);
    expect(await site(inv.slug)).toBeNull();
    expect((await visit(inv.slug)).status).toBe(404);
    expect((await visit(moved)).status).toBe(200);
    // The old address is free for anyone again.
    expect((await publish(await invitation({ slug: inv.slug }))).status).toBe(200);

    await db.commit([patch(db.site(moved), { rewardedAt: new Date(Date.now() - 25 * HOUR) })]);
    expect((await startPublish(inv)).body.needsAd).toBe(true);
  });

  it('asks one question of the database while the ad is being confirmed', async () => {
    const inv = await invitation();
    const { body: { intentId } } = await startPublish(inv);
    const calls = watchFirestore();
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId } })).status).toBe(202);
    expect(calls.map(({ verb, size }) => [verb, size])).toEqual([['batchGet', 1]]);
  });

  it('says so when the daily limit is the reason, and puts nothing live', async () => {
    const inv = await invitation();
    const { body: { intentId } } = await startPublish(inv);
    refuse();
    for (const answer of [await startPublish(inv), await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId, adWatched: true } })]) {
      expect([answer.status, answer.body.error.code]).toEqual([503, 'daily_limit']);
      expect(answer.body.error.message).toMatch(/full for today.*did not go through.*after 2 pm, India time/);
      expect(Number(answer.headers.get('retry-after'))).toBeGreaterThan(0);
    }
    recover();
    expect(await site(inv.slug)).toBeNull();
    // The ad still counts once the limit is gone.
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId, adWatched: true } })).status).toBe(200);
  });

  it('works three times a day without an ad when none can be shown', async () => {
    const inv = await invitation();
    for (let i = 0; i < 3; i += 1) expect((await publish(inv, { adUnavailable: true })).status).toBe(200);
    const fourth = await publish(inv, { adUnavailable: true });
    expect([fourth.status, fourth.body.error.code]).toEqual([429, 'ad_limit']);
    expect((await publish(inv)).status).toBe(200);
  });

  it('does not let four phones share the three', async () => {
    const inv = await invitation();
    const intents = await Promise.all(Array.from({ length: 6 }, () => startPublish(inv)));
    const results = await Promise.all(intents.map(({ body }) => api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: body.intentId, adUnavailable: true } })));
    expect(results.filter((r) => r.status === 200).length).toBeLessThanOrEqual(3);
    expect((await db.query({ from: 'counters', where: { userId: inv.uid } }))[0].data.count).toBeLessThanOrEqual(3);
  });
});

describe('who may publish what', () => {
  it('asks for Pro with a Pro template, and believes only what the server wrote', async () => {
    const inv = await invitation({ templateId: 'udaipur_lakeside_resort' });
    const refused = await startPublish(inv);
    expect([refused.status, refused.body.error.code]).toEqual([403, 'pro_required']);
    expect(refused.body.error.message).not.toMatch(/pay|buy|price|rupee|website/i);

    await edit(inv, { paid: true, paidSource: 'razorpay' });
    expect((await startPublish(inv)).body).toMatchObject({ needsAd: false, watermark: false });
    expect((await publish(inv, {})).body.watermark).toBe(false);
    expect(await (await visit(inv.slug)).text()).not.toContain('class="ov-sign"');
  });

  it('knows a Pro account and a single unlocked template, also by its old name', async () => {
    const account = await invitation({ templateId: 'udaipur_lakeside_resort' });
    await put(db.user(account.uid), { proActive: true, unlockedTemplateIds: [] });
    expect((await startPublish(account)).body).toMatchObject({ needsAd: false, watermark: false });

    const single = await invitation({ templateId: 'udaipur_lakeside_resort' });
    await put(db.user(single.uid), { proActive: false, unlockedTemplateIds: ['destination_sunset_pro'] });
    expect((await startPublish(single)).status).toBe(200);
    const other = unique('other').replace('-', '_');
    await put(db.template(other), { id: other, name: 'Other', tier: 'pro', status: 'live' });
    await edit(single, { templateId: other });
    expect((await startPublish(single)).status).toBe(403);
  });

  it('notices when Pro ends between the two steps', async () => {
    const inv = await invitation({ templateId: 'udaipur_lakeside_resort', paid: true });
    const { body } = await startPublish(inv);
    await edit(inv, { paid: false });
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: body.intentId, adWatched: true } })).status).toBe(403);
    expect(await site(inv.slug)).toBeNull();
  });

  it('never touches another person\'s invitation, intent, page or photo', async () => {
    const mine = await invitation();
    const theirs = await invitation();
    expect((await api('POST', '/v1/deploy/intent', { user: mine.uid, body: { invitationId: theirs.id } })).body.error.code).toBe('invitation_not_found');
    const intent = await startPublish(theirs);
    expect((await api('POST', '/v1/deploy', { user: mine.uid, body: { intentId: intent.body.intentId, adWatched: true } })).body.error.code).toBe('intent_not_found');
    await publish(theirs);
    expect((await api('POST', '/v1/undeploy', { user: mine.uid, body: { slug: theirs.slug } })).status).toBe(404);
    await put(db.photo(`photo-${theirs.id}`), { userId: theirs.uid, mime: 'image/png', bytes: new Uint8Array([1]), createdAt: new Date() });
    await edit(mine, { photos: [`photo-${theirs.id}`] });
    expect((await startPublish(mine)).body.error.fields).toHaveProperty('photos');
    await edit(mine, { photos: [], cover: `photo-${theirs.id}` });
    expect((await startPublish(mine)).body.error.fields).toHaveProperty('photos');
  });

  it('refuses an intent that is unknown or too old', async () => {
    const inv = await invitation();
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: 'nothing-like-it' } })).status).toBe(404);
    const id = unique('intent');
    await put(db.intent(id), { userId: inv.uid, invitationId: inv.id, needsAd: true, rewarded: true, transactionId: 't', createdAt: new Date(), expiresAt: new Date(Date.now() - 1000) });
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: id } })).body.error.code).toBe('intent_expired');
    // Also one that was used: it may be cleaned up at any moment now, so it must not answer differently until then.
    await db.commit([patch(db.intent(id), { usedAt: new Date(), slug: inv.slug, watermark: true })]);
    expect((await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: id } })).body.error.code).toBe('intent_expired');
  });

  it('allows 25 live pages and 60 addresses for an account', async () => {
    const inv = await invitation();
    const pages = (from, to, status) => db.commit(Array.from({ length: to - from }, (_, i) => create(db.site(`${inv.slug}-${from + i}`), { userId: inv.uid, invitationId: `other-${from + i}`, status })));
    await pages(0, 25, 'live');
    expect((await startPublish(inv)).body.error.code).toBe('too_many_pages');
    await api('POST', '/v1/undeploy', { user: inv.uid, body: { slug: `${inv.slug}-0` } });
    expect((await startPublish(inv)).status).toBe(200);
    await pages(25, 60, 'down');
    expect((await startPublish(inv)).body.error.code).toBe('too_many_pages');
  });
});

describe('every field is checked on the server', () => {
  const problem = async (over) => {
    const { status, body } = await startPublish(await invitation(over));
    expect(status, JSON.stringify(over)).toBe(422);
    return body.error;
  };

  it('names the field that is wrong', async () => {
    const cases = [
      [{ name1: '' }, 'name1'], [{ name1: 'x'.repeat(61) }, 'name1'], [{ name1: 7 }, 'name1'], [{ name2: 'x'.repeat(61) }, 'name2'],
      [{ date: '' }, 'date'], [{ date: '2027-13-01' }, 'date'], [{ time: '25:00' }, 'time'], [{ tz: 'Nowhere/Else' }, 'tz'],
      [{ occasion: 'funeral' }, 'occasion'], [{ hosts: 'trio' }, 'hosts'], [{ hostSide: 'bride' }, 'hostSide'], [{ language: 'fr' }, 'language'], [{ reveal: 'explosion' }, 'reveal'],
      [{ age: 121 }, 'age'], [{ age: '5' }, 'age'], [{ welcome: 'x'.repeat(501) }, 'welcome'], [{ story: 'x'.repeat(801) }, 'story'],
      [{ film: 'http://film.example/1' }, 'film'], [{ film: 'javascript:alert(1)' }, 'film'], [{ contactPhone: 'call me' }, 'contactPhone'],
      [{ modules: { rsvp: 'yes' } }, 'modules'], [{ modules: { payments: true } }, 'modules'],
      [{ photos: Array.from({ length: 7 }, (_, i) => `p${i}`) }, 'photos'], [{ photos: ['../../x'] }, 'photos'], [{ photos: 'p1' }, 'photos'], [{ cover: 'a b' }, 'cover'],
      [{ events: Array.from({ length: 13 }, () => ({ title: 'Haldi' })) }, 'events'], [{ events: [{ title: '' }] }, 'events.0.title'],
      [{ events: [{ title: 'Haldi', venue: 'x'.repeat(121) }] }, 'events.0.venue'], [{ events: [{ title: 'Haldi', time: 'noon' }] }, 'events.0.time'],
      [{ schema: 3 }, 'schema'],
    ];
    for (const [over, field] of cases) {
      const error = await problem(over);
      expect(error.code).toBe('invalid_details');
      expect(Object.keys(error.fields), JSON.stringify(over)).toContain(field);
      expect(error.message).not.toMatch(/[!—]/);
    }
  });

  it('checks the address and the template too', async () => {
    for (const slug of ['', 'ab', 'Ünïcode', '-abc', 'a b c', 'x'.repeat(49), 'xn--abc-def', 'admin', 'paytm-refund']) expect((await problem({ slug })).code, slug).toBe('invalid_slug');
    expect((await problem({ templateId: 'no_such_template' })).code).toBe('template_not_found');
    expect((await problem({ templateId: '../users' })).code).toBe('template_not_found');
  });

  it('accepts an invitation written by the old app', async () => {
    const old = oldSite('x', 'x');
    const inv = await invitation();
    const id = unique('old');
    await put(db.invitation(inv.uid, id), { ...old, userId: inv.uid, slug: unique('old-app'), templateTier: 'free', paid: false, createdAt: new Date(), updatedAt: new Date() });
    const done = await publish({ uid: inv.uid, id });
    expect(done.status).toBe(200);
    expect((await site(done.body.slug)).details).toMatchObject({ schema: 2, name1: 'Meera', name2: 'Dev' });
  });
});

describe('addresses', () => {
  it('gives an address to one of many who want it at the same moment', async () => {
    const slug = unique('race');
    const people = await Promise.all(Array.from({ length: 6 }, () => invitation({ slug })));
    const intents = await Promise.all(people.map(startPublish));
    const results = await Promise.all(people.map(({ uid }, i) => api('POST', '/v1/deploy', { user: uid, body: { intentId: intents[i].body.intentId, adWatched: true } })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409 && r.body.error.code === 'slug_taken')).toHaveLength(5);
    const winner = people[results.findIndex((r) => r.status === 200)];
    expect((await site(slug)).userId).toBe(winner.uid);
    // Nobody lost their ad: an intent that did not publish is still unused, and works at another address.
    const loser = results.findIndex((r) => r.status === 409);
    await edit(people[loser], { slug: unique('second-try') });
    expect((await api('POST', '/v1/deploy', { user: people[loser].uid, body: { intentId: intents[loser].body.intentId, adWatched: true } })).status).toBe(200);
  });

  it('publishes once when the same request arrives five times', async () => {
    const inv = await invitation();
    const { body } = await startPublish(inv);
    const results = await Promise.all(Array.from({ length: 5 }, () => api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: body.intentId, adWatched: true } })));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
  });

  it('keeps a live page of the same person from being written over by mistake', async () => {
    const first = await invitation();
    await publish(first);
    const second = await invitation({ slug: first.slug }, { uid: first.uid });
    expect((await startPublish(second)).body.error.code).toBe('slug_taken');
    await api('POST', '/v1/undeploy', { user: first.uid, body: { slug: first.slug } });
    expect((await publish(second)).status).toBe(200);
  });

  it('tells whether an address is free, and offers others', async () => {
    const inv = await invitation();
    await publish(inv);
    const ask = async (slug, user = 'visitor', query = '') => (await api('GET', `/v1/slug/${slug}${query}`, { user })).body;
    const free = unique('nobody-here');
    expect(await ask(free)).toEqual({ slug: free, available: true, mine: false, suggestions: [] });
    expect(await ask(free.toUpperCase())).toMatchObject({ slug: free, available: true });

    const taken = await ask(inv.slug);
    expect(taken).toMatchObject({ available: false, mine: false, reason: 'taken' });
    expect(taken.suggestions).toHaveLength(3);
    for (const slug of taken.suggestions) expect(await ask(slug)).toMatchObject({ available: true });

    const calls = watchFirestore();
    await ask(inv.slug);
    // The address itself, then the three offers that are all free.
    expect(calls.map(({ size }) => size)).toEqual([2, 6]);
    for (const slug of taken.suggestions.slice(0, 2)) await put(db.tombstone(slug), { createdAt: new Date() });
    expect((await ask(inv.slug)).suggestions).toHaveLength(3);

    expect(await ask(inv.slug, inv.uid)).toMatchObject({ available: true, mine: true });
    expect(await ask(inv.slug, inv.uid, `?invitationId=${inv.id}`)).toMatchObject({ available: true, mine: true });
    expect(await ask(inv.slug, inv.uid, '?invitationId=another')).toMatchObject({ available: false, mine: true, reason: 'yours' });
    for (const word of ['admin', 'www', 'api', 'paytm-help', 'my-bank']) expect(await ask(word)).toMatchObject({ available: false, reason: 'reserved' });
    for (const word of ['ab', 'a--b-', 'xn--abc']) expect(await ask(word)).toMatchObject({ available: false, reason: 'invalid' });
    expect((await ask('Asha%20%26%20Rohan')).suggestions[0]).toMatch(/^asha-rohan/);
  });
});

describe('taking a page down', () => {
  it('hides it at once, keeps the address, and brings it back', async () => {
    const inv = await invitation();
    await publish(inv);
    expect((await visit(inv.slug)).status).toBe(200);
    expect((await api('POST', '/v1/undeploy', { user: inv.uid, body: { slug: inv.slug } })).body).toEqual({ slug: inv.slug, status: 'down' });
    const gone = await visit(inv.slug);
    expect(gone.status).toBe(410);
    const text = await gone.text();
    expect(text).toContain('taken down');
    expect(text).not.toContain('Asha');
    expect((await publish(await invitation({ slug: inv.slug }))).body.error.code).toBe('slug_taken');
    expect((await publish(inv, {})).status).toBe(200);
    expect((await visit(inv.slug)).status).toBe(200);
  });
});

describe('templates from the admin panel', () => {
  it('are stored with the page, so a later change or removal does not reach it', async () => {
    const id = `custom_${crypto.randomUUID().slice(0, 8)}`;
    const spec = { id, name: 'Ours', tier: 'free', occasions: ['wedding'], createdBy: 'admin-uid', createdAt: new Date(), art: { layers: [{ src: 'db:asset1', depth: 0.2, anim: 'none' }] } };
    await put(db.template(id), { ...spec, status: 'draft' });
    const inv = await invitation({ templateId: id });
    expect((await startPublish(inv)).body.error.code).toBe('template_not_found');
    await db.commit([patch(db.template(id), { status: 'live' })]);
    expect((await publish(inv)).status).toBe(200);
    const stored = await site(inv.slug);
    expect(stored.template).toEqual(normalizeTemplate({ ...spec, id }));
    expect(JSON.stringify(stored.template)).not.toContain('admin-uid');

    await db.commit([{ delete: db.template(id) }]);
    expect((await publish(inv, {})).status).toBe(200);
    expect((await visit(inv.slug)).status).toBe(200);
    expect((await startPublish(await invitation({ templateId: id }))).body.error.code).toBe('template_not_found');
  });
});


describe('a layout made in the admin panel', () => {
  const custom = (html, css) => ({
    name: 'Ours', tier: 'free', kind: 'custom', status: 'live', layout: { html, css },
    palette: { ink: '#111111', accent: '#222222', surface: '#FFFFFF', wash: '#333333', deep: '#000000', onDeep: '#FFFFFF' },
    art: { layers: [{ src: 'blush_peony/back.webp', depth: 0, anim: 'none' }] },
  });

  it('goes live while it is small enough to be drawn inside the free 10 ms, and is refused kindly beyond that', async () => {
    const { LAYOUT } = await import('../src/limits.js');
    expect(LAYOUT.bytes).toBe(30 * 1024);
    const [fits, heavy] = [unique('fits'), unique('heavy')];
    const html = '<p>{{names}}</p>';
    await put(db.template(fits), custom(html, 'p{}'.padEnd(LAYOUT.bytes - html.length, ' ')));
    // One letter of Hindi is three bytes, and bytes are what is read.
    await put(db.template(heavy), custom(html, 'p{}'.padEnd(LAYOUT.bytes - html.length - 2, ' ') + 'अ'));

    expect((await publish(await invitation({ templateId: fits }))).status).toBe(200);
    const answer = await startPublish(await invitation({ templateId: heavy }));
    expect([answer.status, answer.body.error.code]).toEqual([422, 'template_too_large']);
    expect(answer.body.error.message).toBe('This design is too large to open quickly for your guests. Please choose another.');
  });
});
