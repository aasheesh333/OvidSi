// Moonlit river bank in emerald: a fan of peacock feathers behind a bamboo flute, under a kadamba bough heavy with golden blossom.

import {
  H,
  W,
  cloud,
  curve,
  glow,
  gold,
  haze,
  hills,
  leaf,
  lightPath,
  lotus,
  lotusBud,
  moon,
  nightfall,
  paste,
  ribbon,
  rng,
  silk,
  sky,
  sparks,
  stars,
  tassel,
  treeline,
  variants,
  vignette,
  water,
} from '../kit/index.js';
import { flute, kadamba, peacockFeather, temple, templeTowers } from '../kit/sacred-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'great_vibes', ink: '#fff3d2', nameBox: { x: 50, y: 34.5, w: 54 }, card: 'night' };

const SHORE = 336;
const MOON = { x: 78, y: 84, r: 34 };

function river({ ctx }) {
  paste(
    ctx,
    sky({
      stops: [
        [0, '#03161f'],
        [0.34, '#06313c'],
        [0.68, '#09474c'],
        [0.86, '#1f7269'],
        [1, '#a9d3ac'],
      ],
      clouds: 0.24,
      cloudLight: '#8fc4b6',
      cloudShade: '#06303a',
      horizon: SHORE + 4,
      sun: { x: MOON.x, y: MOON.y, r: 190, color: '#9fe0c8', power: 0.28 },
    }),
  );
  stars(ctx, { count: 110, box: [0, 0, W, 230], color: '#f2fff0', seed: 15 });
  moon(ctx, { ...MOON, color: '#fffdf0', shade: '#dfe0c0', halo: 1.2 });
  cloud(ctx, { x: 60, y: 108, w: 140, h: 20, color: '#a8d4c4', shade: '#155058', alpha: 0.5, seed: 5 });
  hills(ctx, { y: SHORE, height: 40, color: '#2a6f6c', air: '#8cc0a4', mist: 0.6, seed: 12, depth: 8 });
  temple(ctx, templeTowers(), 316, SHORE, 50, { dusk: '#4fa89a', depth: 0.8, warmth: 0.36 });
  haze(ctx, { y: SHORE - 34, h: 38, color: '#b9dcb6', alpha: 0.3, peak: 0.95 });
  treeline(ctx, { y: SHORE + 1, height: 25, color: '#0c3a3a', light: '#5f9a70', x0: -8, x1: 150, seed: 4 });
  treeline(ctx, { y: SHORE + 1, height: 17, color: '#0c3a3a', light: '#5f9a70', x0: 338, x1: W + 8, seed: 9 });
  water(ctx, { y: SHORE, color: '#0f5a5c', deep: '#03202a', alpha: 0.34, ripple: 0.9, glints: 100, shine: '#e9ffd8', from: 120 });
  lightPath(ctx, { x: MOON.x, y: SHORE + 3, h: 130, w: 30, color: '#f4ffdc', alpha: 0.95 });
  vignette(ctx, { color: '#01090e', alpha: 0.6, clear: 0.42 });
}

const SOFT = { dx: 2, dy: 4, blur: 3.5, alpha: 0.5, color: '#010d12' };
const BARK = ['#9a8a70', '#55483c', '#1e1a1c'];

function bough(ctx, points, width, y0, y1) {
  const bark = ctx.createLinearGradient(0, y0, 0, y1);
  BARK.forEach((c, i) => bark.addColorStop(i / 2, c));
  ctx.fillStyle = bark;
  ribbon(ctx, curve(points), (t) => width * (1 - t * 0.7));
}

const greens = ['#2f7a4a', '#1f6648', '#4a8f4a', '#1b5a4a'];
const foliage = (size) =>
  variants(8, (i) =>
    leaf({ size, kind: i % 3 ? 'plain' : 'betel', color: greens[i % 4], seed: i, bend: 0.16 * ((i % 5) - 2), turn: 0.24 * ((i % 3) - 1), fold: 0.3 }),
  );

