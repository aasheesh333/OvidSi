// The form of a category: which fields are asked, in which order and in which words.
//
// The app draws the same form from the same data. The rules, in order:
//   1. Words: form, then form.variants[hosts], then for a child variants.child and variants.childSingle or childCouple.
//      A later one replaces only what it names.
//   2. A field is asked when it is in required, in optional or in the template's needs. A field with "hosts" is asked only
//      for that number of names. A field with "switchFor" is asked whenever that other field is.
//   3. Without a label of its own in the category, a switch for a field is called what the field is called, and the plan
//      is called what its section is called.
//   4. The example of the headline is the line the page would show by itself.
//   5. A switch starts on, unless it is in startOff or is not asked.

import { fieldOf, FIELDS, FORM_GROUPS } from './fields.js';
import { compact, list, merge } from './shape.js';
import { headlineOf } from './words.js';
import { REVEALS } from '../vocabulary.js';

const OPTIONS = { reveals: REVEALS };
const capital = (word) => word[0].toUpperCase() + word.slice(1);

function wordsOf({ form, eventSuggestions }, shape, child) {
  const keys = child ? [shape, 'child', `child${capital(shape)}`] : [shape];
  const { variants = {}, ...base } = form;
  return keys.map((key) => variants[key] ?? {}).reduce(merge, { eventSuggestions, ...base });
}

function optionsOf(field, words) {
  const options = field.options ?? OPTIONS[field.optionsFrom];
  return options?.map((option) => ({ ...option, label: words.options?.[field.id]?.[option.id] ?? option.label }));
}

/** category is a complete one from the registry. needs: ids a template asks for beyond the category. */
export function formOf(category, hosts, options) {
  const { child = false, needs = [] } = Object(options);
  const shape = category.hosts.includes(hosts) ? hosts : category.hosts[0];
  const words = wordsOf(category, shape, child);
  const needed = list(needs).filter((id) => fieldOf(id) && fieldOf(id).type !== 'toggle');
  const required = new Set([...words.required, ...needed]);
  const asked = new Set([...required, ...words.optional]);
  const isAsked = (field) => (field.hosts ?? shape) === shape && (asked.has(field.id) || asked.has(field.switchFor));
  const titleOf = (group) => words.titles?.[group.id] ?? group.label;
  const labelOf = (field) => words.labels?.[field.id]
    ?? words.labels?.[field.switchFor]
    ?? (field.type === 'events' ? titleOf(FORM_GROUPS.find((group) => group.id === field.group)) : field.label);
  const exampleOf = (field) => words.examples?.[field.id]
    ?? (field.id === 'headline' ? headlineOf(category, 'en', asked.has('age') ? Number(words.examples?.age) || 0 : 0) : field.example ?? '');

  const draw = (field) => compact({
    id: field.id,
    type: field.type,
    path: field.path ?? field.id,
    max: field.max,
    label: labelOf(field),
    hint: words.hints?.[field.id] ?? field.hint,
    example: exampleOf(field),
    required: required.has(field.id),
    options: optionsOf(field, words),
    suggested: words.suggested?.[field.id] ?? field.suggested,
    item: field.item,
    addLabel: field.addLabel && (words.addEvent ?? field.addLabel),
  });

  const sections = FORM_GROUPS.map((group) => ({
    id: group.id, icon: group.icon, title: titleOf(group), hint: group.hint,
    fields: FIELDS.filter((field) => field.group === group.id && isAsked(field)).map(draw),
  })).filter((section) => section.fields.length);
  const modules = Object.fromEntries(FIELDS.filter((field) => field.type === 'toggle')
    .map((field) => [field.path.split('.')[1], isAsked(field) && !words.startOff.includes(field.id)]));
  return { category: category.id, hosts: shape, child: Boolean(child), sections, modules, eventSuggestions: words.eventSuggestions };
}

const CHILD_UP_TO = 12;

/** Whether the form should talk about a child. style: the style of the chosen template, used while no age is filled in. */
export function isForChild(category, details, style = '') {
  if (!category.form.variants?.child) return false;
  const age = Number(Object(details).age) || 0;
  return age > 0 ? age <= CHILD_UP_TO : style === 'kids';
}
