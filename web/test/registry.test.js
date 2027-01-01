import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { CATALOG, DETAIL_LIMITS, normalizeDetails, validateTemplate } from '../engine/index.js';
import { SECTIONS as RENDERED } from '../engine/page/sections.js';
import {
  createRegistry, extraValue, FIELDS, fieldOf, normalizeCategory, normalizeExtraFields, normalizeExtraValues, REGISTRY, TYPES, validateCategory,
  validateExtraFields, validateExtraValues,
} from '../engine/schema/registry.js';
import { docsTables, fillTables } from '../engine/schema/docs-tables.js';
import { SCHEMAS, schemaText } from '../engine/schema/schemas.js';
import stored from '../engine/schema/categories.json' with { type: 'json' };

const SCHEMA_FOLDER = fileURLToPath(new URL('../engine/schema/', import.meta.url));
const ids = (items) => items.map((item) => item.id);
const fieldsOf = (form) => form.sections.flatMap((section) => section.fields);
const HINDI = /[\u0900-\u097F]/;

// ---- the built-in list ----

test('the built-in categories stand in their order, each in a group, with the general invitation last', () => {
  assert.deepEqual(Object.fromEntries(REGISTRY.groups.map(({ id, categories }) => [id, categories.join(' ')])), {
    wedding: 'wedding savethedate engagement haldi mehendi sangeet reception anniversary', birthday: 'birthday', party: 'party garba', baby: 'babyshower naming', home: 'housewarming pooja', other: 'invitation',
  });
  assert.equal(REGISTRY.categories.at(-1).id, 'invitation');
  for (const { id, hosts } of REGISTRY.categories) assert.equal(hosts[0], ['birthday', 'party', 'garba', 'naming', 'housewarming', 'pooja', 'invitation'].includes(id) ? 'single' : 'couple', id);
});

test('the line under the names follows the category and the age', () => {
  const says = (id, lang, ...ages) => ages.map((age) => REGISTRY.headline(id, lang, age));
  assert.deepEqual(says('birthday', 'en', 0, 1, 12, 13, 50, 101), ['Birthday celebration', 'is turning one', 'is turning twelve', 'is turning 13', 'is turning fifty', 'is turning 101']);
  assert.deepEqual(says('birthday', 'hi', 0, 1, 10, 11), ['का जन्मदिन', 'का पहला जन्मदिन', 'का दसवाँ जन्मदिन', 'का 11वाँ जन्मदिन']);
  assert.deepEqual(says('anniversary', 'en', 0, 1, 25), ['Wedding anniversary', 'One year together', '25 years together']);
  assert.deepEqual(says('anniversary', 'hi', 1, 25), ['साथ का पहला साल', 'साथ के 25 साल']);
  assert.deepEqual(says('wedding', 'en', 0, 30), ['are getting married', 'are getting married']);
  for (const { id } of REGISTRY.categories) assert.deepEqual([...REGISTRY.sections(id)].sort(), Object.keys(RENDERED).sort(), `every part of the page has its place for ${id}`);
});

test('fields are those of the details, with the same limits', () => {
  const details = normalizeDetails({});
  const paths = FIELDS.map((field) => (field.path ?? field.id).split('.'));
  assert.deepEqual([...new Set(paths.map(([key]) => key))].sort(), Object.keys(details).filter((key) => !['schema', 'occasion', 'hosts', 'tz', 'extra'].includes(key)).sort());
  assert.deepEqual(paths.filter(([key]) => key === 'modules').map(([, key]) => key).sort(), Object.keys(details.modules).sort());
  assert.deepEqual(Object.fromEntries(FIELDS.filter((field) => field.max && field.id !== 'age').map((field) => [field.id, field.max])), DETAIL_LIMITS);
  for (const { id, max, type } of FIELDS.filter((field) => ['text', 'longtext'].includes(field.type) && field.id !== 'hashtag')) {
    const kept = normalizeDetails({ hosts: 'couple', [id]: `a\nb${'x'.repeat(max)}` })[id];
    assert.equal(kept.length, max, id);
    assert.equal(kept.includes('\n'), type === 'longtext', `${id} keeps line breaks`);
  }
  assert.deepEqual([normalizeDetails({ age: fieldOf('age').max }).age, normalizeDetails({ age: fieldOf('age').max + 1 }).age], [fieldOf('age').max, 0]);
  const { item } = fieldOf('events');
  const long = Object.fromEntries(item.map((part) => [part.id, 'x'.repeat(900)]));
  const [event] = normalizeDetails({ events: [long] }).events;
  assert.deepEqual(ids(item).sort(), Object.keys(event).sort());
  for (const { id, max } of item.filter((part) => part.max)) assert.equal(event[id].length, max, id);
});

test('sample people fit the style and the category', () => {
  const names = (id, options) => { const { name1, name2, family1 } = REGISTRY.sample(id, options); return [name1, name2, family1]; };
  assert.deepEqual(names('wedding', { style: 'nikah' }), ['Zoya', 'Armaan', 'Farah and Imran Siddiqui']);
  assert.deepEqual(names('wedding', { style: 'no such style' }), ['Meera', 'Arjun', 'Sunita and Rajesh Sharma']);
  assert.deepEqual(names('garba', { style: 'festive' }).slice(0, 2), ['The Patel family', '']);
  for (const { id } of REGISTRY.categories) assert.ok(id === 'savethedate' || REGISTRY.sample(id).events.length >= 2, id);
});

// ---- the form ----

