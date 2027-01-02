// Attacks on a couple's page and on the hosts around it: script through what people type, through the page cache,
// through pictures, and through addresses that try to reach another host's files.
import { describe, expect, it, vi } from 'vitest';
import { api, db, details, env, http, HttpResponse, idToken, invitation, network, publish, put, send, unique, visit, WEBSITE } from './helpers.js';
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

describe('the largest invitation the security rules let an app save', () => {
  const long = (size) => 'शुभ विवाह के पावन अवसर पर आप सपरिवार सादर आमंत्रित हैं '.repeat(20).slice(0, size).trim().padEnd(size, 'क');
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it('goes live as it is and opens, with nothing cut off on the way', async () => {
    const uid = unique('user');
    const photos = [];
    for (let i = 0; i < 6; i += 1) photos.push((await api('POST', '/v1/photos', { user: uid, body: png })).body.id);
    const event = { title: long(80), date: '2027-12-17', time: '11:00', venue: long(120), dress: long(60), query: long(200) };
    const full = details({
      occasion: 'savethedate', name1: long(60), name2: long(60), hostSide: 'second', age: 120, headline: long(80), family1: long(120), family2: long(120),
      blessing: long(220), welcome: long(500), story: long(800), venueName: long(140), venueQuery: long(250), dressCode: long(300), nearby: long(300),
      film: `https://example.com/${'a'.repeat(280)}`, hashtag: `#${'क'.repeat(39)}`, contactName: long(60), contactPhone: '+91 98765 43210', photos, cover: photos[0],
      language: 'hi', reveal: 'jharokha', events: Array.from({ length: 12 }, () => event),
    });
    const inv = await invitation(full, { uid });
    const done = await publish(inv);
    expect([done.status, done.body.error?.fields]).toEqual([200, undefined]);

    const stored = (await db.get(db.site(inv.slug))).data.details;
    for (const key of ['name1', 'name2', 'headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'venueName', 'venueQuery', 'dressCode', 'nearby', 'film', 'hashtag', 'contactName', 'age', 'photos', 'cover']) expect(stored[key], key).toEqual(full[key]);
    expect(stored.events).toHaveLength(12);
    expect(stored.events[11]).toMatchObject(event);

    const response = await visit(inv.slug);
    expect(response.status).toBe(200);
    await expectNoForeignMarkup(response);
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

describe('what the admin panel may save', () => {
  const palette = { ink: '#111111', accent: '#222222', surface: '#FFFFFF', wash: '#333333', deep: '#000000', onDeep: '#FFFFFF' };

  it('opens for guests also when a design has no picture at all', async () => {
    const id = unique('bare').replace('-', '_');
    // The rules allow a layout of its own without layers, and so does the engine.
    await put(db.template(id), { name: 'Bare', subtitle: 'Nothing but words', tier: 'free', kind: 'custom', status: 'live', occasions: ['wedding'], palette, layout: { html: '<p>{{names}}</p>', css: 'p{}' }, art: { layers: [] } });
    const inv = await invitation({ templateId: id });
    expect((await publish(inv)).status).toBe(200);
    const response = await visit(inv.slug);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Asha');
    // A link preview never points at a picture that does not exist.
    expect(html).not.toMatch(/og:image[^>]*posters\/\.webp/);
    expect(html).not.toContain('undefined');
  });

  it('publishes a celebration that was added there, and one that nobody knows any more', async () => {
    const id = unique('kitty').replace('-', '_');
    await put(db.category(id), {
      id, group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'party-popper', hosts: ['single'], order: 500, status: 'live', createdBy: 'admin-uid',
      form: { required: ['name1', 'date'], optional: ['venueName', 'welcome'] }, copy: { en: {}, hi: {} }, sections: [], eventSuggestions: [], sample: {},
    });
    const party = { occasion: id, hosts: 'single', name1: 'Asha', name2: '' };
    const added = await invitation(party);
    expect((await publish(added)).status).toBe(200);
    expect((await visit(added.slug)).status).toBe(200);
    expect((await db.get(db.site(added.slug))).data.details.occasion).toBe(id);
    // Whatever is kept with the page says nothing about who made the category.
    expect(JSON.stringify((await db.get(db.site(added.slug))).data)).not.toContain('admin-uid');

    // Deleted in the panel since: the invitation keeps its id and goes live as a general one.
    const gone = await invitation({ ...party, occasion: unique('deleted').replace('-', '_') });
    expect((await publish(gone)).status).toBe(200);
    expect((await visit(gone.slug)).status).toBe(200);

    // What the rules would never let in never reaches a page as it was sent.
    for (const occasion of ['kitty party', '<xss-p>', 7]) {
      const odd = await invitation({ ...party, occasion });
      const answer = await publish(odd);
      if (answer.status === 200) expect((await db.get(db.site(odd.slug))).data.details.occasion, String(occasion)).toMatch(/^[A-Za-z][A-Za-z0-9_]{0,39}$/);
      else expect(answer.status, String(occasion)).toBe(422);
    }
  });
});

describe('requests nobody should send', () => {
  // 429 is one of ours too: the visitor or the account was slowed down.
  const CALM = [200, 204, 308, 400, 401, 403, 404, 405, 410, 413, 415, 422, 429];
  const bodies = ['null', '[]', '"x"', '{', '{"intentId":{}}', '{"intentId":"__x__"}', '{"intentId":"a/b"}', '{"slug":"__slug__"}', '{"live":"yes"}', '{"orderId":"x","paymentId":"y","signature":5}',
    '{"guestName":{},"attending":"yes","guestCount":1e99,"replyId":5}', `{"guestName":"${'x'.repeat(5000)}"}`, '\uFFFE', ''];

  it('get a calm answer from the API, signed in or not', async () => {
    const uid = unique('user');
    network.use(http.get('https://www.gstatic.com/admob/reward/verifier-keys.json', () => HttpResponse.json({ keys: [] })));
    const paths = ['/v1/slug/%E0%A4%A', `/v1/slug/${'a'.repeat(3000)}`, '/v1/slug/__name__', '/v1/slug/..%2f..', '/v1/slug/a%00b', '/v1/slug/abc?invitationId=__x__', '/v1/me/pages/%2e%2e/rsvps', '/v1/me/pages/a%2Fb/rsvps?after=%2F',
      '/v1/me/pages/__x__/live', '/v1/photos/__name__', '/v1/photos/', '/v1/photos/a/b', '/v1/assets/%2e', '/v1/ads/ssv', '/v1/ads/ssv?signature=&key_id=', '/v1/ads/ssv?a=%&signature=abc&key_id=1', `/v1/ads/ssv?a=b&signature=abc&key_id=${'9'.repeat(20)}`,
      '/v1/razorpay/webhook', '/v1/deploy', '/v1/deploy/intent', '/v1/undeploy', '/v1/orders', '/v1/payments/verify', '/v1/me/account', '/v1/', '/v1', '/v1/%ff', '/v1//health', '/v1/health/'];
    for (const path of paths) {
      for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
        const sendsBody = !['GET', 'HEAD'].includes(method);
        for (const body of sendsBody ? [bodies[0], bodies[5], bodies[10]] : [undefined]) {
          for (const user of [undefined, uid]) {
            const headers = { ...WEBSITE.headers, ...(user && { authorization: `Bearer ${await idToken(user)}` }) };
            const answer = await send(`https://ovidsi.com${path}`, { method, body, headers });
            expect(CALM, `${method} ${path} ${body}`).toContain(answer.status);
          }
        }
      }
    }
  });

  it('get a calm answer on a couple\'s address and on names that are nobody\'s', async () => {
    const inv = await invitation();
    await publish(inv);
    for (const path of ['/rsvp', '/rsvp/', '/%', '/..', '//', '/%2e%2e/%2e%2e/', '/v1/photos/', '/v1/photos/a/b', '/v1/photos/%00', '/robots.txt/x', `/${'a'.repeat(4000)}`]) {
      for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE']) {
        for (const body of ['GET', 'HEAD'].includes(method) ? [undefined] : bodies) {
          const answer = await visit(inv.slug, path, { method, body });
          expect(CALM, `${method} ${path} ${body}`).toContain(answer.status);
        }
      }
    }
    for (const host of ['a.b.ovidsi.com', 'ovidsi.com.', 'WWW.OVIDSI.COM', 'xn--80ak6aa92e.ovidsi.com', '__name__.ovidsi.com', `${'a'.repeat(60)}.ovidsi.com`, 'ovidsi.com.evil.example', 'evilovidsi.com', '-a-.ovidsi.com']) {
      for (const path of ['/', '/rsvp', '/v1/health', '/admin/']) expect(CALM, host + path).toContain((await send(`https://${host}${path}`)).status);
    }
  });
});
