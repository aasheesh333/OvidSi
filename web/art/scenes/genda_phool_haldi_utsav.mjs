// A bright haldi morning: a wall of marigold strings parting around the names, brass bowls of turmeric on yellow silk.

import {
  W,
  bell,
  catenary,
  contactShadow,
  dapple,
  fbm,
  garland,
  garlandFlowers,
  glow,
  gold,
  godRays,
  leaf,
  loosePetal,
  marigold,
  material,
  mogra,
  paste,
  petalSkin,
  pixels,
  plumb,
  ramp,
  rng,
  rose,
  solid,
  swag,
  variants,
  zariBorder,
} from '../kit/index.js';
import { brassBowl, turmericRoot } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'yeseva', ink: '#7a2f0c', nameBox: { x: 50, y: 44, w: 50 }, scale: 1.04 };

const shadow = { dx: 2.4, dy: 3.6, blur: 2.6, alpha: 0.34, color: '#8a4a10' };

function wall({ ctx }) {
  const lime = ramp(['#efb54a', '#fcd980', '#fff0bd', '#fffbe9']);
  paste(
    ctx,
    pixels(390, 560, (x, y) => {
      const rough = fbm(x * 0.05, y * 0.05, { octaves: 5, seed: 3 }) - fbm(x * 0.05 + 0.05, y * 0.05 + 0.05, { octaves: 5, seed: 3 });
      const light = 0.84 - Math.hypot((x - 130) / 420, (y - 190) / 520) * 0.62;
      const k = Math.round(Math.min(1, Math.max(0, light + rough * 0.7 + fbm(x * 0.012, y * 0.01, { seed: 9 }) * 0.1)) * 255) * 3;
      return [lime[k], lime[k + 1], lime[k + 2]];
    }),
  );
  dapple(
    ctx,
    variants(4, (i) => leaf({ size: 30, kind: 'mango', bend: 0.2 * (i - 1.5), seed: i })),
    {
      x: -20,
      y: 20,
      w: 420,
      h: 420,
      count: 40,
      scale: 2.7,
      color: '#c98a3c',
      alpha: 0.22,
      blur: 3.4,
    },
  );
  godRays(ctx, { x: -40, y: -10, angle: 0.85, spread: 0.7, count: 7, alpha: 0.5, color: '#fff6d2', blur: 9 });
  glow(ctx, 185, 240, 170, '#fffdf0', 0.5);
}

/** How far a string at x falls: short above the names, long at the sides. */
const fall = (x) => 66 + 400 * Math.abs((x - W / 2) / (W / 2)) ** 1.75;

function strings({ ctx }) {
  const flowers = garlandFlowers({ size: 8, seed: 3, orange: '#f5860c', yellow: '#ffc421' });
  const leaves = variants(5, (i) => leaf({ size: 25, kind: 'mango', color: '#5d8f3a', seed: i, bend: 0.16 * (i - 2), turn: 0.2 * (i - 2) }));
  const red = variants(3, (i) => marigold({ size: 10, color: '#d8331f', deep: '#7c0d12', seed: i + 4 }));
  const drop = bell({ h: 17, chain: 3, material: gold.k22() });
  const r = rng(5);
  const n = 21;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (a % 2) - (b % 2));
  for (const i of order) {
    const x = -4 + (i * (W + 8)) / (n - 1);
    const long = fall(x) * (i % 2 ? 1 : 0.84) + r.range(-8, 8);
    const pattern = ['ooooooow', 'yyyyyyyw', 'ooyy'][i % 3];
    garland(ctx, plumb(x, -6, long, r.range(-3, 3)), flowers, { pattern, step: 10.6, seed: i + 1, scale: i % 2 ? 1.26 : 1.12, shadow });
    const end = long - 4;
    for (const s of [-0.5, 0.5, 0]) r.pick(leaves).draw(ctx, x, end, { rot: Math.PI + s, scale: 0.9, shadow });
    r.pick(red).draw(ctx, x, end + 1, { shadow });
    if (i % 2) drop.draw(ctx, x, end + 8, { shadow });
  }
  for (const [a, b, sag] of [
    [-20, 104, 34],
    [90, 300, 26],
    [286, 410, 34],
  ])
    garland(ctx, catenary([a, 4], [b, 4], sag), flowers, { pattern: 'oyoy', rows: 2, step: 10, scale: 1.3, seed: a + 30, shadow });
  // Morning sun from the left; the strings on the right and lower down fall into warm shade.
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const sun = ctx.createLinearGradient(0, 40, W, 420);
  sun.addColorStop(0, 'rgba(255,240,170,.3)');
  sun.addColorStop(0.45, 'rgba(255,220,120,0)');
  sun.addColorStop(1, 'rgba(140,38,10,.36)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, 560);
  ctx.restore();
}