test('every form asks for a name and a date, and has words in both languages', () => {
  for (const { id } of REGISTRY.categories) {
    for (const hosts of ['couple', 'single']) {
      for (const child of [false, true]) {
        const form = REGISTRY.form(id, hosts, { child });
        const fields = fieldsOf(form);
        const where = `${id} ${hosts} ${child}`;
        assert.equal(form.hosts, hosts);
        assert.equal(new Set(ids(fields)).size, fields.length, where);
        assert.deepEqual(ids(fields.filter((field) => field.required)), hosts === 'couple' ? ['name1', 'name2', 'date'] : ['name1', 'date'], where);
        assert.equal(fields.some((field) => ['name2', 'hostSide', 'family2'].includes(field.id)), hosts === 'couple', where);
        for (const [field, toggle] of [['story', 'showStory'], ['nearby', 'showNearby']]) {
          assert.equal(ids(fields).includes(field), ids(fields).includes(toggle), `${where} ${field}`);
          assert.equal(form.modules[field], ids(fields).includes(field), `${where} ${field}`);
        }
        for (const label of [...form.sections.map((section) => section.title), ...fields.map((field) => field.label), ...form.eventSuggestions.map((event) => event.title)]) {
          assert.ok(label.en && HINDI.test(label.hi), `${where} ${label.en}`);
        }
        for (const field of fields) {
          assert.ok(TYPES.includes(field.type), field.id);
          if (['text', 'longtext', 'number', 'url', 'phone'].includes(field.type)) assert.ok(field.example && [...field.example].length <= field.max, `${where} ${field.id}`);
          if (field.type === 'choice') assert.ok(field.options.length >= 2, field.id);
        }
        assert.ok(form.eventSuggestions.length > 0 && form.eventSuggestions.every((event) => event.time), where);
      }
    }
  }
});

test('the form speaks differently for one name, for two and for a child', () => {
  const label = (form, id) => fieldsOf(form).find((field) => field.id === id)?.label.en;
  const wedding = REGISTRY.form('wedding');
  assert.deepEqual(['name1', 'name2', 'family1', 'family2', 'date'].map((id) => label(wedding, id)), ["Bride's name", "Groom's name", "Bride's family", "Groom's family", 'Wedding date']);
  assert.deepEqual(fieldsOf(wedding).find((field) => field.id === 'hostSide').options.map((option) => option.label.en), ['Both families', "Bride's side", "Groom's side"]);
  assert.equal(label(REGISTRY.form('wedding', 'single'), 'name1'), 'Name');
  assert.equal(label(REGISTRY.form('birthday', 'single'), 'name1'), 'Name');
  const child = REGISTRY.form('birthday', 'single', { child: true });
  assert.deepEqual([label(child, 'name1'), label(child, 'family1'), child.sections[0].title.en], ["Child's name", 'Parents', 'The birthday child']);
  assert.equal(fieldsOf(child).find((field) => field.id === 'headline').example, 'is turning one');
  assert.equal(fieldsOf(child).find((field) => field.id === 'time').suggested, '16:00');
  assert.ok(child.eventSuggestions.some((event) => event.title.en === 'Magic show'));
  assert.equal(label(REGISTRY.form('birthday', 'couple', { child: true }), 'name1'), "First child's name");
  assert.equal(label(REGISTRY.form('pooja'), 'showStory'), 'About the pooja');
  assert.equal(label(REGISTRY.form('wedding'), 'events'), 'Ceremonies');
  assert.equal(REGISTRY.form('pooja').modules.scratch, false);
  assert.equal(REGISTRY.form('wedding').modules.scratch, true);

  assert.equal(REGISTRY.isForChild({ occasion: 'birthday', age: 5 }), true);
  assert.equal(REGISTRY.isForChild({ occasion: 'birthday', age: 50 }, 'kids'), false);
  assert.equal(REGISTRY.isForChild({ occasion: 'birthday' }, 'kids'), true);
  assert.equal(REGISTRY.isForChild({ occasion: 'wedding', age: 5 }, 'kids'), false);
});

test('what a template needs is asked and required as well', () => {
  const form = REGISTRY.form('party', 'single', { needs: ['story', 'family2', 'nothing'] });
  assert.deepEqual(ids(fieldsOf(form).filter((field) => field.required)), ['name1', 'story', 'date']);
  assert.ok(ids(fieldsOf(form)).includes('showStory') && form.modules.story);
});

// ---- language and rules of the product ----

test('texts are plain, Hindi is Hindi, and baby categories never hint at boy or girl', () => {
  const all = readFileSync(`${SCHEMA_FOLDER}fields.json`, 'utf8') + JSON.stringify(stored);
  assert.doesNotMatch(all.replace(/\\[nu]/g, ''), /[!\u2013\u2014]/);
  const baby = stored.categories.filter((category) => category.group === 'baby').map((category) => [category, REGISTRY.category(category.id)]);
  assert.equal(baby.length, 2);
  assert.doesNotMatch(JSON.stringify(baby), /\b(boys?|girls?|sons?|daughters?|princes?|princess|he|she|his|her)\b|बेटा|बेटी|लड़का|लड़की/i);
  for (const { id } of REGISTRY.categories) {
    const [en, hi] = [REGISTRY.copy(id, 'en'), REGISTRY.copy(id, 'hi')];
    assert.ok(Object.values(hi).every((word) => HINDI.test(word)) && !Object.values(en).some((word) => HINDI.test(word)), id);
  }
});

// ---- categories from the database ----

