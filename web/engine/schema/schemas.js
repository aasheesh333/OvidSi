// JSON Schema (2020-12) of a template and of a category, for editors and agents. Built from the same lists and limits the
// code checks with; write.mjs stores the result next to this file and a test fails when it is out of date.

import {
  AGE_KEY, ALWAYS_REQUIRED, GROUPS, HOSTS, ICON, ID, LIMITS, OWN_WORDS, SECTIONS, SHARED, VARIANTS, WORDS, exampleLimit,
} from './category.js';
import { EXTRA_KEY, EXTRA_LIMITS, EXTRA_TYPES, OPTION_ID } from './extra.js';
import { FIELDS, FORM_GROUPS, fieldOf } from './fields.js';
import { REGISTRY } from './registry.js';
import { AMBIENTS, CARDS, LAYER_ANIMS, REVEALS, STYLES, TIERS } from '../vocabulary.js';
import { FONTS } from '../fonts.js';

const DRAFT = 'https://json-schema.org/draft/2020-12/schema';
const ids = (items) => items.map((item) => item.id);
const text = (min, max, description) => ({ type: 'string', minLength: min, maxLength: max, ...(description && { description }) });
const number = (minimum, maximum, description) => ({ type: 'number', minimum, maximum, ...(description && { description }) });
const whole = (minimum, maximum, description) => ({ ...number(minimum, maximum, description), type: 'integer' });
const choice = (values, description) => ({ enum: values, ...(description && { description }) });
const listOf = (items, rest) => ({ type: 'array', items, ...rest });
const object = (properties, required = [], rest = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...rest });
const keyed = (keys, value) => object(Object.fromEntries(keys.map((key) => [key, typeof value === 'function' ? value(key) : value])));
const pattern = (regex, description) => ({ type: 'string', pattern: regex.source, ...(description && { description }) });
const both = (max) => object({ en: text(1, max), hi: text(1, max) }, ['en', 'hi']);
const ref = (name) => ({ $ref: `#/$defs/${name}` });

