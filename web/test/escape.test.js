import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, normalizeDetails, OCCASIONS, REVEALS, renderPage, sampleDetails } from '../engine/index.js';

const HOSTILE = `"'><img src=x onerror=alert(1)></script></style><svg onload=alert(1)>\${1}\u2028&{}`;
const hostileDetails = () => ({
  ...sampleDetails('wedding', CATALOG[0]),
  ...Object.fromEntries(['name1', 'name2', 'headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'venueName', 'venueQuery', 'dressCode', 'nearby', 'contactName'].map((key) => [key, HOSTILE])),
  contactPhone: `98765 43210${HOSTILE}`, hashtag: HOSTILE, film: `https://example.com/${HOSTILE}`, photos: [HOSTILE, 'safe'], cover: 'safe', date: '2027-12-18', time: '18:00',
  events: [{ title: HOSTILE, date: HOSTILE, time: HOSTILE, venue: HOSTILE, dress: HOSTILE, query: HOSTILE }],
});
const hostileTemplate = () => ({
  ...CATALOG[0], name: HOSTILE, subtitle: HOSTILE, palette: { ink: HOSTILE, accent: 'red;}', surface: '#FFF', wash: '#12345G' },
  fonts: { display: HOSTILE, heading: '__proto__', scale: HOSTILE }, art: { layers: [{ src: HOSTILE }, { src: '../../x.webp' }, { src: '//evil.example/x.webp' }], tint: HOSTILE, tintOpacity: 1 },
  nameBox: { x: HOSTILE, y: '1;', w: null }, ambient: HOSTILE, reveal: 'constructor', card: HOSTILE,
});

// The same in the words of the old app.
const oldDetails = () => ({
  ...Object.fromEntries(['brideName', 'groomName', 'hostSide', 'familyBlessing', 'openingStyle', 'primaryVenueName', 'primaryVenueMapQuery', 'welcomeMessage', 'wardrobeGuide', 'nearbyPlaces'].map((key) => [key, HOSTILE])),
  weddingDateLabel: `18 December 2026 ${HOSTILE}`, weddingDateMillis: HOSTILE, videoLink: `https://example.com/${HOSTILE}`, coverPhotoUri: HOSTILE,
  events: [{ title: HOSTILE, dateLabel: `17 Dec 2026${HOSTILE}`, timeLabel: `10 AM${HOSTILE}`, venue: HOSTILE, dressCode: HOSTILE, mapQuery: HOSTILE }],
});
const oldTemplate = () => Object.fromEntries(['id', 'name', 'subtitle', 'culture', 'tier', 'artworkKey', 'primaryHex', 'accentHex', 'surfaceHex', 'openingStyle', 'ambientEffect', 'fontStyle'].map((key) => [key, HOSTILE]));

function assertSafe(html) {
  assert.equal(html.match(/<script/g)?.length ?? 0, 1);
  assert.equal(html.match(/<\/script/g)?.length ?? 0, 1);
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<svg onload/);
  const markup = html.replace(/<script[\s\S]*<\/script>/, '').replace(/<style[\s\S]*?<\/style>/g, '');
  for (const tag of markup.match(/<[a-z][^>]*>/gi)) {
    const attributes = tag.replace(/"[^"]*"/g, '""');
    assert.doesNotMatch(attributes, /\s(?:on\w+|style)=/i, tag);
  }
  assert.doesNotMatch(markup, /(?:href|src)="(?!https:\/\/|tel:|data:,|#|\.\/|assets\/|\/photos\/)[^"]*"/);
}

test('hostile values stay text in every field, new or old', () => {
  for (const [template, details] of [[hostileTemplate(), hostileDetails()], [oldTemplate(), oldDetails()]]) {
    for (const [lang, mode] of [['en', 'live'], ['hi', 'live'], ['en', 'preview'], ['hi', 'preview']]) {
      assertSafe(renderPage({
        template, details, slug: HOSTILE, mode, lang, nonce: HOSTILE, assetBase: 'assets',
        photoUrl: (id) => `/photos/${id}?${HOSTILE}`, rsvpUrl: HOSTILE, canonicalUrl: `https://a.ovidsi.com/${HOSTILE}`, ogImage: HOSTILE,
      }));
    }
  }
});

test('every entrance and occasion renders without blocked markup', () => {
  for (const { id } of REVEALS) assertSafe(renderPage({ template: CATALOG[0], details: { ...hostileDetails(), reveal: id }, assetBase: 'assets', photoUrl: (p) => `/photos/${p}`, rsvpUrl: '/rsvp', nonce: 'abcdefgh12345678' }));
  for (const { id } of OCCASIONS) assertSafe(renderPage({ template: CATALOG[0], details: sampleDetails(id, CATALOG[0]), assetBase: 'assets', rsvpUrl: '/rsvp' }));
});

test('only https film links survive', () => {
  for (const film of ['javascript:alert(1)', 'http://example.com', 'https://user:pass@example.com', ' data:text/html,x', 'https://localhost', '//example.com']) {
    assert.equal(normalizeDetails({ film }).film, '', film);
  }
  assert.equal(normalizeDetails({ film: 'https://example.com/a?b=1' }).film, 'https://example.com/a?b=1');
});

test('the nonce reaches the style and script elements, and nothing odd is accepted as one', () => {
  const html = renderPage({ template: CATALOG[0], details: {}, nonce: 'abcdefgh12345678' });
  assert.equal(html.match(/<style nonce="abcdefgh12345678">/g).length, 2);
  assert.equal(html.match(/<script nonce="abcdefgh12345678">/g).length, 1);
  assert.doesNotMatch(renderPage({ template: CATALOG[0], details: {}, nonce: 'a"b' }), /nonce=/);
});

test('sections without content are not there, and the signature is plain text', () => {
  const empty = renderPage({ template: CATALOG[0], details: { name1: 'Asha', hosts: 'single' }, watermark: false });
  for (const part of ['ov-count"', 'id="ov-scratch"', 'class="ov-card ov-rise ov-events', 'id="ov-form"', 'id="ov-shots"', 'Made with OvidSi']) assert.ok(!empty.includes(part), part);
  assert.match(renderPage({ template: CATALOG[0], details: {}, watermark: true }), /<p class="ov-sign">Made with OvidSi<\/p>/);
});

test('a nonsense call still gives a page', () => {
  for (const template of [null, undefined, 7, [], { art: { layers: 'x' } }]) {
    for (const details of [null, 'x', [], { events: {}, photos: 5, modules: 3 }]) assert.match(renderPage({ template, details }), /^<!doctype html>/);
  }
});
