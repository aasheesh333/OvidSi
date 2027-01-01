// Documents written by a broken client, an old app or someone with bad intentions. Nothing in them may stop a page,
// slow the server down or change what other pages look like.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, normalizeDetails, normalizeTemplate, OCCASIONS, renderPage, resolveTemplate, sampleDetails, validateTemplate } from '../engine/index.js';
import { mount } from '../engine/app.js';
import { mapUrl } from '../engine/page/links.js';
import {
  createRegistry, normalizeCategory, normalizeExtraFields, normalizeExtraValues, REGISTRY, validateCategory, validateExtraFields, validateExtraValues,
} from '../engine/schema/registry.js';

// A plain JSON object that cannot be turned into text: String() and every regular expression throw on it.
const STUBBORN = JSON.parse('{"toString":1,"valueOf":1}');
const ODD = [
  null, undefined, 0, -1, 1e300, NaN, Infinity, true, false, '', 'x', 'a\uD800b', '\u200B', '\u0301', '+05:30', '__proto__', 'constructor', 'hasOwnProperty',
  [], {}, ['2027-12-18'], ['18:00'], ['playfair'], ['Asia/Kolkata'], STUBBORN, [STUBBORN, null, 1, 'x'], Object.create(null), new Date(0), 'x'.repeat(5000),
];
const details = {
  ...sampleDetails('wedding', CATALOG[0], Date.UTC(2027, 0, 1)), photos: ['a'], cover: 'a', contactPhone: '9876543210', film: 'https://example.com/a', headline: 'h', hashtag: '#x',
};
const oldDetails = {
  brideName: 'A', groomName: 'B', hostSide: 'both', familyBlessing: 'f', weddingDateLabel: '18 December 2026', weddingDateMillis: 1797552000000, openingStyle: 'curtain',
  primaryVenueName: 'P', primaryVenueMapQuery: 'Q', welcomeMessage: 'w', wardrobeGuide: 'a • b', nearbyPlaces: 'x • y', videoLink: 'https://example.com', showCountdown: true,
  showScratchDate: true, showRsvpSection: true, events: [{ title: 'x', dateLabel: '17 Dec 2026', timeLabel: '10 AM', venue: 'v', dressCode: 'd', mapQuery: 'q' }],
};
const oldTemplate = {
  id: 'x', name: 'n', subtitle: 's', culture: 'NIKAH_WALIMA', tier: 'free', artworkKey: 'nikah_heritage', primaryHex: '#124935', accentHex: '#a67c2e', surfaceHex: '#FAF7EC',
  openingStyle: 'arch', ambientEffect: 'starlight', fontStyle: 'great_vibes',
};

const pathsOf = (value, before = []) => Object.entries(value).flatMap(([key, inner]) =>
  [[...before, key], ...(inner && typeof inner === 'object' ? pathsOf(inner, [...before, key]) : [])]);
const withValue = (source, path, value) => {
  const copy = structuredClone(source);
  path.slice(0, -1).reduce((at, key) => at[key], copy)[path.at(-1)] = value;
  return copy;
};
/** source once for every field and every odd value. */
const everyChange = (source, odd = ODD) => [...ODD, ...pathsOf(source).flatMap((path) => odd.map((value) => withValue(source, path, value)))];
const render = (options) => renderPage({ template: CATALOG[0], details, slug: 's', rsvpUrl: '/rsvp', photoUrl: (id) => `/p/${id}`, ...options });
/** Renders each clean document once; most odd values end as the same one. */
const renderOnce = () => {
  const seen = new Set();
  return (clean, options) => {
    const key = JSON.stringify(clean);
    if (!seen.has(key)) assert.match(render(options), /^<!doctype html>/);
    seen.add(key);
  };
};
const typesOf = (value) => (Array.isArray(value) ? (value.length ? [typesOf(value[0])] : []) : value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, typesOf(inner)])) : typeof value);
const fastly = (work, label) => {
  const started = performance.now();
  work();
  const took = performance.now() - started;
  assert.ok(took < 400, `${label} took ${Math.round(took)} ms`);
};

test('no value in any field of the details stops a page, and the clean shape never varies', () => {
  const lists = { photos: 0, events: 0 };
  const shape = typesOf({ ...normalizeDetails(details), ...lists });
  const show = renderOnce();
  for (const source of [details, oldDetails]) {
    for (const given of everyChange(source)) {
      const clean = normalizeDetails(given);
      assert.deepEqual(typesOf({ ...clean, ...lists }), shape);
      assert.ok(clean.photos.every((id) => typeof id === 'string') && clean.events.every((event) => Object.values(event).every((value) => typeof value === 'string')));
      assert.deepEqual(normalizeDetails(clean), clean, 'cleaning twice changes nothing');
      show(clean, { details: given });
    }
  }
});

