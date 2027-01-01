// Entry of the bundle inside the mobile app: everything the engine offers, plus mount() for preview.html.

import { renderPage } from './page/render.js';
import { resolveTemplate, CATALOG } from './catalog.js';
import { sampleDetails } from './sample.js';
import { createRegistry } from './schema/registry.js';
import { isKeyOf } from './text.js';

export * from './index.js';

/**
 * Shows an invitation in this document. payload (object or JSON text):
 * { template | templateId, details?, occasion?, categories?, lang?, watermark?, photos?: {id: url}, assets?: {id: url}, assetBase? }
 * Without details the page is filled with sample people. A payload of any other kind shows the first template.
 * categories: the documents of categories made in the admin panel; needed when the occasion is one of them.
 */
export function mount(payload) {
  const given = Object(typeof payload === 'string' ? JSON.parse(payload) : payload);
  const among = (map, id) => (isKeyOf(Object(map), id) ? map[id] : '');
  const template = given.template ?? resolveTemplate(given.templateId) ?? CATALOG[0];
  const details = given.details ?? sampleDetails(given.occasion, template, Date.now(), createRegistry(given.categories));
  const html = renderPage({
    template, details, categories: given.categories, lang: given.lang, slug: 'preview', watermark: given.watermark !== false, mode: 'preview',
    assetBase: given.assetBase ?? '.',
    photoUrl: (id) => among(given.photos, id),
    assetUrl: (id) => among(given.assets, id),
  });
  window.OvidSi?.dispose?.();
  document.open();
  document.write(html);
  document.close();
}
