// A festive mandap in turmeric and vermilion: banana plants either side, a marigold toran, and a polished kalash with coconut among hibiscus, durva and modaks.

import {
  H,
  W,
  bell,
  bouquet,
  border,
  brass,
  catenary,
  contactShadow,
  curtain,
  garland,
  garlandFlowers,
  glow,
  gold,
  godRays,
  lathe,
  leaf,
  mandala,
  mirrored,
  model,
  plumb,
  pose,
  rectPath,
  relief,
  silk,
  solid,
  swag,
  toran,
  variants,
  vignette,
  vines,
  lightDiya,
  diya,
} from '../kit/index.js';
import { bananaLeaf, bananaStem, durva, hibiscus, kalash, modak } from '../kit/sacred-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'rozha', ink: '#8a1410', nameBox: { x: 50, y: 41, w: 46 } };

const HEART = { x: W / 2, y: 226 };
const SOFT = { dx: 3, dy: 5, blur: 4, alpha: 0.38, color: '#6a1c06' };

function backdrop({ ctx }) {
  const light = ctx.createRadialGradient(HEART.x, HEART.y, 30, HEART.x, HEART.y, 330);
  light.addColorStop(0, '#fff3c8');
  light.addColorStop(0.3, '#ffdf86');
  light.addColorStop(0.62, '#fbb02e');
  light.addColorStop(1, '#e2761a');
  curtain(ctx, { x: -14, y: -6, w: W + 28, h: 450, folds: 15, depth: 5, material: silk('#f7ae28', { contrast: 1 }), shadow: null, seed: 3 });
  ctx.save();
  ctx.globalAlpha = 0.66;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // A gilded sun of lotus petals hangs behind the names.
  const sun = relief({ x: 40, y: 70, w: 310, h: 310 });
  const ring = (height, bevel, ...rings) => sun.raise((g) => mandala(g, { ...HEART, r: 148, rings }), { height, bevel });
  ring(1.6, 1.6, { kind: 'lotus', n: 32, r0: 0.8, r1: 1, turn: 0.5 });
  ring(
    2,
    1.6,
    { kind: 'ring', n: 1, r0: 0.755, r1: 0.765, line: 1.5 },
    { kind: 'dot', n: 76, r0: 0.776, r1: 0.8 },
    { kind: 'lotus', n: 32, r0: 0.805, r1: 0.94 },
  );
  ring(1.2, 0.9, { kind: 'leaf', n: 32, r0: 0.825, r1: 0.9 });
  sun.render(gold.k22({ lift: 0.06 })).draw(ctx, 0, 0, { alpha: 0.92, shadow: { dx: 2, dy: 3, blur: 3, alpha: 0.35, color: '#a3480c' } });
  const disc = ctx.createRadialGradient(HEART.x, HEART.y, 20, HEART.x, HEART.y, 112);
  disc.addColorStop(0, 'rgba(255,250,228,.96)');
  disc.addColorStop(0.7, 'rgba(255,241,196,.9)');
  disc.addColorStop(1, 'rgba(255,226,142,.75)');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(HEART.x, HEART.y, 111, 0, 7);
  ctx.fill();
  godRays(ctx, { x: -20, y: 0, angle: 0.85, spread: 0.7, count: 8, alpha: 0.26, color: '#fff3c6', blur: 8 });
  vignette(ctx, { color: '#8a2408', alpha: 0.4, clear: 0.5 });
}

function mandap({ ctx }) {
  // The low dais the kalash stands on.
  const red = solid('#b81d16', { shine: 0.2, gloss: 30 });
  const scrolls = rectPath(0, 459, W, 40);
  const dais = relief({ x: 0, y: 404, w: W, h: 156 })
    .raise(rectPath(-6, 410, W + 12, 160), { height: 3, bevel: 3 })
    .raise(rectPath(-6, 410, W + 12, 9), { height: 1.6, bevel: 1.6, material: 1 })
    .raise((g) => border(g, { x: -4, y: 424, w: W + 8, h: 20, kind: 'petals' }), { height: 2, bevel: 3, material: 1, inside: true })
    .raise((g) => border(g, { x: -4, y: 449, w: W + 8, h: 4, kind: 'beads' }), { height: 1.4, bevel: 2, material: 1, inside: true })
    .raise((g) => vines(g, scrolls, { box: { x: 0, y: 458, w: W, h: 42 }, start: [0, 478], radius: [4, 18], seed: 4, groove: 0.5 }), {
      height: 1.8,
      bevel: 1.6,
      material: 1,
      inside: true,
    })
    .raise((g) => border(g, { x: -4, y: 503, w: W + 8, h: 4, kind: 'beads' }), { height: 1.4, bevel: 2, material: 1, inside: true })
    .raise(rectPath(-6, 514, W + 12, 60), { height: 2, bevel: 2 })
    .raise(rectPath(-6, 514, W + 12, 5), { height: 1.2, bevel: 1.4, material: 1 })
    .raise((g) => border(g, { x: -4, y: 526, w: W + 8, h: 26, kind: 'petals' }), { height: 2, bevel: 2.6, inside: true });
  dais.render([red, gold.k22()]).draw(ctx, 0, 0, { shadow: { dx: 0, dy: -4, blur: 7, alpha: 0.4, color: '#6a1c06' } });

  // Banana plants: old leaves behind, stems, young leaves in front.
  const leaves = [
    { length: 190, width: 46, from: 0.25, bend: 1.15, seed: 2, color: '#5c9a34' },
    { length: 150, width: 42, from: -0.5, bend: -1.35, seed: 4, color: '#4c8a30' },
    { length: 74, width: 30, from: 0.95, bend: 1.9, seed: 6, color: '#6fa83c' },
    { length: 168, width: 40, from: -0.08, bend: 0.3, seed: 8, color: '#7db544' },
  ].map((o) => bananaLeaf(o));
  const stem = bananaStem({ h: 262, r: 12, seed: 2 });
  mirrored(ctx, (g) => {
    for (const i of [0, 1]) leaves[i].draw(g, 31, 174, { shadow: SOFT });
    leaves[3].draw(g, 30, 176, { shadow: SOFT });
    stem.draw(g, 28, 424, { shadow: { ...SOFT, dx: 6 } });
    leaves[2].draw(g, 33, 182, { shadow: SOFT });
  });
}

