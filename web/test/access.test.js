// The page for guests who use a keyboard, a screen reader, large letters, a phone on its side or an older browser.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { CATALOG, REVEALS, renderPage, sampleDetails } from '../engine/index.js';
import { ASSETS } from '../tools/lib/bake.mjs';
import { textContrast } from '../tools/lib/contrast.mjs';

const require = createRequire(import.meta.url);
const chromium = (() => { try { return require('playwright').chromium; } catch { return null; } })();
const skip = { skip: !chromium && 'playwright is not installed' };
const SEEDS = ['sacred_mandir_classic', 'emerald_noor_nikah', 'blush_peony', 'udaipur_lakeside_resort'];
const template = CATALOG.find((t) => t.id === 'sacred_mandir_classic');
const filled = (spec) => ({
  ...sampleDetails('wedding', spec), photos: ['one', 'two', 'three'], cover: 'one', story: 'Once.', contactPhone: '9876543210', hashtag: '#AnanyaRohan', film: 'https://example.com/film',
});
const draw = (spec = template, more = {}) =>
  renderPage({ template: spec, details: { ...filled(spec), ...more }, slug: 'a', assetBase: '/assets', rsvpUrl: '/rsvp', photoUrl: () => `/assets/posters/${spec.id}.webp` });

let server;
let browser;
let html = '';
before(async () => {
  server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://x');
    if (pathname === '/') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(html); return; }
    try { response.end(await readFile(join(ASSETS, pathname.replace('/assets/', '')))); } catch { response.writeHead(404).end(); }
  }).listen(0);
  await new Promise((done) => server.once('listening', done));
  browser = await chromium?.launch();
});
after(async () => { await browser?.close(); server.close(); });

async function visit(page, options = {}) {
  html = page;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
  const tab = await context.newPage();
  await tab.goto(`http://localhost:${server.address().port}/`);
  await tab.evaluate(() => document.fonts.ready.then(() => true));
  return tab;
}
const opened = async (page, options) => {
  const tab = await visit(page, options);
  await tab.evaluate(() => window.OvidSi.open());
  await tab.waitForFunction(() => document.getElementById('ov-reveal').classList.contains('is-done'));
  return tab;
};
const focused = (tab) => tab.evaluate(() => document.activeElement.className || document.activeElement.id);

/** An Android web view multiplies every text size by the phone's setting and leaves lengths in em alone. */
const enlarged = (page, times) => page.replace(/<style[^>]*>[\s\S]*?<\/style>/g, (css) => css
  .replace(/font-size:([^;}]+)/g, (all, size) => (/^[\d.]+em$/.test(size.trim()) ? all : `font-size:calc((${size})*${times})`))
  .replace('font:400 15px/', `font:400 ${15 * times}px/`));

