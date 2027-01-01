// A category as it is stored: reading one from the database, filling its gaps, and saying plainly what is wrong with it.

import data from './categories.json' with { type: 'json' };
import { FIELDS, FORM_GROUPS, fieldOf } from './fields.js';
import { compact, freeze, isObject, list, merge } from './shape.js';
import { AGE_MARKS, hintsAtBoyOrGirl, MARK } from './words.js';
import { cleanText, quoted } from '../text.js';
import { isTime } from '../dates.js';

export const GROUPS = freeze(data.groups);
export const SHARED = freeze(data.shared);
export const SAMPLES = freeze(data.samples);

export const GENERAL_ID = 'invitation';
export const OTHER_GROUP = 'other';
/** Celebrations before the birth, where nothing may say or hint at boy or girl (contract section 2). Afterwards it may be said. */
const BEFORE_BIRTH = ['babyshower'];
export const isBeforeBirth = (id) => BEFORE_BIRTH.includes(id);
export const HOSTS = ['couple', 'single'];
export const VARIANTS = ['single', 'couple', 'child', 'childSingle', 'childCouple'];
/** Every page needs these, whatever the category says. */
export const ALWAYS_REQUIRED = ['name1', 'date'];

const GENERAL = data.categories.find((category) => category.id === GENERAL_ID);
export const SECTIONS = freeze([...GENERAL.sections]);
/** Words each category has to bring itself. The rest may come from a shared set. */
export const OWN_WORDS = ['headline', 'lead', 'until', 'today', 'invitation'];
const ownWords = ({ copy }) => Object.fromEntries(['en', 'hi'].map((lang) => [lang, Object.fromEntries(OWN_WORDS.map((key) => [key, copy[lang][key]]))]));
export const WORDS = [...OWN_WORDS, ...Object.keys(data.shared.host.copy.en), 'dress'];

export const LIMITS = { label: 40, hint: 120, word: 120, icon: 40, eventSuggestions: 12, eventTitle: 80, order: 100000, dayOffset: 30 };
export const ID = /^[a-z][a-z0-9_]{1,31}$/;
export const ICON = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const AGE_KEY = /^(?:other|[1-9]\d{0,2})$/;

const FIELD_IDS = FIELDS.map((field) => field.id);
const GROUP_IDS = FORM_GROUPS.map((group) => group.id);
const SWITCHES = FIELDS.filter((field) => field.type === 'toggle').map((field) => field.id);
const wordLimit = (key) => (key === 'headline' ? fieldOf('headline').max : LIMITS.word);
/** The longest example that makes sense for a field. */
export const exampleLimit = (field) => (field.type === 'number' ? 3 : Math.min(field.max ?? LIMITS.hint, LIMITS.hint));

// ---- reading ----

/** Keeps the entries of an object whose key is known and whose value can be read. */
const readKeys = (raw, keys, read) => {
  if (!isObject(raw)) return undefined;
  return compact(Object.fromEntries(keys.filter((key) => Object.hasOwn(raw, key)).map((key) => [key, read(raw[key], key)])));
};
const readText = (value, max) => (typeof value === 'string' ? cleanText(value, max) : undefined);

/** { en, hi }; a single text, or a text in one language, is used for both. */
const readBoth = (value, max) => {
  const given = isObject(value) ? value : { en: value };
  const [en, hi] = [readText(given.en, max), readText(given.hi, max)];
  return en || hi ? { en: en || hi, hi: hi || en } : undefined;
};
const readIds = (value, known) => (Array.isArray(value) ? [...new Set(value.filter((id) => known.includes(id)))] : undefined);
const readDay = (value) => (Number.isInteger(value) && Math.abs(value) <= LIMITS.dayOffset ? value : 0);

const readSuggestions = (value) => (Array.isArray(value)
  ? value.slice(0, LIMITS.eventSuggestions).map((event) => ({
    title: readBoth(event?.title, LIMITS.eventTitle), time: isTime(event?.time) ? event.time : '', dayOffset: readDay(event?.dayOffset),
  })).filter((event) => event.title)
  : undefined);

const readWords = (raw) => compact({
  titles: readKeys(raw.titles, GROUP_IDS, (value) => readBoth(value, LIMITS.label)),
  labels: readKeys(raw.labels, FIELD_IDS, (value) => readBoth(value, LIMITS.label)),
  hints: readKeys(raw.hints, FIELD_IDS, (value) => readText(value, LIMITS.hint)),
  examples: readKeys(raw.examples, FIELD_IDS, (value, id) => readText(value, exampleLimit(fieldOf(id)))),
  options: readKeys(raw.options, FIELD_IDS, (value, id) =>
    readKeys(value, list(fieldOf(id).options).map((option) => option.id), (label) => readBoth(label, LIMITS.label))),
  suggested: readKeys(raw.suggested, ['time'], (value) => (isTime(value) ? value : undefined)),
  addEvent: readBoth(raw.addEvent, LIMITS.label),
});

