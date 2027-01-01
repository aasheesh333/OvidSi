// The built-in catalogue in order, and how an id (old or new) finds its template.

import { FAMILIES } from '../templates/index.js';
import { aliasOf } from '../templates/aliases.js';
import { normalizeTemplate } from './template.js';

export const CATALOG = Object.values(FAMILIES).flat().map(normalizeTemplate).sort((a, b) => a.order - b.order);

/** extra holds templates from the database; they win over built-in ones. null when nothing has this id. */
export function resolveTemplate(id, extra = []) {
  if (typeof id !== 'string' || !id) return null;
  const own = extra.find((t) => t?.id === id);
  if (own) return normalizeTemplate(own);
  return CATALOG.find((t) => t.id === id) ?? CATALOG.find((t) => t.id === aliasOf(id)) ?? null;
}
