// Dawn in the hills: snow peaks, ridges of deodar sinking into mist, a carved timber arch strung with lights, rhododendron in bloom.

import {
  W,
  archPath,
  catenary,
  curve,
  fbm,
  glow,
  godRays,
  haze,
  meadow,
  mirrored,
  mix,
  paste,
  relief,
  ribbon,
  rng,
  sky,
  wood,
  mandala,
  along,
} from '../kit/index.js';
import { deodar, fern, festoon, range, rhododendron } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'marcellus', ink: '#23423c', nameBox: { x: 50, y: 34.5, w: 48 }, scale: 1.1 };

const SUN = { x: 96, y: 262 };
const opening = archPath({ kind: 'round', x: W / 2, top: 88, bottom: 496, w: 236, rise: 118 });

/** One ridge: a line of trees, tallest at the sides, with mist lying at their feet. */
function ridge(ctx, { y, height, color, light, mist, seed, step, lift }) {
  const r = rng(seed);
  const trees = [];
  for (let x = -14; x < W + 14; x += step * r.range(0.55, 1.25)) {
    const side = Math.abs(x - W / 2) / (W / 2);
    trees.push({ x, y: y - lift * side ** 1.6 + fbm(x * 0.012, seed) * 14, h: height * (0.62 + 0.5 * side) * r.range(0.66, 1.18) });
  }
  trees.sort((a, b) => b.h - a.h);
  for (const [i, t] of trees.entries())
    deodar(ctx, { ...t, color: mix(color, light, r() * 0.16), light, seed: seed * 100 + i, lean: r.range(-0.015, 0.015) });
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-5, 600);
  for (let x = -5; x <= W + 5; x += 5) ctx.lineTo(x, y - lift * (Math.abs(x - W / 2) / (W / 2)) ** 1.6 + fbm(x * 0.012, seed) * 14 - 2);
  ctx.lineTo(W + 5, 600);
  ctx.fill();
  haze(ctx, { y: y - height * 0.5, h: height * 1.15, color: mist, alpha: 0.96, peak: 0.72 });
}

/** The estate: a stone and timber house with a slate roof and lamps in its windows. (x, y) is its near corner. */
function house(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const face = (points, from, to, x0, x1) => {
    const g = ctx.createLinearGradient(x0, -30, x1, 0);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    ctx.fillStyle = g;
    ctx.beginPath();
    points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    ctx.fill();
  };
  face(
    [
      [-24, -3],
      [0, 0],
      [0, -22],
      [-12, -36],
      [-24, -23],
    ],
    '#d9c3a6',
    '#b39a86',
    -24,
    0,
  );
  face(
    [
      [0, 0],
      [44, -5],
      [44, -24],
      [0, -22],
    ],
    '#8d7b74',
    '#7b6f70',
    0,
    44,
  );
  face(
    [
      [0, -11],
      [44, -14],
      [44, -15.4],
      [0, -12.6],
    ],
    '#5d4338',
    '#54403a',
    0,
    44,
  );
  face(
    [
      [-24, -12.4],
      [0, -11],
      [0, -12.6],
      [-24, -14],
    ],
    '#80604a',
    '#5d4338',
    -24,
    0,
  );
  face(
    [
      [3, -19],
      [-12, -38.5],
      [34, -38],
      [49, -22],
    ],
    '#8b9397',
    '#5e6a72',
    0,
    40,
  );
  face(
    [
      [-27, -20.5],
      [-12, -38.5],
      [-11, -36],
      [-24.5, -19.4],
    ],
    '#c9cdc8',
    '#9aa09f',
    -27,
    -10,
  );
  face(
    [
      [-12, -38.5],
      [3, -19],
      [1, -18.4],
      [-12.6, -36],
    ],
    '#7a8085',
    '#666d73',
    -12,
    3,
  );
  face(
    [
      [26, -36],
      [26, -46],
      [31, -46],
      [31, -35],
    ],
    '#c0a48c',
    '#85706a',
    26,
    31,
  );
  for (const [wx, wy, ww, wh, tilt] of [
    [-20.5, -11, 5, 6.6, 0.06],
    [-10, -10.4, 5, 6.6, 0.06],
    [-14.6, -25, 5.4, 7, 0.05],
    [5, -9, 6, 6.6, -0.09],
    [16, -10, 6, 6.6, -0.09],
    [27, -11, 6, 6.6, -0.09],
    [6, -20.4, 5, 5, 0],
    [18, -20.8, 5, 5, 0],
    [30, -21.4, 5, 5, 0],
  ]) {
    ctx.fillStyle = '#ffd488';
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + ww, wy + ww * tilt);
    ctx.lineTo(wx + ww, wy + wh + ww * tilt);
    ctx.lineTo(wx, wy + wh);
    ctx.fill();
    ctx.fillStyle = '#6b4a38';
    ctx.fillRect(wx + ww / 2 - 0.3, wy, 0.6, wh);
    ctx.fillRect(wx, wy + wh * 0.42, ww, 0.5);
    glow(ctx, wx + ww / 2, wy + wh / 2, 11, '#ffc46e', 0.34);
  }
  ctx.restore();
}