// A switch is always answered. One that is listed as required is simply asked.
const isSwitch = (id) => SWITCHES.includes(id);
const readForm = (raw) => compact({
  required: readIds(raw.required, FIELD_IDS)?.filter((id) => !isSwitch(id)),
  optional: Array.isArray(raw.optional) ? readIds([...raw.optional, ...list(raw.required).filter(isSwitch)], FIELD_IDS) : undefined,
  startOff: readIds(raw.startOff, SWITCHES),
  ...readWords(raw),
  variants: readKeys(raw.variants, VARIANTS, (value) => compact({
    ...readWords(Object(value)), eventSuggestions: readSuggestions(value?.eventSuggestions),
  })),
});

const readCopy = (raw) => compact({
  ...readKeys(raw, WORDS, (value, key) => readText(value, wordLimit(key)) || undefined),
  headlineWithAge: isObject(raw.headlineWithAge)
    ? readKeys(raw.headlineWithAge, Object.keys(raw.headlineWithAge).filter((key) => AGE_KEY.test(key)), (value) => readText(value, wordLimit('headline')) || undefined)
    : undefined,
});

const SAMPLE_TEXTS = FIELDS.filter((field) => ['text', 'longtext'].includes(field.type));
const readSample = (raw) => compact({
  name: readText(raw.name, fieldOf('name1').max),
  ...Object.fromEntries(SAMPLE_TEXTS.map(({ id, max }) => [id, readText(raw[id], max)])),
  age: Number.isInteger(raw.age) && raw.age > 0 && raw.age <= fieldOf('age').max ? raw.age : undefined,
  time: isTime(raw.time) ? raw.time : undefined,
  events: Array.isArray(raw.events)
    ? raw.events.slice(0, fieldOf('events').max).map((event) => ({
      title: cleanText(event?.title, 80), time: isTime(event?.time) ? event.time : '', venue: cleanText(event?.venue, 120), dress: cleanText(event?.dress, 60),
      dayOffset: readDay(event?.dayOffset),
    })).filter((event) => event.title)
    : undefined,
});

/** The usable parts of a stored category; whatever is missing or wrong is left out. */
function readCategory(raw) {
  const hosts = readIds(raw.hosts, HOSTS);
  const sections = readIds(raw.sections, SECTIONS);
  return compact({
    group: typeof raw.group === 'string' ? (GROUPS.some((group) => group.id === raw.group) ? raw.group : OTHER_GROUP) : undefined,
    label: readBoth(raw.label, LIMITS.label),
    icon: typeof raw.icon === 'string' && raw.icon.length <= LIMITS.icon && ICON.test(raw.icon) ? raw.icon : undefined,
    hosts: hosts?.length ? hosts : undefined,
    order: Number.isFinite(raw.order) && raw.order >= 0 ? Math.min(raw.order, LIMITS.order) : undefined,
    form: isObject(raw.form) ? readForm(raw.form) : undefined,
    copy: readKeys(raw.copy, ['en', 'hi'], (value) => (isObject(value) ? readCopy(value) : undefined)),
    sections: sections && [...sections, ...SECTIONS.filter((id) => !sections.includes(id))],
    eventSuggestions: readSuggestions(raw.eventSuggestions),
    sample: isObject(raw.sample) ? readSample(raw.sample) : undefined,
  });
}

const sharedNames = (raw, hosts) => {
  const named = readIds(raw.uses, Object.keys(SHARED));
  return named?.length ? named : [hosts[0] === 'couple' ? 'couple' : 'host'];
};

/**
 * A complete category. Never throws. base is the built-in category with the same id, when there is one: what raw leaves
 * out then stays as it was. Otherwise gaps are filled from the shared words and from the general invitation.
 */
