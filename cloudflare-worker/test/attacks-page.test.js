// Attacks on a couple's page and on the hosts around it: script through what people type, through the page cache,
// through pictures, and through addresses that try to reach another host's files.
import { describe, expect, it, vi } from 'vitest';
import { api, db, details, env, invitation, publish, put, send, unique, visit } from './helpers.js';
import { recall } from '../src/page-cache.js';

const nonceOf = (response) => /script-src 'nonce-([^']+)'/.exec(response.headers.get('content-security-policy'))[1];
const copyOf = (slug) => vi.waitFor(async () => {
  const copy = await recall(slug, env);
  expect(copy?.state).toBe('live');
  return copy;
}, { timeout: 3000 });

/** Every element of an answer as a browser would read it: [{ tag, attributes: { name: value } }]. */
async function elementsOf(response) {
  const found = [];
  await new HTMLRewriter().on('*', { element(node) { found.push({ tag: node.tagName, attributes: Object.fromEntries(node.attributes) }); } }).transform(response).arrayBuffer();
  return found;
}

/** What must hold for a page, whatever its hosts typed. */
async function expectNoForeignMarkup(response) {
  const nonce = nonceOf(response);
  const elements = await elementsOf(response);
  expect(elements.length).toBeGreaterThan(20);
  expect(elements.filter(({ tag }) => tag.startsWith('xss')).map(({ tag }) => tag)).toEqual([]);
  for (const { tag, attributes } of elements) {
    if (tag === 'script' || tag === 'style') expect(attributes.nonce, tag).toBe(nonce);
    expect(Object.keys(attributes).filter((name) => name.startsWith('on')), tag).toEqual([]);
    for (const name of ['href', 'src', 'action', 'formaction', 'xlink:href', 'srcdoc']) expect(attributes[name] ?? '', `${tag} ${name}`).not.toMatch(/^\s*(javascript|vbscript|data:text\/html)/i);
    expect(['base', 'iframe', 'object', 'embed', 'xss-p']).not.toContain(tag);
    if (tag === 'meta') expect(attributes['http-equiv'] ?? '').not.toMatch(/refresh/i);
  }
}

// Leaves an attribute, a text, a script, a style, a title, a textarea and a comment.
const BREAK = '"\'></script></style></title></textarea>--><xss-p a=1>';
const SHORT = '"\'></script><xss-p>';

describe('what the hosts type', () => {
  const hostile = (language) => details({
    language,
    name1: SHORT, name2: `<xss-p>${SHORT}`, headline: BREAK, family1: BREAK, family2: BREAK, blessing: BREAK, welcome: `<!--<script>${BREAK}`, story: BREAK,
    venueName: BREAK, venueQuery: BREAK, dressCode: BREAK, nearby: `${BREAK}, <xss-p>, javascript:alert(1)`, hashtag: SHORT, contactName: SHORT, contactPhone: '+91 98765 43210',
    film: 'https://youtu.be/abc',
    extra: { returnGift: BREAK, theme: `javascript:alert(1)${SHORT}` },
    events: [{ title: BREAK, date: '2027-12-17', time: '10:30', venue: BREAK, dress: SHORT, query: BREAK }],
  });

  it.each(['en', 'hi'])('never becomes markup or script on the page (%s)', async (language) => {
    const inv = await invitation(hostile(language));
    expect((await publish(inv)).status).toBe(200);
    const response = await visit(inv.slug);
    expect(response.status).toBe(200);
    await expectNoForeignMarkup(response);
  });

  it('cannot smuggle script through a link, a phone number or a photo', async () => {
    const links = ['https://youtu.be/a"onmouseover="alert(1)', 'https://x.example/\'><xss-p>', 'https://x.example/</script><xss-p>', 'javascript:alert(1)//https://youtu.be/a', 'https://youtu.be/a\u0000<xss-p>'];
    for (const film of links) {
      const inv = await invitation(details({ film, contactPhone: '+91 98765 43210"><xss-p>' }));
      const done = await publish(inv);
      // Refusing is as good as cleaning; showing it as typed is not.
      if (done.status !== 200) {
        expect([done.status, done.body.error.code], film).toEqual([422, 'invalid_details']);
        continue;
      }
      await expectNoForeignMarkup(await visit(inv.slug));
    }
    const photo = await invitation(details({ photos: ['"><xss-p>'], cover: 'x" onerror="alert(1)' }));
    expect((await publish(photo)).status).toBe(422);
  });

  it('cannot stop its own page with dates that do not exist', async () => {
    const odd = [
      { date: '2027-02-31' }, { date: '1000-01-01' }, { date: '2999-12-31', time: '23:59' },
      { events: [{ title: 'Haldi', date: '2027-02-30', time: '', venue: '', dress: '', query: '' }] },
      { age: 120, hosts: 'single', hostSide: 'second', name2: '' },
    ];
    for (const over of odd) {
      const inv = await invitation(details(over));
      const done = await publish(inv);
      expect([200, 422], JSON.stringify(over)).toContain(done.status);
      if (done.status === 200) expect((await visit(inv.slug)).status, JSON.stringify(over)).toBe(200);
    }
  });
});

