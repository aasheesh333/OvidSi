// A herbarium page on cream laid paper: fern, eucalyptus and plum beech on fine gold stems sweep around the names in one crescent.

import { W, fbm, gold, leaf, noise, paste, rectPath, relief, rng, sheet, solid, spray, variants, vignette } from '../kit/index.js';
import { alongCurve, cord, cotton, dried, ginkgo, pressedFern, pressedLeaf, spunSilk, umbel, wire } from '../kit/floral-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'italiana', ink: '#452434', nameBox: { x: 58, y: 42, w: 46 } };

const FLAT = { dx: 1.3, dy: 1.9, blur: 1.3, alpha: 0.34, color: '#4a3526' };
const LIFTED = { dx: 2.6, dy: 3.8, blur: 2.6, alpha: 0.36, color: '#4a3526' };
const gilt = gold.k18({ shine: 0.2 });
// Every stem starts near this point at the lower left, where a strip of paper holds them.
const HEEL = [74, 404];

function back({ ctx }) {
  // Laid paper: fine ribs across, wider chain lines down.
  const page = relief().raise(rectPath(-9, -9, 408, 578), { height: 1, bevel: 0.5 });
  page.ripple((x, y) => Math.sin(y * 2.9 + noise(x * 0.02, y * 0.02, 3) * 2) * 0.045 + fbm(x * 0.5, y * 0.5, { octaves: 2, seed: 5 }) * 0.07 + fbm(x * 0.009, y * 0.009, { seed: 2 }) * 4);
  page.age((x) => -0.06 * Math.exp(-((((x + 14) % 33) - 16.5) ** 2) * 2.4));
  page.render(cotton('#f6eddb', { shade: '#9a8060' })).draw(ctx, 0, 0);
  const rule = relief();
  for (const [inset, width] of [
    [16, 1.1],
    [20.5, 0.5],
  ])
    rule.raise(
      (g) => {
        g.lineWidth = width;
        g.strokeRect(inset, inset, W - inset * 2, 560 - inset * 2);
      },
      { height: 0.5, bevel: width / 2 },
    );
  rule.render(gilt).draw(ctx, 0, 0, { shadow: { dx: 0.4, dy: 0.6, blur: 0.4, alpha: 0.3, color: '#6a4a20' } });
  // A tree outside the studio window: its soft leaf shadows fall across the right side.
  const shade = variants(5, (i) => leaf({ size: 44, kind: 'plain', bend: 0.2 * (i - 2), seed: i, material: solid('#8a6248') }));
  const tree = sheet();
  for (const [x, y, rot, length] of [
    [420, 40, -1.75, 190],
    [410, 120, -2.1, 130],
    [420, -30, -2.2, 190],
    [420, 300, -1.3, 110],
    [425, 470, -1.2, 130],
  ])
    spray(tree, shade, { x, y, rot, length, pairs: 5, bend: -0.35, spread: 0.7, stem: '#8a6248', rand: rng(length + y), shadow: null });
  const cast = sheet();
  cast.fillStyle = '#8a6248';
  cast.fillRect(0, 0, W, 560);
  paste(cast, tree, { blend: 'destination-in' });
  paste(ctx, cast, { alpha: 0.24, blur: 4.5, blend: 'multiply' });
  vignette(ctx, { color: '#6b4630', alpha: 0.2, clear: 0.55 });
}

