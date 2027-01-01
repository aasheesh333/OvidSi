// A picture of a template as a guest sees it.
//
//   node web/tools/shot.mjs <templateId> [--state closed|opening|open|full|poster] [--details file.json]
//        [--size 390x844] [--scale 1|2] [--out file.png] [--occasion id] [--lang en|hi] [--at 0.42] [--scroll 900]
//
// --details is laid over the sample details. In them, photo ids that are template ids show that template's poster.
// --at is the moment of the opening to freeze, from 0 to 1. --scroll moves an open page down before the picture.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { renderPage, resolveTemplate, sampleDetails, CATALOG } from '../engine/index.js';
import { withPage } from './lib/browser.mjs';
import { ASSETS, BAKE_VIEW, bake, missingArt, stale, WEB } from './lib/bake.mjs';

const STATES = ['closed', 'opening', 'open', 'full', 'poster'];
const fail = (message) => { console.error(message); process.exit(1); };

const { values, positionals: [id] } = parseArgs({
  allowPositionals: true,
  options: {
    state: { type: 'string', default: 'open' }, details: { type: 'string' }, size: { type: 'string', default: '390x844' },
    scale: { type: 'string', default: '1' }, out: { type: 'string' }, occasion: { type: 'string' }, lang: { type: 'string' },
    at: { type: 'string', default: '0.42' }, scroll: { type: 'string' },
  },
});
const { state } = values;
const template = id && resolveTemplate(id);
if (!template) fail(`Unknown template "${id ?? ''}". Known: ${CATALOG.map((t) => t.id).join(', ')}`);
if (!STATES.includes(state)) fail(`Unknown state "${state}". Use one of: ${STATES.join(', ')}`);
const size = /^(\d{2,4})x(\d{2,4})$/.exec(values.size) ?? fail('The size must look like 390x844.');
const missing = missingArt(template);
if (missing.length) fail(`Missing pictures under web/assets/art/: ${missing.join(', ')}`);

const [width, height] = state === 'poster' ? [390, 560] : [+size[1], +size[2]];
const out = resolve(values.out ?? `${WEB}.cache/shots/${template.id}-${state}.png`);
mkdirSync(dirname(out), { recursive: true });
if (stale([template]).length) await withPage(BAKE_VIEW, (page, open) => bake(page, open, template));

const own = values.details ? JSON.parse(readFileSync(values.details, 'utf8')) : {};
const html = renderPage({
  template,
  details: { ...sampleDetails(own.occasion ?? values.occasion ?? template.occasions[0], template), ...own },
  lang: values.lang,
  slug: 'preview',
  watermark: template.tier === 'free',
  mode: state === 'poster' ? 'poster' : 'live',
  assetBase: ASSETS,
  rsvpUrl: '/rsvp',
  photoUrl: (photo) => `${ASSETS}/posters/${photo}.webp`,
});

await withPage({ width, height, scale: +values.scale, mobile: width < 600 }, async (page, open) => {
  await open(state === 'closed' || state === 'opening' || state === 'poster' ? html : html.replace("location.hash === '#open'", 'true'));
  if (state === 'opening') {
    await page.evaluate(async (at) => {
      const { openMs } = window.OV;
      window.OvidSi.open();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      for (const animation of document.getAnimations()) {
        if (animation.timeline !== document.timeline) continue;
        animation.pause();
        animation.currentTime = openMs * at;
      }
    }, +values.at);
  }
  if (state === 'full') {
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width, height: total });
    await page.evaluate(() => document.querySelectorAll('.ov-rise').forEach((el) => el.classList.add('is-in')));
  }
  if (values.scroll) await page.evaluate((y) => window.scrollTo(0, y), +values.scroll);
  if (state === 'open' || state === 'full') await page.waitForTimeout(state === 'full' ? 1500 : 1300);
  if (state === 'closed') await page.waitForTimeout(500);
  await page.screenshot({ path: out, animations: 'allow' });
});
console.log(out);