describe('the page cache', () => {
  it('marks where the nonce goes with a word nobody can know beforehand', async () => {
    const [one, two] = [await invitation(), await invitation()];
    await publish(one);
    await publish(two);
    const slots = [];
    for (const { slug } of [one, two]) {
      const response = await visit(slug);
      const html = await response.text();
      const { body } = await copyOf(slug);
      const marks = new Set(body.match(/ nonce="[^"]+"/g));
      expect(marks.size).toBe(1);
      slots.push(...marks);
      // The kept copy never holds a nonce that was sent out, and the answer never holds the mark.
      expect(body).not.toContain(nonceOf(response));
      expect(html).not.toContain([...marks][0]);
    }
    expect(slots[0]).not.toBe(slots[1]);
    expect(slots.join()).not.toContain('nonce_goes_here');
  });

  it('answers for the address that was asked, whatever else the request claims', async () => {
    const [mine, theirs] = [await invitation({ name1: 'Kavya' }), await invitation({ name1: 'Zoya' })];
    await publish(mine);
    await publish(theirs);
    const headers = { 'x-forwarded-host': `${theirs.slug}.ovidsi.com`, 'x-original-url': `/s/${theirs.slug}/`, 'x-rewrite-url': `/s/${theirs.slug}/` };
    for (const path of ['/', `/?slug=${theirs.slug}`, '/#open']) {
      const html = await (await visit(mine.slug, path, { headers })).text();
      expect(html).toContain('Kavya');
      expect(html).not.toContain('Zoya');
    }
    // A path that works on the trial address means nothing on a couple's own address.
    expect((await visit(mine.slug, `/s/${theirs.slug}/`)).status).toBe(404);
  });
});

describe('hosts', () => {
  it('keeps the API, the website and the panel off a couple\'s address', async () => {
    const inv = await invitation();
    await publish(inv);
    for (const path of ['/v1/me/pages', '/v1/site-config', '/v1/health', '/v1/catalog', '/unlock', '/account', '/index.html', '/_site/index.html', '/_admin/index.html', '/admin/']) {
      const response = await visit(inv.slug, path, { headers: { authorization: 'Bearer x' } });
      expect(response.status, path).toBe(404);
      expect(await response.text(), path).toContain('This invitation is not here');
    }
  });

  it('never hands out the panel on the website, however the address is written', async () => {
    const paths = ['/_admin/index.html', '/_admin/', '/..%2f_admin/index.html', '/%2e%2e/_admin/index.html', '/.%2e/_admin/index.html', '/\\..\\_admin\\index.html', '//_admin/index.html', '/_site/../_admin/index.html', '/%5fadmin/index.html', '/x/..%5c_admin/index.html'];
    for (const path of paths) {
      const response = await send(`https://ovidsi.com${path}`);
      const text = await response.text();
      expect(text, path).not.toContain('Admin panel');
      expect([404, 308], path).toContain(response.status);
    }
    const panel = await send('https://admin.ovidsi.com/');
    expect(await panel.text()).toContain('Admin panel');
    // And the other way round: the checkout page is never served where the panel's sign-in lives.
    for (const path of ['/unlock', '/_site/unlock.html', '/..%2f_site/unlock.html']) expect((await send(`https://admin.ovidsi.com${path}`)).status, path).toBe(404);
  });

  it('tells a shared cache that an answer depends on who asked', async () => {
    for (const origin of [undefined, 'https://evil.example', 'https://ovidsi.com']) {
      const answer = await api('GET', '/v1/site-config', { headers: origin ? { origin } : {} });
      expect(answer.headers.get('vary'), origin).toBe('Origin');
      expect(answer.headers.get('access-control-allow-origin'), origin).toBe(origin === 'https://ovidsi.com' ? origin : null);
    }
  });
});

describe('pictures', () => {
  const png = (tail) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode(tail)]);

  it('can hold a page inside and still never run as one, on any host', async () => {
    const uid = unique('user');
    const { body } = await api('POST', '/v1/photos', { user: uid, body: png('<html><script>alert(document.domain)</script>') });
    for (const host of ['https://ovidsi.com', 'https://www.ovidsi.com', 'https://admin.ovidsi.com', `https://${unique('page')}.ovidsi.com`]) {
      const response = await send(`${host}/v1/photos/${body.id}`);
      expect(response.status, host).toBe(200);
      expect(response.headers.get('content-type'), host).toBe('image/png');
      expect(response.headers.get('x-content-type-options'), host).toBe('nosniff');
      expect(response.headers.get('content-security-policy'), host).toContain('sandbox');
    }
  });

  it('answers a made-up id with not found, never with a fault', async () => {
    const uid = unique('user');
    for (const id of ['a%2Fb', '%2E%2E', '__name__', 'a%00b', `${'a'.repeat(200)}`, '%E0%A4%A']) {
      const removed = await api('DELETE', `/v1/photos/${id}`, { user: uid });
      expect([400, 404], id).toContain(removed.status);
      expect((await send(`https://ovidsi.com/v1/photos/${id}`)).status, id).toBeOneOf([400, 404]);
    }
  });

  it('shows art from the admin panel only when it is a picture, whatever its record says', async () => {
    const id = unique('asset');
    await put(db.templateAsset(id), { mime: 'image/png', bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), createdAt: new Date() });
    expect((await send(`https://ovidsi.com/v1/assets/${id}`)).status).toBe(404);
  });
});