function plants({ ctx }) {
  const r = rng(6);
  const coins = variants(5, (i) => pressedLeaf({ kind: 'coin', size: 31, color: ['#9ba18c', '#a7ab95', '#8a937d'][i % 3], vein: 0.5, bend: 0.03 * (i - 2), stalk: 0.14, seed: i + 1 }));
  const plum = variants(4, (i) => pressedLeaf({ kind: 'beech', size: 58, color: ['#64304a', '#73394f', '#582a42'][i % 3], vein: 0.55, bend: 0.07 * (i - 1.5), seed: i + 1 }));
  const olive = variants(5, (i) => pressedLeaf({ kind: 'willow', size: 46, color: ['#7c7f45', '#6b7240', '#8b8a50'][i % 3], vein: 0.5, bend: 0.07 * (i - 2), seed: i + 1 }));

  pressedFern([HEEL, [34, 320], [26, 210], [56, 96], [132, 22]], { width: 52, pairs: 30, color: '#8c8f68', seed: 2 }).draw(ctx, 0, 0, { shadow: FLAT });

  pressedLeaf({ kind: 'magnolia', size: 104, skeleton: true, skin: gold.k14({ lift: -0.05 }), bend: 0.12, seed: 3 }).draw(ctx, ...HEEL, { rot: 0.52, shadow: FLAT });

  const branch = (points, n, leaves, { scale = [1, 0.5], spread = 0.9, from = 0.14, pair = false, width = 1.15 }) => {
    const shadow = LIFTED;
    wire(points, { r: width, material: gilt }).draw(ctx, 0, 0, { shadow: FLAT });
    alongCurve(points, n, (x, y, heading, t, i) => {
      const last = i === n - 1;
      for (const side of last ? [0] : pair ? [1, -1] : [i % 2 ? 1 : -1])
        r.pick(leaves).draw(ctx, x, y, { rot: heading + side * spread * r.range(0.86, 1.14), scale: (scale[0] + (scale[1] - scale[0]) * t) * r.range(0.93, 1.07), shadow });
    }, { from });
  };
  branch([HEEL, [88, 300], [82, 190], [122, 90], [214, 44], [318, 58]], 13, coins, { pair: true, scale: [1.15, 0.5], spread: 1.05, from: 0.24 });
  const seeds = [dried('#6b3550'), dried('#7d4660'), gold.k18()];
  umbel(ctx, HEEL, [160, 352], { r: 27, metal: gilt, seeds, lean: -6, seed: 3, shadow: FLAT });
  umbel(ctx, HEEL, [214, 378], { r: 19, rays: 12, metal: gilt, seeds, lean: -4, seed: 8, shadow: FLAT });
  branch([HEEL, [130, 404], [210, 412], [286, 396], [346, 356]], 15, olive, { scale: [1.05, 0.6], spread: 0.62 });
  branch([HEEL, [52, 348], [32, 288], [28, 214]], 8, plum, { scale: [1.08, 0.58], spread: 0.85, from: 0.3 });

  // The heel: stems run on under the tie and end in clean slanting cuts; gilded ginkgo fans cover the crossing.
  for (const [x, y] of [[40, 452], [52, 462], [66, 466], [80, 462], [30, 440]]) wire([HEEL, [(HEEL[0] + x) / 2 + 2, (HEEL[1] + y) / 2], [x, y]], { r: 1.1, tip: 1.1, material: gilt }).draw(ctx, 0, 0, { shadow: FLAT });
  const foil = gold.leaf({ metal: 0.5, shine: 0.1 });
  plum[1].draw(ctx, HEEL[0] + 2, HEEL[1] + 4, { rot: 1.95, scale: 1.05, shadow: LIFTED });
  plum[2].draw(ctx, HEEL[0] - 2, HEEL[1], { rot: -1.75, scale: 1.1, shadow: LIFTED });
  ginkgo({ size: 34, skin: foil, seed: 2 }).draw(ctx, HEEL[0] + 2, HEEL[1] - 2, { rot: 0.95, shadow: LIFTED });
  ginkgo({ size: 27, skin: foil, seed: 5 }).draw(ctx, HEEL[0] - 4, HEEL[1] - 2, { rot: -0.2, shadow: LIFTED });
  for (let i = 0; i < 4; i++)
    cord([[HEEL[0] - 9, HEEL[1] + 11 + i * 2.1, 0], [HEEL[0] - 1, HEEL[1] + 14 + i * 2.1, 2], [HEEL[0] + 8, HEEL[1] + 11.5 + i * 2.1, 0]], { r: 1.1, plies: 2, material: spunSilk('#6a2f4c') }).draw(ctx, 0, 0, { shadow: FLAT });
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'plants', draw: plants, shadowOn: 'back' },
];
