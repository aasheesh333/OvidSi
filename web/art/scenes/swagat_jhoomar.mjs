// A reception under one great crystal chandelier: silk gathered from the ceiling in blush and champagne, soft lights out of focus.

import {
  W,
  bokeh,
  curtain,
  glow,
  gold,
  leaf,
  material,
  mirrored,
  model,
  noise,
  paste,
  peony,
  bouquet,
  jasmine,
  pixels,
  ramp,
  rose,
  rng,
  silk,
  spray,
  variants,
  vignette,
  clamp,
  fbm,
} from '../kit/index.js';
import { crystalChandelier, sparkle } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'italiana', upper: true, ink: '#6a1f35', nameBox: { x: 50, y: 56, w: 50 }, card: 'ivory' };

const BLUSH = '#e0a3a0';
const champagne = (lift = 0) => material(['#8d5a44', '#c4946c', '#ecd0a8', '#faeacd', '#fffaf0'], { metal: 0.32, wrap: 0.3, gloss: 14, shine: 0.05, occlude: 0.72, shadow: 0.5, lift });
const SHADE = { dx: 3, dy: 6, blur: 8, alpha: 0.4, color: '#5c1f2e' };
let bright = [];

/** One length of silk swept from the crown of the ceiling to the cornice at the side. */
function ceilingSilk(ctx, [x0, y0], [x1, y1], { sag, wide, cloth, seed }) {
  model()
    .add(
      (u, v) => {
        const spread = (0.16 + 0.84 * Math.sin(u * Math.PI * 0.5)) * (1 - 0.72 * u ** 6);
        const low = sag * Math.sin(Math.PI * u ** 0.86);
        const p = v * 5 + noise(u * 2 + seed, v * 2, seed) * 0.5;
        const fold = Math.sin(Math.PI * (p - Math.floor(p)) ** 0.72);
        return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + low + wide * spread * (v - 0.5) * 2 * (0.4 + 0.6 * v) - fold * 1.4, 7 * fold * (0.3 + spread) + v * 6];
      },
      { grid: [120, 90], material: cloth, paint: (u, v, o) => (o.tone = noise(u * 8, v * 26, seed) * 0.05 - 0.16 * (1 - u)) },
    )
    .render({ reach: 11, inPlace: true })
    .draw(ctx, 0, 0, { shadow: SHADE });
}

