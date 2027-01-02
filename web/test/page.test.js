// The page in a real browser, behind the strict policy the Worker sends.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { AMBIENTS, CATALOG, renderPage, REVEALS, sampleDetails } from '../engine/index.js';
import { WEB } from '../tools/lib/bake.mjs';

const require = createRequire(import.meta.url);
const chromium = (() => { try { return require('playwright').chromium; } catch { return null; } })();
const NONCE = 'dGVzdG5vbmNlMTIzNDU2';
const CSP = `default-src 'none';script-src 'nonce-${NONCE}';style-src 'nonce-${NONCE}';img-src 'self' data:;font-src 'self';connect-src 'self';base-uri 'none';form-action 'none'`;
const template = CATALOG.find((t) => t.id === 'sacred_mandir_classic');
const details = { ...sampleDetails('wedding', template), photos: ['one', 'two', 'three'], story: 'Once.', contactPhone: '9876543210' };

let server;
let browser;
let origin;
let status = 200;
let policy = CSP;
let replies = [];
let query = {};

before(async () => {
  server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://x');
    if (pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policy });
      response.end(renderPage({ template, details, slug: 'a-b', assetBase: '/assets', nonce: NONCE, rsvpUrl: '/rsvp', photoUrl: (id) => `/assets/posters/${template.id}.webp?${id}`, ...query }));
    } else if (pathname === '/rsvp') {
      let body = '';
      for await (const chunk of request) body += chunk;
      replies.push(JSON.parse(body));
      response.writeHead(status).end('{}');
    } else {
      try { response.end(await readFile(join(WEB, pathname))); } catch { response.writeHead(404).end(); }
    }
  }).listen(0);
  await new Promise((done) => server.once('listening', done));
  origin = `http://localhost:${server.address().port}`;
  browser = await chromium?.launch();
});
after(async () => { await browser?.close(); server.close(); });

async function visit(options = {}, overrides = {}, before = () => {}) {
  query = overrides;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const page = await context.newPage();
  await page.addInitScript(before);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(origin);
  return { page, errors, close: () => context.close() };
}
const has = (page, selector, name) => page.locator(selector).evaluate((el, cls) => el.classList.contains(cls), name);
const skip = { skip: !chromium && 'playwright is not installed' };

test('open, scratch, photos, reply and replay work under the strict policy', skip, async () => {
  const { page, errors, close } = await visit();
  assert.equal(await page.evaluate(() => document.getElementById('ov-page').inert), true);
  await page.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  assert.equal(await page.evaluate(() => document.getElementById('ov-page').inert), false);

  const foil = page.locator('#ov-scratch');
  await foil.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const box = await foil.boundingBox();
  await page.mouse.move(box.x + 20, box.y + 30);
  await page.mouse.down();
  for (const [x, y] of [[340, 40], [20, 75], [340, 110], [20, 130]]) await page.mouse.move(box.x + x, box.y + y, { steps: 12 });
  await page.mouse.up();
  assert.ok(await has(page, '#ov-scratch', 'is-clear'), 'enough rubbing clears the foil');

  await page.locator('.ov-shot').nth(1).click();
  await page.waitForFunction(() => document.querySelector('.ov-viewer[open] .ov-track')?.scrollLeft === innerWidth);
  await page.keyboard.press('Escape');

  await page.locator('#ov-form [type=submit]').click();
  assert.equal(await page.locator('#ov-error').textContent(), 'Please add your name.');
  await page.locator('[name=guestName]').fill('Kabir <b>');
  await page.locator('[data-step="1"]').click();
  await page.locator('[name=message]').fill('So happy');
  status = 500;
  await page.locator('#ov-form [type=submit]').click();
  await page.waitForFunction(() => document.getElementById('ov-error').textContent.includes('did not reach us'));
  const { replyId } = replies.at(-1);
  assert.equal(await page.locator('[name=guestName]').inputValue(), 'Kabir <b>', 'nothing typed is lost');
  status = 200;
  await page.locator('#ov-form [type=submit]').click();
  await page.waitForFunction(() => localStorage.getItem('ov-reply-a-b'));
  assert.match(replyId, /^[0-9a-f]{32}$/);
  assert.deepEqual(replies.at(-1), { replyId, guestName: 'Kabir <b>', attending: true, guestCount: 2, message: 'So happy' });
  assert.ok(await page.locator('#ov-thanks').isVisible());

  await page.locator('#ov-replay').click();
  assert.equal(await page.evaluate(() => scrollY), 0);
  assert.ok(await page.locator('#ov-reveal').isVisible());
  assert.deepEqual(errors.filter((e) => !e.includes('500')), []);
  await close();
});