const KITTY = {
  id: 'kitty_party', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'coffee', hosts: ['single'], order: 105, status: 'live',
  form: { required: ['name1', 'date'], optional: ['welcome', 'time', 'venueName', 'events'], labels: { name1: { en: 'Host', hi: 'मेज़बान' } } },
  copy: {
    en: { headline: 'Kitty party', lead: 'Join us on', until: 'Until we meet', today: 'We meet today', invitation: 'Kitty party invitation' },
    hi: { headline: 'किटी पार्टी', lead: 'किटी पार्टी', until: 'मिलने में बचे हैं', today: 'आज किटी पार्टी है', invitation: 'किटी पार्टी का निमंत्रण' },
  },
  sections: ['intro', 'events'],
};

test('a category from the database joins the others', () => {
  assert.deepEqual(validateCategory(KITTY), []);
  const registry = createRegistry([KITTY]);
  assert.deepEqual(registry.group('party').categories, ['party', 'kitty_party', 'garba']);
  assert.ok(registry.has('kitty_party') && !REGISTRY.has('kitty_party'));
  assert.deepEqual(ids(fieldsOf(registry.form('kitty_party', 'couple'))), ['name1', 'welcome', 'date', 'time', 'venueName', 'events']);
  assert.equal(registry.copy('kitty_party', 'en').rsvp, 'Will you join us', 'shared words fill the gaps');
  assert.equal(registry.sections('kitty_party').length, REGISTRY.sections('wedding').length, 'no part of the page can get lost');
  assert.deepEqual(registry.sections('kitty_party').slice(0, 2), ['intro', 'events']);
  assert.equal(registry.sample('kitty_party').name1, 'Meera');
});

test('a stored category with a built-in id changes only what it contains', () => {
  const registry = createRegistry([{ id: 'pooja', form: { labels: { film: { en: 'Watch link', hi: 'देखने का लिंक' } } }, copy: { en: { rsvp: 'Are you coming' } } }]);
  const [before, after] = [REGISTRY.category('pooja'), registry.category('pooja')];
  assert.equal(after.form.labels.film.en, 'Watch link');
  assert.equal(after.copy.en.rsvp, 'Are you coming');
  assert.deepEqual({ ...after, form: { ...after.form, labels: null }, copy: null }, { ...before, form: { ...before.form, labels: null }, copy: null });
  assert.equal(before.form.labels.film.en, 'Live stream link', 'the built-in one is untouched');
  assert.throws(() => { before.label.en = 'x'; }, TypeError);
});

test('unknown categories, groups and types have a sensible stand-in', () => {
  for (const id of ['nope', '', undefined, null, 7, '__proto__', 'constructor', {}]) {
    assert.equal(REGISTRY.category(id).id, 'invitation');
    assert.ok(fieldsOf(REGISTRY.form(id)).length);
    assert.ok(REGISTRY.copy(id, 'xx').headline);
  }
  assert.equal(REGISTRY.group('nope').id, 'other');
  const registry = createRegistry([{ ...KITTY, group: 'sports' }]);
  assert.equal(registry.groupOf('kitty_party').id, 'other');
  assert.equal(normalizeExtraFields([{ key: 'mood', type: 'slider' }])[0].type, 'text');
  assert.equal(REGISTRY.form('wedding', 'crowd').hosts, 'couple');
});

test('nothing throws, whatever is stored', () => {
  const junk = [null, undefined, 0, -1, 1e99, Number.NaN, '', 'x'.repeat(5000), true, [], {}, [null], { en: 5 }, [{}], { title: null }, [[]], { id: [] }];
  const keys = [...Object.keys(stored.categories[0]), 'form', 'copy'];
  for (const bad of junk) {
    for (const key of keys) {
      const raw = { ...KITTY, [key]: bad };
      const registry = createRegistry([raw, bad]);
      for (const { id } of registry.categories) assert.ok(fieldsOf(registry.form(id)).length && registry.copy(id, 'en').headline && registry.sample(id).name1);
      assert.ok(Array.isArray(validateCategory(raw)));
    }
    for (const key of Object.keys(stored.categories[0].form)) {
      const raw = { ...KITTY, form: { ...KITTY.form, [key]: bad, variants: { single: { [key]: bad, eventSuggestions: bad } } } };
      assert.ok(fieldsOf(createRegistry([raw]).form('kitty_party', 'single', { child: true })).length);
      assert.ok(Array.isArray(validateCategory(raw)));
    }
    createRegistry(bad);
    normalizeCategory(bad);
    validateCategory(bad);
    REGISTRY.form('birthday', bad, bad);
    REGISTRY.headline('birthday', bad, bad);
    REGISTRY.sample(bad, bad);
    REGISTRY.isForChild(bad, bad);
    REGISTRY.requiredMissing(bad, bad, bad);
    REGISTRY.requiredMissing({ extra: bad, modules: bad }, 'wedding', { needs: bad, extraFields: bad });
    REGISTRY.requiredMissing({}, 'wedding', { needs: [bad], extraFields: [bad, { key: 'mood', type: 'choice', options: bad, label: bad, max: bad }] });
    normalizeExtraValues({ mood: bad });
    validateExtraFields(bad);
    validateExtraFields([bad]);
    validateExtraValues(bad, [{ key: 'mood', type: 'url' }, bad]);
  }
});

test('built-in categories are valid, written short and written out in full', () => {
  for (const category of stored.categories) {
    assert.deepEqual(validateCategory(category), [], category.id);
    assert.deepEqual(validateCategory(REGISTRY.category(category.id)), [], `${category.id} in full`);
    assert.deepEqual(normalizeCategory(REGISTRY.category(category.id)), REGISTRY.category(category.id), `${category.id} reads back the same`);
  }
});

