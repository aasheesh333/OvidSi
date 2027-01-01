// Draws a few sample pages while the Worker starts, and throws them away. Starting has a limit of its own, one second.
// Without this, the first guest after a start waits for code that has never run, and that page takes twice the processor
// time of any later one: too near the 10 ms a request may use on the free plan. The README has the measurements.

import { CATALOG, REVEALS, renderPage, sampleDetails } from './engine.js';

const ADDRESS = 'https://sample.ovidsi.com/';
// Taking apart the first word in Hindi script is the slowest single thing of all.
const LANGUAGES = [{ language: 'en' }, { language: 'hi', name1: 'आशा', name2: 'रोहन' }];
const picture = (id) => id;

try {
  for (const { id } of REVEALS) {
    const template = CATALOG.find(({ reveal }) => reveal === id) ?? CATALOG[0];
    const details = { ...sampleDetails(template.occasions?.[0], template, 0), photos: ['one', 'two'], cover: 'one' };
    for (const words of LANGUAGES) {
      renderPage({
        template, details: { ...details, ...words }, mode: 'live', slug: 'sample', nonce: 'sample', assetBase: '/_a', now: 0,
        photoUrl: picture, assetUrl: picture, rsvpUrl: 'rsvp', canonicalUrl: ADDRESS, ogImage: ADDRESS,
      });
    }
  }
} catch (error) {
  // Only the first page is slower then. Everything else must still work.
  console.error('warm-up', error);
}
