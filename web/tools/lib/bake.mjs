// Posters and blurred backdrops, drawn by the engine itself. A template is only baked again when its art changed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderPage } from '../../engine/index.js';
import { mix } from '../../engine/color.js';

export const WEB = fileURLToPath(new URL('../../', import.meta.url));
export const ASSETS = `${WEB}assets`;
const HASHES = `${WEB}.cache/baked.json`;
const VERSION = 6;
const POSTER = { width: 780, height: 1120, maxBytes: 92_000 };
const BLUR = { width: 48, height: 69 };

const posterFile = (id) => `${ASSETS}/posters/${id}.webp`;
const blurFile = (id) => `${ASSETS}/blur/${id}.webp`;
const layerFile = (src) => `${ASSETS}/art/${src}`;

const readHashes = () => (existsSync(HASHES) ? JSON.parse(readFileSync(HASHES, 'utf8')) : {});

function hashOf(spec) {
  const hash = createHash('sha256').update(JSON.stringify([VERSION, spec.art, spec.card, spec.palette.wash]));
  for (const { src } of spec.art.layers) hash.update(existsSync(layerFile(src)) ? readFileSync(layerFile(src)) : 'missing');
  return hash.digest('hex').slice(0, 20);
}

export const missingArt = (spec) => spec.art.layers.map((layer) => layer.src).filter((src) => !src.startsWith('db:') && !existsSync(layerFile(src)));

export function stale(specs) {
  const known = readHashes();
  return specs.filter((spec) => known[spec.id] !== hashOf(spec) || !existsSync(posterFile(spec.id)) || !existsSync(blurFile(spec.id)));
}

/** page must have a 390 x 560 viewport at scale 2. */
export async function bake(page, open, spec) {
  await open(renderPage({ template: spec, details: {}, mode: 'poster', assetBase: ASSETS }));
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  const shot = (await page.screenshot({ type: 'png' })).toString('base64');
  const { poster, blur } = await page.evaluate(async ({ shot, POSTER, BLUR, lift, hue }) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${shot}`;
    await picture.decode();
    const canvasOf = ({ width, height }) => Object.assign(document.createElement('canvas'), { width, height });
    const webp = (canvas, quality) => canvas.toDataURL('image/webp', quality).split(',')[1];

    const full = canvasOf(POSTER);
    full.getContext('2d').drawImage(picture, 0, 0, POSTER.width, POSTER.height);
    let quality = 0.86;
    let poster = webp(full, quality);
    while (poster.length * 0.75 > POSTER.maxBytes && quality > 0.52) poster = webp(full, quality -= 0.06);

    const small = canvasOf(BLUR);
    const pen = small.getContext('2d');
    pen.filter = 'blur(3px) saturate(1.35)';
    // Drawn larger than the canvas so the blur has no transparent edge.
    for (const spread of [14, 5]) pen.drawImage(picture, -spread, -spread * 1.44, BLUR.width + spread * 2, BLUR.height + spread * 2.88);
    // Black parts of a picture would lie behind light cards like stains.
    if (lift) {
      Object.assign(pen, { filter: 'none', globalCompositeOperation: 'lighten', fillStyle: lift });
      pen.fillRect(0, 0, BLUR.width, BLUR.height);
    }
    // Brought together towards the template's own colour, so mixed paintings do not turn to khaki.
    Object.assign(pen, { filter: 'none', globalCompositeOperation: 'color', fillStyle: hue, globalAlpha: 0.45 });
    pen.fillRect(0, 0, BLUR.width, BLUR.height);
    return { poster, blur: webp(small, 0.92) };
  }, { shot, POSTER, BLUR, lift: spec.card === 'ivory' ? mix(spec.palette.wash, spec.palette.deep, 0.35) : '', hue: spec.palette.wash });
  for (const folder of ['posters', 'blur']) mkdirSync(`${ASSETS}/${folder}`, { recursive: true });
  writeFileSync(posterFile(spec.id), Buffer.from(poster, 'base64'));
  writeFileSync(blurFile(spec.id), Buffer.from(blur, 'base64'));
  mkdirSync(`${WEB}.cache`, { recursive: true });
  // Read again just before writing: several people may bake at the same time.
  writeFileSync(HASHES, `${JSON.stringify({ ...readHashes(), [spec.id]: hashOf(spec) }, null, 1)}\n`);
}

export const BAKE_VIEW = { width: 390, height: 560, scale: 2, reducedMotion: 'reduce' };
