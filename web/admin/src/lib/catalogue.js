// One list of every template: those built into the website, and those kept in the database.
//
// A document in the database with the id of a built-in template takes its place. That is how the owner changes a
// built-in template without touching a file: live with another tier or place, or as a draft, which hides it.
import { CATALOG, normalizeTemplate } from './engine.js';

export const STATES = [
  { id: 'live', label: 'Live', says: 'In the gallery' },
  { id: 'draft', label: 'Draft', says: 'Only you can see it' },
  { id: 'hidden', label: 'Hidden', says: 'Taken out of the gallery' },
];

const byPlace = (a, b) => a.spec.order - b.spec.order || a.spec.name.localeCompare(b.spec.name) || a.id.localeCompare(b.id);

/**
 * listOf(documents) -> [{ id, spec, builtIn, original, stored, state }], in the order of the gallery.
 *   spec     what the app and the website use: the document when there is one, otherwise the built-in template
 *   builtIn  true when the template ships with the website; original is then the template as it ships
 *   stored   the document of the database, or null
 *   state    'live', 'draft' (an imported template nobody sees yet) or 'hidden' (a built-in template taken out)
 */
export function listOf(documents, builtIn = CATALOG) {
  const stored = new Map(documents.map((document) => [document.id, document]));
  const entry = (id, spec, shipped) => {
    const document = stored.get(id) ?? null;
    const live = (document?.status ?? 'live') === 'live';
    return { id, spec: document ? normalizeTemplate({ ...document, id }) : spec, builtIn: shipped, original: spec, stored: document, state: live ? 'live' : shipped ? 'hidden' : 'draft' };
  };
  const shipped = new Set(builtIn.map((spec) => spec.id));
  return [
    ...builtIn.map((spec) => entry(spec.id, spec, true)),
    ...documents.filter((document) => !shipped.has(document.id)).map((document) => entry(document.id, null, false)),
  ].sort(byPlace);
}

const words = (text) => text.toLowerCase().split(/[\s_]+/).filter(Boolean);

/** The entries that fit: { search, category, tier, state }, each of them optional. */
export function find(list, { search = '', category = '', tier = '', state = '' }, registry) {
  const wanted = words(search);
  const textOf = ({ id, spec }) => [
    id, spec.name, spec.subtitle, spec.style,
    ...spec.occasions.flatMap((occasion) => (registry.has(occasion) ? Object.values(registry.category(occasion).label) : [occasion])),
  ].join(' ').toLowerCase();
  return list.filter((entry) => (!category || entry.spec.occasions.includes(category))
    && (!tier || entry.spec.tier === tier)
    && (!state || entry.state === state)
    && (!wanted.length || wanted.every((word) => textOf(entry).includes(word))));
}

/**
 * What to store for a change the owner makes in the list: { tier }, { order } or { state }.
 * -> { spec, status }. The whole spec is stored, because the document takes the place of the built-in template.
 */
export function changeOf(entry, { state, ...change }) {
  const status = state ? (state === 'live' ? 'live' : 'draft') : entry.state === 'live' ? 'live' : 'draft';
  return { spec: { ...entry.spec, ...change }, status };
}

/**
 * Moves a template one place earlier (-1) or later (1) among the templates shown.
 * -> [{ id, order }], only those whose number changes. Two neighbours exchange their numbers; where numbers are the
 * same, the ones that follow make room.
 */
export function moved(list, id, step) {
  const from = list.findIndex((entry) => entry.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.length) return [];
  const numbers = list.map((entry) => entry.spec.order);
  const sequence = [...list];
  [sequence[from], sequence[to]] = [sequence[to], sequence[from]];
  const last = Math.max(from, to);
  for (let i = Math.max(1, Math.min(from, to)); i < sequence.length; i += 1) {
    if (numbers[i] > numbers[i - 1]) { if (i > last) break; } else numbers[i] = numbers[i - 1] + 1;
  }
  return sequence.map((entry, i) => ({ id: entry.id, order: numbers[i] })).filter((change, i) => change.order !== sequence[i].spec.order);
}
