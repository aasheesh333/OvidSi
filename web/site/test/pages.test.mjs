// What every page has to be: readable on a small phone, usable with a keyboard, and free of anything the policy forbids.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { signIn } from './support/world.mjs';
import { visits } from './support/visit.mjs';

const DIST = join(import.meta.dirname, '../dist');
const PAGES = ['/', '/unlock', '/account', '/privacy', '/terms', '/refunds', '/contact', '/help', '/delete-account'];
const open = visits();
const built = () => readdirSync(DIST, { recursive: true }).filter((file) => file.endsWith('.html')).map((file) => [file, readFileSync(join(DIST, file), 'utf8')]);

test('no script inside a page, no inline handler, nothing from another address', () => {
  for (const [file, html] of built()) {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)/, file);
    assert.doesNotMatch(html, /<[^>]+\son[a-z]+\s*=/i, file);
    for (const [, url] of html.matchAll(/<(?:script|img|link)[^>]*(?:src|href)="(https?:[^"]+)"/g)) assert.ok(url.startsWith('https://ovidsi.com/'), `${file} loads ${url}`);
  }
});

test('our own pages carry no style of their own either; only a sample page, which the engine writes, does', () => {
  for (const [file, html] of built().filter(([name]) => !name.startsWith('samples'))) assert.doesNotMatch(html, /<style|\sstyle\s*=/i, file);
});

test('words: no exclamation marks, no long dashes', () => {
  for (const [file, html] of built().filter(([name]) => !name.startsWith('samples'))) {
    const words = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(words, /[!—–]/, file);
  }
});

/** Things that stick out of the screen, and things to press that are too small. Links inside a sentence may be small. */
const measure = (page) => page.evaluate(() => {
  const name = (node) => `${node.tagName}.${node.className} "${(node.getAttribute('aria-label') ?? node.textContent).trim().slice(0, 30)}"`;
  const wide = document.documentElement.scrollWidth > innerWidth ? [`the page is ${document.documentElement.scrollWidth} wide`] : [];
  const small = [...document.querySelectorAll('a, button, input, summary')].filter((node) => {
    const target = node.closest('label') ?? node;
    const box = target.getBoundingClientRect();
    if (!box.width || node.closest('.sr, .skip, [hidden], p, li:not(:has(> .stage)) > span') || getComputedStyle(node).visibility === 'hidden') return false;
    return box.height < 43.5 || box.width < 43.5;
  }).map(name);
  return { wide, small };
});

test('320 wide: nothing sticks out and everything can be pressed with a thumb', async () => {
  for (const path of PAGES) {
    const { page } = await open(path, { viewport: { width: 320, height: 640 } });
    await page.locator('h1').first().waitFor();
    assert.deepEqual(await measure(page), { wide: [], small: [] }, path);
  }
  const { page, sees } = await open('/account', { viewport: { width: 320, height: 640 } });
  await signIn(page);
  for (const [tab, title] of [['pages', 'My pages'], ['guests/inv1', 'Guests'], ['pro', 'What Pro gives'], ['payments', 'Payments'], ['profile', 'Profile']]) {
    await page.evaluate((hash) => { location.hash = hash; }, tab);
    await sees(title);
    assert.deepEqual(await measure(page), { wide: [], small: [] }, tab);
  }
});

test('each page has one main part, a title, a language and a first heading', async () => {
  const titles = new Set();
  for (const path of PAGES) {
    const { page } = await open(path);
    await page.locator('h1').first().waitFor();
    titles.add(await page.title());
    assert.equal(await page.locator('main').count(), 1, path);
    assert.equal(await page.locator('h1').count(), 1, path);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('img:not([alt]), input:not([type=radio])')].filter((node) => node.tagName === 'IMG' || !node.labels?.length).length), 0, `${path}: a picture or field without a name`);
  }
  assert.equal(titles.size, PAGES.length);
});

test('with the keyboard: skip link first, the page after it, and a visible focus', async () => {
  const { page } = await open('/');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), '#main');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none');
});

test('the names a visitor types appear on every design and in the address', async () => {
  const { page } = await open('/');
  await page.getByLabel('First name').fill('Zoë');
  await page.getByLabel('Second name').fill('Venkataramanan');
  assert.ok((await page.locator('#wall .names').allTextContents()).every((text) => text.includes('Zoë') && text.includes('Venkataramanan')));
  assert.equal(await page.locator('#address').textContent(), 'zoe-venkataramanan.ovidsi.com');
  const outside = await page.locator('#wall .names').evaluateAll((boxes) => boxes.filter((box) => [...box.querySelectorAll('b')].some((line) => {
    const range = document.createRange();
    range.selectNodeContents(line);
    return range.getBoundingClientRect().width > box.clientWidth + 1;
  })).length);
  assert.equal(outside, 0, 'a long name fits inside its design');
});

test('on a wide screen the phone opens the invitation, and no request is wasted on a small one', async () => {
  const wide = await open('/', { viewport: { width: 1280, height: 860 } });
  await wide.page.frameLocator('#screen iframe').getByText('are getting married').waitFor();
  assert.deepEqual(wide.broken, []);
  const small = await open('/');
  await small.page.waitForTimeout(900);
  assert.equal(await small.page.locator('#screen iframe').count(), 0);
});

test('on laptop screens the phone fits in the first screen and the headline keeps to two lines', async () => {
  for (const [width, height] of [[1024, 768], [1366, 700], [1920, 1080]]) {
    const { page } = await open('/', { viewport: { width, height } });
    const { bottom, lines } = await page.evaluate(() => {
      const title = document.querySelector('h1');
      return { bottom: document.querySelector('.phone').getBoundingClientRect().bottom, lines: Math.round(title.clientHeight / parseFloat(getComputedStyle(title).lineHeight)) };
    });
    assert.ok(bottom <= height, `${width} x ${height}: the phone ends at ${bottom}`);
    assert.equal(lines, 2, `${width} x ${height}`);
  }
});

test('less motion when the visitor asks for it', async () => {
  const { page } = await open('/');
  assert.equal(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running' && animation.effect.getComputedTiming().duration > 1).length), 0);
});

test('every text colour is readable on the ground it is used on', async () => {
  const { page } = await open('/help');
  const contrast = (front, back) => {
    const light = (hex) => hex.match(/\w\w/g).map((part) => parseInt(part, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [light(front), light(back)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  };
  const colours = await page.evaluate(() => Object.fromEntries(['ivory', 'soft', 'gold', 'gold-soft', 'good', 'bad', 'ink', 'ink-soft', 'on-gold'].map((name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(--${name})`;
    document.body.append(probe);
    return [name, getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map((part) => Number(part).toString(16).padStart(2, '0')).join('')];
  })));
  // The lightest place a glass card can have behind it after its tint, the paper of the light pages, and the darkest gold.
  for (const name of ['ivory', 'soft', 'gold', 'gold-soft', 'good', 'bad']) assert.ok(contrast(colours[name], '6d3b40') >= 4.5, `${name} on glass: ${contrast(colours[name], '6d3b40').toFixed(2)}`);
  for (const name of ['ink', 'ink-soft']) assert.ok(contrast(colours[name], 'f5ead9') >= 4.5, name);
  assert.ok(contrast(colours['on-gold'], 'e2b25e') >= 4.5);
});