test('validateCategory says what is wrong', () => {
  const says = (change, pattern) => {
    const raw = structuredClone(KITTY);
    change(raw);
    const problems = validateCategory(raw);
    assert.ok(problems.some((problem) => pattern.test(problem)), `${pattern}: ${problems.join(' ')}`);
  };
  says((c) => { c.id = 'Kitty Party'; }, /id must be/);
  says((c) => { c.label.hi = ''; }, /name in Hindi needs/);
  says((c) => { c.group = 'sports'; }, /Unknown group "sports"/);
  says((c) => { c.icon = '<svg>'; }, /Lucide/);
  says((c) => { c.hosts = []; }, /Hosts must say/);
  says((c) => { c.hosts = ['trio']; }, /unknown value "trio"/);
  says((c) => { c.order = 'first'; }, /order must be a number/);
  says((c) => { delete c.form; }, /form is missing/);
  says((c) => { c.form.required = ['name1']; }, /must contain "date"/);
  says((c) => { c.form.required.push('welcome'); }, /as required and as optional/);
  says((c) => { c.form.required.push('showRsvp'); }, /is a switch/);
  says((c) => { c.form.optional.push('gift'); }, /unknown field "gift"/);
  says((c) => { c.form.labels.gift = { en: 'a', hi: 'b' }; }, /unknown field "gift"/);
  says((c) => { c.form.labels.name1 = { en: 'Host' }; }, /label of "name1" in Hindi/);
  says((c) => { c.form.suggested = { time: '9am' }; }, /suggested can only hold a time/);
  says((c) => { c.form.options = { reveal: { doors: { en: 'a', hi: 'b' } } }; }, /no options that can be renamed/);
  says((c) => { c.form.variants = { teen: {} }; }, /Unknown variant "teen"/);
  says((c) => { delete c.copy.hi; }, /words in Hindi are missing/);
  says((c) => { delete c.copy.en.lead; }, /English words need "lead"/);
  says((c) => { c.copy.en.headline = 'x'.repeat(81); }, /at most 80 characters/);
  says((c) => { c.copy.en.hedline = 'x'; }, /unknown name "hedline"/);
  says((c) => { c.copy.en.headlineWithAge = { other: 'turns {ageOrdinal}' }; }, /cannot use \{ageOrdinal\}/);
  says((c) => { c.sections = ['intro', 'menu']; }, /unknown section "menu"/);
  says((c) => { c.eventSuggestions = [{ title: { en: 'Tea', hi: 'चाय' }, time: '5pm' }]; }, /time must look like/);
  says((c) => { c.sample = { nickname: 'Nish' }; }, /sample value "nickname"/);
  says((c) => { c.id = 'babyshower'; c.copy.en.headline = 'Is it a boy'; }, /boy or girl/);
  assert.deepEqual(validateCategory(null), ['The category is empty.']);
});

// ---- questions of one template ----

const EXTRA = [
  { key: 'returnGift', type: 'text', label: { en: 'Return gift note', hi: 'रिटर्न गिफ़्ट' }, hint: 'Shown at the end', max: 20, required: true },
  { key: 'seats', type: 'number', label: { en: 'Seats', hi: 'सीटें' }, max: 50, required: true },
  { key: 'theme', type: 'choice', label: { en: 'Theme', hi: 'थीम' }, options: [{ id: 'retro', label: { en: 'Retro', hi: 'रेट्रो' } }, { id: 'garden', label: { en: 'Garden', hi: 'बगीचा' } }] },
  { key: 'playlist', type: 'url', label: { en: 'Playlist', hi: 'गानों की सूची' } },
  { key: 'parking', type: 'toggle', label: { en: 'Parking', hi: 'पार्किंग' } },
];

test('extra fields are completed, limited and checked', () => {
  assert.deepEqual(validateExtraFields(EXTRA), []);
  const fields = normalizeExtraFields(EXTRA);
  assert.deepEqual(normalizeExtraFields(fields), fields, 'twice is the same as once');
  assert.deepEqual(fields.map(({ key, max, required }) => [key, max, required]), [['returnGift', 20, true], ['seats', 50, true], ['theme', 0, false], ['playlist', 300, false], ['parking', 0, false]]);
  assert.equal(normalizeExtraFields(Array.from({ length: 12 }, (_, i) => ({ key: `note${i}`, type: 'text' }))).length, 8);
  assert.deepEqual(ids(normalizeExtraFields([{ key: 'story' }, { key: 'Bad key' }, { key: 'mood' }, { key: 'mood' }]).map(({ key }) => ({ id: key }))), ['mood']);

  const problems = validateExtraFields([
    { key: 'story', type: 'text', label: { en: 'a', hi: 'b' } }, { key: 'Bad', type: 'text', label: { en: 'a', hi: 'b' } }, { key: 'mood', type: 'slider' },
    { key: 'size', type: 'choice', label: { en: 'Size', hi: 'आकार' }, options: [{ id: 'one', label: { en: 'One', hi: 'एक' } }] },
    { key: 'note', type: 'text', label: { en: 'Note' }, max: 9999 }, { key: 'on', type: 'toggle', label: { en: 'a', hi: 'b' }, required: true },
  ]).join('\n');
  for (const part of ['built-in field', 'key must be', 'unknown type "slider"', '2 to 12 options', 'in English and in Hindi', 'from 1 to 300', 'cannot be required']) assert.ok(problems.includes(part), part);
});

