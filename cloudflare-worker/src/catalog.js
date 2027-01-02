// GET /v1/catalog: the templates and categories made in the admin panel, in one answer for the app and the website.
// The built-in ones are a static file, /_a/catalog.json, and cost nothing.

import { registryOf } from './categories.js';
import { normalizeTemplate } from './engine.js';
import { text } from './http.js';
import { ADDED_TEMPLATES } from './limits.js';
import { cached } from './page-cache.js';

// A change in the admin panel arrives within half an hour: every look at Firestore costs each data centre four reads.
// No slug starts with an underscore, so this name can never be a page.
const NAME = '_catalog';
const COPY = { fresh: 30 * 60_000, lasts: 7 * 86_400_000 };
// Read in full once a day all the same, should something have been saved without its updatedAt.
const IN_FULL = 86_400_000;
const KINDS = ['templates', 'categories'];
/** Everything except layout, which can be 120 KB. Whoever opens a template of kind custom reads templates/<id> itself. */
export const TEMPLATE_FIELDS = [
  'specVersion', 'kind', 'id', 'name', 'subtitle', 'occasions', 'hosts', 'style', 'tier', 'order', 'palette', 'fonts', 'art', 'nameBox',
  'card', 'reveal', 'ambient', 'defaults', 'needs', 'extraFields', 'hides',
];

/**
 * Differs after anything was added, edited or removed, and after a new version of the Worker, which may clean
 * differently. Costs four reads, however many templates there are.
 */
async function currentVersion({ db, env }) {
  const parts = await Promise.all(KINDS.flatMap((from) => [
    db.count({ from }),
    db.query({ from, newest: 'updatedAt', fields: ['updatedAt'], limit: 1 }).then(([doc]) => doc?.updateTime ?? ''),
  ]));
  return [env.VERSION?.id ?? '', ...parts].join(' ');
}

// Whoever saved a document, it is read as a stranger's: what goes out is what the engine made of it, complete and with
// nothing in it the engine does not know. Whether a page may go live with it is checked when one does (publish.js):
// checking a hundred of them here would not fit into one request.
const cleanTemplate = ({ id, data }) => {
  const { layout, ...spec } = normalizeTemplate({ ...data, id });
  return spec;
};

async function lookUp({ db, env }, copy) {
  const version = await currentVersion({ db, env });
  if (copy?.version === version && Date.now() - copy.readAt < IN_FULL) return copy;
  const where = { status: 'live' };
  const [templates, categories] = await Promise.all([db.query({ from: 'templates', where, fields: TEMPLATE_FIELDS }), db.query({ from: 'categories', where })]);
  if (templates.length > ADDED_TEMPLATES) console.error('too many templates in the database for one answer: build some of them in.', templates.length);
  const registry = registryOf(categories);
  const cleaned = categories.filter(({ id }) => registry.has(id)).map(({ id }) => registry.category(id));
  return { version, readAt: Date.now(), body: JSON.stringify({ version, templates: templates.map(cleanTemplate), categories: cleaned }) };
}

export async function catalog(context) {
  const { body } = await cached(NAME, COPY, context, (copy) => lookUp(context, copy));
  return text(body, 200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' });
}
