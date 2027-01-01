// A lake palace under a full moon: lanterns in a flowering tree, lotus on dark water, diyas along a carved terrace.

import {
  H,
  W,
  bouquet,
  brass,
  curve,
  diya,
  glow,
  gold,
  hangLantern,
  haze,
  hills,
  jali,
  jasmine,
  jasmineBud,
  lantern,
  leaf,
  lightDiya,
  lightPath,
  lotus,
  lotusBud,
  marbleStone,
  moon,
  nightfall,
  paste,
  pillar,
  rectPath,
  relief,
  ribbon,
  border,
  rng,
  sky,
  skyline,
  sparks,
  spray,
  stars,
  treeline,
  variants,
  vignette,
  water,
  cloud,
} from '../kit/index.js';

export const look = {
  names: ['Ananya', '&', 'Rohan'],
  font: 'great_vibes',
  ink: '#fff0d4',
  scale: 1.3,
  nameBox: { x: 50, y: 41, w: 54 },
  card: 'night',
};

const SHORE = 374;
const MOON = { x: 266, y: 92, r: 33 };

function lake({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#070b24', '#0e1740', '#1d2b62', '#343e7a', '#6a5990', '#c08893'],
      clouds: 0.3,
      cloudLight: '#8f9ad0',
      cloudShade: '#1a2352',
      horizon: SHORE + 8,
      sun: { x: MOON.x, y: MOON.y, r: 210, color: '#8fa2e6', power: 0.4 },
    }),
  );
  stars(ctx, { count: 170, box: [0, 0, W, 250] });
  moon(ctx, { ...MOON, color: '#fff4dc', shade: '#c8b79c' });
  cloud(ctx, { x: 300, y: 122, w: 150, h: 26, color: '#aab2e0', shade: '#313d78', alpha: 0.55, seed: 4 });
  hills(ctx, { y: SHORE, height: 62, color: '#39447e', air: '#8a739c', mist: 0.7, seed: 3, depth: 10 });
  hills(ctx, { y: SHORE, height: 32, color: '#2b366c', air: '#6a6296', mist: 0.6, seed: 9, depth: 10 });
  skyline(ctx, { kind: 'palace', x: 92, y: SHORE, w: 206, h: 54, color: '#7d6c9a', light: '#d9b9b4', dark: '#352f5e', windows: '#ffb758', seed: 6 });
  glow(ctx, W / 2, SHORE - 14, 130, '#ffb469', 0.34, { flat: 0.45 });
  haze(ctx, { y: SHORE - 34, h: 40, color: '#b78ba0', alpha: 0.3, peak: 0.9 });
  treeline(ctx, { y: SHORE + 1, height: 15, color: '#1b2a4c', light: '#5b6b96', x0: -6, x1: 92 });
  treeline(ctx, { y: SHORE + 1, height: 15, color: '#1b2a4c', light: '#5b6b96', x0: 300, x1: W + 6, seed: 7 });
  water(ctx, { y: SHORE, color: '#2c3a72', deep: '#0a1030', alpha: 0.22, ripple: 0.9, glints: 90, shine: '#ffd9a0', from: 60 });
  lightPath(ctx, { x: MOON.x, y: SHORE + 4, h: 110, w: 20, color: '#dfe3ff', alpha: 0.42 });
  lightPath(ctx, { x: W / 2, y: SHORE + 2, h: 70, w: 34, color: '#ffc274', alpha: 0.4, seed: 9 });
  vignette(ctx, { color: '#040716', alpha: 0.55, clear: 0.42 });
}

