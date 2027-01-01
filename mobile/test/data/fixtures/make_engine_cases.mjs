// Writes engine_cases.json: documents and what the page engine makes of them, so the tests can prove that the
// app reads every document the same way. Run again after a change in web/engine:
//   node test/data/fixtures/make_engine_cases.mjs
import { writeFileSync } from 'node:fs';
import { OCCASIONS, normalizeDetails, normalizeTemplate } from '../../../../web/engine/index.js';
import { clockTime, longDate } from '../../../../web/engine/dates.js';
import { defaultHeadline } from '../../../../web/engine/occasions.js';
import { ALIASES, aliasOf } from '../../../../web/templates/aliases.js';

const old = {
  userId: 'u1', templateId: 'ayodhya_mandir_classic', templateTier: 'free', paid: false, slug: 'ananya-rohan', hostSide: 'groom',
  brideName: 'Ananya', groomName: 'Rohan', familyBlessing: 'Together with their families', weddingDateMillis: 1797552000000,
  weddingDateLabel: '18 December 2026', openingStyle: 'envelope', primaryVenueName: 'City Palace Courtyard, Udaipur',
  primaryVenueMapQuery: 'City Palace, Udaipur', welcomeMessage: 'With joy in our hearts', videoLink: '',
  wardrobeGuide: 'Haldi: Sunshine Yellow • Sangeet: Glam • Wedding: Royal Ethnic', nearbyPlaces: 'Lake Pichola • City Palace Museum | Fort',
  showCountdown: true, showScratchDate: false, showRsvpSection: true,
  events: [
    { title: 'Haldi', dateLabel: '17 Dec 2026', timeLabel: '10:30 AM', venue: 'Veranda', dressCode: 'Yellow', mapQuery: 'Udaipur' },
    { title: 'Pheras', dateLabel: 'Dec 18th, 2026', timeLabel: '6 PM', venue: 'Lawn', dressCode: '', mapQuery: '' },
    { title: '', dateLabel: 'soon', timeLabel: '', venue: '', dressCode: '', mapQuery: '' },
  ],
};

const full = {
  schema: 2, occasion: 'birthday', hosts: 'single', name1: '  Aarav\u202E  Kumar ', name2: 'ignored', hostSide: 'first', age: 5.9,
  headline: 'is turning\nfive', family1: 'Priya', family2: '', blessing: 'Line one  \n\n\n\nLine two', welcome: '', story: 'x'.repeat(900),
  date: '2027-02-30', time: '25:00', tz: 'Asia/Dubai', venueName: 'Hall', venueQuery: '', dressCode: 'Blue\r\nGreen', nearby: 'Park,\nLake',
  film: 'https://example.com', hashtag: '##Aarav Turns 5!', contactName: 'Kavita', contactPhone: '+91 98765-43210 ext',
  photos: ['a1', 'a1', 'bad id', 7, 'b2'], cover: 'a1', language: 'hi', reveal: 'lotus', modules: { rsvp: false, story: 'no' },
  events: [{ title: 'Cake', date: '2027-02-14', time: '17:00', venue: 'Hall', dress: '', query: '' }, { venue: 'no title' }, null],
};

const details = [
  {}, null, old, { ...old, weddingDateLabel: 'soon' }, { brideName: 'A', events: 'none' }, full,
  { ...full, occasion: 'unknown', hosts: 'many', age: 200, film: 'http://example.com/a', contactPhone: '12', language: 'fr', reveal: 'boom', photos: 'x' },
  { ...full, age: '30', film: 'https://user:pw@example.com', hashtag: 'हल्दी की रात', name1: 'अनन्या 🎉', tz: '', date: '2027-02-14' },
  { schema: 2, occasion: 'haldi', name1: 42, name2: 'Rohan', film: 'https://youtu.be/abc?x=1', events: Array.from({ length: 15 }, (_, i) => ({ title: `E${i}` })) },
  ...OCCASIONS.map(({ id }) => ({ schema: 2, occasion: id, name1: 'Name' })),
];

const templates = [
  {}, { id: 'one', name: 'One', occasions: ['party', 'nope'], tier: 'free', card: 'night', order: 3, palette: { ink: '#102030' }, art: { layers: [{ src: 'db:abc', depth: 2, anim: 'sway' }, { src: '../x.webp' }] }, nameBox: { x: 5, w: 200 }, reveal: 'scroll', ambient: 'snow', defaults: { events: [{ title: 'Doors', dayOffset: 99, time: '9' }, {}] } },
  { id: 'Old1', name: 'Old', subtitle: 'S', culture: 'NIKAH_WALIMA', tier: 'pro', artworkKey: 'nikah_heritage', primaryHex: '#0C4733', accentHex: '#C6922E', surfaceHex: '#FAF6F0', openingStyle: 'arch', ambientEffect: 'starlight', fontStyle: 'cinzel' },
];

const aliases = [...Object.keys(ALIASES.exact), ...Object.keys(ALIASES.bySuffix).map((suffix) => `set_${suffix}`), 'blush_peony', 'plain'];

writeFileSync(new URL('engine_cases.json', import.meta.url), `${JSON.stringify({
  details: details.map((raw) => ({ raw, clean: normalizeDetails(raw) })),
  templates: templates.map((raw) => ({ raw, clean: normalizeTemplate(raw) })),
  dates: ['2026-12-18', '2027-02-14', '2027-08-01'].map((date) => ({ date, en: longDate(date, 'en'), hi: longDate(date, 'hi') })),
  times: ['00:00', '06:30', '12:00', '15:45', '18:00', '23:05'].map((time) => ({ time, en: clockTime(time, 'en'), hi: clockTime(time, 'hi') })),
  headlines: OCCASIONS.flatMap(({ id }) => [0, 1, 5, 25, 50].map((age) => ({ occasion: id, age, en: defaultHeadline(id, 'en', age) }))),
  occasions: OCCASIONS.map(({ id, label, group, hosts, icon }) => ({ id, label: label.en, group, hosts, icon })),
  aliases: { table: ALIASES, today: Object.fromEntries(aliases.map((id) => [id, aliasOf(id)])) },
}, null, 1)}\n`);
