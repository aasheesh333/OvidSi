// Measures the contrast of every text on the finished page, in real pixels. Fails when one is below 4.5 to 1.
//
//   node web/tools/contrast.mjs [templateId ...] [--lang en|hi] [--first] [--list]
//
// Without ids every built-in template is measured. --first looks at the entrance and the first screen only.
// --list prints every text, not only the weak ones.
import { parseArgs } from 'node:util';
import { CATALOG, renderPage, resolveTemplate, sampleDetails } from '../engine/index.js';
import { withPage } from './lib/browser.mjs';
import { ASSETS, missingArt } from './lib/bake.mjs';
import { textContrast } from './lib/contrast.mjs';

const ENOUGH = 4.5;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { lang: { type: 'string' }, first: { type: 'boolean', default: false }, list: { type: 'boolean', default: false } },
});
const templates = positionals.length ? positionals.map((id) => resolveTemplate(id) ?? id) : CATALOG.filter((spec) => !missingArt(spec).length);
const unknown = templates.filter((spec) => typeof spec === 'string');
if (unknown.length) { console.error(`Unknown template: ${unknown.join(', ')}`); process.exit(1); }

let weak = 0;
await withPage({ width: 390, height: 844, scale: 2, mobile: true, reducedMotion: 'reduce' }, async (page, open) => {
  for (const template of templates) {
    await open(renderPage({
      template, details: { ...sampleDetails(template.occasions[0], template), contactPhone: '9876543210', hashtag: '#OvidSi', film: 'https://example.com/film' },
      lang: values.lang, slug: 'contrast', assetBase: ASSETS, rsvpUrl: '/rsvp', photoUrl: (photo) => `${ASSETS}/posters/${photo}.webp`,
    }));
    const closed = await textContrast(page);
    await page.evaluate(() => window.OvidSi.open());
    const rows = [...closed, ...await textContrast(page, { whole: !values.first })];
    const low = rows.filter(({ ratio }) => ratio < ENOUGH);
    weak += low.length;
    console.log(`${low.length ? 'weak' : 'good'}  ${template.id}, lowest ${Math.min(...rows.map(({ ratio }) => ratio)).toFixed(2)}`);
    for (const { ratio, place, text } of values.list ? rows : low) console.log(`      ${ratio.toFixed(2)}  ${text}  (${place})`);
  }
});
process.exit(weak ? 1 : 0);
