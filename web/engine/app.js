// Entry of the bundle inside the mobile app: everything the engine offers, plus mount() for preview.html.

import { renderPage } from './page/render.js';
import { resolveTemplate, CATALOG } from './catalog.js';
import { sampleDetails } from './sample.js';
import { isKeyOf } from './text.js';

export * from './index.js';

/**
 * Shows an invitation in this document. payload (object or JSON text):
 * { template | templateId, details?, occasion?, lang?, watermark?, photos?: {id: url}, assets?: {id: url}, assetBase? }
 * Without details the page is filled with sample people. A payload of any other kind shows the first template.
 */
export function mount(payload) {
  const given = Object(typeof payload === 'string' ? JSON.parse(payload) : payload);
  const among = (map, id) => (isKeyOf(Object(map), id) ? map[id] : '');
  const template = given.template ?? resolveTemplate(given.templateId) ?? CATALOG[0];
  const details = given.details ?? sampleDetails(given.occasion, template);
  const html = renderPage({
    template, details, lang: given.lang, slug: 'preview', watermark: given.watermark !== false, mode: 'preview',
    assetBase: given.assetBase ?? '.',
    photoUrl: (id) => among(given.photos, id),
    assetUrl: (id) => among(given.assets, id),
  });
  window.OvidSi?.dispose?.();
  document.open();
  document.write(html);
  document.close();
}