/** Everything laid before the kalash. */
function offerings(ctx) {
  const flowers = variants(5, (i) => hibiscus({ size: 25, seed: i + 1, tilt: 0.3 + 0.12 * i, turn: 0.35 * ((i % 3) - 1), roll: i * 0.7 }));
  const greens = variants(5, (i) =>
    leaf({ size: 32, kind: 'rose', color: ['#3c7c34', '#4c8f3a', '#2c6a34'][i % 3], seed: i, bend: 0.2 * (i - 2), turn: 0.25 * (i - 2) }),
  );
  const tray = model()
    .add(
      lathe(
        [
          [0, -2],
          [26, -2],
          [33, -5],
          [37, -8],
          [37.6, -7],
          [33, -2.6],
          [27, 0],
          [0, 0],
        ],
        { wave: (a, v) => (v > 0.3 && v < 0.62 ? 0.5 * Math.sin(a * 30) : 0) },
      ),
      { grid: [200, 60], material: gold.k18(), move: pose({ rx: -0.42 }) },
    )
    .render();
  contactShadow(ctx, 106, 417, 92, 12, { alpha: 0.5, color: '#4a0a04' });
  tray.draw(ctx, 104, 416);
  const sweet = modak({ size: 23 });
  const crumbs = { dx: 1.5, dy: 2, blur: 2, alpha: 0.4, color: '#5a2408' };
  for (const [x, y] of [
    [90, 405],
    [117, 405],
    [104, 403],
    [79, 411],
    [97, 412],
    [115, 412],
    [131, 410],
    [104, 393],
  ])
    sweet.draw(ctx, x, y, { shadow: crumbs });

  durva(ctx, { x: 262, y: 424, h: 62, rot: 0.34, seed: 3 });
  durva(ctx, { x: 276, y: 424, h: 56, rot: 0.9, seed: 5 });
  durva(ctx, { x: 148, y: 422, h: 40, rot: -0.5, seed: 8, count: 13 });
  for (const [x, y, rot, i] of [
    [300, 418, 0.9, 0],
    [284, 420, -0.9, 1],
    [326, 420, 1.3, 2],
    [66, 420, -1.2, 3],
    [60, 410, -0.2, 4],
    [338, 410, 0.3, 1],
  ])
    greens[i].draw(ctx, x, y, { rot, shadow: SOFT });
  bouquet(
    ctx,
    [
      { sprite: flowers[0], x: 322, y: 402, scale: 1.05 },
      { sprite: flowers[1], x: 292, y: 414, scale: 0.95 },
      { sprite: flowers[2], x: 62, y: 410, scale: 0.85 },
      { sprite: flowers[3], x: 346, y: 420, scale: 0.9 },
      { sprite: flowers[4], x: 42, y: 424, scale: 0.95 },
      { sprite: flowers[2], x: 246, y: 424, scale: 0.62 },
    ],
    { shadow: SOFT },
  );
}

function front({ ctx }) {
  contactShadow(ctx, W / 2, 419, 84, 12, { alpha: 0.5, color: '#4a0a04' });
  kalash({ h: 92, metal: gold.k22() }).draw(ctx, W / 2, 417, { shadow: { dx: 5, dy: 4, blur: 5, alpha: 0.4, color: '#6a1c06' } });
  offerings(ctx);
  const cup = diya({ size: 24, material: brass() });
  for (const x of [156, 234]) lightDiya(ctx, cup, x, 428, { flameH: 17, pool: 0.7 });
  glow(ctx, W / 2, 400, 90, '#ffd67a', 0.24);

  const cloth = { material: silk('#cf2418'), trim: {}, fringe: {} };
  swag(ctx, { x: -24, y: -14, w: 168, drop: 86, ...cloth, seed: 2 });
  swag(ctx, { x: W - 144, y: -14, w: 168, drop: 86, ...cloth, seed: 4 });
  swag(ctx, { x: 104, y: -16, w: 182, drop: 66, ...cloth, seed: 6 });
  const strings = garlandFlowers({ size: 6.4, orange: '#f5820d', yellow: '#ffc524', red: '#cc1c1c' });
  toran(ctx, [-6, 14], [W + 6, 14], { flowers: strings, sag: 9, scale: 0.84, step: 10, pattern: 'oyy' });
  mirrored(ctx, (g) => {
    garland(g, plumb(9, 8, 250, 2), strings, { pattern: 'oooooyyyyyr', step: 8, shadow: SOFT });
    garland(g, catenary([14, 10], [126, 8], 74), strings, { pattern: 'yyyyyo', step: 7.6, scale: 0.92, shadow: SOFT });
  });
  const ring = bell({ h: 26, chain: 30 });
  for (const x of [128, W - 128]) ring.draw(ctx, x, 12, { shadow: SOFT });
}

export const layers = [
  { name: 'back', draw: backdrop },
  { name: 'mandap', draw: mandap, shadowOn: 'back' },
  { name: 'front', draw: front, shadowOn: ['mandap', 'back'], lightOn: ['mandap', 'back'] },
];