export function normalizeCategory(raw, base = null) {
  const source = isObject(raw) ? raw : {};
  const own = readCategory(source);
  const start = base ?? [
    { group: OTHER_GROUP, icon: 'mail', hosts: ['single', 'couple'], order: 1000, form: { startOff: [], variants: {} }, sample: {}, eventSuggestions: [] },
    { copy: ownWords(GENERAL), sections: GENERAL.sections, form: { required: GENERAL.form.required, optional: GENERAL.form.optional } },
    ...sharedNames(source, own.hosts ?? ['single']).map((name) => SHARED[name]),
  ].reduce(merge, {});
  const id = base?.id ?? (typeof source.id === 'string' && ID.test(source.id) ? source.id : GENERAL_ID);
  const merged = merge(start, own);
  const required = [...new Set([...ALWAYS_REQUIRED, ...merged.form.required])].sort((a, b) => FIELD_IDS.indexOf(a) - FIELD_IDS.indexOf(b));
  const label = merged.label ?? { en: id, hi: id };
  return freeze({ id, ...merged, label, form: { ...merged.form, required, optional: merged.form.optional.filter((field) => !required.includes(field)) } });
}

/** The built-in categories, complete and in order. */
export const BUILT_IN = freeze(data.categories.map((category) => normalizeCategory(category)));

// ---- saying what is wrong ----

