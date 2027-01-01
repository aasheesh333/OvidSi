import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDetails, normalizeTemplate, OCCASIONS, CATALOG, sampleDetails } from '../engine/index.js';

const OLD = {
  userId: 'u', templateId: 'royal_indian_free', templateTier: 'free', paid: false, slug: 'ananya-rohan', hostSide: 'groom',
  brideName: 'Ananya', groomName: 'Rohan', familyBlessing: '|| Shri Ganeshay Namah ||\nWith blessings', weddingDateMillis: 1797552000000,
  weddingDateLabel: '18 December 2026', openingStyle: 'curtain', primaryVenueName: 'City Palace', primaryVenueMapQuery: 'City Palace, Udaipur',
  welcomeMessage: 'Welcome', wardrobeGuide: 'Haldi: Yellow • Wedding: Ethnic', nearbyPlaces: 'Lake • Fort', videoLink: 'https://example.com/v',
  coverPhotoUri: 'content://local/1', showCountdown: true, showScratchDate: false, showRsvpSection: true,
  events: [
    { title: 'Haldi', dateLabel: '17 Dec 2026', timeLabel: '10:30 AM', venue: 'Veranda', dressCode: 'Yellow', mapQuery: 'Rambagh' },
    { title: 'Pheras', dateLabel: '18 Dec 2026', timeLabel: '6:00 PM', venue: 'Lawn', dressCode: '', mapQuery: '' },
  ],
};

test('a document of the old app becomes schema 2', () => {
  const d = normalizeDetails(OLD);
  assert.deepEqual(
    { ...d, events: undefined, modules: undefined },
    {
      schema: 2, occasion: 'wedding', hosts: 'couple', name1: 'Ananya', name2: 'Rohan', hostSide: 'second', age: 0, headline: '', family1: '', family2: '',
      blessing: '|| Shri Ganeshay Namah ||\nWith blessings', welcome: 'Welcome', story: '', date: '2026-12-18', time: '18:00', tz: 'Asia/Kolkata',
      venueName: 'City Palace', venueQuery: 'City Palace, Udaipur', dressCode: 'Haldi: Yellow\nWedding: Ethnic', nearby: 'Lake, Fort', film: 'https://example.com/v',
      hashtag: '', contactName: '', contactPhone: '', photos: [], cover: '', language: 'en', reveal: 'curtain', events: undefined, modules: undefined, extra: {},
    },
  );
  assert.deepEqual(d.modules, { countdown: true, scratch: false, rsvp: true, gallery: true, story: true, nearby: true });
  assert.deepEqual(d.events[0], { title: 'Haldi', date: '2026-12-17', time: '10:30', venue: 'Veranda', dress: 'Yellow', query: 'Rambagh' });
  assert.equal(d.events[1].time, '18:00');
  assert.deepEqual(normalizeDetails(d), d, 'normalising twice changes nothing');
});

test('without a readable label the old date comes from its milliseconds, in India', () => {
  const d = normalizeDetails({ brideName: 'A', groomName: 'B', weddingDateLabel: 'soon', weddingDateMillis: Date.UTC(2026, 11, 17, 20, 0) });
  assert.equal(d.date, '2026-12-18');
});

test('a template of the old app becomes schema 2', () => {
  const t = normalizeTemplate({
    id: 'Xy12', name: 'Custom', subtitle: 'Made by hand', culture: 'NIKAH_WALIMA', tier: 'free', artworkKey: 'nikah_heritage', primaryHex: '#124935', accentHex: '#a67c2e',
    surfaceHex: '#FAF7EC', openingStyle: 'arch', ambientEffect: 'starlight', fontStyle: 'great_vibes',
  });
  assert.equal(t.id, 'Xy12');
  assert.equal(t.style, 'nikah');
  assert.equal(t.tier, 'free');
  assert.deepEqual([t.palette.ink, t.palette.accent, t.palette.surface], ['#124935', '#A67C2E', '#FAF7EC']);
  assert.equal(t.art.layers[0].src, 'emerald_noor_nikah/back.webp');
  assert.deepEqual([t.reveal, t.ambient, t.fonts.display], ['arch', 'starlight', 'great_vibes']);
  assert.deepEqual(normalizeTemplate(t), t);
});

test('limits, wrong types and hidden characters', () => {
  const d = normalizeDetails({
    occasion: 'nope', name1: `  A\u202Esha\u0000 ${'x'.repeat(90)}`, age: 400, tz: 'Mars/Base', date: '2027-02-30', time: '25:00', hashtag: '##our day!', contactPhone: 'call me',
    photos: ['a', 'a', 'b/c', 'd', 'e', 'f', 'g', 'h', 'i'], events: Array.from({ length: 20 }, () => ({ title: 'E' })), modules: { rsvp: false },
  });
  assert.equal(d.occasion, 'nope', 'it may be a category from the database');
  assert.equal([...d.name1].length, 60);
  assert.ok(d.name1.startsWith('Asha x'));
  assert.deepEqual([d.age, d.tz, d.date, d.time, d.hashtag, d.contactPhone], [0, 'Asia/Kolkata', '', '', '#ourday', '']);
  assert.deepEqual(d.photos, ['a', 'd', 'e', 'f', 'g', 'h']);
  assert.equal(d.events.length, 12);
  assert.equal(d.modules.rsvp, false);
});

test('sample details are complete for every occasion and lie about a year ahead', () => {
  const now = Date.UTC(2027, 0, 1);
  for (const { id, hosts } of OCCASIONS) {
    const d = sampleDetails(id, { ...CATALOG[0], occasions: [id], hosts }, now);
    assert.deepEqual(normalizeDetails(d), d);
    assert.equal(d.hosts, hosts);
    assert.ok(d.name1 && (hosts === 'single' || d.name2), id);
    const days = (Date.parse(d.date) - now) / 86400000;
    assert.ok(days > 355 && days < 375, `${id} ${d.date}`);
  }
});
