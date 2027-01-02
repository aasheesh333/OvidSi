// Shows a template folder with the real engine, without putting it into the catalogue.
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { renderPage } from '../../engine/index.js';
import { ASSETS, WEB } from './bake.mjs';
import { isTemplateId, Trouble } from './template-folder.mjs';

/** The id becomes the name of a folder, so a template without a usable one is shown nowhere. */
export function needId({ id }) {
  if (!isTemplateId(id)) throw new Trouble('The id in template.json must be lowercase words joined by _, such as: paper_kites.');
}

/** A folder that looks like web/assets, with the pictures of this pack added. remove() when done. */
export function makeStage({ template, pictures }) {
  needId(template);
  const base = join(WEB, '.cache', `stage-${randomUUID()}`);
  const own = join(base, 'art', template.id);
  mkdirSync(own, { recursive: true });
  const link = (from, to) => existsSync(from) && symlinkSync(from, join(base, to), 'junction');
  for (const name of ['fonts', 'posters', 'blur']) link(join(ASSETS, name), name);
  for (const name of readdirSync(join(ASSETS, 'art'))) if (name !== template.id) link(join(ASSETS, 'art', name), `art/${name}`);
  // Written out, because the pictures of a zip lie nowhere on disk. Their names are letters, digits, - and _.
  for (const { name, mime, bytes } of pictures) if (mime) writeFileSync(join(own, name), bytes);
  return { base, remove: () => rmSync(base, { recursive: true, force: true }) };
}

// Six quiet pictures of hills and a low sun, so that a preview needs no photo of anyone.
const TONES = [['#F7B267', '#D1495B', '#6B2D5C'], ['#9BD1C6', '#3E7C8B', '#1F4E5F'], ['#F9D5A7', '#E58C6A', '#8C4A52'], ['#B8C0FF', '#7B6FB0', '#3C2E6B'], ['#FCE7B2', '#A3B18A', '#4A6B4F'], ['#FFC9C4', '#D9738A', '#7A3350']];
export function samplePhoto(id) {
  const place = Number(/\d+$/.exec(id)?.[0] ?? 1) - 1;
  const [sky, far, near] = TONES[((place % 6) + 6) % 6];
  const x = 90 + ((place * 67) % 220);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="${sky}"/><circle cx="${x}" cy="190" r="58" fill="#fff" opacity=".75"/><path d="M0 300q90-90 200-30t200-40v270H0z" fill="${far}"/><path d="M0 390q120-70 230-10t170-30v150H0z" fill="${near}"/></svg>`)}#${id}`;
}

/** The finished page of a template. With open it starts behind the entrance. categories: those that are not built in. */
export function pageOf(template, details, { base, lang, mode = 'live', open = true, now, categories }) {
  const html = renderPage({
    template, details, lang, mode, now, categories, slug: 'preview', watermark: true, assetBase: base, rsvpUrl: '/rsvp', photoUrl: samplePhoto,
  });
  return open ? html.replace("location.hash === '#open'", 'true') : html;
}