const ownPage = (html, css = '') => ({ ...template, id: 'own_page', kind: 'custom', art: { layers: [] }, layout: { html, css } });

test('a template that brings its own page opens, takes a reply and starts again under the same policy', skip, async () => {
  const own = ownPage('<section class="top"><ov-names></ov-names><p class="hello">{{welcome}}</p><ov-photo></ov-photo></section><ov-countdown></ov-countdown><ov-scratch-date></ov-scratch-date><ov-gallery></ov-gallery><ov-rsvp></ov-rsvp><ov-rest></ov-rest>', '.top { padding: 48px 24px; min-height: 1700px; } .hello { color: var(--color-accent); }');
  const { page, errors, close } = await visit({}, { template: own, details: { ...details, cover: 'cover' } });
  assert.equal(await page.evaluate(() => document.getElementById('ov-page').inert), true);
  await page.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  assert.deepEqual(await page.evaluate(() => [document.getElementById('ov-page').inert, document.activeElement.id, document.querySelectorAll('.ov-hero').length]), [false, 'ov-title', 0]);
  assert.ok(await page.locator('#ov-layout .l-hello').isVisible() && await page.locator('#ov-count').isVisible());
  assert.ok(await page.evaluate(() => document.querySelector('ov-photo img').naturalWidth > 0));

  await page.locator('.ov-foil-btn').focus();
  await page.keyboard.press('Enter');
  assert.ok(await has(page, '#ov-scratch', 'is-clear'));
  await page.locator('.ov-shot').nth(1).click();
  await page.waitForFunction(() => document.querySelector('.ov-viewer[open] .ov-track')?.scrollLeft === innerWidth);
  await page.keyboard.press('Escape');

  // Where no hero is, the button to the reply form comes after the first screen.
  await page.evaluate(() => scrollTo(0, 800));
  await page.waitForFunction(() => document.getElementById('ov-float').classList.contains('is-on'));
  await page.locator('#ov-float').click();
  await page.waitForFunction(() => !document.getElementById('ov-float').classList.contains('is-on'));
  await page.locator('[name=guestName]').fill('Kabir');
  await page.locator('#ov-form [type=submit]').click();
  await page.waitForFunction(() => localStorage.getItem('ov-reply-a-b'));
  assert.deepEqual([replies.at(-1).guestName, replies.at(-1).attending], ['Kabir', true]);
  assert.ok(await page.locator('#ov-thanks').isVisible());
  await page.locator('#ov-replay').click();
  assert.equal(await page.evaluate(() => scrollY), 0);
  assert.ok(await page.locator('#ov-reveal').isVisible() && await page.locator('.ov-sign').count() === 1);
  assert.deepEqual(errors, []);
  await close();
});

test('a page of its own works without the ready names, and drops a photo that does not arrive', skip, async () => {
  const bare = ownPage('<p class="who">{{names}}</p><div class="frame"><ov-photo></ov-photo></div><ov-rest></ov-rest>');
  const photoUrl = (id) => (id === 'cover' ? '/assets/posters/none.webp' : `/assets/posters/${template.id}.webp?${id}`);
  for (const options of [{}, { reducedMotion: 'reduce' }]) {
    const { page, errors, close } = await visit(options, { template: bare, details: { ...details, cover: 'cover' }, photoUrl });
    await page.locator('.ov-reveal-btn').click();
    await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
    await page.waitForFunction(() => !document.querySelector('ov-photo'));
    assert.deepEqual(await page.evaluate(() => [document.getElementById('ov-title'), document.getElementById('ov-page').inert, document.querySelectorAll('#ov-shots .ov-shot').length]), [null, false, 3]);
    await page.mouse.wheel(0, 900);
    await page.waitForFunction(() => scrollY > 300);
    await page.locator('#ov-replay').click();
    assert.ok(await page.locator('#ov-reveal').isVisible());
    assert.deepEqual(errors.filter((error) => !error.includes('404')), []);
    await close();
  }
});