function terrace({ ctx }) {
  // Lotus and pads floating in front of the terrace.
  const pads = (x, y, r, turn) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.34);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, '#5f8f7e');
    g.addColorStop(0.7, '#2b5650');
    g.addColorStop(1, '#6f9c8c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, turn, turn + 5.9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,220,200,.25)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 12; i++) {
      const a = turn + (i / 12) * 5.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93);
      ctx.stroke();
    }
    ctx.restore();
  };
  for (const [x, y, r, t] of [
    [40, 402, 26, 1],
    [84, 411, 19, 3],
    [12, 413, 20, 5],
    [330, 401, 22, 4],
    [366, 409, 28, 2],
    [292, 413, 17, 0.5],
    [122, 416, 13, 2],
  ])
    pads(x, y, r, t);
  const pink = { base: '#f6e3ee', tip: '#d9578c' };
  lotus({ size: 27, view: 0.78, seed: 2, ...pink }).draw(ctx, 52, 397);
  lotus({ size: 20, view: 0.8, seed: 5, ...pink }).draw(ctx, 94, 408);
  lotus({ size: 24, view: 0.76, seed: 8, ...pink }).draw(ctx, 342, 396);
  lotusBud({ size: 20, ...pink }).draw(ctx, 20, 401, { rot: -0.15 });
  lotusBud({ size: 17, ...pink }).draw(ctx, 310, 405, { rot: 0.12 });
  // Balustrade: rail, pierced panels, posts.
  const marble = marbleStone();
  const gild = gold.k18();
  const top = 424;
  for (let i = 0; i < 4; i++)
    jali({ x: 9 + i * 97, y: top + 12, w: 81, h: 66, kind: 'star8', cell: 33, bar: 2.6, depth: 2, border: 3, material: marble }).draw(ctx);
  const rail = relief({ x: 0, y: top - 6, w: W, h: 150 })
    .raise(rectPath(-4, top, W + 8, 12), { height: 3, bevel: 3 })
    .raise((g) => border(g, { x: -2, y: top + 3.4, w: W + 4, h: 5.4, kind: 'petals' }), { height: 1, bevel: 1.2, inside: true })
    .raise(rectPath(-4, top + 78, W + 8, 70), { height: 3, bevel: 2 })
    .raise(rectPath(-4, top + 83, W + 8, 1.4), { height: 0.8, bevel: 0.7, inside: true, material: 1 });
  rail.render([marble, gild]).draw(ctx, 0, 0, { shadow: { dx: 1, dy: 4, blur: 3, alpha: 0.5, color: '#050818' } });
  const post = pillar({ style: 'temple', h: 86, r: 5.6, material: marble });
  for (let i = 0; i <= 4; i++) post.draw(ctx, 1 + i * 97, top + 82, { shadow: { dx: 3, dy: 2, blur: 3, alpha: 0.5, color: '#050818' } });
  const lamps = [30, 74, 146, 195, 244, 316, 360].map((x, i) => ({ x, y: top + 1 + (i % 2), s: i % 3 === 0 ? 1 : 0.82 }));
  nightfall(ctx, {
    color: '#1a2560',
    alpha: 0.74,
    lamps: [
      ...lamps.map((l) => ({ x: l.x, y: l.y - 4, r: 46, color: '#ffc27a', power: 0.85 })),
      ...[
        [52, 388],
        [94, 400],
        [342, 388],
        [310, 396],
      ].map(([x, y]) => ({ x, y, r: 34, color: '#ffe3ee', power: 0.9 })),
    ],
  });
  const floor = ctx.createLinearGradient(0, 500, 0, H);
  floor.addColorStop(0, 'rgba(8,11,36,0)');
  floor.addColorStop(1, 'rgba(8,11,36,.85)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 500, W, H - 500);
  const cup = diya({ size: 21, material: brass() });
  for (const l of lamps) lightDiya(ctx, cup, l.x, l.y, { scale: l.s, flameH: 16, lean: 0.05 });
}

