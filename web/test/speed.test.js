// A page may use 10 ms on the server (contract section 7). What is slow is done once; nothing here looks at a clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CATALOG, renderPage, sampleDetails, validateTemplate, warmUp } from '../engine/index.js';
import { WARM_LAYOUT } from '../engine/warm-up.js';
import { instantOf, isTimeZone, longDate, monthName, shortMonth, wallClock, weekday } from '../engine/dates.js';
import { mapUrl } from '../engine/page/links.js';

const NOW = Date.parse('2027-01-01T00:00:00Z');
const draw = (template, details) => renderPage({ template, details, slug: 'a-b', mode: 'live', assetBase: '/_a', nonce: 'nonce_for_this_page', rsvpUrl: 'rsvp', now: NOW });

/** How often work() makes something of Intl. */
function made(name, work) {
  const real = Intl[name];
  let count = 0;
  Intl[name] = new Proxy(real, { construct: (target, args) => { count += 1; return new target(...args); } });
  try { work(); } finally { Intl[name] = real; }
  return count;
}

test('dates are in words in both languages', () => {
  const months = (lang) => Array.from({ length: 12 }, (_, m) => monthName(`2027-${String(m + 1).padStart(2, '0')}-09`, lang)).join(' ');
  const days = (lang) => Array.from({ length: 7 }, (_, d) => weekday(`2027-08-0${d + 1}`, lang)).join(' ');
  assert.equal(months('en'), 'January February March April May June July August September October November December');
  assert.equal(months('hi'), 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर');
  assert.equal(days('en'), 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday');
  assert.equal(days('hi'), 'रविवार सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार');
  assert.deepEqual([longDate('2027-09-05', 'en'), longDate('2027-09-05', 'hi'), shortMonth('2027-09-05', 'en'), shortMonth('2027-09-05', 'hi')], ['5 September 2027', '5 सितंबर 2027', 'Sep', 'सितंबर']);
  for (const say of [longDate, monthName, shortMonth, weekday]) for (const wrong of ['', '2027-02-30', null, 5]) assert.equal(say(wrong, 'hi'), '');
});

test('the time of India is right, also in the years when it was another', () => {
  for (const tz of ['Asia/Kolkata', 'Asia/Calcutta']) {
    for (const ms of [Date.UTC(1903, 4, 1), Date.UTC(1943, 11, 1), Date.UTC(1945, 11, 31, 23), Date.UTC(1946, 0, 1), NOW]) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', dateStyle: 'short', timeStyle: 'short' }).format(ms);
      const { date, time } = wallClock(ms, tz);
      assert.equal(`${date}, ${time}`, parts, tz);
    }
    assert.equal(instantOf('2027-12-18', '17:30', tz), Date.UTC(2027, 11, 18, 12));
  }
  assert.ok(isTimeZone('Europe/London') && !isTimeZone('Europe/Nowhere') && !isTimeZone('+05:30') && !isTimeZone(['Asia/Kolkata']));
});

test('a page asks Intl for nothing it can know by itself', () => {
  const [spec] = CATALOG;
  const details = { ...sampleDetails('wedding', spec, NOW), language: 'hi' };
  draw(spec, details);
  assert.equal(made('DateTimeFormat', () => draw(spec, details)), 0);
  const abroad = { ...details, tz: 'America/New_York' };
  assert.ok(made('DateTimeFormat', () => { draw(spec, abroad); draw(spec, abroad); }) <= 1);
  assert.ok(made('Segmenter', () => { draw(spec, { ...details, name1: 'अनन्या' }); draw(spec, { ...details, name1: 'कविता' }); }) <= 1);
});

test('a long address for the map is cut between letters, a short one is whole', () => {
  const query = (text) => new URL(mapUrl(text)).searchParams.get('query');
  assert.equal(query('Lake & Hall, उदयपुर \u{1F338}'), 'Lake & Hall, उदयपुर \u{1F338}');
  const long = 'उदयपुर '.repeat(60);
  assert.ok(long.startsWith(query(long)) && mapUrl(long).length <= 2048 && query(long).length > 200);
  // As many whole letters as fit, whatever they are made of, and without asking for each of them.
  const letterByLetter = (text) => { let out = ''; for (const letter of text) { if ((out + encodeURIComponent(letter)).length > 1900) break; out += encodeURIComponent(letter); } return out; };
  const real = globalThis.encodeURIComponent;
  for (const piece of ['उदयपुर ', 'a', '%', 'é', '\u{1F338}', 'a\u{1F338}क्ष%', ' &=+']) {
    for (let lead = 0; lead < 9; lead += 1) {
      const text = 'x'.repeat(lead) + piece.repeat(2000);
      let asked = 0;
      globalThis.encodeURIComponent = (part) => { asked += 1; return real(part); };
      const url = mapUrl(text);
      globalThis.encodeURIComponent = real;
      assert.equal(url.split('query=')[1], letterByLetter(text), `${lead} ${piece}`);
      assert.equal(asked, 1);
    }
  }
});

test('warming up draws one page of each entrance and a layout, and changes nothing', () => {
  const pages = () => CATALOG.slice(0, 12).map((spec) => draw(spec, sampleDetails(spec.occasions[0], spec, NOW)));
  const before = pages();
  assert.equal(warmUp(), undefined);
  assert.deepEqual(pages(), before);
  assert.deepEqual(validateTemplate(WARM_LAYOUT), [], 'its layout is one the admin panel would accept');
});

// In a process of its own: what was made once stays made, so only a new one can tell.
test('after warming up, a first page in Hindi finds everything ready', () => {
  const job = `
    import { CATALOG, renderPage, sampleDetails, warmUp } from './engine/index.js';
    const made = { Segmenter: 0, DateTimeFormat: 0 };
    warmUp();
    for (const name of Object.keys(made)) Intl[name] = new Proxy(Intl[name], { construct: (target, args) => { made[name] += 1; return new target(...args); } });
    const [spec] = CATALOG;
    const details = {
      ...sampleDetails('wedding', spec, ${NOW}), language: 'hi', name1: 'अनन्या', name2: 'रोहन', family1: 'श्री राजेश शर्मा', blessing: 'बड़ों के आशीर्वाद से', welcome: 'आप सादर आमंत्रित हैं।',
      venueName: 'सूर्या गार्डन, जयपुर', dressCode: 'केसरिया और सुनहरा', nearby: 'हवा महल, आमेर', hashtag: 'अनन्यारोहन', events: [{ title: 'शुभ विवाह', venue: 'मुख्य लॉन' }],
    };
    renderPage({ template: spec, details, slug: 'a-b', assetBase: '/_a', nonce: 'nonce_for_this_page', rsvpUrl: 'rsvp', now: ${NOW} });
    console.log(JSON.stringify(made));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', job], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), { Segmenter: 0, DateTimeFormat: 0 });
});

test('a layout is read once for all its guests, and again as soon as a letter of it changes', () => {
  const spec = (more) => ({ ...WARM_LAYOUT, ...more, layout: { ...WARM_LAYOUT.layout, ...more?.layout } });
  const details = sampleDetails('party', WARM_LAYOUT, NOW);
  const first = draw(spec(), details);
  assert.equal(draw(spec(), details), first);
  assert.ok(draw(spec({ layout: { html: '<p>Another page</p>' } }), details).includes('Another page'));
  assert.ok(draw(spec({ layout: { css: 'p { color: #123456 }' } }), details).includes('#123456'));
  // {{extra.song}} is known only to a template that asks for it.
  const asks = { layout: { html: '<p>{{extra.song}}</p>' } };
  assert.ok(!draw(spec({ ...asks, extraFields: [] }), { ...details, extra: { song: 'Kesariya' } }).includes('Kesariya'));
  assert.ok(draw(spec({ ...asks, extraFields: [{ key: 'song', type: 'text', label: { en: 'Song', hi: 'गीत' } }] }), { ...details, extra: { song: 'Kesariya' } }).includes('<p>Kesariya</p>'));
  assert.equal(draw(spec(), details), first);
});