test('style rules that browsers of early 2023 cannot read have an older form beside them', () => {
  for (const { id: reveal } of REVEALS) {
    const css = draw(template, { reveal }).match(/<style[^>]*>([\s\S]*?)<\/style>/)[1];
    for (const [rule] of css.matchAll(/\{[^{}]*mask:[^{}]*exclude[^{}]*\}/g)) {
      assert.match(rule, /-webkit-mask:[^;]*;-webkit-mask-composite:xor;mask:/, reveal);
      assert.doesNotMatch(rule.match(/-webkit-mask:[^;]*/)[0], /exclude/, reveal);
    }
    const always = css.replace(/@supports[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    assert.doesNotMatch(always, /[:\s,]linear\(/, `${reveal} uses linear() without a fallback`);
    assert.doesNotMatch(always, /animation-timeline/, reveal);
  }
});

test('every stop of the tab key shows where it is, clear of the reply button', skip, async () => {
  const tab = await visit(draw());
  await tab.keyboard.press('Tab');
  assert.equal(await focused(tab), 'ov-reveal-btn');
  await tab.keyboard.press('Enter');
  await tab.waitForFunction(() => document.activeElement.id === 'ov-title');
  const hidden = [];
  let stops = 0;
  for (; stops < 60; stops += 1) {
    await tab.keyboard.press('Tab');
    const problem = await tab.evaluate(() => {
      const el = document.activeElement;
      if (el === document.body) return 'end';
      const ring = el.matches('input[type=radio]') ? getComputedStyle(document.querySelector('.ov-thumb'), '::after')
        : getComputedStyle(el.matches('input,textarea') ? el.closest('.ov-field') : el);
      if (ring.outlineStyle === 'none' || parseFloat(ring.outlineWidth) < 2) return `${el.className || el.id}: no ring`;
      const clip = el.closest('.ov-scratch');
      if (clip && parseFloat(ring.outlineOffset) > 0) return `${el.className}: the ring is cut off`;
      const box = el.getBoundingClientRect(), float = document.getElementById('ov-float');
      return el !== float && float.classList.contains('is-on') && box.bottom > float.getBoundingClientRect().top ? `${el.className || el.id}: under the reply button` : '';
    });
    if (problem === 'end') break;
    if (problem) hidden.push(problem);
  }
  assert.ok(stops > 15 && stops < 60, `${stops} stops`);
  assert.deepEqual(hidden, []);
  await tab.context().close();
});

test('what is tapped away hands the focus on', skip, async () => {
  const tab = await opened(draw());
  await tab.locator('.ov-foil-btn').click();
  assert.equal(await focused(tab), 'ov-scratch-under');
  await tab.locator('#ov-float').waitFor({ state: 'visible' });
  await tab.locator('#ov-float').click();
  assert.equal(await tab.evaluate(() => document.activeElement === document.querySelector('#ov-rsvp h2')), true);
  const less = tab.locator('[data-step="-1"]');
  await tab.locator('[data-step="1"]').click();
  await less.focus();
  await tab.keyboard.press('Enter');
  assert.equal(await less.getAttribute('aria-disabled'), 'true');
  assert.equal(await tab.evaluate(() => document.activeElement.dataset.step), '-1', 'reaching one guest keeps the place');
  await tab.context().close();
});

test('the photo viewer has a name, starts on its close button and says where it is', skip, async () => {
  const tab = await opened(draw());
  await tab.locator('.ov-shot').first().click();
  assert.equal(await focused(tab), 'ov-viewer-x');
  const viewer = tab.locator('.ov-viewer');
  assert.ok(await viewer.getAttribute('aria-label'));
  assert.equal(await viewer.locator('.ov-viewer-p').getAttribute('aria-disabled'), 'true');
  await tab.keyboard.press('ArrowRight');
  await tab.waitForFunction(() => document.querySelector('.ov-viewer [role=status]').textContent === 'Photo 2 of 3');
  assert.equal(await viewer.locator('.ov-viewer-p').getAttribute('aria-disabled'), 'false');
  await tab.keyboard.press('Escape');
  assert.match(await focused(tab), /ov-shot/);
  await tab.context().close();
});

test('letters twice as large stay whole, and so does a page zoomed to half the width', skip, async () => {
  for (const [name, page, viewport] of [['letters', enlarged(draw(), 2), { width: 320, height: 640 }], ['zoom', draw(), { width: 195, height: 422 }]]) {
    const tab = await opened(page, { viewport });
    const report = await tab.evaluate(() => {
      const cut = [...document.querySelectorAll('.ov-main *,.ov-end *')].filter((el) => {
        const style = getComputedStyle(el);
        if (el.closest('.ov-vh') || style.display === 'inline' || !el.clientWidth || el.matches('input,textarea')) return false;
        return el.scrollWidth > el.clientWidth + 1 || (style.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 1);
      }).map((el) => el.className || el.tagName);
      const title = document.getElementById('ov-title').getBoundingClientRect();
      return { cut, large: document.documentElement.classList.contains('is-large'), sideways: document.documentElement.scrollWidth - innerWidth, names: title.right - innerWidth };
    });
    assert.deepEqual(report.cut, [], name);
    assert.ok(report.large, name);
    assert.ok(report.sideways <= 0 && report.names <= 0, name);
    await tab.context().close();
  }
});

test('on a phone held sideways the names are in view when the page opens', skip, async () => {
  for (const id of SEEDS) {
    const tab = await opened(draw(CATALOG.find((t) => t.id === id)), { viewport: { width: 844, height: 390 } });
    const box = await tab.locator('#ov-title').boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 390, `${id} ${box.y} to ${box.y + box.height}`);
    await tab.context().close();
  }
});

test('the entrance and the first screen of the first designs read at 4.5 to 1 in real pixels', skip, async () => {
  for (const id of SEEDS) {
    const tab = await visit(draw(CATALOG.find((t) => t.id === id)), { deviceScaleFactor: 2 });
    const closed = await textContrast(tab);
    await tab.evaluate(() => window.OvidSi.open());
    const weak = [...closed, ...await textContrast(tab)].filter(({ ratio }) => ratio < 4.5);
    assert.deepEqual(weak, [], id);
    await tab.context().close();
  }
});
