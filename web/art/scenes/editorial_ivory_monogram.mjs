// A heavy sheet of ivory cotton paper in late window light: a blind embossed wreath, a pressed plate mark and one gold thread.

import { TAU, W, ball, blossom, fbm, gold, leaf, noise, paste, pixels, pose, rectPath, relief, rng, spray, variants, vignette, widePetal } from '../kit/index.js';
import { cord, cotton, deckle, windowLight } from '../kit/floral-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'italiana', ink: '#4a3b2c', nameBox: { x: 50, y: 40.3, w: 46 } };

const ring = { x: W / 2, y: 226, r: 124 };
const onRing = (a, r = ring.r) => [ring.x + Math.cos(a) * r, ring.y + Math.sin(a) * r];

/** A slim laurel leaf growing from (x, y), its midrib left open so that it presses as a fine groove. */
function laurel(g, x, y, rot, size) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  for (const s of [1, -1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(size * 0.2, s * size * 0.3, size * 0.66, s * size * 0.3, size, 0);
    g.bezierCurveTo(size * 0.66, s * size * 0.05, size * 0.3, s * size * 0.03, 0, 0);
    g.fill();
  }
  g.restore();
}

/** An open wild rose pressed in the same paper: five broad notched petals, five small ones and a beaded heart. */
const paperRose = (size, seed) =>
  blossom(
    [
      { count: 5, length: size, width: size * 1.06, open: 84, curl: 14, cup: 0.5, notch: 0.13, ruffle: size * 0.03, waves: 2, shape: widePetal, loose: 0.05 },
      { count: 5, length: size * 0.52, width: size * 0.56, open: 66, curl: 20, cup: 0.7, notch: 0.1, lift: size * 0.06, shape: widePetal, loose: 0.06 },
    ],
    {
      material: cotton('#f8f2e7', { wrap: 0.5 }),
      rand: rng(seed),
      tilt: 0,
      grid: [20, 20],
      extra: (m) => {
        for (let i = 0; i < 9; i++) {
          const [q, a] = [i ? size * 0.13 : 0, i * 0.785];
          m.add(ball(size * 0.055), { grid: [12, 10], material: cotton(), move: pose({ x: q * Math.cos(a), y: q * Math.sin(a), z: size * 0.3 }) });
        }
      },
    },
  ).render({ reach: size * 0.3 });

// Roses gather at the lower left: angle on the ring, distance from it, size.
const ROSES = [
  [3.07, 5, 10],
  [1.77, 5, 10.5],
  [2.8, -5, 15],
  [2.04, -4, 16],
  [2.42, 2, 22],
];
const ROSE_MID = 2.42;

