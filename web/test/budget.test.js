// What a guest downloads, what moves while fonts load, and what is left once the day has passed.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { CATALOG, renderPage, sampleDetails } from '../engine/index.js';
import { ASSETS } from '../tools/lib/bake.mjs';

const require = createRequire(import.meta.url);
const chromium = (() => { try { return require('playwright').chromium; } catch { return null; } })();
const skip = { skip: !chromium && 'playwright is not installed' };
const NOW = Date.UTC(2027, 0, 1);
const PAGE_LIMIT = 450 * 1024;
const ART_LIMIT = 176 * 1024;

const template = CATALOG.find((t) => t.id === 'emerald_noor_nikah');
const details = sampleDetails('wedding', template, NOW);
const hindi = {
  ...details, language: 'hi', name1: 'अनन्या', name2: 'रोहन', family1: 'श्री राजेश शर्मा', family2: 'श्री विक्रम मेहरा', blessing: 'बड़ों के आशीर्वाद से',
  welcome: 'आप सपरिवार सादर आमंत्रित हैं।', story: 'हमारी कहानी।', venueName: 'सूर्या गार्डन, जयपुर', dressCode: 'केसरिया', nearby: 'हवा महल', hashtag: 'अनन्यारोहन', contactName: 'कविता',
  events: [{ title: 'शुभ विवाह', date: details.date, time: '17:30', venue: 'मुख्य लॉन', dress: 'लाल' }],
};

test('the picture layers of every template stay small', () => {
  const heavy = CATALOG.map((t) => [t.id, t.art.layers.reduce((sum, { src }) => sum + statSync(join(ASSETS, 'art', src)).size, 0)]).filter(([, size]) => size > ART_LIMIT);
  assert.deepEqual(heavy, []);
});

test('a page that is over thanks its guests and asks nothing more', () => {
  const page = (now, mode = 'live') => renderPage({ template, details, mode, slug: 'a', rsvpUrl: '/rsvp', now });
  const end = Date.parse(`${details.events.at(-1).date}T18:30:00Z`);
  for (const part of ['id="ov-rsvp"', 'id="ov-scratch"', 'calendar.google.com']) {
    assert.ok(page(end - 3600_000).includes(part), `${part} before the end`);
    assert.ok(!page(end + 12 * 3600_000).includes(part), `${part} after the end`);
    assert.ok(page(end + 12 * 3600_000, 'preview').includes(part), `${part} in the preview`);
  }
});

test('the monogram skips titles and articles', () => {
  const mono = (name1) => />([^<>]+)</.exec(renderPage({ template, details: { ...details, hosts: 'single', name1, name2: '', reveal: 'doors' } }).split('doors-mono">')[1])[1].trim();
  assert.deepEqual(['The Mehra family', 'श्रीमती सुनीता', 'Theo'].map(mono), ['M', 'सु', 'T']);
});

let browser;
let server;
let html = '';
let loaded = new Map();
before(async () => {
  browser = await chromium?.launch();
  server = createServer((request, response) => {
    if (request.url === '/') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(html); return; }
    const file = readFileSync(join(ASSETS, request.url));
    loaded.set(request.url, file.length);
    setTimeout(() => response.end(file), request.url.includes('/fonts/') ? 350 : 0);
  }).listen(0);
  await new Promise((done) => server.once('listening', done));
});
after(async () => { await browser?.close(); server.close(); });

for (const [language, given] of [['English', details], ['Hindi', hindi]]) {
  test(`a page in ${language} is light, still while fonts load, and asks no other host`, skip, async () => {
    html = renderPage({ template, details: given, slug: 'a', assetBase: '', rsvpUrl: '/rsvp', now: NOW }).replaceAll('./', '/');
    loaded = new Map();
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const origin = `http://localhost:${server.address().port}`;
    const foreign = [];
    page.on('request', (request) => { if (!request.url().startsWith(origin) && !request.url().startsWith('data:')) foreign.push(request.url()); });
    await page.addInitScript(() => {
      window.shift = 0;
      new PerformanceObserver((list) => list.getEntries().forEach((entry) => { window.shift += entry.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const bytes = gzipSync(html).length + [...loaded.values()].reduce((a, b) => a + b, 0);
    assert.ok(bytes < PAGE_LIMIT, `${Math.round(bytes / 1024)} KB`);
    assert.ok((await page.evaluate(() => window.shift)) < 0.02);
    assert.deepEqual(foreign, []);
    if (language === 'Hindi') assert.ok([...loaded.keys()].filter((url) => url.includes('-latin')).length <= 1, [...loaded.keys()].join(' '));
    await page.close();
  });
}
