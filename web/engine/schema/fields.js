// The form fields of fields.json, and how each of them is read from Details.

import data from './fields.json' with { type: 'json' };
import { freeze } from './shape.js';

export const TYPES = ['text', 'longtext', 'number', 'date', 'time', 'phone', 'url', 'choice', 'toggle', 'photo', 'photos', 'events'];

/** Form sections in order, and every field in the order of the form. */
export const FORM_GROUPS = freeze(data.groups);
export const FIELDS = freeze(data.fields);

const BY_ID = new Map(FIELDS.map((field) => [field.id, field]));
export const fieldOf = (id) => BY_ID.get(id) ?? null;

/** Without these a page is no invitation, so no template can hide them. */
export const ALWAYS_SHOWN = new Set(['name1', 'name2', 'date']);

/** What the details hold for a field; undefined when there is nothing. */
export const valueOf = (details, field) =>
  (field.path ?? field.id).split('.').reduce((value, key) => (Object.hasOwn(Object(value), key) ? value[key] : undefined), details);

export function isFilled(value) {
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  return typeof value === 'boolean' || (typeof value === 'number' && value !== 0);
}
