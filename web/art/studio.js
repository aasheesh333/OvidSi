// The page side of bake.mjs: loads a scene, runs its layers and shows the finished hero.

import * as kit from './kit/index.js';
import { FONTS, fontFaceCss } from '../engine/fonts.js';

const { W, H, SCALE } = kit;
let scene;
const done = new Map();

export async function open(id) {
  scene = await import(`./scenes/${id}.mjs`);
  return scene.layers.map((layer) => layer.name);
}

/** Draw one layer on a clean 780 x 1120 canvas whose units are 390 x 560. */
export async function draw(name) {
  const started = performance.now();
  const canvas = kit.makeCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingQuality = 'high';
  const layer = scene.layers.find((item) => item.name === name);
  const casts = layer.shadowOn || layer.lightOn;
  if (casts) kit.collectCast();
  await layer.draw({ ...kit, ctx, canvas });
  if (casts) {
    const { shadows, lights } = kit.endCast();
    for (const [items, targets] of [
      [shadows, layer.shadowOn],
      [lights, layer.lightOn],
    ])
      for (const target of [targets ?? []].flat()) if (done.has(target)) kit.applyCast(done.get(target).getContext('2d'), items);
  }
  done.set(name, canvas);
  return performance.now() - started;
}

export const png = (name) => done.get(name).toDataURL('image/png');

/** The hero as a guest sees it. The scene may export look = { names, font, ink, scale, upper, nameBox, card }. */
export async function look() {
  const c = kit.makeCanvas(W * SCALE, H * SCALE);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.scale(SCALE, SCALE);
  for (const layer of scene.layers) ctx.drawImage(done.get(layer.name), 0, 0, W, H);
  if (!scene.look) return { url: c.toDataURL('image/png') };
  const {
    names = ['Ananya', '&', 'Rohan'],
    font = 'cinzel',
    ink = '#5c1a1a',
    nameBox = { x: 50, y: 48, w: 60 },
    card = 'ivory',
    upper = false,
  } = scene.look;
  const scale = scene.look.scale ?? FONTS[font].baseScale;
  const width = (nameBox.w / 100) * W;
  const size = Math.min(width / 6.1, 34) * scale;
  const line = size * 1.12;
  const cx = (nameBox.x / 100) * W;
  const cy = (nameBox.y / 100) * H;
  const contrast = worstContrast(ctx, cx - width / 2, cy - line * names.length * 0.5, width, line * names.length, ink);
  const style = document.createElement('style');
  style.textContent = fontFaceCss([font], '/assets');
  document.head.append(style);
  const face = `${FONTS[font].weights.at(-1)} ${size}px ${FONTS[font].stack}`;
  await document.fonts.load(face, names.join(''));
  ctx.font = face;
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  names.forEach((n, i) => ctx.fillText(upper ? n.toUpperCase() : n, cx, cy + (i - (names.length - 1) / 2) * line));
  ctx.beginPath();
  ctx.roundRect(12, H * 0.75, W - 24, H * 0.5, 38);
  ctx.fillStyle = card === 'night' ? 'rgba(24,16,30,.72)' : 'rgba(255,248,238,.82)';
  ctx.fill();
  return { url: c.toDataURL('image/png'), contrast };
}

// The 3rd percentile, so a single speck of glitter does not fail a calm background.
function worstContrast(ctx, x, y, w, h, ink) {
  const d = ctx.getImageData(x * SCALE, y * SCALE, w * SCALE, h * SCALE).data;
  const all = [];
  for (let i = 0; i < d.length; i += 4 * 37) all.push(kit.contrast([d[i], d[i + 1], d[i + 2]], ink));
  return all.sort((a, b) => a - b)[Math.floor(all.length * 0.03)];
}
