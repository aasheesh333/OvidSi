// Writes form_cases.json: what the page engine makes of every category, so the tests can prove that the app draws the
// same form and asks for the same things. Run again after a change in web/engine/schema:
//   node test/data/fixtures/make_form_cases.mjs
import { writeFileSync } from 'node:fs';
import {
  REGISTRY, createRegistry, normalizeCategory, normalizeDetails, normalizeExtraFields, normalizeExtraValues, validateExtraValues,
} from '../../../../web/engine/index.js';

/** The app speaks English for now, so { en, hi } becomes its English text. */
const english = (value) => {
  if (Array.isArray(value)) return value.map(english);
  if (value === null || typeof value !== 'object') return value;
  const keys = Object.keys(value);
  if (keys.length === 2 && keys.includes('en') && keys.includes('hi')) return value.en;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, english(inner)]));
};

/** Where a value is stored is tested apart, field by field. */
const withoutPaths = (form) => ({
  ...form, sections: form.sections.map((section) => ({ ...section, fields: section.fields.map(({ path, ...field }) => field) })),
});
const SHAPES = ['couple', 'single'];
// Many combinations give the same form, so each form is written once and named by its place in "bodies".
const bodies = [];
const placeOf = (body) => {
  const text = JSON.stringify(body);
  return bodies.includes(text) ? bodies.indexOf(text) : bodies.push(text) - 1;
};
/** asked: what the app asks for. is: the category and shape the engine made of it. */
const formOf = (registry, category, hosts, options) => {
  const { category: id, hosts: shape, child, ...body } = english(withoutPaths(registry.form(category, hosts, options)));
  return { category, hosts, ...options, is: { category: id, hosts: shape, child }, body: placeOf(body) };
};
const formsOf = (registry, ids) => ids.flatMap((category) => SHAPES.flatMap((hosts) => [false, true].map((child) => formOf(registry, category, hosts, { child }))));
const both = (en, hi) => ({ en, hi });

// ---- categories as the admin panel stores them ----

const kitty = normalizeCategory({
  id: 'kitty_party', group: 'party', label: both('Kitty party', 'किटी पार्टी'), icon: 'coffee', hosts: ['single'], order: 95, uses: ['host'],
  form: {
    required: ['name1', 'date', 'venueName'],
    optional: ['headline', 'welcome', 'time', 'dressCode', 'contactName', 'contactPhone', 'photos', 'cover', 'events', 'reveal', 'language', 'showCountdown', 'showRsvp', 'showGallery'],
    startOff: ['showCountdown'],
    titles: { people: both('The host', 'मेज़बान') },
    labels: { name1: both('Host', 'मेज़बान'), venueName: both('Whose home', 'किसके घर') },
    examples: { name1: 'Nisha', welcome: 'Tea, tambola and all the news.' },
    suggested: { time: '16:00' },
    addEvent: both('Add a round', 'एक दौर जोड़ें'),
  },
  copy: {
    en: { headline: 'Kitty party', lead: 'This month at', until: 'Until the kitty', today: 'The kitty is today', invitation: 'Kitty party invitation' },
    hi: { headline: 'किटी पार्टी', lead: 'इस महीने', until: 'किटी में बचे हैं', today: 'आज किटी है', invitation: 'किटी पार्टी का निमंत्रण' },
  },
  eventSuggestions: [{ title: both('Tambola', 'तंबोला'), time: '16:30', dayOffset: 0 }, { title: both('High tea', 'चाय'), time: '17:30', dayOffset: 0 }],
});