function fan({ ctx }) {
  glow(ctx, W / 2, 358, 170, '#3fd0b0', 0.28, { flat: 0.7 });
  const foot = [W / 2, 438];
  const row = (count, spread, length, eye, seed, shadow) => {
    const order = Array.from({ length: count }, (_, i) => (count === 1 ? 0 : (i / (count - 1)) * 2 - 1)).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const t of order)
      peacockFeather({ length: length * (1 - 0.1 * Math.abs(t) ** 2), eye, bend: 0.13 * t, seed: seed + Math.round(t * 20) }).draw(
        ctx,
        foot[0] + t * 9,
        foot[1],
        {
          rot: t * spread,
          shadow,
        },
      );
  };
  row(11, 1.3, 152, 34, 40, SOFT);
  row(8, 1.12, 122, 28, 90, SOFT);
  row(5, 0.9, 88, 22, 130, SOFT);

  // The bank: a low bough of the same tree, the flute laid across it.
  bough(
    ctx,
    [
      [-14, 458],
      [70, 436],
      [160, 430],
      [260, 434],
      [404, 418],
    ],
    20,
    418,
    458,
  );
  const leaves = foliage(44);
  const r = rng(8);
  for (const [x, y, rot, s] of [
    [30, 452, -0.9, 1.1],
    [52, 448, -0.3, 0.9],
    [8, 458, 0.3, 1.1],
    [18, 462, 2.2, 1.2],
    [372, 430, 0.9, 1.1],
    [352, 434, 0.25, 0.95],
    [384, 430, -0.4, 1.1],
    [366, 438, 2.4, 1.2],
    [338, 438, 2.9, 1],
    [54, 452, 2.8, 1],
  ])
    r.pick(leaves).draw(ctx, x, y, { rot, scale: s, shadow: SOFT });
  const balls = variants(3, (i) => kadamba({ r: 13, seed: i + 7 }));
  balls[0].draw(ctx, 44, 436, { shadow: SOFT });
  balls[1].draw(ctx, 20, 448, { scale: 0.85, shadow: SOFT });
  balls[2].draw(ctx, 352, 424, { shadow: SOFT });
  balls[0].draw(ctx, 376, 436, { scale: 0.85, shadow: SOFT });
  const pink = { base: '#fff0f2', tip: '#e0578a' };
  for (const [x, y, size] of [
    [84, 512, 30],
    [318, 520, 34],
  ])
    lotus({ size, view: 0.8, ...pink, seed: x }).draw(ctx, x, y, { shadow: SOFT });
  lotusBud({ size: 24, ...pink }).draw(ctx, 130, 522, { shadow: SOFT });
  nightfall(ctx, {
    color: '#1c5c70',
    alpha: 0.46,
    lamps: [
      { x: W / 2, y: 370, r: 200, color: '#fff2d8', power: 0.95 },
      { x: 40, y: 430, r: 80, color: '#ffe9c4', power: 0.7 },
      { x: 360, y: 430, r: 80, color: '#ffe9c4', power: 0.7 },
    ],
  });
  const plume = tassel({ h: 66, material: silk('#c2203c'), head: gold.k22(), cord: 12 });
  plume.draw(ctx, 92, 411, { rot: 0.05, shadow: SOFT });
  flute({ length: 236, r: 5.6 }).draw(ctx, W / 2, 399, { rot: -0.075, shadow: { dx: 3, dy: 7, blur: 4, alpha: 0.55, color: '#010d12' } });
  const floor = ctx.createLinearGradient(0, 470, 0, H);
  floor.addColorStop(0, 'rgba(2,18,24,0)');
  floor.addColorStop(1, 'rgba(2,18,24,.7)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = floor;
  ctx.fillRect(0, 470, W, 90);
  ctx.restore();
}