/** Problems a person can act on; [] when the category is fine. */
export function validateCategory(raw) {
  if (!isObject(raw)) return ['The category is empty.'];
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); return ok; };
  const text = (value, max, what) => check(typeof value === 'string' && cleanText(value, max) !== '' && [...value.trim()].length <= max, `${what} needs a text of at most ${max} characters.`);
  const both = (value, max, what) => {
    text(value?.en, max, `${what} in English`);
    text(value?.hi, max, `${what} in Hindi`);
  };
  const part = (value, what) => value === undefined || check(isObject(value), `${what} must be a set of names and values.`);
  const entries = (value, what) => (part(value, what) && value !== undefined ? Object.entries(value) : []);
  const ids = (value, known, what, name) => {
    if (!check(Array.isArray(value), `${what} must be a list.`)) return;
    for (const id of value.slice(0, known.length)) check(known.includes(id), `${what}: unknown ${name} ${quoted(id)}. Use: ${known.join(', ')}.`);
    check(new Set(value).size === value.length, `${what}: the same ${name} is listed twice.`);
  };

  check(typeof raw.id === 'string' && ID.test(raw.id), 'The id must be 2 to 32 lowercase letters, digits or underscores and start with a letter.');
  both(raw.label, LIMITS.label, 'The name');
  check(GROUPS.some((group) => group.id === raw.group), `Unknown group ${quoted(raw.group)}. Use: ${GROUPS.map((group) => group.id).join(', ')}.`);
  check(typeof raw.icon === 'string' && raw.icon.length <= LIMITS.icon && ICON.test(raw.icon), 'The icon must be a Lucide icon name such as "party-popper".');
  check(Number.isFinite(raw.order) && raw.order >= 0 && raw.order <= LIMITS.order, `The order must be a number from 0 to ${LIMITS.order}.`);
  ids(raw.hosts, HOSTS, 'Hosts', 'value');
  check(list(raw.hosts).length > 0, 'Hosts must say "couple" for two names, "single" for one, or both with the usual one first.');
  if (raw.uses !== undefined) ids(raw.uses, Object.keys(SHARED), 'Shared words (uses)', 'set');

  const words = (given, where) => {
    for (const [id, value] of entries(given.titles, `${where}titles`)) {
      if (check(GROUP_IDS.includes(id), `Unknown form section "${id}". Use: ${GROUP_IDS.join(', ')}.`)) both(value, LIMITS.label, `${where}title of "${id}"`);
    }
    const known = (id, what) => check(FIELD_IDS.includes(id), `${where}${what}: unknown field "${id}".`);
    for (const [id, value] of entries(given.labels, `${where}labels`)) if (known(id, 'labels')) both(value, LIMITS.label, `${where}label of "${id}"`);
    for (const [id, value] of entries(given.hints, `${where}hints`)) {
      if (known(id, 'hints')) check(typeof value === 'string' && [...value].length <= LIMITS.hint, `${where}hint of "${id}" can have at most ${LIMITS.hint} characters.`);
    }
    for (const [id, value] of entries(given.examples, `${where}examples`)) {
      if (known(id, 'examples')) text(value, exampleLimit(fieldOf(id)), `${where}example of "${id}"`);
    }
    for (const [id, labels] of entries(given.options, `${where}options`)) {
      const options = list(fieldOf(id)?.options).map((option) => option.id);
      if (!check(options.length > 0, `${where}options: "${id}" has no options that can be renamed.`)) continue;
      for (const [option, value] of entries(labels, `${where}options of "${id}"`)) {
        if (check(options.includes(option), `${where}options of "${id}": unknown option "${option}". Use: ${options.join(', ')}.`)) both(value, LIMITS.label, `${where}option "${option}"`);
      }
    }
    for (const [id, value] of entries(given.suggested, `${where}suggested`)) {
      check(id === 'time' && isTime(value), `${where}suggested can only hold a time such as "18:30".`);
    }
    if (given.addEvent !== undefined) both(given.addEvent, LIMITS.label, `${where}addEvent`);
  };
  const suggestions = (value, where) => {
    if (!check(Array.isArray(value) && value.length <= LIMITS.eventSuggestions, `${where}eventSuggestions must be a list of at most ${LIMITS.eventSuggestions}.`)) return;
    value.forEach((event, i) => {
      both(event?.title, LIMITS.eventTitle, `${where}suggested event ${i + 1}`);
      check(event?.time === undefined || event.time === '' || isTime(event.time), `${where}suggested event ${i + 1}: the time must look like 18:30.`);
      check(event?.dayOffset === undefined || (Number.isInteger(event.dayOffset) && Math.abs(event.dayOffset) <= LIMITS.dayOffset), `${where}suggested event ${i + 1}: the day must be a whole number from -${LIMITS.dayOffset} to ${LIMITS.dayOffset}.`);
    });
  };

  if (check(isObject(raw.form), 'The form is missing. Say which fields are required and which are optional.')) {
    const { required, optional, startOff, variants } = raw.form;
    ids(required, FIELD_IDS, 'Required fields', 'field');
    ids(optional, FIELD_IDS, 'Optional fields', 'field');
    for (const id of ALWAYS_REQUIRED) check(list(required).includes(id), `Required fields must contain "${id}".`);
    for (const id of list(required).slice(0, FIELD_IDS.length)) {
      check(!list(optional).includes(id), `${quoted(id)} is listed as required and as optional.`);
      check(fieldOf(id)?.type !== 'toggle', `${quoted(id)} is a switch and cannot be required.`);
    }
    if (startOff !== undefined) ids(startOff, SWITCHES, 'Switches that start off', 'switch');
    words(raw.form, '');
    for (const [key, variant] of entries(variants, 'variants')) {
      if (!check(VARIANTS.includes(key), `Unknown variant "${key}". Use: ${VARIANTS.join(', ')}.`) || !check(isObject(variant), `The variant "${key}" is empty.`)) continue;
      words(variant, `Variant "${key}", `);
      if (variant.eventSuggestions !== undefined) suggestions(variant.eventSuggestions, `Variant "${key}", `);
    }
  }

  for (const [lang, name] of [['en', 'English'], ['hi', 'Hindi']]) {
    const copy = raw.copy?.[lang];
    if (!check(isObject(copy), `The words in ${name} are missing.`)) continue;
    for (const key of OWN_WORDS) check(Object.hasOwn(copy, key), `The ${name} words need "${key}".`);
    for (const [key, value] of Object.entries(copy)) {
      if (key === 'headlineWithAge') continue;
      if (check(WORDS.includes(key), `${name} words: unknown name "${key}". Use: ${WORDS.join(', ')}.`)) {
        if (text(value, wordLimit(key), `The ${name} word "${key}"`)) check(!/\{\w*\}/.test(value), `The ${name} word "${key}" cannot hold {...}. An age can only be named in headlineWithAge.`);
      }
    }
    for (const [age, value] of entries(copy.headlineWithAge, `The ${name} headlineWithAge`)) {
      check(AGE_KEY.test(age), `The ${name} headlineWithAge has lines for a number or for "other", not for "${age}".`);
      if (!text(value, wordLimit('headline'), `The ${name} headline for age "${age}"`)) continue;
      for (const [mark, inside] of value.matchAll(MARK)) {
        check(Object.hasOwn(AGE_MARKS[lang], inside), `The ${name} headline for age "${age}" cannot use ${mark}. Use: ${Object.keys(AGE_MARKS[lang]).map((known) => `{${known}}`).join(', ')}.`);
      }
    }
  }

  ids(raw.sections, SECTIONS, 'Page sections', 'section');
  if (raw.eventSuggestions !== undefined) suggestions(raw.eventSuggestions, '');
  if (raw.sample !== undefined && check(isObject(raw.sample), 'The sample must be a set of names and values.')) {
    const read = readSample(raw.sample);
    for (const [key, value] of Object.entries(raw.sample)) {
      const same = key === 'events' ? list(read.events).length === value?.length : read[key] === value;
      check(same, `The sample value "${key}" is unknown, too long or not valid.`);
    }
  }
  if (isBeforeBirth(raw.id)) check(!hintsAtBoyOrGirl(readCategory(raw)), 'A baby shower must not mention or hint at boy or girl.');
  return problems;
}