test('answers to extra fields are cleaned and checked', () => {
  const kept = normalizeExtraValues({ returnGift: ' A plant \u0000', seats: 0, parking: false, list: [1], map: {}, 'bad key': 'x', story: 'x', empty: '  ', huge: Number.POSITIVE_INFINITY });
  assert.deepEqual(kept, { returnGift: 'A plant', seats: 0, parking: false });
  assert.equal(Object.keys(normalizeExtraValues(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`note${i}`, 'x'])))).length, 20);

  assert.deepEqual(validateExtraValues({ returnGift: 'A plant', seats: 0, theme: 'retro', playlist: 'https://example.com/a', parking: false }, EXTRA), []);
  assert.deepEqual(validateExtraValues({ returnGift: 'x'.repeat(21), seats: 51, theme: 'disco', playlist: 'http://example.com', parking: 'yes' }, EXTRA).map(({ field }) => field),
    ['extra.returnGift', 'extra.seats', 'extra.theme', 'extra.playlist', 'extra.parking']);
  assert.deepEqual(validateExtraValues({}, EXTRA), [
    { field: 'extra.returnGift', message: 'Fill in "Return gift note".' }, { field: 'extra.seats', message: 'Fill in "Seats".' },
  ]);
  const [gift, seats, theme, , parking] = normalizeExtraFields(EXTRA);
  const values = { returnGift: 'x'.repeat(30), seats: 0, theme: 'disco' };
  assert.deepEqual([extraValue(values, gift).length, extraValue(values, seats), extraValue(values, theme), extraValue(values, parking)], [20, 0, '', false]);
});

test('requiredMissing names the fields in plain words', () => {
  assert.deepEqual(REGISTRY.requiredMissing({ hosts: 'couple', name1: 'Ananya', name2: ' ' }, 'wedding'), [
    { field: 'name2', message: 'Fill in "Groom\'s name".' }, { field: 'date', message: 'Choose the date.' },
  ]);
  const template = { style: 'kids', needs: ['photos', 'events', 'age', 'family2'], extraFields: EXTRA };
  assert.deepEqual(REGISTRY.requiredMissing({ hosts: 'single', date: '2027-12-18', age: 0, photos: [], events: [], extra: { seats: 0 } }, 'birthday', template), [
    { field: 'name1', message: 'Fill in "Child\'s name".' }, { field: 'age', message: 'Fill in "Turning".' }, { field: 'photos', message: 'Add at least one photo.' },
    { field: 'events', message: 'Add at least one entry to "The plan".' }, { field: 'extra.returnGift', message: 'Fill in "Return gift note".' },
  ]);
  assert.deepEqual(REGISTRY.requiredMissing({ hosts: 'single', name1: 'Annual dinner', date: '2027-12-18' }, 'invitation'), []);
});

// ---- JSON Schema ----

/** The part of JSON Schema 2020-12 our schemas use. An unknown keyword fails, so nothing goes unchecked. */
function problemsBySchema(schema, value, root = schema, at = '') {
  if (schema === false) return [`${at} is not allowed`];
  const object = value !== null && typeof value === 'object' && !Array.isArray(value);
  const test = (inner, part = value, where = at) => problemsBySchema(inner, part, root, where);
  const fail = (bad) => (bad ? [`${at} ${JSON.stringify(value)?.slice(0, 40)}`] : []);
  const isType = { object, array: Array.isArray(value), string: typeof value === 'string', number: typeof value === 'number', integer: Number.isInteger(value), boolean: typeof value === 'boolean' };
  const length = typeof value === 'string' ? [...value].length : 0;
  const rules = {
    $ref: (path) => test(root.$defs[path.replace('#/$defs/', '')]),
    type: (type) => fail(!isType[type]),
    enum: (values) => fail(!values.includes(value)),
    const: (only) => fail(value !== only),
    minLength: (min) => fail(typeof value === 'string' && length < min),
    maxLength: (max) => fail(typeof value === 'string' && length > max),
    pattern: (source) => fail(typeof value === 'string' && !new RegExp(source, 'u').test(value)),
    minimum: (min) => fail(typeof value === 'number' && value < min),
    maximum: (max) => fail(typeof value === 'number' && value > max),
    minItems: (min) => fail(Array.isArray(value) && value.length < min),
    maxItems: (max) => fail(Array.isArray(value) && value.length > max),
    uniqueItems: () => fail(Array.isArray(value) && new Set(value).size < value.length),
    items: (inner) => (Array.isArray(value) ? value.flatMap((part, i) => test(inner, part, `${at}[${i}]`)) : []),
    contains: (inner) => fail(Array.isArray(value) && !value.some((part) => test(inner, part).length === 0)),
    required: (keys) => (object ? keys.filter((key) => !Object.hasOwn(value, key)).map((key) => `${at}.${key} is missing`) : []),
    properties: (inner) => (object ? Object.keys(inner).filter((key) => Object.hasOwn(value, key)).flatMap((key) => test(inner[key], value[key], `${at}.${key}`)) : []),
    patternProperties: () => [],
    additionalProperties: () => {
      const known = (key) => Object.hasOwn(schema.properties ?? {}, key) || Object.keys(schema.patternProperties ?? {}).some((source) => new RegExp(source, 'u').test(key));
      return object ? Object.keys(value).filter((key) => !known(key)).map((key) => `${at}.${key} is unknown`) : [];
    },
    allOf: (all) => all.flatMap((inner) => test(inner)),
    if: (condition) => test((test(condition).length ? schema.else : schema.then) ?? {}),
  };
  const ignored = ['$schema', '$id', '$defs', 'title', 'description', 'examples', 'then', 'else'];
  return Object.entries(schema).filter(([key]) => !ignored.includes(key)).flatMap(([key, rule]) => {
    assert.ok(rules[key], `the test does not know the keyword ${key}`);
    return rules[key](rule);
  });
}

