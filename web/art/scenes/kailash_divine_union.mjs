// Blue dawn over one great snow peak mirrored in a still lake, a crescent moon above it; bilva leaves, rudraksha strings and a brass lamp near us.

import {
  W,
  bouquet,
  brass,
  catenary,
  cloud,
  curve,
  flame,
  gold,
  haze,
  hills,
  lotus,
  moon,
  paste,
  plumb,
  ribbon,
  rng,
  silk,
  sky,
  standingLamp,
  stars,
  tassel,
  variants,
  vignette,
  walk,
  water,
  model,
  ball,
  lightPath,
  placed,
} from '../kit/index.js';
import { bilva, boulder, rudraksha, snowPeak } from '../kit/sacred-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cormorant', ink: '#fffaf0', nameBox: { x: 50, y: 25.5, w: 52 } };

const SHORE = 354;

function dawn({ ctx }) {
  paste(
    ctx,
    sky({
      stops: [
        [0, '#0d1f50'],
        [0.3, '#1b3a7b'],
        [0.6, '#2f5c9f'],
        [0.74, '#5b8fc6'],
        [0.86, '#a9c9e2'],
        [0.95, '#ffd9ac'],
        [1, '#ffb067'],
      ],
      clouds: 0.2,
      cloudLight: '#bcd4ee',
      cloudShade: '#2c5496',
      horizon: SHORE + 4,
      sun: { x: 60, y: SHORE - 4, r: 170, color: '#ffb25e', power: 0.55 },
    }),
  );
  stars(ctx, { count: 90, box: [0, 0, W, 170], color: '#eef5ff', seed: 5 });
  placed(ctx, { x: W / 2, y: 52, rot: -1.25 }, (g) => moon(g, { x: 0, y: 0, r: 19, phase: 0.42, color: '#fffdf4', shade: '#cfdcf0', halo: 0.8 }));
  hills(ctx, { y: SHORE, height: 74, peaks: true, snow: '#ffe9d4', color: '#7d9cc9', air: '#d9dbe2', mist: 0.75, seed: 6, depth: 8 });
  haze(ctx, { y: SHORE - 90, h: 90, color: '#ffe0bd', alpha: 0.35, peak: 0.9 });
  snowPeak(ctx, { top: 222, y: SHORE, w: 168, warm: '#ffc488' });
  cloud(ctx, { x: 92, y: 318, w: 180, h: 24, color: '#ffeedd', shade: '#b9c6de', alpha: 0.75, seed: 3 });
  cloud(ctx, { x: 318, y: 326, w: 170, h: 22, color: '#fff2e4', shade: '#aebfdc', alpha: 0.7, seed: 8 });
  haze(ctx, { y: SHORE - 32, h: 34, color: '#ffe6cb', alpha: 0.55, peak: 0.95 });
  water(ctx, { y: SHORE, color: '#5d8cc4', deep: '#1b3a78', alpha: 0.2, ripple: 0.75, glints: 90, shine: '#ffe3bd', from: 170 });
  lightPath(ctx, { x: 62, y: SHORE + 2, h: 90, w: 26, color: '#ffca8c', alpha: 0.45 });
  vignette(ctx, { color: '#0a1a48', alpha: 0.45, clear: 0.5 });
}

const SOFT = { dx: 2.5, dy: 4, blur: 3.5, alpha: 0.36, color: '#0b1c44' };

