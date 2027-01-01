// A river ghat on a deep blue night: hundreds of leaf lamps drift from the stone steps towards temple towers across the water, under silk pennants.

import {
  H,
  W,
  border,
  cloud,
  diya,
  brass,
  glow,
  gold,
  haze,
  hills,
  lathe,
  leafSkin,
  lightDiya,
  model,
  nightfall,
  petalRing,
  petalSkin,
  pose,
  rectPath,
  relief,
  rng,
  sandstone,
  paste,
  silk,
  sky,
  skyline,
  sparks,
  stars,
  treeline,
  variants,
  vignette,
  water,
} from '../kit/index.js';
import { afloat, leafBoat, pennant, pole, temple, templeTowers } from '../kit/sacred-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cinzel', upper: true, ink: '#ffe9bd', nameBox: { x: 50, y: 28, w: 50 }, card: 'night' };

const SHORE = 328;

function river({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#050824', '#0b1142', '#171e63', '#33307c', '#6b3f7c', '#b5625c'],
      clouds: 0.26,
      cloudLight: '#6d74c0',
      cloudShade: '#141a52',
      horizon: SHORE + 6,
      sun: { x: 215, y: SHORE, r: 170, color: '#ff9a4a', power: 0.5 },
    }),
  );
  stars(ctx, { count: 210, box: [0, 0, W, 290], seed: 11 });
  cloud(ctx, { x: 96, y: 300, w: 190, h: 20, color: '#c07a86', shade: '#3a2f74', alpha: 0.5, seed: 6 });
  hills(ctx, { y: SHORE, height: 34, color: '#2f2c70', air: '#8d5577', mist: 0.7, seed: 5, depth: 8 });
  for (const [x, w, h] of [
    [-20, 120, 34],
    [96, 90, 40],
    [272, 110, 36],
  ])
    skyline(ctx, { kind: 'temple', x, y: SHORE, w, h, color: '#54427f', light: '#a06f92', dark: '#2c2560', windows: '#ffb45e', seed: 12 });
  haze(ctx, { y: SHORE - 44, h: 46, color: '#a85f70', alpha: 0.4, peak: 0.95 });
  const towers = templeTowers();
  temple(ctx, towers, 84, SHORE, 54);
  temple(ctx, towers, 326, SHORE, 62);
  temple(ctx, towers, 222, SHORE, 74);
  treeline(ctx, { y: SHORE + 1, height: 12, color: '#171a48', light: '#7a4a66', x0: 116, x1: 178, seed: 3 });
  treeline(ctx, { y: SHORE + 1, height: 10, color: '#171a48', light: '#7a4a66', x0: 266, x1: 290, seed: 8 });
  glow(ctx, 222, SHORE - 6, 130, '#ff9d4a', 0.4, { flat: 0.4 });
  const quay = relief({ x: 0, y: SHORE - 4, w: W, h: 6 }).raise(rectPath(-4, SHORE - 3.4, W + 8, 5), { height: 1.4, bevel: 1 });
  quay.render(sandstone('#9a6a68')).draw(ctx);
  water(ctx, { y: SHORE, color: '#1b216c', deep: '#050830', alpha: 0.4, ripple: 1, glints: 110, shine: '#ffb871', from: 200 });
  lamps(ctx);
  vignette(ctx, { color: '#02041a', alpha: 0.6, clear: 0.42 });
}

/** The stream of lamps: points of light far away, leaf boats near us, all following one slow bend of the river. */
function lamps(ctx) {
  const r = rng(21);
  const bend = (t) => 222 - 120 * Math.sin(t * 4.4) * t ** 0.5 + 30 * t;
  const near = [];
  for (let i = 0; i < 620; i++) {
    const t = r() ** 1.7;
    const y = SHORE + 3 + t * (H - SHORE - 8);
    const stray = r.chance(0.26);
    const x = stray ? r.range(-6, W + 6) : bend(t) + r.around(0, 20 + 62 * t);
    near.push({ x, y, size: 2.2 + 22 * t, seed: i });
  }
  near.sort((a, b) => a.y - b.y);
  const boats = variants(3, (i) =>
    leafBoat({
      size: 22,
      seed: i + 1,
      leafColor: leafSkin('#4f6a3c'),
      petals: [petalSkin('#a63a08', '#ffb43a'), petalSkin('#8a1420', '#ec5a4a'), petalSkin('#b46a10', '#ffd95a')],
    }),
  );
  const kept = [];
  for (const lamp of near) {
    if (kept.some((o) => Math.hypot(o.x - lamp.x, (o.y - lamp.y) * 2.4) < (o.size + lamp.size) * 0.7)) continue;
    kept.push(lamp);
    afloat(ctx, lamp.x, lamp.y, lamp.size, { seed: lamp.seed, boat: lamp.size > 6 ? boats[lamp.seed % 3] : null, power: lamp.size > 6 ? 0.8 : 1 });
  }
}