test('no value in any field of a template stops a page, the sample or the check', () => {
  const lists = { occasions: 0, art: 0, defaults: 0 };
  const shape = typesOf({ ...normalizeTemplate(CATALOG[0]), ...lists });
  const show = renderOnce();
  for (const source of [CATALOG[0], oldTemplate]) {
    for (const given of everyChange(source)) {
      const clean = normalizeTemplate(given);
      assert.deepEqual(typesOf({ ...clean, ...lists }), shape);
      assert.deepEqual(normalizeTemplate(clean), clean, 'cleaning twice changes nothing');
      show(clean, { template: given });
      assert.equal(sampleDetails('birthday', given).schema, 2);
      for (const problem of validateTemplate(given)) assert.ok(problem.length < 400, problem.slice(0, 400));
    }
  }
  for (const id of ODD) assert.ok([null, 'object'].includes(resolveTemplate(id, ODD) && 'object'));
});

test('a template that is far too large is refused in a few words', () => {
  const nested = JSON.parse('['.repeat(50_000) + ']'.repeat(50_000));
  const spec = { ...CATALOG[0], occasions: ['babyshower', ...Array(20_000).fill('nope')], art: { layers: Array(20_000).fill(nested) }, defaults: { events: Array(20_000).fill(null) }, more: nested };
  assert.ok(validateTemplate(spec).length < 80);
});

test('a page can be shown before the name is typed', () => {
  for (const { id } of OCCASIONS) {
    for (const hosts of ['single', 'couple']) {
      for (const names of [{}, { name1: '' }, { name2: 'Rohan' }, { name1: '\u200B' }]) {
        const html = render({ details: { occasion: id, hosts, ...names } });
        assert.doesNotMatch(html.replace(/<script[^]*?<\/script>/, ''), /<span><\/span>|undefined|NaN/, `${id} ${hosts}`);
      }
    }
  }
});

test('endless spaces and lists are read in one go', () => {
  const spaces = `a${' '.repeat(60_000)}b`;
  for (const key of ['name1', 'welcome', 'story', 'blessing', 'dressCode', 'nearby', 'film', 'hashtag', 'contactPhone', 'tz', 'date']) fastly(() => normalizeDetails({ [key]: spaces }), key);
  for (const key of Object.keys(oldDetails)) fastly(() => normalizeDetails({ ...oldDetails, [key]: spaces }), key);
  for (const key of ['blessing', 'welcome', 'dressCode', 'nearby']) fastly(() => normalizeTemplate({ defaults: { [key]: spaces } }), `template ${key}`);
  for (const field of ['title', 'dateLabel', 'timeLabel']) fastly(() => normalizeDetails({ ...oldDetails, events: Array(60_000).fill({ title: 'a', [field]: 'December 2026' }) }), field);
});

test('the longest page is ready in a moment', () => {
  const face = '\u{1F468}';
  const long = {
    ...details, family1: face.repeat(120), venueName: face.repeat(140), venueQuery: face.repeat(250), dressCode: 'red '.repeat(75), nearby: `${face.repeat(20)},`.repeat(14),
    photos: [...'abcdef'], events: Array(12).fill({ title: face.repeat(80), venue: face.repeat(120), dress: face.repeat(60) }),
  };
  render({ details: long });
  fastly(() => { for (let i = 0; i < 20; i += 1) render({ details: long }); }, '20 pages');
  const address = mapUrl(face.repeat(600));
  assert.ok(address.length <= 2048 && address.length > 1900 - 12);
  assert.doesNotThrow(() => new URL(mapUrl(`${face}\uD83D`)));
});

test('a film link that was accepted once is accepted again', () => {
  for (const tail of ['प'.repeat(60), 'प'.repeat(20), 'a b', '"<>']) {
    const once = normalizeDetails({ film: `https://example.com/${tail}` });
    assert.equal(normalizeDetails(once).film, once.film);
    assert.ok(once.film.length <= 300);
  }
  assert.notEqual(normalizeDetails({ film: `https://example.com/${'प'.repeat(20)}` }).film, '');
});

test('every word of a long name is shown', () => {
  const name1 = 'Ma Pa Di Jo and all of us in the old red hut by the sea';
  const html = render({ details: { hosts: 'single', name1 } });
  const title = html.split('id="ov-title"')[1].split('</h1>')[0].replace(/^[^>]*>/, '').replace(/<\/span><span>/g, ' ').replace(/<[^>]+>/g, '');
  assert.equal(title, name1);
});

test('text cannot climb over its neighbours or go on for ever', () => {
  const marks = (text) => Math.max(0, ...(text.match(/\p{M}+/gu) ?? []).map((run) => run.length));
  const d = normalizeDetails({ name1: `A${'\u0316'.repeat(59)}`, welcome: `e${'\u0301'.repeat(90)}`.repeat(4), story: 'a\n\n'.repeat(260), blessing: 'b\n'.repeat(110) });
  assert.ok(marks(d.name1) <= 8 && marks(d.welcome) <= 8);
  for (const text of [d.story, d.blessing]) assert.ok(text.split('\n').length <= 40);
  assert.equal(d.story.match(/a/g).length, 260, 'the words themselves stay');
  const hindi = 'घोड़ों की बारात, श्रीमती लक्ष्मीप्रिया';
  assert.equal(normalizeDetails({ name1: hindi }).name1, hindi);
  for (const blank of ['\u200B', '\u2060\u00AD', '\u3164', '\u2800 \u2800', '\u0301']) assert.equal(normalizeDetails({ name1: blank }).name1, '', JSON.stringify(blank));
  assert.equal(normalizeDetails({ welcome: '\u{1F389}' }).welcome, '\u{1F389}');
});