function table({ ctx }) {
  const soft = { dx: 3, dy: 5, blur: 4, alpha: 0.42, color: '#7a3c08' };
  const yellow = material(['#8a3c04', '#cc760a', '#f5b01a', '#ffd95a', '#fff6cc'], {
    metal: 0.36,
    contrast: 1.2,
    wrap: 0.25,
    gloss: 16,
    shine: 0.1,
    occlude: 0.8,
    shadow: 0.5,
  });
  const metal = gold.k22({ lift: 0.03 });
  const g = ctx.createLinearGradient(0, 410, 0, 450);
  g.addColorStop(0, '#f9c93c');
  g.addColorStop(1, '#d98e10');
  ctx.fillStyle = g;
  ctx.fillRect(-10, 416, W + 20, 160);
  for (const [x, w, drop, seed] of [
    [-50, 200, 132, 2],
    [240, 200, 132, 5],
    [92, 206, 116, 8],
  ])
    swag(ctx, { x, y: 424, w, drop, folds: 6, depth: 8, material: yellow, trim: { weave: zariBorder('plain'), size: 0.12 }, seed, shadow: soft });
  const curd = solid('#f6b113', { shade: '#c06a04', light: '#ffe263', shine: 0.3, gloss: 26, wrap: 0.6, lift: 0.14 });
  const powder = solid('#f6ae1a', { shade: '#b4600a', light: '#ffe67a', shine: 0, wrap: 0.6, lift: 0.1 });
  const big = brassBowl({ r: 62, h: 50, metal, fill: { material: curd, swirl: 1.2, heap: 0.1, level: 0.84 } });
  const mid = brassBowl({ r: 46, h: 42, metal, fill: { material: powder, heap: 0.75, level: 0.84 } });
  const small = brassBowl({
    r: 26,
    h: 25,
    metal,
    beaded: false,
    fill: { material: solid('#c4122c', { light: '#ff6a5c', shade: '#6a0614', wrap: 0.6 }), heap: 0.6, level: 0.84 },
  });
  for (const [x, w] of [
    [66, 120],
    [322, 86],
    [254, 56],
  ])
    contactShadow(ctx, x, 430, w, w * 0.2, { color: '#7a3c08', alpha: 0.6 });
  mid.draw(ctx, 330, 430, { shadow: soft });
  big.draw(ctx, 64, 436, { shadow: soft });
  small.draw(ctx, 256, 434, { shadow: soft });
  const pieces = [
    [marigold({ size: 15, color: '#f5860c', tilt: 0.5 }), 142, 424],
    [marigold({ size: 13, color: '#ffc421', tilt: 0.45, seed: 3 }), 164, 438],
    [rose({ size: 15, base: '#b3122c', tip: '#f0606a', tilt: 0.5 }), 126, 444],
    [marigold({ size: 14, color: '#ffc421', tilt: 0.5, seed: 5 }), 380, 440],
    [mogra({ size: 8 }), 166, 418],
    [mogra({ size: 8, seed: 4 }), 218, 438],
    [turmericRoot({ size: 40, seed: 2 }), 198, 424],
  ];
  for (const [s, x, y] of pieces) s.draw(ctx, x, y, { shadow: soft });
  const petal = variants(6, (i) =>
    loosePetal({
      size: 8,
      material: petalSkin(
        ...[
          ['#d9660a', '#ffb02e'],
          ['#e89a0c', '#ffe05a'],
          ['#a30f28', '#f0606a'],
        ][i % 3],
      ),
      seed: i,
    }),
  );
  const r = rng(8);
  for (let i = 0; i < 26; i++)
    r.pick(petal).draw(ctx, r.range(0, W), r.range(424, 540), {
      rot: r.range(0, 6),
      shadow: { dx: 1, dy: 1.5, blur: 1, alpha: 0.4, color: '#7a3c08' },
    });
}

export const layers = [
  { name: 'back', draw: wall },
  { name: 'strings', draw: strings, shadowOn: 'back' },
  { name: 'front', draw: table, shadowOn: ['back', 'strings'] },
];