test('the stored schemas are up to date', () => {
  for (const [name, build] of Object.entries(SCHEMAS)) {
    assert.ok(readFileSync(SCHEMA_FOLDER + name, 'utf8') === schemaText(build()), `${name} is out of date. Run: node web/engine/schema/write.mjs`);
  }
});

const change = (value, path, to) => {
  const copy = structuredClone(value);
  const keys = path.split('.');
  const parent = keys.slice(0, -1).reduce((part, key) => (part[key] ??= {}), copy);
  if (to === undefined) delete parent[keys.at(-1)];
  else parent[keys.at(-1)] = to;
  return copy;
};
const x = (n) => 'x'.repeat(n);

test('the template schema and validateTemplate agree, at every limit', () => {
  const schema = SCHEMAS['template.schema.json']();
  for (const spec of CATALOG) assert.deepEqual(problemsBySchema(schema, spec), [], spec.id);
  const good = structuredClone(CATALOG.find((spec) => spec.id === 'blush_peony') ?? CATALOG[0]);
  good.nameBox = { x: 50, y: 40, w: 20 };
  const layer = { src: 'a/b.webp', depth: 0.5, anim: 'none' };
  const event = { title: 'Dinner', dayOffset: 0 };
  const cases = [
    ['id', ['a', x(64)], ['', 'Bad', 'a__b', x(65)]], ['name', [x(2), x(64)], ['x', x(65), undefined]], ['subtitle', [x(2), x(120)], ['x', x(121)]],
    ['occasions', [['wedding']], [[], 'wedding']], ['hosts', ['single'], ['trio']], ['style', ['kids'], ['retro']], ['tier', ['pro'], ['gold']], ['order', [0, 1e6], [-1, 1e6 + 1, '1']],
    ['palette.wash', ['#abcdef'], ['red', undefined]], ['fonts.display', ['cinzel'], ['comic']], ['fonts.upper', [], ['yes', undefined]], ['fonts.scale', [0.5, 2.5, undefined], [0.4, 2.6]],
    ['art.layers', [[layer], Array(8).fill(layer), [{ ...layer, src: 'db:abc' }]], [[], Array(9).fill(layer), [{ ...layer, src: '../a.webp' }], [{ ...layer, src: 'a.gif' }], [{ ...layer, depth: 1.1 }], [{ ...layer, anim: 'spin' }]]],
    ['art.tint', ['', '#7C1030'], ['red']], ['art.tintOpacity', [0, 1], [1.1]], ['nameBox.y', [0, 80], [-1, 81]], ['nameBox.w', [20, 96], [19, 97]], ['nameBox.h', [10, 60], [9, 61]],
    ['nameBox.depth', [0, 1], [2]], ['nameBox.tone', ['light'], ['grey']], ['card', ['night'], ['glass']], ['reveal', ['scroll'], ['explode']], ['ambient', ['none'], ['rain']],
    ['defaults.blessing', ['', x(220)], [x(221)]], ['defaults.welcome', [x(500)], [x(501)]], ['defaults.dressCode', [x(300)], [x(301)]], ['defaults.nearby', [x(300)], [x(301)]],
    ['defaults.events', [[event], [{ ...event, dayOffset: -30, time: '18:30' }], [{ ...event, title: x(80) }]], [[{ ...event, title: x(81) }], [{ ...event, title: '' }], [{ ...event, dayOffset: 31 }], [{ ...event, dayOffset: 0.5 }], [{ ...event, time: '9am' }]]],
  ];
  assert.deepEqual([problemsBySchema(schema, good), validateTemplate(good)], [[], []]);
  for (const [path, fine, wrong] of cases) {
    for (const [values, expected] of [[fine, true], [wrong, false]]) {
      for (const value of values) {
        const spec = change(good, path, value);
        const where = `${path} ${JSON.stringify(value)?.slice(0, 60)}`;
        assert.equal(problemsBySchema(schema, spec).length === 0, expected, `schema: ${where}`);
        assert.equal(validateTemplate(spec).length === 0, expected, `validateTemplate: ${where} ${validateTemplate(spec)}`);
      }
    }
  }
});

test('the schema of extra fields and validateExtraFields agree', () => {
  const schema = SCHEMAS['template.schema.json']();
  const part = { ...schema.properties.extraFields, $defs: schema.$defs };
  const [text, , theme, link, toggle] = EXTRA;
  const cases = [
    [EXTRA, true], [[], true], [Array.from({ length: 9 }, (_, i) => ({ ...text, key: `note${i}` })), false], [[{ ...text, key: 'Bad' }], false], [[{ ...text, type: 'slider' }], false],
    [[{ ...text, max: 300 }], true], [[{ ...text, max: 301 }], false], [[{ ...text, type: 'longtext', max: 800 }], true], [[{ ...text, type: 'longtext', max: 801 }], false],
    [[{ ...text, label: { en: 'a' } }], false], [[{ ...text, hint: x(121) }], false], [[{ ...theme, options: undefined }], false], [[{ ...theme, options: theme.options.slice(1) }], false],
    [[{ ...text, options: theme.options }], false], [[{ ...link, max: 301 }], false], [[{ ...toggle, max: 5 }], false], [[{ ...toggle, required: true }], false],
  ];
  for (const [raw, expected] of cases) {
    const fields = JSON.parse(JSON.stringify(raw));
    assert.equal(problemsBySchema(part, fields).length === 0, expected, `schema: ${JSON.stringify(fields).slice(0, 120)} ${problemsBySchema(part, fields)}`);
    assert.equal(validateExtraFields(fields).length === 0, expected, `code: ${JSON.stringify(fields).slice(0, 120)}`);
  }
});