const stored = [
  kitty,
  // A built-in category changes only in what the document holds.
  {
    id: 'birthday', group: 'no such group', order: 5,
    form: { required: ['name1', 'date', 'venueName', 'showRsvp'], labels: { age: both('Age now', 'अभी की उम्र') }, hints: { age: '' }, startOff: ['showScratch'] },
    copy: { en: { headline: 'Birthday party', headlineWithAge: { 1: 'First birthday', other: 'turns {age}', bad: 'no' } } },
  },
  // A short document: the rest comes from the general invitation.
  { id: 'farewell', label: 'Farewell', hosts: ['single', 'couple', 'crowd'], form: { optional: ['welcome', 'time', 'venueName', 'showRsvp'] } },
  // What cannot be read is left out, and the built-in category stays as it was.
  { id: 'wedding', label: 42, form: 'none', hosts: ['nobody'], order: -1, icon: 'Not An Icon', eventSuggestions: 'none' },
  {
    id: 'haldi',
    form: {
      labels: { name1: 7, nope: both('x', 'y'), family1: { hi: 'सिर्फ़ हिंदी' } },
      titles: { people: 'Just a text', nowhere: both('x', 'y') },
      examples: { age: '12345', name1: '  Spaced   out  ' },
      options: { hostSide: { both: both('Everyone', 'सब'), nobody: both('q', 'q') }, name1: { a: both('b', 'c') } },
      suggested: { time: '25:99' },
      addEvent: { hi: 'रस्म' },
      variants: { single: { labels: { name1: both('Solo', 'अकेले') } }, weird: { labels: { name1: both('Never', 'कभी नहीं') } } },
    },
    eventSuggestions: [{ title: 'One' }, { time: '10:00' }, { title: both('Two', 'दो'), time: '7', dayOffset: 99 }, null],
  },
  null, 42, 'text', [], { id: 'Bad Id' }, { id: 'x' }, { label: 'No id' },
];
const live = createRegistry(stored);

// ---- what a template asks on top ----

const questions = [
  { key: 'returnGift', type: 'text', label: both('Return gift note', 'रिटर्न गिफ़्ट'), hint: 'Shown under the plan.', required: true, max: 80 },
  { key: 'theme', type: 'choice', label: both('Theme', 'थीम'), required: true, options: [{ id: 'jungle', label: both('Jungle', 'जंगल') }, { id: 'space', label: both('Space', 'अंतरिक्ष') }] },
  { key: 'replyBy', type: 'date', label: both('Reply by', 'जवाब की तारीख़'), required: true },
  { key: 'plusOnes', type: 'toggle', label: both('Guests may bring a friend', 'मेहमान किसी को ला सकते हैं'), required: true },
  { key: 'seats', type: 'number', label: both('Seats', 'सीटें'), max: 500 },
  { key: 'map', type: 'url', label: both('Parking map', 'पार्किंग का नक्शा') },
  { key: 'note', type: 'longtext', label: both('A note', 'संदेश') },
  { key: 'starts', type: 'time', label: both('Doors open', 'दरवाज़े खुलेंगे') },
];
const extraFields = [
  questions,
  [
    { key: 'ok', type: 'colour', label: 'Only English' }, { key: 'ok', type: 'text' }, { key: 'name1' }, { key: 'toString' }, { key: 'Bad' }, { key: 'x' }, null,
    { key: 'pick', type: 'choice', options: [{ id: 'bad id' }] }, { key: 'sure', type: 'toggle', required: true, max: 5 },
    { key: 'many', type: 'choice', label: { hi: 'चुनें' }, options: [{ id: 'a' }, { id: 'a', label: 'Twice' }, { id: 'b', label: both('Bee', 'बी') }] },
    { key: 'long', type: 'longtext', max: 5000, hint: '  A hint  ' }, { key: 'count', type: 'number', max: -1 },
  ],
  Array.from({ length: 10 }, (_, i) => ({ key: `field${i}`, type: 'text' })),
  'none', undefined,
];

const twenty = Object.fromEntries(Array.from({ length: 22 }, (_, i) => [`old${String(i).padStart(2, '0')}`, `answer ${i}`]));
const answers = [
  { raw: { returnGift: '  A small plant  ', theme: 'space', replyBy: '2027-02-01', plusOnes: false, seats: 40, map: 'https://example.com/map', note: 'Line one\n\n\n\nLine two', starts: '18:30' }, fields: questions },
  { raw: { returnGift: 'x'.repeat(81), theme: 'sea', replyBy: 'soon', plusOnes: 'yes', seats: 501, map: 'http://example.com', note: 7, starts: '7 pm' }, fields: questions },
  { raw: { returnGift: '   ', seats: 0, plusOnes: true }, fields: questions },
  { raw: { ...twenty, theme: 'jungle', returnGift: 'Kept first' }, fields: questions },
  { raw: { ...twenty, 'bad key': 1, name1: 'taken', toString: 'taken', big: 1e12, inner: { a: 1 }, list: [1], nothing: null, empty: '', zero: 0, no: false }, fields: [] },
  { raw: 'none', fields: questions }, { raw: null, fields: 'none' },
];