function valley({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#93b4c4', '#c6d2d2', '#f2e0cf', '#fdd6b6', '#fcc197'],
      clouds: 0.3,
      cloudLight: '#fff6e8',
      cloudShade: '#c9b9bd',
      horizon: 330,
      sun: { ...SUN, r: 190, color: '#ffce8a', power: 0.62 },
    }),
  );
  range(ctx, {
    y: 334,
    summits: [
      [146, 0.5, 66],
      [212, 0.4, 78],
      [266, 0.55, 64],
      [92, 0.6, 52],
      [330, 0.5, 60],
      [20, 0.5, 66],
      [384, 0.6, 74],
    ],
    seed: 3,
  });
  haze(ctx, { y: 292, h: 50, color: '#fbe0c6', alpha: 0.9, peak: 0.9 });
  ridge(ctx, { y: 330, height: 34, color: '#9db0ae', light: '#dcd8c0', mist: '#f6e3cc', seed: 2, step: 9, lift: 16 });
  ridge(ctx, { y: 352, height: 58, color: '#7c9894', light: '#cfcfae', mist: '#f2e2cd', seed: 3, step: 15, lift: 26 });
  ridge(ctx, { y: 384, height: 96, color: '#587a76', light: '#b6bf96', mist: '#e9dfcd', seed: 4, step: 24, lift: 34 });
  house(ctx, 186, 388, 0.92);
  haze(ctx, { y: 366, h: 40, color: '#ece2d0', alpha: 0.85, peak: 0.62 });
  for (const [x, y, h, seed] of [
    [30, 452, 300, 11],
    [-8, 462, 232, 12],
    [368, 456, 330, 13],
    [404, 462, 236, 14],
    [336, 440, 178, 15],
    [70, 436, 168, 16],
  ])
    deodar(ctx, { x, y, h, color: '#35594f', light: '#a9b787', seed });
  const mist = ctx.createLinearGradient(0, 330, 0, 560);
  mist.addColorStop(0, 'rgba(231,226,210,0)');
  mist.addColorStop(0.42, 'rgba(231,226,210,.84)');
  mist.addColorStop(0.56, 'rgba(198,208,188,.94)');
  mist.addColorStop(1, 'rgba(120,150,126,1)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 330, W, 230);
  glow(ctx, SUN.x, SUN.y, 150, '#ffd9a0', 0.5);
  godRays(ctx, { x: 40, y: 190, angle: 0.5, spread: 1.0, count: 9, length: 420, alpha: 0.3, color: '#ffeccb', blur: 6 });
}

function timberArch({ ctx }) {
  const r = relief({ x: 40, y: 40, w: 310, h: 500 });
  const outer = archPath({ kind: 'round', x: W / 2, top: 64, bottom: 496, w: 284, rise: 142 });
  r.raise(`${outer}${opening}`, { height: 5, bevel: 2.6 });
  // A carved band runs inside two fillets.
  for (const [w, top, rise] of [
    [245, 83.5, 122.5],
    [275, 68.5, 137.5],
  ])
    r.engrave(
      (g) => {
        g.lineWidth = 1.5;
        g.stroke(new Path2D(archPath({ kind: 'round', x: W / 2, top, bottom: 496, w, rise })));
      },
      { depth: 1.4, bevel: 0.7 },
    );
  const middle = archPath({ kind: 'round', x: W / 2, top: 76, bottom: 496, w: 260, rise: 130 });
  r.engrave(
    (g) =>
      along(middle, 15, (x, y, a, i) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        if (i % 2) {
          g.rotate(Math.PI / 4);
          g.fillRect(-2, -2, 4, 4);
        } else mandala(g, { r: 5.2, rings: [{ kind: 'leaf', n: 8, r0: 0.18, r1: 1, width: 0.9 }] });
        g.restore();
      }),
    { depth: 1.1, bevel: 0.7 },
  );
  r.age((x, y) => {
    const a = Math.atan2(y - 206, x - W / 2);
    const across = y < 206 ? Math.hypot(x - W / 2, y - 206) : Math.abs(x - W / 2);
    const along = y < 206 ? 206 + (x > W / 2 ? a : -a - Math.PI) * 130 : y;
    return fbm(across * 0.9, along * 0.03, { octaves: 4, seed: 3 }) * 0.34 + fbm(across * 0.1, along * 0.02, { seed: 8 }) * 0.14;
  });
  r.render(wood('#8a5a38', { shade: '#3d2117', light: '#e0b184', shine: 0.1 }), { reach: 8 }).draw(ctx);
  knoll(ctx);
}