test('a custom template needs its layout, and only a custom one may have it', () => {
  const schema = SCHEMAS['template.schema.json']();
  const says = (extra) => problemsBySchema(schema, { ...CATALOG[0], ...extra }).length === 0;
  const layout = { html: '<ov-rest></ov-rest>', css: '' };
  assert.deepEqual([says({ kind: 'custom', layout }), says({ kind: 'custom' }), says({ kind: 'scene', layout }), says({ layout }), says({ kind: 'scene', specVersion: 1 })], [true, false, false, false, true]);
  assert.deepEqual([says({ needs: ['photos'], hides: [{ field: 'hashtag', why: 'No room' }] }), says({ needs: ['showRsvp'] }), says({ hides: [{ field: 'story' }] })], [true, false, false]);
});

test('the category schema and validateCategory agree', () => {
  const schema = SCHEMAS['category.schema.json']();
  for (const category of [...stored.categories, ...REGISTRY.categories, KITTY]) assert.deepEqual(problemsBySchema(schema, category), [], category.id);
  const both = (n) => ({ en: x(n), hi: x(n) });
  const cases = [
    ['id', ['ab', x(32)], ['a', x(33), 'A', '1a']], ['label', [both(40)], [both(41), { en: 'a' }]], ['group', ['other'], ['sports']], ['icon', ['gem'], ['Gem', '<']],
    ['hosts', [['couple', 'single']], [[], ['trio'], ['single', 'single']]], ['order', [0, 1e5], [-1, 1e5 + 1]], ['uses', [['host', 'bridal']], [['friends']]],
    ['form.required', [['name1', 'date', 'photos']], [['name1'], ['name1', 'date', 'showRsvp'], ['name1', 'date', 'gift']]], ['form.optional', [[]], [['gift'], ['time', 'time']]],
    ['form.startOff', [['showRsvp']], [['story']]], ['form.titles.people', [both(40)], [both(41)]], ['form.titles.gifts', [], [both(3)]], ['form.labels.story', [both(40)], [both(41)]],
    ['form.hints.story', ['', x(120)], [x(121)]], ['form.examples.story', [x(120)], ['', x(121)]], ['form.examples.age', ['100'], ['1000']], ['form.options.hostSide', [{ both: both(5) }], [{ third: both(5) }]],
    ['form.options.reveal', [], [{ doors: both(5) }]], ['form.suggested', [{ time: '18:30' }], [{ time: '' }, { date: '2027-01-01' }]], ['form.addEvent', [both(40)], [both(41)]],
    ['form.variants', [{ child: {} }], [{ teen: {} }]], ['form.variants.child.eventSuggestions', [[]], [[{ title: both(81) }]]], ['copy.en.headline', [x(80)], [x(81), undefined]], ['copy.hi.past', [x(120)], [x(121)]],
    ['copy.en.slogan', [], ['a']], ['copy.en.headlineWithAge', [{ other: '{age} years', 1: 'One year' }], [{ many: 'a' }]], ['sections', [['rsvp']], [['menu'], ['rsvp', 'rsvp']]],
    ['eventSuggestions', [[{ title: both(80), time: '18:30', dayOffset: -30 }]], [[{ title: both(81) }], [{ title: both(5), time: '6' }], [{ title: both(5), dayOffset: 31 }], Array(13).fill({ title: both(5) })]],
    ['sample', [{ name: 'Nisha', age: 5, events: [{ title: 'Tea' }] }], [{ age: 0 }, { nickname: 'a' }, { welcome: x(501) }]],
  ];
  for (const [path, fine, wrong] of cases) {
    for (const [values, expected] of [[fine, true], [wrong, false]]) {
      for (const value of values) {
        const category = change(KITTY, path, value);
        const where = `${path} ${JSON.stringify(value)?.slice(0, 60)}`;
        assert.equal(problemsBySchema(schema, category).length === 0, expected, `schema: ${where} ${problemsBySchema(schema, category)}`);
        assert.equal(validateCategory(category).length === 0, expected, `validateCategory: ${where} ${validateCategory(category)}`);
      }
    }
  }
});

// ---- the guide, and where this runs ----

test('the tables of the guide name every category and every field', () => {
  const tables = docsTables();
  for (const { id, label } of REGISTRY.categories) assert.ok(tables.categories.includes(`| \`${id}\` | ${label.en} |`), id);
  for (const { id } of FIELDS) assert.ok(tables.fields.includes(`| \`${id}\` |`), id);
  for (const text of Object.values(tables)) assert.ok(!text.includes('undefined'));
  const has = { slots: '`{{date.long}}`', lists: '`{{#each events}}`', conditions: '`{{#if showRsvp}}`', pageWords: '`{{t.rsvp}}`', components: '`<ov-rest></ov-rest>`', variables: '`--unit`' };
  for (const [name, text] of Object.entries(has)) assert.ok(tables[name].includes(text), name);
  const guide = '# Guide\n<!-- table:groups -->\nold\n<!-- /table -->\nend\n';
  const filled = fillTables(guide);
  assert.ok(filled.includes('| `other` | Other |') && !filled.includes('old') && filled.endsWith('end\n'));
  assert.equal(fillTables(filled), filled);
  assert.throws(() => fillTables('<!-- table:nope --><!-- /table -->'), /no table "nope"/);
});