function room({ ctx }) {
  const wall = ramp(['#8f4a5b', '#bd7a80', '#e3b0a8', '#f8ded2', '#fff3ea', '#fbe6da', '#edc6b8']);
  paste(
    ctx,
    pixels(W, 560, (x, y) => {
      const t = 0.66 - 0.62 * Math.hypot((x - 195) / 290, Math.max(0, 318 - y) / 330);
      const k = Math.round(clamp(t + fbm(x * 0.008, y * 0.006, { seed: 4 }) * 0.05) * 255) * 3;
      return [wall[k], wall[k + 1], wall[k + 2]];
    }),
  );
  bokeh(ctx, { count: 46, box: [0, 40, W, 190], r: [5, 17], colors: ['#ffdcae', '#ffc2ae', '#fff0d6'], alpha: [0.08, 0.26], seed: 6 });
  bokeh(ctx, { count: 26, box: [0, 380, W, 70], r: [5, 14], colors: ['#ffe2b4', '#ffd0bc', '#ffffff'], alpha: [0.12, 0.34], seed: 9 });
  glow(ctx, W / 2, 306, 190, '#fffaf2', 0.6);
  // A polished floor with the light of the chandelier in it.
  const floor = ctx.createLinearGradient(0, 446, 0, 560);
  floor.addColorStop(0, 'rgba(206,138,128,0)');
  floor.addColorStop(0.25, 'rgba(206,138,128,.5)');
  floor.addColorStop(1, 'rgba(166,92,94,.72)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 446, W, 114);
  glow(ctx, W / 2, 500, 150, '#fff1d6', 0.8, { flat: 0.24 });
  glow(ctx, W / 2, 520, 70, '#ffffff', 0.6, { flat: 0.3 });
  ceilingSilk(ctx, [W / 2, -20], [-20, 40], { sag: 30, wide: 34, cloth: champagne(), seed: 2 });
  ceilingSilk(ctx, [W / 2, -20], [W + 20, 40], { sag: 30, wide: 34, cloth: champagne(), seed: 5 });
  ceilingSilk(ctx, [W / 2, -34], [-20, 4], { sag: 22, wide: 30, cloth: silk(BLUSH, { lift: 0.04, occlude: 0.7 }), seed: 7 });
  ceilingSilk(ctx, [W / 2, -34], [W + 20, 4], { sag: 22, wide: 30, cloth: silk(BLUSH, { lift: 0.04, occlude: 0.7 }), seed: 9 });
  vignette(ctx, { color: '#6b2136', alpha: 0.4, clear: 0.5 });
}

function jhoomar({ ctx }) {
  bright = crystalChandelier(ctx, { x: W / 2, y: 6, w: 236, metal: gold.k18() });
}

function drapes({ ctx }) {
  const outer = { y: -20, h: 600, depth: 6, ss: 2, shadow: SHADE };
  for (const s of [1, -1]) {
    const left = s > 0;
    curtain(ctx, { ...outer, x: left ? -22 : W + 22 - 92, w: 92, foot: 60, folds: 6, inner: s, seed: 3, tie: { at: 0.6, w: 38, material: gold.k18() }, material: champagne(0.03) });
    curtain(ctx, { ...outer, x: left ? -26 : W + 26 - 70, w: 70, foot: 50, folds: 5, inner: s, seed: 8, tie: { at: 0.6, w: 30, material: gold.k18() }, material: silk(BLUSH, { lift: 0.02, contrast: 1.15 }), trim: { size: 0.13, material: gold.k18() } });
  }
  const shadow = { dx: 2.4, dy: 4, blur: 3.4, alpha: 0.36, color: '#5c1f2e' };
  const green = variants(5, (i) => leaf({ size: 28, kind: 'rose', color: ['#7f9a7c', '#6b8a70', '#93a988'][i % 3], seed: i, bend: 0.2 * (i - 2), turn: 0.3 * (i - 2) }));
  const gilt = variants(3, (i) => leaf({ size: 24, kind: 'olive', material: gold.k18(), bend: 0.2 * (i - 1), turn: 0.25 * i }));
  const blush = variants(3, (i) => rose({ size: 19 - i * 2, base: ['#c77480', '#d98d8d', '#b85d70'][i], tip: ['#fde0da', '#fff0e6', '#f6c3bf'][i], seed: i + 2, roll: i, tilt: 0.35, turn: 0.3 * (i - 1) }));
  const cream = peony({ size: 25, base: '#d9a888', tip: '#fff6ea', seed: 6, tilt: 0.3 });
  const white = variants(3, (i) => jasmine({ size: 9, seed: i, roll: i, turn: 0.3 * (i - 1) }));
  mirrored(ctx, (g, s) => {
    const rand = rng(s > 0 ? 3 : 8);
    const twig = (set, x, y, rot, length, pairs = 4) => spray(g, set, { x, y, rot, length, pairs, bend: 0.3, rand, scale: 0.9, shadow });
    twig(green, 12, 338, 2.5, 66);
    twig(green, 12, 330, 0.9, 54);
    twig(green, 6, 346, 3.1, 78);
    twig(gilt, 16, 340, 2.1, 62);
    twig(gilt, 12, 330, 0.5, 56);
    bouquet(
      g,
      [
        { sprite: white[0], x: 34, y: 318 },
        { sprite: white[1], x: 8, y: 372 },
        { sprite: blush[2], x: 28, y: 360 },
        { sprite: blush[0], x: 4, y: 318 },
        { sprite: blush[1], x: 36, y: 338, scale: 0.95 },
        { sprite: cream, x: 12, y: 342 },
        { sprite: white[2], x: 46, y: 354, scale: 0.9 },
      ],
      { shadow },
    );
  });
}

function glints({ ctx }) {
  sparkle(ctx, bright, { size: [4, 13] });
}

export const layers = [
  { name: 'back', draw: room },
  { name: 'jhoomar', draw: jhoomar, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: drapes, shadowOn: ['jhoomar', 'back'] },
  { name: 'glints', draw: glints },
];