function shore({ ctx }) {
  const stones = variants(5, (i) => boulder({ w: 74 - i * 6, h: 34 - i * 2, seed: i + 2, color: ['#6a7ca3', '#5f7199', '#7787a8'][i % 3] }));
  for (const [x, y, s, i] of [
    [-4, 418, 1.1, 0],
    [392, 414, 1.15, 1],
    [58, 440, 1.25, 4],
    [336, 442, 1.3, 3],
    [-2, 520, 1.9, 1],
    [392, 530, 1.9, 2],
    [120, 552, 2.1, 0],
    [290, 560, 2.3, 4],
  ])
    stones[i].draw(ctx, x, y, { scale: s, shadow: SOFT });
  const base = ctx.createLinearGradient(0, 500, 0, 560);
  base.addColorStop(0, 'rgba(38,62,112,0)');
  base.addColorStop(1, 'rgba(38,62,112,.8)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = base;
  ctx.fillRect(0, 480, W, 80);
  ctx.restore();

  const lamp = standingLamp({ h: 112, tiers: 2, material: brass() });
  lamp.sprite.draw(ctx, 52, 424, { shadow: { dx: 6, dy: 3, blur: 4, alpha: 0.5, color: '#0b1c44' } });
  for (const [x, y] of lamp.wicks) flame(ctx, 52 + x, 424 + y, 12, { halo: 0.6 });

  const leaves = variants(4, (i) => bilva({ size: 42, seed: i, bend: 0.1 * (i - 1.5), color: ['#4d8a58', '#3f7a55'][i % 2] }));
  for (const [x, y, rot, i] of [
    [300, 424, -1.1, 0],
    [356, 420, 0.9, 1],
    [330, 430, -0.1, 2],
  ])
    leaves[i].draw(ctx, x, y, { rot, shadow: SOFT });
  bouquet(ctx, [{ sprite: lotus({ size: 30, view: 0.62, base: '#ffffff', tip: '#c6d6f4', heart: '#f0a53a' }), x: 332, y: 404 }], { shadow: SOFT });
}

/** A string of rudraksha with a gold bead after every ninth seed. */
function mala(ctx, points, beads, caps, { every = 9 } = {}) {
  walk(points, 7.6, (x, y, a, i) => {
    const sprite = i % every === every - 1 ? caps : beads[i % beads.length];
    sprite.draw(ctx, x, y, { rot: a * 0.15, shadow: SOFT });
  });
}

function strings({ ctx }) {
  const beads = variants(5, (i) => rudraksha({ r: 4.3, seed: i + 1, turn: 0.35 * (i - 2) }));
  const pure = model()
    .add(ball(3.9), { grid: [30, 24], material: gold.k22() })
    .render({ reach: 3 });
  mala(ctx, catenary([-12, 96], [104, -12], 62), beads, pure);
  mala(ctx, catenary([W + 12, 96], [W - 104, -12], 62), beads, pure);
  mala(ctx, plumb(23, -6, 246, 1.5), beads, pure);
  mala(ctx, plumb(W - 23, -6, 246, 1.5), beads, pure);
  const plume = tassel({ h: 40, material: silk('#ee8522'), head: gold.k22(), cord: 4 });
  for (const x of [25.5, W - 21.5]) plume.draw(ctx, x, 243, { shadow: SOFT });
}

function canopy({ ctx }) {
  const greens = ['#3f8a4c', '#2c7149', '#5a9a48', '#276550'];
  const leaves = variants(8, (i) => bilva({ size: 46, seed: i * 3, bend: 0.12 * ((i % 4) - 1.5), turn: 0.2 * ((i % 3) - 1), color: greens[i % 4] }));
  const branch = (points, width) => {
    const bark = ctx.createLinearGradient(0, 0, 0, 120);
    bark.addColorStop(0, '#8c8290');
    bark.addColorStop(1, '#3d3a55');
    ctx.fillStyle = bark;
    ribbon(ctx, curve(points), (t) => width * (1 - t * 0.75));
  };
  branch(
    [
      [-12, 20],
      [30, 26],
      [74, 18],
      [132, 24],
    ],
    6,
  );
  branch(
    [
      [-12, 54],
      [14, 84],
      [34, 122],
      [40, 160],
    ],
    5,
  );
  branch(
    [
      [W + 12, 14],
      [352, 24],
      [312, 16],
      [262, 22],
    ],
    6,
  );
  branch(
    [
      [W + 12, 60],
      [374, 92],
      [356, 130],
      [350, 168],
    ],
    5,
  );
  const r = rng(9);
  const put = (x, y, rot, scale) => r.pick(leaves).draw(ctx, x, y, { rot, scale, shadow: SOFT });
  for (const a of [
    [128, 22, 1.9, 0.72],
    [104, 20, 2.7, 0.84],
    [92, 20, 1.2, 0.7],
    [70, 20, 3.3, 0.95],
    [48, 24, 2.3, 1.05],
    [18, 24, 3.5, 1.05],
    [38, 158, 2.9, 0.84],
    [39, 146, 2, 0.8],
    [32, 120, 1.7, 0.95],
    [28, 112, 3.6, 0.95],
    [12, 80, 2.1, 1.1],
    [4, 66, 3.2, 1.05],
    [6, 30, 1.4, 1.1],
    [264, 21, -1.9, 0.72],
    [286, 18, -2.7, 0.84],
    [300, 17, -1.25, 0.7],
    [322, 18, -3.3, 0.95],
    [342, 22, -2.3, 1.05],
    [374, 20, -3.5, 1.05],
    [351, 166, -2.9, 0.84],
    [350, 152, -2, 0.8],
    [358, 126, -1.7, 0.95],
    [362, 118, -3.6, 0.95],
    [378, 86, -2.1, 1.1],
    [386, 72, -3.2, 1.05],
    [384, 28, -1.4, 1.1],
  ])
    put(...a);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const cool = ctx.createLinearGradient(0, 0, W, 300);
  cool.addColorStop(0, 'rgba(255,214,160,.16)');
  cool.addColorStop(1, 'rgba(30,60,130,.2)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, 320);
  ctx.restore();
}

export const layers = [
  { name: 'back', draw: dawn },
  { name: 'shore', draw: shore, shadowOn: 'back', lightOn: 'back' },
  { name: 'strings', draw: strings, shadowOn: ['shore', 'back'] },
  { name: 'front', draw: canopy, shadowOn: ['strings', 'shore', 'back'] },
];