test('keys such as __proto__ change nothing, here or anywhere else', () => {
  const evil = '{"__proto__":{"polluted":1,"name1":"Evil"},"constructor":{"prototype":{"polluted":1}},"modules":{"__proto__":{"rsvp":false}},"events":[{"__proto__":{"title":"Evil"}}],"palette":{"__proto__":{"ink":"#000000"}}}';
  for (const clean of [normalizeDetails, normalizeTemplate, validateTemplate]) clean(JSON.parse(evil));
  render({ details: JSON.parse(evil), template: JSON.parse(evil) });
  assert.equal({}.polluted, undefined);
  assert.doesNotMatch(render({ details: JSON.parse(evil) }), /Evil/);
  for (const artworkKey of ['constructor', '__proto__', 'toString', 7]) assert.equal(normalizeTemplate({ artworkKey }).art.layers[0].src, 'sacred_mandir_classic/back.webp');
});

test('a time zone is a name, never an offset or a list', () => {
  for (const tz of ['+05:30', '-08', ['Asia/Kolkata'], 'Asia/Kolkata\n', 'x'.repeat(1e6), ' ']) assert.equal(normalizeDetails({ tz }).tz, 'Asia/Kolkata');
  for (const tz of ['America/Argentina/Buenos_Aires', 'Etc/GMT+5', 'UTC', 'America/Port-au-Prince']) assert.equal(normalizeDetails({ tz }).tz, tz);
});

test('the app can send anything to mount', (t) => {
  let written = '';
  Object.assign(globalThis, { window: {}, document: { open() {}, write(html) { written = html; }, close() {} } });
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  for (const payload of [null, undefined, 'null', '7', '[]', {}, { templateId: 5 }, { templateId: 'constructor' }, { details: 'x', photos: 'x', assets: 7 }]) {
    written = '';
    mount(payload);
    assert.match(written, /^<!doctype html>/, JSON.stringify(payload));
  }
  mount({ template: { ...CATALOG[0], id: 'own', art: { layers: [{ src: 'db:constructor' }] } }, details: { ...details, photos: ['constructor', '__proto__', 'mine'], cover: 'toString' }, photos: { mine: 'blob:1' } });
  assert.doesNotMatch(written, /\[object|native code/);
  assert.equal(written.match(/class="ov-shot /g).length, 1);
});

test('no value in any part of a category or an extra field stops the form, the page or the check', () => {
  const fields = [{ key: 'returnGift', type: 'choice', label: { en: 'Gift', hi: 'उपहार' }, hint: 'h', max: 5, required: true, options: [{ id: 'a', label: { en: 'a', hi: 'अ' } }] }];
  for (const given of everyChange(REGISTRY.categories[0], [null, STUBBORN, [STUBBORN, 'a'], '__proto__'])) {
    assert.ok(Object.isFrozen(normalizeCategory(given)));
    assert.ok(Array.isArray(validateCategory(given)));
  }
  for (const given of everyChange(fields)) {
    assert.ok(normalizeExtraFields(given).every(({ label }) => label.en && label.hi));
    for (const list of [validateExtraFields(given), validateExtraValues({ returnGift: STUBBORN }, given), validateExtraValues(given, fields)]) assert.ok(Array.isArray(list));
  }
  for (const value of ODD) assert.ok(Object.values(normalizeExtraValues({ returnGift: value })).every((kept) => ['string', 'number', 'boolean'].includes(typeof kept)));
  const own = createRegistry([...ODD, JSON.parse('{"id":"own","copy":{"en":{"__proto__":{"headline":"Evil"}}},"__proto__":{"polluted":1}}')]).category('own');
  assert.equal(own.polluted ?? {}.polluted, undefined);
  assert.notEqual(own.copy.en.headline, 'Evil');
});

test('endless lists in a category or in extra fields are refused quickly', () => {
  const items = Array.from({ length: 20_000 }, (_, i) => ({ id: `o${i}`, key: `k${i.toString(36)}`, type: 'choice' }));
  fastly(() => assert.equal(normalizeExtraFields(items).length, 8), 'extra fields');
  fastly(() => assert.equal(normalizeExtraFields([{ key: 'gift', type: 'choice', options: items }])[0].options.length, 12), 'options');
  fastly(() => assert.ok(validateExtraFields(items).length < 40), 'the check of extra fields');
  fastly(() => assert.ok(validateCategory({ form: { required: items, optional: items }, sections: items, hosts: items }).length < 400), 'the check of a category');
});