test('the keyboard alone is enough', skip, async () => {
  const { page, close } = await visit();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'ov-title');
  await page.locator('.ov-foil-btn').focus();
  await page.keyboard.press('Enter');
  assert.ok(await has(page, '#ov-scratch', 'is-clear'));
  await close();
});

test('reduced motion opens at once and nothing moves', skip, async () => {
  const { page, close } = await visit({ reducedMotion: 'reduce' });
  await page.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  assert.equal(await page.locator('#ov-reveal').isVisible(), false);
  // Changes that take a hundredth of a millisecond are no movement, though one may still be running at this moment.
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 1).length);
  assert.equal(moving, 0);
  await close();
});

test('without scripts the whole page can be read', skip, async () => {
  const { page, close } = await visit({ javaScriptEnabled: false });
  assert.equal(await page.locator('#ov-reveal').isVisible(), false);
  for (const text of ['Celebrations', 'Our story', 'Directions']) assert.ok(await page.getByText(text, { exact: true }).first().isVisible(), text);
  await close();
});

test('the preview talks to its frame and obeys it', skip, async () => {
  const { page, close } = await visit();
  const html = renderPage({ template, details, mode: 'preview', assetBase: `${origin}/assets` });
  await page.goto('about:blank');
  await page.evaluate((srcdoc) => {
    window.got = [];
    window.addEventListener('message', (event) => window.got.push(JSON.parse(event.data)));
    document.body.append(Object.assign(document.createElement('iframe'), { srcdoc, width: 390, height: 800 }));
  }, html);
  await page.waitForFunction(() => window.got.some((m) => m.type === 'ready'));
  const frame = page.frames()[1];
  await frame.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => window.got.some((m) => m.type === 'opened'));
  await frame.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  await frame.evaluate(() => { window.OvidSi.setSafeArea(40, 90); scrollTo(0, 500); });
  await page.waitForFunction(() => window.got.some((m) => m.type === 'scrolled' && m.y > 400));
  assert.equal(await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sab')), '90px');
  await frame.evaluate(() => window.OvidSi.replay());
  assert.ok(await frame.locator('#ov-reveal').isVisible());
  await close();
});

test('the app bundle mounts from a file, again and again', { skip: skip.skip || (!existsSync(join(WEB, '../mobile/assets/engine/preview.html')) && 'run the build first') }, async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('requestfailed', (request) => errors.push(request.url()));
  await page.goto(`file://${join(WEB, '../mobile/assets/engine/preview.html')}`);
  await page.evaluate(() => { window.got = []; window.OvidSiHost = { postMessage: (text) => window.got.push(text) }; });
  for (const id of ['sacred_mandir_classic', 'blush_peony']) {
    await page.evaluate((templateId) => window.OvidSiEngine.mount(JSON.stringify({ templateId })), id);
    await page.waitForFunction(() => window.got.includes('{"type":"ready"}'));
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate((name) => document.querySelector('.ov-layer img').src.includes(name), id));
  }
  await page.waitForFunction(() => [...document.images].filter((i) => i.loading !== 'lazy').every((i) => i.complete && i.naturalWidth));
  assert.deepEqual(errors, []);
  await page.close();
});

