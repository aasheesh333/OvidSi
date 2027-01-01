/**
 * The one place for categories, groups and form fields (contract section 11.1).
 *
 * fields.json       every field a person can fill in, and the sections of the form
 * categories.json   every kind of celebration: its form, its words, its page, its sample
 *
 * REGISTRY holds the built-in categories. createRegistry(list) adds categories from the database; one with a built-in id
 * changes only what it contains. Nothing here throws and nothing reads a file: the bundler puts the JSON inside.
 */

import { BUILT_IN, GENERAL_ID, GROUPS, ID, OTHER_GROUP, SAMPLES, normalizeCategory } from './category.js';
import { FIELDS, FORM_GROUPS, fieldOf } from './fields.js';
import { formOf, isForChild } from './form.js';
import { missingFor } from './required.js';
import { freeze, isObject, list } from './shape.js';
import { copyOf, headlineOf } from './words.js';

export function createRegistry(stored = []) {
  const byId = new Map(BUILT_IN.map((category) => [category.id, category]));
  for (const raw of list(stored)) {
    if (isObject(raw) && typeof raw.id === 'string' && ID.test(raw.id)) byId.set(raw.id, normalizeCategory(raw, byId.get(raw.id)));
  }
  const categories = freeze([...byId.values()].sort((a, b) => a.order - b.order));
  const groups = freeze(GROUPS.map((group) => ({ ...group, categories: categories.filter((category) => category.group === group.id).map((category) => category.id) })));

  const has = (id) => byId.has(id);
  /** Takes an id or a category. Anything unknown is treated as a general invitation. */
  const category = (given) => byId.get(isObject(given) ? given.id : given) ?? byId.get(GENERAL_ID);
  const group = (id) => groups.find((one) => one.id === id) ?? groups.find((one) => one.id === OTHER_GROUP);

  return {
    categories,
    groups,
    fields: FIELDS,
    formGroups: FORM_GROUPS,
    has,
    category,
    group,
    groupOf: (given) => group(category(given).group),
    field: fieldOf,
    /** { category, hosts, child, sections: [{ id, icon, title, hint, fields }], modules, eventSuggestions } */
    form: (given, hosts, options) => formOf(category(given), hosts, options),
    isForChild: (details, style) => isForChild(category(Object(details).occasion), details, style),
    /** The words of the page. lang: 'en' or 'hi'. */
    copy: (given, lang) => copyOf(category(given), lang),
    headline: (given, lang, age) => headlineOf(category(given), lang, age),
    sections: (given) => category(given).sections,
    /** Fictional details without dates; each event says how many days from the main date it is. */
    sample: (given, options) => sampleOf(category(given), Object(options)),
    /** [{ field, message }]; the template adds its needs and its own required questions. */
    requiredMissing: (details, given, template) => missingFor(details, category(given), template),
  };
}

function sampleOf({ hosts: shapes, sample: { name, ...own } }, { hosts, style = '' }) {
  const people = Object.hasOwn(SAMPLES.people, style) ? SAMPLES.people[style] : SAMPLES.people.palace;
  const shape = shapes.includes(hosts) ? hosts : shapes[0];
  const [name1, name2] = people.names;
  const [family1, family2] = people.families;
  return {
    ...SAMPLES.common,
    ...(shape === 'couple' ? { name1, name2, family1, family2 } : { name1: name ?? name1, name2: '' }),
    events: [],
    ...own,
  };
}

/** Built-in categories only; enough wherever the database has not been read. */
export const REGISTRY = createRegistry();

export { normalizeCategory, validateCategory } from './category.js';
export { EXTRA_LIMITS, EXTRA_TYPES, extraValue, normalizeExtraFields, normalizeExtraValues, validateExtraFields, validateExtraValues } from './extra.js';
export { FIELDS, FORM_GROUPS, TYPES, fieldOf } from './fields.js';