function canopy({ ctx }) {
  bough(
    ctx,
    [
      [406, 40],
      [340, 34],
      [262, 20],
      [180, 26],
      [96, 12],
      [60, 14],
    ],
    13,
    8,
    46,
  );
  bough(
    ctx,
    [
      [406, 78],
      [378, 96],
      [362, 140],
      [358, 190],
    ],
    8,
    70,
    190,
  );
  bough(
    ctx,
    [
      [300, 26],
      [316, 56],
      [314, 84],
    ],
    5,
    20,
    90,
  );
  bough(
    ctx,
    [
      [-12, 20],
      [14, 40],
      [22, 84],
      [18, 120],
    ],
    7,
    10,
    120,
  );
  const leaves = foliage(50);
  const r = rng(3);
  const put = ([x, y, rot, s]) => r.pick(leaves).draw(ctx, x, y, { rot, scale: s, shadow: SOFT });
  [
    [64, 14, -2.1, 0.7],
    [84, 12, 2.7, 0.75],
    [110, 15, -2.6, 0.8],
    [134, 20, 2.5, 0.85],
    [160, 25, -2.8, 0.85],
    [188, 24, 2.3, 0.9],
    [214, 22, -2.5, 0.9],
    [244, 20, 2.9, 0.95],
    [268, 20, -2.4, 1],
    [292, 24, 2.2, 1],
    [316, 80, 2.9, 0.8],
    [314, 78, -2.3, 0.8],
    [318, 56, 2, 0.8],
    [334, 32, 3, 1.1],
    [352, 34, 1.9, 1.1],
    [372, 36, -3, 1.2],
    [384, 30, 0.9, 1.2],
    [350, 30, 0.4, 1],
    [380, 92, -1.9, 1.05],
    [376, 100, 2.5, 1.1],
    [364, 136, -2.4, 0.95],
    [364, 130, 1.8, 1],
    [358, 184, 3.3, 0.9],
    [359, 176, 2.2, 0.86],
    [358, 168, -2.1, 0.86],
    [6, 26, 1.5, 1.05],
    [14, 42, 2.6, 1.05],
    [20, 74, -2.9, 0.95],
    [22, 84, 2.2, 0.9],
    [18, 116, 3, 0.85],
    [19, 108, -2.3, 0.8],
    [2, 20, 2.9, 1.1],
  ].forEach(put);
  nightfall(ctx, {
    color: '#1d5f6e',
    alpha: 0.5,
    lamps: FRUIT.map(([x, y, s]) => ({ x, y, r: 54 * s, color: '#ffe9b0', power: 0.8 })),
  });
}

const FRUIT = [
  [126, 46, 0.72],
  [226, 48, 0.8],
  [284, 52, 0.95],
  [330, 76, 1],
  [370, 62, 1.18],
  [302, 106, 0.82],
  [373, 122, 1.1],
  [348, 150, 0.95],
  [372, 200, 0.9],
  [346, 214, 0.74],
  [30, 58, 1],
  [17, 90, 1.05],
  [32, 124, 0.8],
  [14, 146, 0.72],
];

function blossom({ ctx }) {
  const balls = variants(5, (i) => kadamba({ r: 14, seed: i + 1 }));
  FRUIT.forEach(([x, y, s], i) => {
    glow(ctx, x, y, 34 * s, '#ffb84a', 0.3);
    balls[i % 5].draw(ctx, x, y, { scale: s, rot: ((i * 7) % 5) * 0.12 - 0.24, shadow: SOFT });
  });
  sparks(ctx, { count: 42, box: [0, 150, W, 260], color: '#f5ff9a', size: [0.4, 1.1], avoid: [W / 2, 205, 124, 92] });
}

export const layers = [
  { name: 'back', draw: river },
  { name: 'fan', draw: fan, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: canopy, shadowOn: ['fan', 'back'] },
  { name: 'blossom', draw: blossom, shadowOn: ['front', 'fan', 'back'], lightOn: ['front', 'fan', 'back'] },
];