/** Two stems twist around the ring; leaves run away from the roses both ways and grow finer until they meet. */
function wreath(g, part) {
  const r = rng(5);
  if (part === 'stem') {
    for (const phase of [0, Math.PI]) {
      g.beginPath();
      for (let i = 0; i <= 360; i++) g.lineTo(...onRing((i / 360) * TAU, ring.r + Math.sin((i / 360) * TAU * 15 + phase) * 1.7));
      g.lineWidth = 1.15;
      g.stroke();
    }
    return;
  }
  const n = 23;
  for (const s of [1, -1])
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const a = ROSE_MID + s * t * Math.PI * 0.985;
      const heading = a + s * (Math.PI / 2);
      const side = i % 2 ? 1 : -1;
      const size = (29 - 14 * t) * r.range(0.92, 1.08);
      const [x, y] = onRing(a, ring.r + side * 1.6);
      if (part === 'leaves') {
        laurel(g, x, y, heading + side * s * r.range(-0.62, -0.5), size);
        laurel(g, ...onRing(a + s * 0.05, ring.r - side * 1.6), heading + side * s * r.range(0.66, 0.8), size * 0.66);
      } else if (part === 'berries' && i % 3 === 0)
        for (const [da, dr, q] of [[0.05, 11, 1.9], [0.095, 12.5, 1.5]]) {
          g.beginPath();
          g.arc(...onRing(a + s * da, ring.r - side * dr * (1 - t * 0.3)), q, 0, TAU);
          g.fill();
        }
    }
}
function back({ ctx }) {
  // The table: pale limewashed plaster, a shade deeper than the sheet.
  const table = [222, 211, 197];
  paste(
    ctx,
    pixels(W, 560, (x, y) => {
      const k = 1 + fbm(x * 0.012, y * 0.01, { octaves: 5, seed: 6 }) * 0.09 + fbm(x * 0.12, y * 0.09, { octaves: 2, seed: 2 }) * 0.018;
      return table.map((c) => c * k);
    }),
  );
  const under = relief().raise(deckle({ x: 40, y: 34, w: 330, h: 512, seed: 8 }), { height: 2, bevel: 1.2 });
  under.render(cotton('#ece1cf')).draw(ctx, 0, 0, { shadow: { dx: 9, dy: 13, blur: 12, alpha: 0.42, color: '#4d3626' } });

  const page = relief().raise(deckle({ x: 24, y: 20, w: 334, h: 506, rough: 1.15, seed: 3 }), { height: 2.4, bevel: 1.6 });
  page.engrave(rectPath(41, 37, 300, 472, 3), { depth: 1, bevel: 1.6 });
  page
    .raise((g) => wreath(g, 'stem'), { height: 1, bevel: 0.8, inside: true })
    .raise((g) => wreath(g, 'leaves'), { height: 1.9, bevel: 2.3, edge: 'cushion', inside: true })
    .raise((g) => wreath(g, 'berries'), { height: 1.7, bevel: 1.9, inside: true })
    .soften(0.22);
  page.ripple((x, y) => noise(x * 0.72, y * 0.72, 4) * 0.075 + fbm(x * 0.011, y * 0.011, { seed: 9 }) * 3);
  page.render(cotton('#f8f2e7')).draw(ctx, 0, 0, { shadow: { dx: 7, dy: 11, blur: 9, alpha: 0.44, color: '#4d3626' } });

  ROSES.forEach(([a, off, size], i) =>
    paperRose(size, i + 2).draw(ctx, ...onRing(a, ring.r + off), { shadow: { dx: 1.5, dy: 2, blur: 1.6, alpha: 0.4, color: '#6b503a' } }),
  );

  const twig = variants(5, (i) => leaf({ size: 40, kind: 'olive', seed: i, bend: 0.2 * (i - 2) }));
  paste(
    ctx,
    windowLight({
      at: [-62, -96],
      w: 420,
      h: 560,
      panes: [3, 4],
      lean: [0.34, -0.16],
      bar: 11,
      color: '#e5dad3',
      blur: 5,
      branch: (g) => {
        spray(g, twig, { x: 420, y: -20, rot: -2.3, length: 250, bend: -0.5, pairs: 8, scale: 1.5, rand: rng(3), shadow: null });
        spray(g, twig, { x: 430, y: 130, rot: -1.9, length: 190, bend: 0.3, pairs: 7, scale: 1.3, rand: rng(8), shadow: null });
      },
    }),
    { blend: 'multiply' },
  );
  vignette(ctx, { color: '#6a4a3a', alpha: 0.16, clear: 0.6 });
}

function thread({ ctx }) {
  // In from the top, down the left margin, one loose loop under the wreath, and off the sheet.
  const loop = Array.from({ length: 11 }, (_, i) => {
    const a = 2 - (i / 10) * (TAU + 0.7);
    return [258 + i * 1.4 + Math.cos(a) * 26, 384 + Math.sin(a) * 15];
  });
  const points = [[74, -12], [63, 60], [46, 140], [41, 228], [58, 312], [104, 372], [178, 402], ...loop, [330, 392], [404, 372]];
  cord(points, { r: 1.15, plies: 2, pitch: 8, material: gold.k18({ shine: 0.3 }) }).draw(ctx, 0, 0, { shadow: { dx: 2.6, dy: 3.8, blur: 1.6, alpha: 0.42, color: '#5a3a22' } });
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'thread', draw: thread, shadowOn: 'back' },
];
