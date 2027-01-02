// The picture of a template in the list. Built-in ones have a ready picture; an imported one is drawn by the engine
// in a frame that cannot run anything at all.
import { el } from './dom.js';
import { renderPage, sampleDetails } from './engine.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function poster(entry, registry) {
  if (entry.original && same(entry.original.art, entry.spec.art) && entry.spec.kind === 'scene') {
    return el('img', { class: 'poster', src: `/_a/posters/${entry.id}.webp`, alt: '', loading: 'lazy', decoding: 'async', width: 390, height: 560 });
  }
  const page = renderPage({
    template: entry.spec, details: sampleDetails(entry.spec.occasions[0], entry.spec, Date.now(), registry), mode: 'poster', assetBase: '/_a',
    assetUrl: (id) => `/v1/assets/${id}`, categories: registry.categories,
  });
  return el('iframe', { class: 'poster', sandbox: '', srcdoc: page, loading: 'lazy', tabindex: '-1', 'aria-hidden': 'true', title: '' });
}
