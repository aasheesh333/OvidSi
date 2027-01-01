// The Markdown tables of docs/TEMPLATES.md, written from the registry.
//
// The guide holds a pair of marks for each table and the build fills what is between them:
//   <!-- table:categories --> ... <!-- /table -->

import { EXTRA_LIMITS, EXTRA_TYPES } from './extra.js';
import { FIELDS, FORM_GROUPS, fieldOf } from './fields.js';
import { OWN_WORDS, WORDS } from './category.js';
import { REGISTRY } from './registry.js';
import * as LAYOUT from '../layout/slots.js';

const code = (value) => (value ? `\`${value}\`` : '');
const codes = (values) => values.map(code).join(' ');
const cell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n');

const asks = ({ form }) => [...form.required, ...form.optional];
const ADVERTISED = FIELDS.filter((field) => field.type !== 'toggle');
/** Fields every category asks for; the table names only what goes beyond them. */
const common = (registry) => ADVERTISED.map((field) => field.id).filter((id) => registry.categories.every((category) => asks(category).includes(id)));

const WHAT_IT_HOLDS = {
  text: 'one line of text', longtext: 'text with line breaks', number: 'a number', date: 'a date', time: 'a time', phone: 'a phone number', url: 'an https address',
  choice: 'one of the options', toggle: 'yes or no', photo: 'one photo', photos: 'a list of photos', events: 'a list of events',
};
const LIMIT = {
  number: (max) => `up to ${max}`, photos: (max) => `${max} photos`, events: (max) => `${max} events`,
};
const limit = ({ type, max }) => (max ? (LIMIT[type] ?? ((n) => `${n} characters`))(max) : '');

/** What to write in layout.html to get the value. */
const slot = (field) => field.slot && code(field.type === 'events' ? `{{#each ${field.slot}}}` : `{{${field.slot}}}`);

const TABLES = {
  groups: (registry) => table(['Group', 'English', 'Hindi', 'Categories'],
    registry.groups.map((group) => [code(group.id), group.label.en, group.label.hi, codes(group.categories)])),

  categories: (registry) => {
    const usual = common(registry);
    const rows = registry.categories.map((category) => [
      code(category.id), category.label.en, category.label.hi, code(category.group), codes(category.hosts), codes(category.form.required),
      codes(asks(category).filter((id) => !usual.includes(id) && fieldOf(id).type !== 'toggle')), category.form.suggested?.time,
    ]);
    return [
      table(['Category', 'English', 'Hindi', 'Group', 'Names (usual first)', 'Must be filled', 'Also asks for', 'Starts at'], rows),
      `Every category also asks for: ${codes(usual.filter((id) => !registry.categories.every((category) => category.form.required.includes(id))))}.`,
      `${codes(ADVERTISED.filter((field) => field.hosts === 'couple').map((field) => field.id))} are asked only when there are two names.`,
    ].join('\n\n');
  },

  fields: () => FORM_GROUPS.map((group) => `**${group.label.en}** (${code(group.id)})\n\n${table(
    ['Field', 'In the form', 'Hindi', 'Holds', 'Limit', 'Slot', 'Component'],
    FIELDS.filter((field) => field.group === group.id).map((field) => [
      code(field.id), field.label.en, field.label.hi, WHAT_IT_HOLDS[field.type], limit(field), slot(field), field.component && code(`<${field.component}>`),
    ]),
  )}`).join('\n\n'),

  events: () => table(['Part of an event', 'In the form', 'Holds', 'Limit', 'Slot inside {{#each events}}'],
    fieldOf('events').item.map((part) => [code(part.id), part.label.en, WHAT_IT_HOLDS[part.type], limit(part), code(`{{${part.id}}}`)])),

  extras: () => table(['Type', 'Holds', 'Largest max'],
    EXTRA_TYPES.map((type) => [code(type), WHAT_IT_HOLDS[type], type === 'choice' ? `${EXTRA_LIMITS.options} options` : limit({ type, max: EXTRA_LIMITS[type] })])),

  words: (registry) => {
    const { copy } = registry.category('wedding');
    return table(['Word', 'Needed', 'English, for a wedding', 'Hindi, for a wedding'], WORDS.map((key) => [code(key), OWN_WORDS.includes(key) ? 'yes' : '', copy.en[key], copy.hi[key]]));
  },

  // What layout.html can use (contract section 11.3).
  slots: () => table(['Slot', 'What it shows'], LAYOUT.SLOTS.map(({ name, about }) => [code(`{{${name}}}`), about])),

  lists: () => LAYOUT.LISTS.map(({ name, about, items }) => `${code(`{{#each ${name}}}`)} ${about}\n\n${table(['Slot inside it', 'What it shows'], items.map((item) => [code(`{{${item.name}}}`), item.about]))}`).join('\n\n'),

  conditions: () => table(['Condition', 'True when'], LAYOUT.CONDITIONS.map(({ name, about }) => [code(`{{#if ${name}}}`), about])),

  pageWords: () => table(['Word', 'What it says'], LAYOUT.WORDS.map(({ name, about }) => [code(`{{${name}}}`), about])),

  components: () => table(['Component', 'What it draws', 'How often', 'Parts you can style'],
    LAYOUT.COMPONENTS.map(({ tag, about, once, parts }) => [code(`<${tag}></${tag}>`), about, once ? 'once' : 'any number', parts])),

  variables: () => table(['Variable', 'What it is'], LAYOUT.VARIABLES.map(({ names, about }) => [codes(names.map((name) => `--${name}`)), about])),
};

/** { groups, categories, fields, events, extras, words, slots, lists, conditions, pageWords, components, variables }, each a piece of Markdown. */
export const docsTables = (registry = REGISTRY) => Object.fromEntries(Object.entries(TABLES).map(([name, build]) => [name, build(registry)]));

/** The guide with every marked table written anew. Throws when a mark names a table that does not exist. */
export function fillTables(markdown, registry = REGISTRY) {
  const tables = docsTables(registry);
  return markdown.replace(/(<!-- table:(\w+) -->)[\s\S]*?(<!-- \/table -->)/g, (_, open, name, close) => {
    if (!Object.hasOwn(tables, name)) throw new Error(`There is no table "${name}". Use: ${Object.keys(tables).join(', ')}.`);
    return `${open}\n\n${tables[name]}\n\n${close}`;
  });
}