// ---- what is still missing before a page can go live ----

const kids = { id: 'kids_one', occasions: ['birthday'], hosts: 'single', style: 'kids', needs: ['venueName', 'cover', 'events', 'reveal', 'age', 'showRsvp', 'nope'], extraFields: questions };
const missing = [
  { details: {}, template: undefined },
  { details: { schema: 2, occasion: 'birthday', hosts: 'single' }, template: kids },
  { details: { schema: 2, occasion: 'birthday', hosts: 'single', name1: 'Aarav', date: '2027-03-01', age: 5, venueName: 'Hall', extra: { theme: 'jungle', returnGift: '  ', plusOnes: false } }, template: kids },
  { details: { schema: 2, occasion: 'housewarming', hosts: 'single' }, template: { id: 'home_one', occasions: ['housewarming'], hosts: 'single', needs: ['hashtag', 'name2', 'time'] } },
  { details: { schema: 2, occasion: 'kitty_party', hosts: 'single' }, template: { id: 'kitty_one', occasions: ['kitty_party'], hosts: 'single' } },
  { details: { schema: 2, occasion: 'nobody_knows', hosts: 'couple', name1: 'A' }, template: undefined },
].map(({ details, template }) => {
  const clean = { ...normalizeDetails(details, live), extra: normalizeExtraValues(details.extra, normalizeExtraFields(template?.extraFields)) };
  return { details: clean, template: template ?? null, missing: live.requiredMissing(clean, clean.occasion, template) };
});

const ages = [0, 1, 5, 12, 13, 21, 25, 40, 50, 101];
const summary = ({ id, label, group, icon, hosts, order }) => ({ id, label: label.en, group, icon, hosts, order });

const cases = {
  forms: formsOf(REGISTRY, REGISTRY.categories.map(({ id }) => id)),
  needs: [
    formOf(REGISTRY, 'party', 'couple', { child: false, needs: ['story', 'nearby', 'family2', 'hashtag', 'cover', 'showRsvp', 'nope', 7] }),
    formOf(REGISTRY, 'babyshower', 'single', { child: false, needs: ['story', 'nearby', 'family2', 'showStory'] }),
    formOf(REGISTRY, 'birthday', 'single', { child: true, needs: ['age', 'time', 'events'] }),
  ],
  live: {
    stored,
    categories: live.categories.map(summary),
    groups: english(live.groups),
    forms: formsOf(live, ['kitty_party', 'birthday', 'farewell', 'wedding', 'haldi', 'nobody_knows']),
  },
  builtIn: { categories: REGISTRY.categories.map(summary), groups: english(REGISTRY.groups) },
  headlines: [...REGISTRY.categories.map(({ id }) => [REGISTRY, id]), ...['kitty_party', 'birthday', 'nobody_knows'].map((id) => [live, id])]
    .flatMap(([registry, id]) => ages.map((age) => ({ live: registry === live, occasion: id, age, en: registry.headline(id, 'en', age), hi: registry.headline(id, 'hi', age) }))),
  children: REGISTRY.categories.flatMap(({ id }) => [0, 1, 12, 13].flatMap((age) => ['kids', 'floral', ''].map((style) => ({
    occasion: id, age, style, child: REGISTRY.isForChild({ occasion: id, age }, style),
  })))),
  missing,
  extraFields: extraFields.map((raw) => ({ raw: raw ?? null, clean: english(normalizeExtraFields(raw)) })),
  extraValues: answers.map(({ raw, fields }) => ({
    raw, fields, clean: normalizeExtraValues(raw, normalizeExtraFields(fields)), problems: validateExtraValues(raw, fields),
  })),
};

// One line for each part and for each form, so a change shows as a short difference.
const line = ([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`;
writeFileSync(new URL('form_cases.json', import.meta.url), `{\n"bodies": [\n${bodies.join(',\n')}\n],\n${Object.entries(cases).map(line).join(',\n')}\n}\n`);