test('nothing sticks out sideways, from small phones to desktops, with the longest names', skip, async () => {
  const long = { ...details, name1: 'Venkatanarasimharajuvari', name2: 'लक्ष्मीप्रिया चतुर्वेदी', venueName: 'V'.repeat(140), hashtag: 'h'.repeat(39), events: [{ title: 'T'.repeat(80), venue: 'V'.repeat(120), dress: 'D'.repeat(60) }] };
  for (const width of [320, 390, 480, 1280]) {
    for (const lang of ['en', 'hi']) {
      const { page, close } = await visit({ viewport: { width, height: 800 } }, { details: long, lang });
      await page.evaluate(() => document.fonts.ready);
      const report = await page.evaluate(() => {
        const box = document.querySelector('.ov-name').getBoundingClientRect();
        const spill = [...document.querySelectorAll('.ov-name span')].map((line) => {
          const range = document.createRange();
          range.selectNodeContents(line);
          return range.getBoundingClientRect().width / box.width;
        });
        const cards = [...document.querySelectorAll('.ov-main *')].filter((el) => !el.closest('.ov-vh') && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && el.clientWidth > 0).map((el) => el.className);
        return { spill: Math.max(...spill), page: document.documentElement.scrollWidth - innerWidth, cards };
      });
      assert.ok(report.spill <= 1.04, `${width} ${lang} names ${report.spill}`);
      assert.ok(report.page <= 0, `${width} ${lang} page ${report.page}`);
      assert.deepEqual(report.cards, [], `${width} ${lang}`);
      await close();
    }
  }
});

test('everything that can be tapped is large enough', skip, async () => {
  const { page, close } = await visit();
  const small = await page.evaluate(() => [...document.querySelectorAll('.ov-main a,.ov-main button,.ov-end button')].filter((el) => el.offsetParent && el.offsetHeight < 44).map((el) => `${el.className} ${el.offsetHeight}`));
  assert.deepEqual(small, []);
  await close();
});

const ATTACKS = [
  '"><img src=x onerror="window.hacked=1">', '</style></script><script>window.hacked=1</script>', '\';window.hacked=1;//', '<svg onload="window.hacked=1">', '${window.hacked=1}',
  ';}*{background:url(//evil.example/x)}', '<base href="//evil.example/">', '<iframe srcdoc="<script>parent.hacked=1</script>">', '<!--<script>', '\u2028window.hacked=1//',
];