test('the registry runs without files, a browser or Node', async () => {
  const { outputFiles } = await esbuild.build({
    entryPoints: [`${SCHEMA_FOLDER}registry.js`], bundle: true, write: false, minify: true, charset: 'utf8', format: 'iife', globalName: 'Registry', platform: 'neutral', target: 'es2020', logLevel: 'silent',
  });
  const context = createContext({ URL });
  runInContext(`${outputFiles[0].text};globalThis.names = Registry.createRegistry([]).form('haldi').sections.flatMap((s) => s.fields).map((f) => f.id).join();`, context);
  assert.equal(context.names, ids(fieldsOf(REGISTRY.form('haldi'))).join());
});

// ---- attacks: parts that are missing, wrong or written to mislead ----

test('answers of the template in use are never the ones that are dropped', () => {
  const old = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`aOld${i}`, 'x']));
  const fields = [{ key: 'returnGift', type: 'text' }];
  assert.equal(normalizeExtraValues({ ...old, returnGift: 'A plant' }, fields).returnGift, 'A plant');
  assert.equal(Object.keys(normalizeExtraValues({ ...old, returnGift: 'A plant' }, fields)).length, 20);
  for (const bad of [null, 5, 'x', [null, 5, {}]]) assert.equal(Object.keys(normalizeExtraValues({ ...old, zNew: 'x' }, bad)).length, 20);
});

test('no extra field can take a name that every object has', () => {
  for (const key of ['toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'constructor', '__proto__', 'name1']) {
    assert.equal(normalizeExtraFields([{ key, type: 'text' }]).length, 0, key);
    assert.deepEqual(normalizeExtraValues(JSON.parse(`{"${key}":"x"}`)), {}, key);
    assert.ok(validateExtraFields([{ key, type: 'text', label: { en: 'A', hi: 'अ' } }]).length > 0, key);
  }
});

test('before the birth, boy or girl is found in compound words, in both spellings of Hindi and after a line break', () => {
  const base = structuredClone(REGISTRY.category('babyshower'));
  assert.deepEqual(validateCategory(base), []);
  const says = (change) => { const category = structuredClone(base); change(category); return validateCategory(category).some((problem) => /boy or girl/.test(problem)); };
  assert.ok(!says((c) => { c.id = 'naming'; c.sample.welcome = 'She is here'; }), 'afterwards it may be said');
  for (const word of ['Our grandson', 'She is coming', 'a\nboy', 'लड़के का स्वागत', 'लड़के का स्वागत', 'हमारी बेटियाँ', 'पुत्र रत्न']) assert.ok(says((c) => { c.sample.welcome = word; }), word);
  for (const word of ['The whole family', 'Here and there', 'Sonali and Princeton', 'With others']) assert.ok(!says((c) => { c.sample.welcome = word; }), word);
});

test('a category cannot bring empty looking names, marks nobody fills in, or a switch that must be on', () => {
  const says = (change) => { const category = structuredClone(REGISTRY.category('party')); change(category); return validateCategory(category).join('\n'); };
  assert.match(says((c) => { c.label = { en: '\u200B\u2060', hi: '\u202E' }; }), /name in English needs[\s\S]*name in Hindi needs/);
  assert.match(says((c) => { c.copy.en.headline = 'is turning {age}'; }), /"headline" cannot hold/);
  const category = normalizeCategory({ id: 'kitty', form: { required: ['name1', 'showRsvp'], optional: ['story'] } });
  assert.deepEqual([category.form.required.includes('showRsvp'), category.form.optional.includes('showRsvp')], [false, true]);
  assert.equal(createRegistry([category]).form('kitty', 'single').modules.rsvp, true);
});

test('a label written as markup stays a label, on the page and in the guide', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const registry = createRegistry([{ id: 'evil', label: { en: evil, hi: evil }, copy: { en: { headline: evil, lead: '</style>' }, hi: {} } }]);
  assert.equal(registry.category('evil').label.en, evil.slice(0, 40));
  assert.equal(typeof registry.headline('evil', 'hi'), 'string');
  const line = docsTables(createRegistry([{ id: 'pipe', label: { en: 'a | b\nc', hi: 'x' } }])).categories.split('\n').find((row) => row.includes('`pipe`'));
  assert.ok(line.includes('a \\| b c'), line);
});

test('a template can need a field its category never asks, but not one that the form cannot show', () => {
  const asked = (needs, hosts) => REGISTRY.form('pooja', hosts, { needs }).sections.flatMap((section) => section.fields).filter((field) => needs.includes(field.id)).map((field) => [field.id, field.required]);
  assert.deepEqual(asked(['age', 'film'], 'single').map(([, required]) => required), [true, true]);
  assert.deepEqual(asked(['family2'], 'single'), []);
  assert.ok(asked(['showRsvp'], 'single').every(([, required]) => !required));
  assert.deepEqual(REGISTRY.requiredMissing({ hosts: 'single', name1: 'A', date: '2027-12-18' }, 'pooja', { needs: ['age', 'showRsvp', 'family2', 'nothing', null, {}] }).map(({ field }) => field).filter((field) => field !== 'venueName'), ['age']);
});
