// Fields only one design asks for (contract section 11.2). The template describes them, details.extra holds the values.

import { FIELDS } from './fields.js';
import { isObject, list, uniqueBy } from './shape.js';
import { cleanText, httpsUrl, quoted } from '../text.js';
import { isDate, isTime } from '../dates.js';

export const EXTRA_TYPES = ['text', 'longtext', 'number', 'date', 'time', 'url', 'choice', 'toggle'];
export const EXTRA_LIMITS = { fields: 8, keys: 20, label: 40, hint: 120, text: 300, longtext: 800, url: 300, number: 1e9, options: 12, option: 40 };
/** The longest answer when the template does not say. */
const USUAL_MAX = { text: 120, longtext: 500, url: EXTRA_LIMITS.url, number: EXTRA_LIMITS.number };

export const EXTRA_KEY = /^[a-z][A-Za-z0-9]{1,31}$/;
export const OPTION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
// Names that every object has would be read by mistake where a key is missing.
const TAKEN = new Set([...FIELDS.map((field) => field.id), 'names', ...Object.getOwnPropertyNames(Object.prototype)]);
const isOptionId = (id) => typeof id === 'string' && OPTION_ID.test(id);
const isKey = (key) => typeof key === 'string' && EXTRA_KEY.test(key) && !TAKEN.has(key);

const label = (value, max) => {
  const given = isObject(value) ? value : { en: value };
  const [en, hi] = [cleanText(given.en, max), cleanText(given.hi, max)];
  return { en: en || hi, hi: hi || en };
};

function readOptions(raw) {
  const usable = uniqueBy(list(raw).filter((option) => isOptionId(option?.id)), (option) => option.id);
  return usable.slice(0, EXTRA_LIMITS.options).map(({ id, label: text }) => {
    const words = label(text, EXTRA_LIMITS.option);
    return { id, label: words.en ? words : { en: id, hi: id } };
  });
}

/**
 * Complete descriptions [{ key, type, label, hint, max, required, options }]. Never throws. Fields without a usable key are
 * left out; a type this version does not know, or a choice without options, is asked as text.
 */
export function normalizeExtraFields(raw) {
  const usable = uniqueBy(list(raw).filter((field) => isKey(field?.key)), (field) => field.key);
  return usable.slice(0, EXTRA_LIMITS.fields).map((field) => {
    const options = readOptions(field.options);
    const known = EXTRA_TYPES.includes(field.type) && (field.type !== 'choice' || options.length > 0);
    const type = known ? field.type : 'text';
    const limit = EXTRA_LIMITS[type] ?? 0;
    const words = label(field.label, EXTRA_LIMITS.label);
    return {
      key: field.key,
      type,
      label: words.en ? words : { en: field.key, hi: field.key },
      hint: cleanText(field.hint, EXTRA_LIMITS.hint),
      max: limit && (Number.isInteger(field.max) && field.max > 0 ? Math.min(field.max, limit) : USUAL_MAX[type]),
      required: field.required === true && type !== 'toggle',
      options: type === 'choice' ? options : [],
    };
  });
}

/** What is wrong with a template's extraFields, in plain words. */
export function validateExtraFields(raw) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return ['The extra fields must be a list.'];
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); return ok; };
  const both = (value, what) => check(['en', 'hi'].every((lang) => typeof value?.[lang] === 'string' && value[lang].trim() && [...value[lang]].length <= EXTRA_LIMITS.label),
    `${what} needs a label in English and in Hindi, at most ${EXTRA_LIMITS.label} characters each.`);
  check(raw.length <= EXTRA_LIMITS.fields, `A template can have at most ${EXTRA_LIMITS.fields} extra fields.`);
  raw.slice(0, EXTRA_LIMITS.fields).forEach((field, i) => {
    const what = `Extra field ${i + 1}`;
    check(typeof field?.key === 'string' && EXTRA_KEY.test(field.key), `${what}: the key must be 2 to 32 letters or digits and start with a lowercase letter, such as "returnGift".`);
    check(!TAKEN.has(field?.key), `${what}: ${quoted(field?.key)} is taken. Use the built-in field of that name, or another key.`);
    check(raw.findIndex((other) => other?.key === field?.key) === i, `${what}: the key ${quoted(field?.key)} is used twice.`);
    if (!check(EXTRA_TYPES.includes(field?.type), `${what}: unknown type ${quoted(field?.type)}. Use one of: ${EXTRA_TYPES.join(', ')}.`)) return;
    both(field.label, what);
    check(field.hint === undefined || (typeof field.hint === 'string' && [...field.hint].length <= EXTRA_LIMITS.hint), `${what}: the hint can have at most ${EXTRA_LIMITS.hint} characters.`);
    check(field.required === undefined || typeof field.required === 'boolean', `${what}: required must be true or false.`);
    check(!(field.type === 'toggle' && field.required), `${what}: a switch is always answered, so it cannot be required.`);
    const limit = EXTRA_LIMITS[field.type];
    check(field.max === undefined || (limit && Number.isInteger(field.max) && field.max > 0 && field.max <= limit),
      limit ? `${what}: max must be a whole number from 1 to ${limit}.` : `${what}: a ${field.type} has no max.`);
    if (field.type !== 'choice') {
      check(field.options === undefined || field.options?.length === 0, `${what}: only a choice has options.`);
      return;
    }
    const options = list(field.options);
    check(options.length >= 2 && options.length <= EXTRA_LIMITS.options, `${what}: a choice needs 2 to ${EXTRA_LIMITS.options} options.`);
    options.slice(0, EXTRA_LIMITS.options).forEach((option, n) => {
      check(isOptionId(option?.id), `${what}, option ${n + 1}: the id must be letters, digits, _ or -, at most 40.`);
      both(option?.label, `${what}, option ${n + 1}`);
    });
    check(new Set(options.map((option) => option?.id)).size === options.length, `${what}: two options have the same id.`);
  });
  return problems;
}