function canopy({ ctx }) {
  const night = ['#3f7468', '#2f6060', '#4c8270'];
  const green = variants(7, (i) =>
    leaf({ size: 31, kind: i % 2 ? 'plain' : 'mango', color: night[i % 3], seed: i, bend: 0.2 * (i - 3) * 0.6, turn: 0.25 * (i - 3), fold: 0.42 }),
  );
  const bloom = variants(5, (i) =>
    jasmine({
      size: 12.5,
      petals: i % 2 ? 6 : 5,
      seed: i + 1,
      roll: i * 0.8,
      turn: 0.35 * (i - 2),
      tilt: 0.3 + 0.1 * i,
      base: '#a9b0cf',
      color: '#ffffff',
    }),
  );
  const buds = variants(3, (i) => jasmineBud({ size: 9, roll: 0.2 * (i - 1) }));
  const shadow = { dx: 2, dy: 3, blur: 2.5, alpha: 0.5, color: '#03061a' };
  const lamps = [];
  const branch = (points, width) => {
    const bark = ctx.createLinearGradient(0, 0, 0, 90);
    bark.addColorStop(0, '#7b6a72');
    bark.addColorStop(0.5, '#41343f');
    bark.addColorStop(1, '#1d1722');
    ctx.fillStyle = bark;
    ribbon(ctx, curve(points), (t) => width * (1 - t * 0.78));
  };
  branch(
    [
      [-12, 62],
      [34, 40],
      [92, 40],
      [150, 20],
      [214, 22],
    ],
    9,
  );
  branch(
    [
      [402, 30],
      [350, 34],
      [300, 18],
      [250, 22],
    ],
    7,
  );
  branch(
    [
      [-10, 108],
      [22, 92],
      [58, 96],
    ],
    5,
  );
  branch(
    [
      [400, 92],
      [372, 74],
      [338, 74],
    ],
    4.6,
  );
  const metal = [gold.k18(), brass(), gold.k22()];
  const near = lantern({ h: 88, pane: 'arch', material: metal[0], chain: 58 });
  const mid = lantern({ h: 64, pane: 'lattice', sides: 8, material: metal[2], chain: 84 });
  const small = lantern({ h: 46, pane: 'star', sides: 6, material: metal[1], chain: 40 });
  const hang = [
    [mid, 88, 34, 0.9],
    [near, 36, 38, 1],
    [small, 136, 20, 1],
    [small, 296, 16, 1],
    [near, 352, 30, 1],
    [mid, 318, 64, 0.62],
  ];
  for (const [s, x, y, k] of hang) lamps.push({ x, y: y + s.h * k * 0.68, r: 96 * k, color: '#ffcf8e', power: 0.9 });
  const r = rng(6);
  const leafy = (x, y, rot, length, bend, scale = 1, pairs = 6) =>
    spray(ctx, green, { x, y, rot, length, bend, pairs, scale, rand: r, stem: '#4b3f45', buds: { sprites: buds, chance: 0.14 }, shadow });
  for (const a of [
    [150, 22, 1.4, 92, 0.5, 0.8],
    [212, 20, 1.75, 74, 0.5, 0.66, 5],
    [100, 38, 2.5, 74, -0.3, 0.82],
    [40, 42, 2.9, 104, -0.25, 1],
    [4, 60, 2.6, 150, 0.35, 1.1, 8],
    [6, 100, 3, 150, 0.1, 1, 8],
    [60, 40, 0.9, 80, 0.5, 0.9],
    [120, 30, 0.6, 62, 0.6, 0.8, 4],
    [16, 40, 0.35, 64, 0.5, 1, 4],
  ])
    leafy(...a);
  for (const a of [
    [300, 18, -1.5, 76, -0.45, 0.76],
    [256, 22, -1.9, 62, -0.5, 0.62, 5],
    [336, 32, -2.6, 80, 0.3, 0.84],
    [386, 40, -2.75, 150, -0.25, 1.08, 8],
    [388, 92, -3, 150, -0.1, 1, 8],
    [360, 34, -0.8, 70, -0.5, 0.9],
    [390, 36, -0.2, 60, -0.4, 0.95, 4],
  ])
    leafy(...a);
  const at = [
    [20, 46, 1.25],
    [44, 24, 1.1],
    [66, 50, 1.05],
    [8, 92, 1.15],
    [98, 26, 0.95],
    [30, 78, 0.9],
    [122, 44, 0.8],
    [158, 16, 0.85],
    [6, 138, 0.95],
    [22, 168, 0.72],
    [376, 40, 1.25],
    [346, 20, 1.05],
    [384, 82, 1.15],
    [318, 30, 0.9],
    [360, 66, 0.9],
    [286, 12, 0.85],
    [384, 128, 0.95],
    [370, 158, 0.72],
    [252, 14, 0.68],
    [206, 12, 0.66],
  ];
  bouquet(
    ctx,
    at.map(([x, y, scale], i) => ({ sprite: bloom[i % 5], x, y, scale, rot: (i % 5) * 0.14 - 0.28 })),
    { shadow },
  );
  nightfall(ctx, { color: '#26357c', alpha: 0.42, lamps });
  for (const [s, x, y, k] of hang) hangLantern(ctx, s, x, y, { scale: k, light: 0.9 });
  sparks(ctx, { count: 44, box: [0, 150, W, 270], color: '#ffe48a', size: [0.4, 1.05], avoid: [W / 2, 230, 122, 82] });
}
export const layers = [
  { name: 'back', draw: lake },
  { name: 'terrace', draw: terrace, lightOn: 'back' },
  { name: 'front', draw: canopy, lightOn: ['terrace', 'back'] },
];
