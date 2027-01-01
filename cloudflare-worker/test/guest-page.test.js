import { describe, expect, it, vi } from 'vitest';
import { api, db, edit, env, http, HttpResponse, invitation, network, oldSite, publish, put, read, send, unique, visit } from './helpers.js';

const nonceOf = (response) => /script-src 'nonce-([^']+)'/.exec(response.headers.get('content-security-policy'))[1];
const firestoreDown = () => network.use(http.all(`${env.FIRESTORE_EMULATOR}/*`, () => HttpResponse.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 })));

describe('a couple\'s page', () => {
  it('shows each couple their own page, from the cache as well', async () => {
    const [one, two] = [await invitation({ name1: 'Kavya' }), await invitation({ name1: 'Zoya' })];
    await publish(one);
    await publish(two);
    for (let round = 0; round < 3; round += 1) {
      const [first, second] = await Promise.all([visit(one.slug, `/?utm_source=${round}`), visit(two.slug)]);
      const [a, b] = [await first.text(), await second.text()];
      expect(a).toContain('Kavya');
      expect(a).not.toContain('Zoya');
      expect(b).toContain('Zoya');
      expect(b).not.toContain('Kavya');
    }
    // From here on only the cache can answer, and it still keeps them apart.
    firestoreDown();
    expect(await (await visit(one.slug)).text()).toContain('Kavya');
    expect(await (await visit(two.slug)).text()).toContain('Zoya');
    expect((await visit(unique('not-cached'))).status).toBe(503);
  });

  it('does not use a cached page that belongs to someone else', async () => {
    const mine = await invitation({ name1: 'Kavya' });
    await publish(mine);
    await caches.default.put(`https://pages.ovidsi.com/${mine.slug}`, new Response('Zoya', { headers: { 'cache-control': 'max-age=60', 'x-page': 'zoya-kabir' } }));
    expect(await (await visit(mine.slug)).text()).toContain('Kavya');
  });

  it('has a fresh nonce every time and a strict policy', async () => {
    const inv = await invitation({ welcome: 'nonce_goes_here_on_every_answer" <script>alert(1)</script>' });
    await publish(inv);
    const [first, second] = [await visit(inv.slug), await visit(inv.slug)];
    expect(nonceOf(first)).not.toBe(nonceOf(second));
    const html = await second.text();
    expect(html).toContain(` nonce="${nonceOf(second)}"`);
    expect(html.match(/<script/g)).toHaveLength(html.match(/<script nonce="/g).length);
    expect(html).not.toContain(' nonce="nonce_goes_here_on_every_answer"');
    const policy = second.headers.get('content-security-policy');
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain('unsafe');
    expect(second.headers.get('cache-control')).toBe('private, no-cache');
    expect(second.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('gives away no keys, database names or template source', async () => {
    const inv = await invitation();
    await publish(inv);
    const html = await (await visit(inv.slug)).text();
    for (const secret of ['firestore', 'AIza', env.FIREBASE_PROJECT_ID, env.FIRESTORE_DATABASE_ID, inv.uid, inv.id, 'googleapis']) expect(html, secret).not.toContain(secret);
  });

  it('previews with the cover photo, else the poster, by full address', async () => {
    const inv = await invitation();
    await publish(inv);
    const image = async () => /og:image" content="([^"]+)"/.exec(await (await visit(inv.slug)).text())[1];
    expect(await image()).toBe(`https://${inv.slug}.ovidsi.com/_a/posters/blush_peony.webp`);
    await put(db.photo(`cover-${inv.id}`), { userId: inv.uid, mime: 'image/png', bytes: new Uint8Array([1]), createdAt: new Date() });
    await edit(inv, { cover: `cover-${inv.id}`, photos: [`cover-${inv.id}`] });
    await publish(inv, {});
    expect(await image()).toBe(`https://${inv.slug}.ovidsi.com/v1/photos/cover-${inv.id}`);
  });

  it('works by path before DNS is set up, and the app is told that address', async () => {
    const inv = await invitation();
    const host = 'https://ovidsi-subdomain-host.someone.workers.dev';
    const intent = await api('POST', '/v1/deploy/intent', { user: inv.uid, body: { invitationId: inv.id }, host });
    const { body } = await api('POST', '/v1/deploy', { user: inv.uid, body: { intentId: intent.body.intentId, adWatched: true }, host });
    expect(body.url).toBe(`${host}/s/${inv.slug}/`);
    expect((await read(db.site(inv.slug))).liveUrl).toBe(`https://${inv.slug}.ovidsi.com`);
    expect(await (await send(body.url)).text()).toContain('Asha');
    const redirect = await send(`${host}/s/${inv.slug}`);
    expect([redirect.status, redirect.headers.get('location')]).toEqual([308, `/s/${inv.slug}/`]);
  });

  it('answers HEAD without a body', async () => {
    const inv = await invitation();
    await publish(inv);
    const response = await visit(inv.slug, '/', { method: 'HEAD' });
    expect([response.status, await response.text()]).toEqual([200, '']);
  });

  it('counts people, not link previews or reloads', async () => {
    const inv = await invitation();
    await publish(inv);
    const from = (ip, agent) => visit(inv.slug, '/', { headers: { 'cf-connecting-ip': ip, 'user-agent': agent } });
    const phone = 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile';
    await from('1.1.1.1', phone);
    await from('1.1.1.1', phone);
    await from('2.2.2.2', phone);
    await from('3.3.3.3', 'WhatsApp/2.25');
    await vi.waitFor(async () => expect((await read(db.site(inv.slug))).views).toBe(2), { timeout: 3000 });
    await edit(inv, { name1: 'Ashwini' });
    await publish(inv, {});
    expect((await read(db.site(inv.slug))).views).toBe(2);
  });
});

describe('pages of the old app', () => {
  it('keep their address, their template and their signature', async () => {
    const slug = unique('meera-dev');
    await put(db.site(slug), oldSite('old-owner', slug));
    const response = await visit(slug);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Meera');
    expect(html).toContain('ov-sign');
    expect(html).toContain('/_a/art/');
    expect(html).toContain('sacred_mandir_classic');
  });

  it('stay without a signature when they were paid, and work with a template nobody knows any more', async () => {
    const slug = unique('meera-dev');
    await put(db.site(slug), oldSite('old-owner', slug, { watermarkEnabled: false, templateId: 'aB3dEfGhIjKlMnOp' }));
    const html = await (await visit(slug)).text();
    expect(html).toContain('Meera');
    expect(html).not.toContain('class="ov-sign"');
  });

  it('can sit at a word that is reserved today', async () => {
    const slug = 'demo';
    if (!(await read(db.site(slug)))) await put(db.site(slug), oldSite('old-owner', slug));
    expect((await visit(slug)).status).toBe(200);
  });

  it('offer no reply form when there is no invitation to keep replies in', async () => {
    const slug = unique('meera-dev');
    await put(db.site(slug), oldSite('old-owner', slug, { invitationId: '' }));
    const response = await visit(slug);
    expect(await response.text()).not.toContain('id="ov-form"');
  });

  it('become new pages when their owner publishes again', async () => {
    const inv = await invitation();
    const slug = unique('meera-dev');
    await put(db.site(slug), oldSite(inv.uid, slug, { invitationId: inv.id, views: 7 }));
    await edit(inv, { slug });
    expect((await publish(inv)).status).toBe(200);
    const stored = await read(db.site(slug));
    expect(stored).not.toHaveProperty('brideName');
    expect(stored).toMatchObject({ status: 'live', views: 7, watermark: true });
  });
});

it('has its own look for a page that is not there, with nothing to buy and no links', async () => {
  const missing = await visit(unique('nobody'));
  expect(missing.status).toBe(404);
  const html = await missing.text();
  expect(html).toContain('This invitation is not here');
  expect(html).not.toMatch(/<a |href="http|price|buy|pro\b/i);
  expect((await send('https://evilovidsi.com/')).status).toBe(404);
  expect((await send('https://a.b.ovidsi.com/')).status).toBe(404);
});