/**
 * details.extra without anything that cannot be stored. Answers stay when the template changes. fields: the questions
 * of the template in use, whose answers come first when there are too many to keep.
 */
export function normalizeExtraValues(raw, fields = []) {
  if (!isObject(raw)) return {};
  const read = (value) => {
    if (typeof value === 'string') return cleanText(value, EXTRA_LIMITS.longtext, { lines: true });
    if (typeof value === 'number') return Number.isFinite(value) && Math.abs(value) <= EXTRA_LIMITS.number ? value : '';
    return typeof value === 'boolean' ? value : '';
  };
  const asked = new Set(list(fields).map((field) => field?.key));
  const entries = Object.entries(raw).filter(([key]) => isKey(key)).map(([key, value]) => [key, read(value)]).filter(([, value]) => value !== '');
  const kept = [...entries.filter(([key]) => asked.has(key)), ...entries.filter(([key]) => !asked.has(key))].slice(0, EXTRA_LIMITS.keys);
  return Object.fromEntries(kept);
}

/** One answer as the page may use it, or '' when there is none. field is a normalized one. */
export function extraValue(values, field) {
  const value = Object.hasOwn(Object(values), field.key) ? values[field.key] : '';
  switch (field.type) {
    case 'toggle': return value === true;
    case 'number': return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= field.max ? value : '';
    case 'date': return isDate(value) ? value : '';
    case 'time': return isTime(value) ? value : '';
    case 'url': return httpsUrl(value, field.max);
    case 'choice': return field.options.some((option) => option.id === value) ? value : '';
    default: return cleanText(value, field.max, { lines: field.type === 'longtext' });
  }
}

/** Whether a question was answered. 0 and "no" are answers. */
export function hasAnswer(values, key) {
  const value = Object.hasOwn(Object(values), key) ? values[key] : undefined;
  return value !== undefined && value !== null && !(typeof value === 'string' && !value.trim());
}

const ADVICE = {
  number: ({ max }) => `Enter a number, at most ${max}.`, date: () => 'Choose the date again.', time: () => 'Choose the time again.',
  url: () => 'Use a full link that starts with https://', choice: () => 'Choose one of the listed options.', toggle: () => 'Switch this on or off.',
};

/** Problems with the answers to a template's own questions: [{ field: 'extra.<key>', message }]. fields may be raw or normalized. */
export function validateExtraValues(values, fields) {
  const given = Object(values);
  const problems = [];
  const keys = Object.keys(given).length;
  if (keys > EXTRA_LIMITS.keys) problems.push({ field: 'extra', message: `At most ${EXTRA_LIMITS.keys} extra answers can be kept.` });
  for (const field of normalizeExtraFields(fields)) {
    const add = (message) => problems.push({ field: `extra.${field.key}`, message });
    const value = given[field.key];
    if (!hasAnswer(given, field.key)) {
      if (field.required) add(`Fill in "${field.label.en}".`);
    } else if (field.type === 'text' || field.type === 'longtext') {
      if (typeof value !== 'string') add('Write this as text.');
      else if ([...value.trim()].length > field.max) add(`Keep this to ${field.max} characters.`);
    } else if (field.type === 'toggle' ? typeof value !== 'boolean' : extraValue(given, field) === '') {
      add(ADVICE[field.type](field));
    }
  }
  return problems;
}