/** The knoll the arch stands on, its grass covering the feet. */
function knoll(ctx) {
  const g = ctx.createLinearGradient(0, 452, 0, 560);
  g.addColorStop(0, '#a3b492');
  g.addColorStop(0.35, '#4f7361');
  g.addColorStop(1, '#2c4a42');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-10, 580);
  for (let x = -10; x <= W + 10; x += 6) ctx.lineTo(x, 478 - 10 * Math.cos(((x - W / 2) / W) * 2.6));
  ctx.lineTo(W + 10, 580);
  ctx.fill();
  for (const [y, height, color, light, count] of [
    [472, 14, '#8ea583', '#d8dab0', 340],
    [486, 18, '#64866c', '#cfd2a0', 400],
    [508, 26, '#4a6f5c', '#a9bd88', 460],
    [542, 32, '#375a4d', '#86a477', 420],
    [574, 34, '#294840', '#6b8d6c', 360],
  ])
    meadow(ctx, { y, height, color, light, count, flowers: ['#fff4e6', '#f4b9c2'], seed: y });
}

function bloomLayer({ ctx }) {
  const shadow = { dx: 2.4, dy: 3.6, blur: 3, alpha: 0.38, color: '#1c2b28' };
  const onArch = (a, k = 120) => [W / 2 + Math.cos(a) * k, 206 + Math.sin(a) * k];
  const knots = [-Math.PI, -2.62, -2.1, -Math.PI / 2, -1.04, -0.52, 0];
  for (let i = 1; i < knots.length; i++) festoon(ctx, catenary(onArch(knots[i - 1]), onArch(knots[i]), 11), { step: 11.6 });
  for (const [a, b, sag] of [
    [[-6, 62], onArch(-2.7, 140), 22],
    [onArch(-0.44, 140), [396, 66], 22],
  ])
    festoon(ctx, catenary(a, b, sag));
  const bark = ctx.createLinearGradient(0, 0, 60, 130);
  bark.addColorStop(0, '#a98a74');
  bark.addColorStop(1, '#4b352c');
  const branch = (points, width) => {
    ctx.fillStyle = bark;
    ribbon(ctx, curve(points), (t) => width * (1 - t * 0.75));
  };
  branch(
    [
      [404, 34],
      [352, 46],
      [300, 36],
      [236, 50],
    ],
    8,
  );
  branch(
    [
      [402, 70],
      [370, 118],
      [352, 170],
      [356, 214],
    ],
    6,
  );
  branch(
    [
      [-10, 22],
      [40, 40],
      [96, 38],
      [136, 52],
    ],
    7,
  );
  const blooms = [
    { base: '#a31340', tip: '#f0648a' },
    { base: '#b52b56', tip: '#f78fa9' },
    { base: '#cf7088', tip: '#ffdfe2' },
  ].map((skin, i) => rhododendron({ size: 32, seed: i + 1, ...skin }));
  const shoot = rhododendron({ size: 26, seed: 7, leaves: 7, bells: 0, base: '#a31340', tip: '#f78fa9' });
  for (const [x, y, scale] of [
    [232, 50, 0.8],
    [330, 78, 0.9],
    [358, 226, 0.86],
    [138, 52, 0.8],
    [58, 78, 0.94],
    [14, 138, 0.9],
  ])
    shoot.draw(ctx, x, y, { scale, shadow });
  for (const [i, x, y, scale] of [
    [2, 286, 36, 0.82],
    [1, 364, 140, 0.98],
    [0, 350, 48, 1.22],
    [1, 84, 34, 0.84],
    [0, 24, 38, 1.16],
    [2, 8, 100, 0.8],
  ])
    blooms[i].draw(ctx, x, y, { scale, shadow });
  mirrored(ctx, (g, side) => {
    for (const [x, rot, length, bend] of [
      [20, -0.5, 96, -0.8],
      [30, 0.25, 104, 0.9],
      [52, 0.7, 88, 0.8],
      [8, -0.1, 90, 0.5],
    ])
      fern(g, { x, y: 476, rot, length, bend, seed: side * 3 + x });
  });
  for (const [i, x, y, scale] of [
    [2, 66, 452, 0.84],
    [0, 20, 430, 1.12],
    [1, 344, 448, 0.92],
    [2, 382, 416, 0.9],
  ])
    blooms[i].draw(ctx, x, y, { scale, shadow });
}

export const layers = [
  { name: 'back', draw: valley },
  { name: 'arch', draw: timberArch },
  { name: 'front', draw: bloomLayer, shadowOn: 'arch', lightOn: ['arch', 'back'] },
];