test('hostile text runs nothing, loads nothing and breaks no rule, in every entrance and effect', skip, async () => {
  // Exactly these two rules and no default, so that a blocked style or script is the engine's own.
  policy = `style-src 'nonce-${NONCE}'; script-src 'nonce-${NONCE}'`;
  const runs = Array.from({ length: Math.max(REVEALS.length, AMBIENTS.length) }, (_, i) => [REVEALS[i % REVEALS.length].id, AMBIENTS[i % AMBIENTS.length].id, ATTACKS[i % ATTACKS.length]]);
  const { page, errors, close } = await visit({}, {}, () => {
    const later = window.setTimeout.bind(window);
    window.setTimeout = (work, ms) => later(work, ms / 10);
    window.broken = [];
    document.addEventListener('securitypolicyviolation', (event) => window.broken.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  const foreign = [];
  page.on('request', (request) => { if (!request.url().startsWith(origin) && !request.url().startsWith('data:')) foreign.push(request.url()); });
  for (const [reveal, ambient, attackText] of runs) {
    const all = (value) => (typeof value === 'string' ? attackText : value);
    const words = Object.fromEntries(['name1', 'name2', 'headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'venueName', 'venueQuery', 'dressCode', 'nearby', 'contactName', 'hashtag'].map((key) => [key, attackText]));
    query = {
      details: { ...details, ...words, film: `https://example.com/${attackText}`, reveal, events: details.events.map((event) => ({ ...event, title: attackText, venue: attackText, dress: attackText, query: attackText })) },
      template: { ...template, name: attackText, subtitle: attackText, ambient, card: ambient === 'snow' ? 'night' : 'ivory', art: { ...template.art, tint: '#7C1030', tintOpacity: 0.3 }, defaults: Object.fromEntries(Object.entries(template.defaults).map(([key, value]) => [key, all(value)])) },
      slug: attackText,
    };
    await page.goto(origin);
    await page.locator('.ov-reveal-btn').click();
    await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
    await page.evaluate(() => { document.querySelector('.ov-foil-btn').click(); document.querySelector('.ov-shot').click(); });
    await page.keyboard.press('Escape');
    await page.locator('#ov-replay').click();
    const found = await page.evaluate(() => ({
      hacked: window.hacked, broken: window.broken, scripts: document.scripts.length, added: document.querySelectorAll('iframe,base,object,embed,[onerror],[onload],[src=x],[style*=evil]').length,
    }));
    assert.deepEqual(found, { hacked: undefined, broken: [], scripts: 1, added: 0 }, `${reveal} ${ambient} ${attackText}`);
  }
  assert.deepEqual(foreign, []);
  assert.deepEqual(errors, []);
  policy = CSP;
  await close();
});

test('an old or exhausted phone still opens the page and sends the reply', skip, async () => {
  const { page, errors, close } = await visit({}, { details: { ...details, tz: 'Europe/Kyiv' } }, () => {
    const Format = Intl.DateTimeFormat;
    Intl.DateTimeFormat = function (locale, options) {
      if (options?.timeZone === 'Europe/Kyiv') throw new RangeError('Invalid time zone specified');
      return new Format(locale, options);
    };
    HTMLCanvasElement.prototype.getContext = () => null;
    for (const name of ['IntersectionObserver', 'ResizeObserver']) delete window[name];
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  await page.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  assert.ok(await page.locator('#ov-zone').isVisible());
  assert.ok(await has(page, '#ov-scratch', 'is-clear'), 'without a canvas the date is simply there');
  await page.locator('[name=guestName]').fill('Kabir');
  await page.locator('#ov-form [type=submit]').click();
  await page.waitForFunction(() => !document.querySelector('#ov-form [type=submit]').disabled);
  assert.equal(replies.at(-1).guestName, 'Kabir');
  assert.ok(await page.locator('#ov-thanks').isVisible());
  assert.deepEqual(errors, []);
  await close();
});

test('nonsense from the host or a stranger leaves the page as it was', skip, async () => {
  const { page, errors, close } = await visit({ reducedMotion: 'reduce' });
  const safe = () => page.evaluate(() => ['--sat', '--sab'].map((name) => document.documentElement.style.getPropertyValue(name)));
  for (const [given, top] of [['20;color:red', '0px'], [1e999, '200px'], [-50, '0px'], [null, '0px'], [{}, '0px'], ['33', '33px']]) {
    await page.evaluate((value) => window.OvidSi.setSafeArea(value, value), given);
    assert.deepEqual(await safe(), [top, top]);
  }
  await page.evaluate(() => {
    for (const data of ['{"type":"opened"}', '{"type":"replay"}', { type: 'open' }, '<img onerror=alert(1)>', null]) window.postMessage(data, '*');
    for (let i = 0; i < 50; i += 1) { window.OvidSi.open(); window.OvidSi.replay(); }
  });
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.getElementById('ov-page').inert), true, 'still closed');
  await page.locator('.ov-reveal-btn').click();
  await page.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  assert.deepEqual(errors, []);
  await close();
});

test('a page of hostile length stays a page, and its signature stays in sight', skip, async () => {
  const marks = '\u0316\u0301'.repeat(30);
  const hostile = {
    ...details, name1: `A${marks}`, name2: `B${marks}`, welcome: 'a\n\n'.repeat(160), blessing: 'a\n'.repeat(110), story: 'a\n\n'.repeat(260), family1: '\uFDFD'.repeat(120), venueName: `V${marks}`.repeat(4),
    hashtag: `#${marks}`.repeat(3), nearby: 'a,'.repeat(150), events: Array.from({ length: 12 }, () => ({ title: `T${marks}`, venue: '\uFDFD'.repeat(120), dress: 'D'.repeat(60) })),
  };
  const { page, close } = await visit({ viewport: { width: 320, height: 700 } }, { details: hostile, watermark: true });
  const report = await page.evaluate(() => {
    const sign = document.querySelector('.ov-sign'), names = document.querySelector('.ov-end-names');
    return { tall: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth - innerWidth, sign: sign.offsetHeight, apart: sign.getBoundingClientRect().top - names.getBoundingClientRect().bottom };
  });
  assert.ok(report.tall < 14000, `${report.tall} px tall`);
  assert.ok(report.wide <= 0 && report.sign > 10 && report.apart > 40, JSON.stringify(report));
  await close();
});