function ghat({ ctx }) {
  const rock = sandstone('#c08f78');
  // Two round bastions stand in the water, the near one on the left.
  const bastion = (h, r) =>
    model()
      .add(
        lathe(
          [
            [0, -h - 4],
            [r * 0.9, -h - 4],
            [r * 1.12, -h - 3],
            [r * 1.12, -h],
            [r * 1.02, -h + 4],
            [r * 1.06, -h + 12],
            [r, -h + 14],
            [r, -h + 26],
            [r * 1.05, -h + 27.5],
            [r * 1.05, -h + 30],
            [r, -h + 32],
            [r * 1.04, 0],
          ],
          {
            smoothed: false,
            from: 0,
            sweep: 1,
            wave: (a, v, y) => petalRing(a, y, { y0: -h + 4, y1: -h + 13, count: 26, depth: 1 }) + r * 0.02 * Math.cos(a * 8),
          },
        ),
        {
          grid: [190, 190],
          material: rock,
          move: pose({ rx: -0.2 }),
          paint: (u, v, o) => {
            const rows = (v * 11) % 1;
            o.bump = v > 0.45 && rows < 0.07 ? -0.6 : 0;
            o.tone = v > 0.45 && rows < 0.07 ? -0.3 : 0;
          },
        },
      )
      .render({ reach: 12 });
  const shade = { dx: 5, dy: 6, blur: 7, alpha: 0.55, color: '#03051c' };
  bastion(190, 52).draw(ctx, 20, 592, { shadow: shade });
  bastion(160, 42).draw(ctx, 376, 588, { shadow: shade });

  // Steps across the bottom.
  const steps = relief({ x: 0, y: 486, w: W, h: 78 });
  for (let i = 0; i < 3; i++) steps.raise(rectPath(-4, 490 + i * 24, W + 8, 90), { height: 3, bevel: 2 });
  steps.raise((g) => border(g, { x: -2, y: 498, w: W + 4, h: 7, kind: 'petals' }), { height: 1.2, bevel: 1.4, inside: true });
  steps.render(rock).draw(ctx, 0, 0, { shadow: { dx: 0, dy: -3, blur: 5, alpha: 0.5, color: '#03051c' } });

  const lights = [
    [6, 401, 1.1],
    [30, 407, 1.25],
    [57, 403, 1.1],
    [341, 430, 0.95],
    [376, 429, 1.05],
    [88, 490, 0.9],
    [150, 490, 1],
    [226, 490, 0.9],
    [298, 490, 1],
    [44, 516, 1.1],
    [188, 515, 1.1],
    [330, 516, 1.1],
  ];
  nightfall(ctx, {
    color: '#20286e',
    alpha: 0.78,
    lamps: lights.map(([x, y, s]) => ({ x, y: y - 4, r: 58 * s, color: '#ffbe74', power: 0.95 })),
  });
  const cup = diya({ size: 20, material: brass() });
  for (const [x, y, s] of lights) lightDiya(ctx, cup, x, y, { scale: s, flameH: 16, lean: 0.07 });
}

function flags({ ctx }) {
  const red = silk('#c4281a', { contrast: 1.6 });
  const saffron = silk('#ee861a', { contrast: 1.5 });
  const edge = gold.leaf();
  const mast = brass({ lift: 0.1 });
  pole({ h: 348, r: 2.2, material: mast }).draw(ctx, 30, 391);
  pole({ h: 306, r: 1.8, material: mast }).draw(ctx, 356, 424);
  const soft = { dx: 2, dy: 4, blur: 4, alpha: 0.4, color: '#03051c' };
  pennant({ length: 150, height: 50, material: red, band: edge, drop: 20, wind: 13, seed: 1 }).draw(ctx, 30, 70, { shadow: soft });
  pennant({ length: 76, height: 32, material: saffron, band: edge, drop: 12, wind: 9, seed: 3 }).draw(ctx, 30, 122, { shadow: soft });
  pennant({ length: 104, height: 38, material: saffron, band: edge, drop: 14, wind: 11, seed: 2 }).draw(ctx, 356, 138, { shadow: soft });
  pennant({ length: 80, height: 28, material: red, band: edge, drop: 12, wind: 9, seed: 5 }).draw(ctx, 356, 180, { shadow: soft });
  nightfall(ctx, {
    color: '#3a3f9a',
    alpha: 0.34,
    lamps: [
      { x: 60, y: 130, r: 150, color: '#ffd9a8', power: 0.7 },
      { x: 380, y: 190, r: 120, color: '#ffd9a8', power: 0.7 },
    ],
  });
  sparks(ctx, { count: 30, box: [0, 250, W, 200], color: '#ffc873', size: [0.35, 0.9], avoid: [W / 2, 205, 130, 90] });
}

export const layers = [
  { name: 'back', draw: river },
  { name: 'ghat', draw: ghat, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: flags, shadowOn: ['ghat', 'back'], lightOn: ['ghat', 'back'] },
];