// An empty time means "no time".
const TIME = pattern(/^(?:([01]\d|2[0-3]):([0-5]\d))?$/, 'HH:MM, 24 hours, or empty');
const DAY = whole(-LIMITS.dayOffset, LIMITS.dayOffset, 'Days before (-) or after the main date');
const LAYER = /^(?:db:[A-Za-z0-9_-]{1,128}|(?!.*\.\.)[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.(?:webp|png|jpg|jpeg|svg|avif))$/;
const COLOURS = ['ink', 'accent', 'surface', 'wash', 'deep', 'onDeep'];
const COLOUR = { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' };
const item = (id) => fieldOf('events').item.find((part) => part.id === id).max;
const CONTENT = ids(FIELDS.filter((field) => field.type !== 'toggle'));

const extraField = {
  ...object({
    key: pattern(EXTRA_KEY, 'The name of the slot: {{extra.returnGift}}. Use the same key as other templates for the same question.'),
    type: choice(EXTRA_TYPES),
    label: both(EXTRA_LIMITS.label),
    hint: text(0, EXTRA_LIMITS.hint, 'One line of help under the field'),
    max: whole(1, EXTRA_LIMITS.number, 'Most characters, or the largest number'),
    required: { type: 'boolean' },
    options: listOf(object({ id: pattern(OPTION_ID), label: both(EXTRA_LIMITS.option) }, ['id', 'label']), { maxItems: EXTRA_LIMITS.options }),
  }, ['key', 'type', 'label']),
  allOf: [
    { if: { properties: { type: { const: 'choice' } } }, then: { required: ['options'], properties: { options: { minItems: 2 } } }, else: { properties: { options: { maxItems: 0 } } } },
    ...['text', 'longtext', 'url'].map((type) => ({ if: { properties: { type: { const: type } } }, then: { properties: { max: { maximum: EXTRA_LIMITS[type] } } } })),
    ...['date', 'time', 'choice', 'toggle'].map((type) => ({ if: { properties: { type: { const: type } } }, then: { properties: { max: false } } })),
    { if: { properties: { type: { const: 'toggle' } } }, then: { properties: { required: { const: false } } } },
  ],
};

export const templateSchema = () => ({
  $schema: DRAFT,
  $id: 'https://ovidsi.com/schema/template.schema.json',
  title: 'OvidSi template',
  description: 'One invitation design. Read docs/TEMPLATES.md for the meaning of every value.',
  ...object({
    $schema: { type: 'string' },
    specVersion: { const: 1 },
    kind: choice(['scene', 'custom'], 'scene: the engine draws the page. custom: you also write layout.html and layout.css.'),
    id: { ...pattern(/^[a-z0-9]+(?:_[a-z0-9]+)*$/, 'Lowercase words joined by underscores. Never changes once the template is live.'), maxLength: 64 },
    name: text(2, 64),
    subtitle: text(2, 120, 'One line for the gallery'),
    occasions: listOf({ ...pattern(ID), examples: ids(REGISTRY.categories) }, { minItems: 1, uniqueItems: true, description: 'Category ids. The first is the one the design was made for.' }),
    hosts: choice(HOSTS, 'couple: two names. single: one name.'),
    style: choice(ids(STYLES)),
    tier: choice(TIERS),
    order: number(0, 1e6, 'Place in the gallery; lower comes first'),
    palette: { ...keyed(COLOURS, COLOUR), required: COLOURS },
    fonts: object({ display: choice(Object.keys(FONTS)), heading: choice(Object.keys(FONTS)), upper: { type: 'boolean' }, scale: number(0.5, 2.5) }, ['display', 'heading', 'upper']),
    art: object({
      layers: listOf(object({ src: pattern(LAYER), depth: number(0, 1), anim: choice(LAYER_ANIMS) }, ['src', 'depth', 'anim']), { maxItems: 8, description: 'A scene needs at least one picture. A custom template may do without.' }),
      tint: { type: 'string', pattern: '^(?:#[0-9A-Fa-f]{6})?$' },
      tintOpacity: number(0, 1),
    }),
    nameBox: object({
      x: number(0, 100), y: number(0, 80), w: number(20, 96), h: number(10, 60), depth: number(0, 1), tone: choice(['light', 'dark']),
    }, ['x', 'y', 'w'], { description: 'Where the names stand, in percent of the 390 x 560 picture: centre x, centre y, width.' }),
    card: choice(CARDS),
    reveal: choice(ids(REVEALS)),
    ambient: choice(ids(AMBIENTS)),
    defaults: object({
      ...Object.fromEntries(['blessing', 'welcome', 'dressCode', 'nearby'].map((id) => [id, text(0, fieldOf(id).max)])),
      events: listOf(object({ title: text(1, item('title')), dayOffset: DAY, time: TIME, venue: text(0, item('venue')), dress: text(0, item('dress')) }, ['title', 'dayOffset']), { maxItems: fieldOf('events').max }),
    }),
    needs: listOf(choice(CONTENT), { uniqueItems: true, description: 'Fields that must be filled before this template can go live, beyond what the category requires' }),
    extraFields: listOf(extraField, { maxItems: EXTRA_LIMITS.fields, description: 'Questions only this design asks' }),
    hides: listOf(object({ field: choice(CONTENT), why: text(1, 200) }, ['field', 'why']), { description: 'Fields this design leaves out on purpose' }),
    layout: object({ html: text(1, 61440), css: text(0, 61440) }, ['html', 'css']),
  }, ['id', 'name', 'subtitle', 'occasions', 'hosts', 'style', 'tier', 'order', 'palette', 'fonts', 'nameBox', 'card', 'reveal', 'ambient']),
  if: { properties: { kind: { const: 'custom' } }, required: ['kind'] },
  then: { required: ['layout'] },
  else: { required: ['art'], properties: { layout: false, art: { required: ['layers'], properties: { layers: { minItems: 1 } } } } },
});

const fieldIds = ids(FIELDS);
const label = ref('label');
/** Written once under $defs, because the form and each of its variants use them. */
const WORD_SETS = {
  titles: { ...keyed(ids(FORM_GROUPS), label), description: 'Names of form sections, where the usual one does not fit' },
  labels: { ...keyed(fieldIds, label), description: 'Names of fields, where the usual one does not fit' },
  hints: { ...keyed(fieldIds, { type: 'string', maxLength: LIMITS.hint }), description: 'One line of help under a field' },
  examples: { ...keyed(fieldIds, (id) => text(1, exampleLimit(fieldOf(id)))), description: 'Shown inside an empty field' },
  options: keyed(ids(FIELDS.filter((field) => field.options)), (id) => keyed(ids(fieldOf(id).options), label)),
  suggested: object({ time: { ...TIME, minLength: 5 } }, [], { description: 'Where the clock starts' }),
};
const words = { ...Object.fromEntries(Object.keys(WORD_SETS).map((name) => [name, ref(name)])), addEvent: label };
const suggestions = ref('eventSuggestions');

const copy = (lang) => object({
  ...Object.fromEntries(WORDS.map((key) => [key, text(1, key === 'headline' ? fieldOf('headline').max : LIMITS.word)])),
  headlineWithAge: {
    type: 'object', patternProperties: { [AGE_KEY.source]: text(1, fieldOf('headline').max) }, additionalProperties: false,
    description: lang === 'en' ? 'Used when an age is filled in. {age} is the number, {ageWord} the number in words.' : 'Used when an age is filled in. {age} is the number, {ageOrdinal} the Hindi ordinal.',
  },
}, OWN_WORDS);

const sampleText = Object.fromEntries(FIELDS.filter((field) => ['text', 'longtext'].includes(field.type)).map(({ id, max }) => [id, text(0, max)]));

export const categorySchema = () => ({
  $schema: DRAFT,
  $id: 'https://ovidsi.com/schema/category.schema.json',
  title: 'OvidSi category',
  description: 'One kind of celebration: what the form asks, what the page says and in which order.',
  ...object({
    $schema: { type: 'string' },
    status: choice(['draft', 'live']),
    id: pattern(ID),
    group: choice(ids(GROUPS)),
    label,
    icon: { ...pattern(ICON, 'A Lucide icon name'), maxLength: LIMITS.icon },
    hosts: listOf(choice(HOSTS), { minItems: 1, uniqueItems: true, description: 'The usual number of names first' }),
    order: number(0, LIMITS.order),
    uses: listOf(choice(Object.keys(SHARED)), { uniqueItems: true, description: 'Shared words this category starts from' }),
    form: object({
      required: { ...listOf(choice(CONTENT), { uniqueItems: true }), allOf: ALWAYS_REQUIRED.map((id) => ({ contains: { const: id } })) },
      optional: listOf(choice(fieldIds), { uniqueItems: true }),
      startOff: listOf(choice(fieldIds.filter((id) => !CONTENT.includes(id))), { uniqueItems: true, description: 'Switches that start off' }),
      ...words,
      variants: { ...keyed(VARIANTS, object({ ...words, eventSuggestions: suggestions })), description: 'Words that differ for the other number of names, or for a child' },
    }, ['required', 'optional']),
    copy: object({ en: copy('en'), hi: copy('hi') }, ['en', 'hi']),
    sections: listOf(choice(SECTIONS), { uniqueItems: true, description: 'The order of the page. Sections left out follow at the end.' }),
    eventSuggestions: suggestions,
    sample: object({
      name: text(1, fieldOf('name1').max, 'Used when the page has one name'),
      ...sampleText, age: whole(1, fieldOf('age').max), time: { ...TIME, minLength: 5 },
      events: listOf(object({ title: text(1, item('title')), time: TIME, venue: text(0, item('venue')), dress: text(0, item('dress')), dayOffset: DAY }, ['title']), { maxItems: fieldOf('events').max }),
    }, [], { description: 'Fictional details for previews' }),
  }, ['id', 'group', 'label', 'icon', 'hosts', 'order', 'form', 'copy', 'sections']),
  $defs: {
    label: both(LIMITS.label),
    ...WORD_SETS,
    eventSuggestions: listOf(object({ title: both(LIMITS.eventTitle), time: TIME, dayOffset: DAY }, ['title']), { maxItems: LIMITS.eventSuggestions }),
  },
});

export const SCHEMAS = { 'template.schema.json': templateSchema, 'category.schema.json': categorySchema };
export const schemaText = (schema) => `${JSON.stringify(schema, null, 1)}\n`;
