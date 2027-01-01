// A slim champagne arch in a garden at golden hour, grown over with sweet peas and ranunculus, silk ribbons turning in the air.

import {
  TAU,
  W,
  bloom,
  bokeh,
  bouquet,
  contactShadow,
  curve,
  fadeOut,
  fiveflower,
  glow,
  godRays,
  gold,
  haze,
  leaf,
  loosePetal,
  material,
  meadow,
  paste,
  petalSkin,
  rgba,
  rng,
  sheet,
  sky,
  spray,
  treeline,
  tube,
  model,
  variants,
} from '../kit/index.js';
import { flyingRibbon, ranunculus, sweetPea } from '../kit/floral-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'great_vibes', ink: '#5b4079', nameBox: { x: 50, y: 42, w: 50 } };

const SOFT = { dx: 1.8, dy: 2.8, blur: 2.6, alpha: 0.26, color: '#5d4668' };
const LAVENDER = '#ad92d2';
const PEACH = '#e9926f';
const BUTTER = '#e3b757';
const GROUND = 392;
const FOOT = 438;

/** The line of the arch, from its left foot over the crown to the right foot. */
const hoop = (inset = 0) => {
  const r = 134 - inset;
  const leg = (x, from, to) => Array.from({ length: 30 }, (_, i) => [x, from + ((to - from) * i) / 30]);
  return [
    ...leg(W / 2 - r, FOOT, 186),
    ...Array.from({ length: 61 }, (_, i) => [W / 2 - Math.cos((i / 60) * Math.PI) * r, 186 - Math.sin((i / 60) * Math.PI) * r]),
    ...leg(W / 2 + r, 186, FOOT).slice(1),
    [W / 2 + r, FOOT],
  ];
};

function back({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#dcd2ef', '#eddff0', '#fbe6e2', '#fff0dd', '#fff6dc'],
      clouds: 0.16,
      cloudLight: '#fffaf4',
      cloudShade: '#e2cbe2',
      horizon: GROUND,
      sun: { x: 60, y: 290, r: 230, color: '#ffe3a6', power: 0.5 },
    }),
  );
  // The garden behind is far out of focus: soft trees, then borders in bloom as loose dabs of colour.
  // Wider than the page, so that the blur does not thin out at the edges.
  const far = sheet(W + 40);
  far.translate(20, 0);
  for (const [height, color, x0, x1, density, seed] of [
    [88, '#b3c4a8', -40, 74, 0.5, 6],
    [72, '#b7c7ac', 320, 426, 0.5, 11],
    [40, '#c2cfb3', 50, 150, 0.7, 9],
    [36, '#c6d2b8', 244, 346, 0.7, 4],
    [19, '#ced7bb', -30, 420, 1, 3],
  ])
    treeline(far, { y: 393, height, color, light: '#fff7d8', x0, x1, density, seed });
  paste(ctx, far.canvas, { x: -20, blur: 2.6, alpha: 0.82 });
  glow(ctx, 150, 372, 130, '#ffe9b4', 0.7);
  haze(ctx, { y: 270, h: 132, color: '#fff3df', alpha: 0.5, peak: 0.85 });
  const lawn = ctx.createLinearGradient(0, GROUND - 18, 0, 560);
  lawn.addColorStop(0, rgba('#eceac8', 0));
  lawn.addColorStop(0.16, '#e0e3bd');
  lawn.addColorStop(0.55, '#c9d4a6');
  lawn.addColorStop(1, '#adbf93');
  ctx.fillStyle = lawn;
  ctx.fillRect(0, GROUND - 18, W, 200);
  const r = rng(8);
  const border = sheet();
  for (let i = 0; i < 260; i++) {
    const side = r.chance(0.5) ? 1 : -1;
    const q = r() ** 1.6;
    border.globalAlpha = r.range(0.35, 0.9);
    border.fillStyle = r.pick(['#d3bdf0', '#fac9b0', '#fbe7ac', '#fff8ee', '#a9bd97', '#bccba6']);
    border.beginPath();
    border.arc(W / 2 + side * (205 - q * 130), 386 + r.around(0, 15) * (1 - q * 0.6) + (1 - q) * 12, r.range(1.6, 5.4) * (1 - q * 0.4), 0, TAU);
    border.fill();
  }
  paste(ctx, border, { blur: 2.6, alpha: 0.9 });
  const grass = sheet();
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    meadow(grass, { y: 430 + 160 * t ** 1.3, height: 9 + 46 * t, count: 150, color: '#a9bb8c', light: '#ecebbd', flowers: ['#d3bdf0', '#fac9b0', '#fbe7ac', '#fffaf0'], seed: i + 20 });
  }
  paste(ctx, grass, { alpha: 0.5, blur: 1.1 });
  bokeh(ctx, { count: 44, box: [0, 240, W, 170], r: [3, 11], colors: ['#ffe9b8', '#ffd9c6', '#ead9fb'], alpha: [0.1, 0.34], seed: 6 });
  godRays(ctx, { x: -40, y: -20, angle: 0.95, spread: 0.7, count: 8, alpha: 0.32, color: '#fff2d2', blur: 9 });
  glow(ctx, W / 2, 235, 170, '#fffaf2', 0.6);
}

const satin = (shade, color, light) => material([[0, shade], [0.3, shade], [0.58, color], [0.82, light], [1, '#ffffff']], { metal: 0.34, contrast: 1.05, wrap: 0.5, gloss: 14, shine: 0.1, occlude: 0.5, shadow: 0.35 });
function ribbons({ ctx }) {
  const lilac = satin('#8d72b4', '#c9b1ea', '#efe4fc');
  const peach = satin('#c97a5d', '#f6bfa3', '#ffeadd');
  const butter = satin('#c39a4c', '#f5dc97', '#fff6d8');
  const fly = (points, skin, options) => flyingRibbon(points, { width: 13, material: skin, ...options }).draw(ctx, 0, 0, { shadow: { ...SOFT, dx: 5, dy: 6, blur: 5, alpha: 0.18 } });
  fly([[74, 150], [50, 214], [66, 280], [30, 344], [44, 424], [20, 486]], lilac, { turns: 2.7, phase: 0.2, seed: 2 });
  fly([[88, 120], [78, 190], [92, 262], [68, 330], [84, 392], [66, 452]], peach, { turns: 2.2, phase: 0.5, seed: 5 });
  fly([[70, 150], [24, 226], [28, 300], [8, 366], [22, 440], [12, 500]], butter, { turns: 2, phase: 0.1, seed: 8, width: 11 });
  fly([[322, 216], [346, 236], [326, 262], [358, 322], [344, 386], [374, 446]], lilac, { turns: 2.3, phase: 0.4, seed: 9 });
  fly([[326, 214], [306, 250], [318, 300], [300, 352], [312, 408]], butter, { turns: 1.8, phase: 0.15, seed: 4, width: 11 });
}

function arch(ctx) {
  const metal = gold.k18({ shine: 0.3, lift: 0.1 });
  for (const inset of [0, 8]) {
    contactShadow(ctx, W / 2 - 134 + inset, FOOT, 16, 5, { alpha: 0.4, color: '#5b6a48' });
    contactShadow(ctx, W / 2 + 134 - inset, FOOT, 16, 5, { alpha: 0.4, color: '#5b6a48' });
    model().add(tube(hoop(inset), 1.55), { grid: [14, 420], material: metal }).render({ ss: 2, reach: 3, inPlace: true }).draw(ctx, 0, 0, { shadow: SOFT });
  }
}

// ---- flowers ----

const pea = (base, tip, wing) => variants(5, (i) => sweetPea({ size: 15, base, tip, wing, seed: i + 1, turn: 0.35 * (i - 2), tilt: 0.1 * (i - 2) }));
const PEAS = [pea(LAVENDER, '#f0e6fc', '#fbf5ff'), pea(PEACH, '#ffe6d8', '#fff6ee'), pea('#8c74c4', '#dccdf6', '#f3ebff'), pea(BUTTER, '#fff3cf', '#fffbea')];
const cups = [
  ...variants(3, (i) => ranunculus({ size: 22, base: '#e79a78', tip: '#fff0e2', seed: i + 1, turn: 0.35 * (i - 1), tilt: 0.25 + 0.15 * i })),
  ...variants(2, (i) => ranunculus({ size: 21, base: '#dfb866', tip: '#fffae6', seed: i + 5, turn: i ? -0.3 : 0.35, tilt: 0.3 })),
  ...variants(2, (i) => ranunculus({ size: 21, base: '#b49bd6', tip: '#fbf5ff', seed: i + 8, turn: i ? -0.35 : 0.3, tilt: 0.35 })),
];
const stars = variants(3, (i) => fiveflower({ size: 8, seed: i, base: ['#f2b59b', '#cdb6ec', '#f4dc9c'][i], tip: '#fffaf4', heart: '#d9a03f' }));
const fresh = variants(6, (i) => leaf({ size: 27, kind: 'plain', color: ['#8fae82', '#a2bb90', '#7f9f78'][i % 3], seed: i, bend: 0.14 * (i - 2.5), turn: 0.28 * (i - 2.5) }));
const fine = variants(5, (i) => leaf({ size: 20, kind: 'olive', color: '#a9bd9b', seed: i, bend: 0.2 * (i - 2), turn: 0.3 * (i - 2) }));

/** A curling tendril from the origin. */
function tendril(ctx, x, y, rot, size, hand) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i <= 70; i++) {
    const t = i / 70;
    const a = t * TAU * 1.9;
    const r = size * 0.2 * (1 - t) ** 1.1;
    const reach = size * (1 - (1 - t) ** 2.6) * 0.8;
    ctx.lineTo(hand * (Math.sin(a) * r + t * t * size * 0.2), -reach + (Math.cos(a) - 1) * r);
  }
  ctx.strokeStyle = '#8fae82';
  ctx.lineWidth = 0.7;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}
/** A stem of sweet peas: blooms climb both sides of it towards a bud. */
function peaStem(ctx, x, y, rot, length, set, r) {
  const bend = r.range(-0.35, 0.35);
  const points = curve([[x, y], [x + Math.sin(rot) * length * 0.5, y - Math.cos(rot) * length * 0.5], [x + Math.sin(rot + bend) * length, y - Math.cos(rot + bend) * length]], 30);
  ctx.beginPath();
  points.forEach((p) => ctx.lineTo(...p));
  ctx.strokeStyle = '#93ae84';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  const n = 4;
  for (let i = n; i >= 1; i--) {
    const [px, py] = points[Math.round((0.28 + (0.72 * i) / n) * 30)];
    const side = i % 2 ? 1 : -1;
    // Blooms nod, but never turn far from the light.
    const lean = Math.max(-0.75, Math.min(0.75, rot * 0.4 + side * 0.34));
    r.pick(set).draw(ctx, px + side * 3.4, py + 3, { rot: lean, scale: (1.12 - 0.13 * i) * r.range(0.94, 1.06), shadow: SOFT });
  }
}
/** One gathering of leaves, sweet peas and ranunculus. out: the direction it grows, 0 is up. */
function gather(ctx, x, y, out, size, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (let i = 0; i < 5; i++) spray(ctx, i % 2 ? fine : fresh, { rot: out + (i - 2) * 0.62 + r.range(-0.2, 0.2), length: r.range(44, 70), pairs: i % 2 ? 6 : 4, scale: 0.84, bend: r.range(-0.5, 0.5), rand: r, stem: '#93a77e', shadow: SOFT });
  for (const s of [-1, 1]) tendril(ctx, 0, 0, out + s * r.range(0.3, 0.9), r.range(58, 76), s);
  for (let i = 0; i < 4; i++) peaStem(ctx, r.range(-6, 6), r.range(-6, 6), out + (i - 1.5) * 0.66 + r.range(-0.12, 0.12), r.range(40, 56), PEAS[(seed + i) % PEAS.length], r);
  for (const k of [-1, 1]) r.pick(stars).draw(ctx, k * r.range(24, 33), r.range(-18, 22), { shadow: SOFT });
  const a = r.range(0, TAU);
  const around = (i, far) => ({ x: Math.cos(a + i * 2.1) * far, y: Math.sin(a + i * 2.1) * far * 0.9 });
  bouquet(
    ctx,
    [1, 2, 3, 0].map((i) => ({ sprite: cups[(seed * 3 + i * 2) % cups.length], ...around(i, i ? 19 : 0), scale: i ? r.range(0.6, 0.78) : 1.14 })),
    { shadow: { ...SOFT, alpha: 0.34 } },
  );
  ctx.restore();
}

function flowers({ ctx }) {
  arch(ctx);
  const line = hoop(4);
  const on = (t) => {
    const i = Math.round(t * (line.length - 1));
    const [x, y] = line[i];
    const [nx, ny] = line[Math.min(line.length - 1, i + 1)];
    return [x, y, Math.atan2(ny - y, nx - x)];
  };
  // Light growth where the arch stays almost bare.
  const r = rng(12);
  for (const t of [0.14, 0.24, 0.62, 0.68, 0.74, 0.8, 0.87]) {
    const [x, y, a] = on(t);
    for (const s of [1, -1]) spray(ctx, fine, { x, y, rot: a + Math.PI / 2 + s * r.range(0.35, 0.7), length: r.range(38, 56), pairs: 6, scale: 0.8, bend: -s * 0.4, rand: r, stem: '#93a77e', shadow: SOFT });
    tendril(ctx, x, y, a + r.range(0, 1.2), r.range(36, 50), r.chance(0.5) ? 1 : -1);
    r.pick(stars).draw(ctx, x + 3, y, { shadow: SOFT });
  }
  for (const [t, out, size, seed] of [
    [0.2, -1.1, 0.72, 3],
    [0.56, 0.35, 0.74, 5],
    [0.28, -1.0, 0.9, 7],
    [0.48, 0.1, 0.94, 2],
    [0.34, -0.8, 1.08, 4],
    [0.41, -0.35, 1.18, 9],
    [0.78, 1.2, 0.62, 6],
    [0.95, 0.9, 1, 8],
    [0.86, 1.15, 0.84, 1],
    [0.03, -0.7, 0.82, 10],
  ]) {
    const [x, y] = on(t);
    gather(ctx, x, y, out, size, seed);
  }
  // Grass closes over the feet of the arch, and petals have begun to fall.
  for (const x of [W / 2 - 130, W / 2 + 130]) {
    const tuft = sheet();
    for (const [half, height, count] of [[34, 9, 90], [22, 15, 70], [12, 21, 34]])
      meadow(tuft, { y: FOOT + 6, height, count, color: '#a9bb8c', light: '#dbe3ae', flowers: ['#cdb4ee', '#f8c0a4', '#fbe3a0'], x0: x - half, x1: x + half, seed: half });
    fadeOut(tuft, FOOT - 4, FOOT + 7);
    paste(ctx, tuft);
  }
  const petals = variants(6, (i) => loosePetal({ size: 11, seed: i + 1, material: petalSkin([LAVENDER, PEACH, BUTTER][i % 3], ['#f2e9fd', '#ffe9dd', '#fff6d9'][i % 3]) }));
  for (let i = 0; i < 30; i++) {
    const near = r();
    r.pick(petals).draw(ctx, r.range(14, W - 14), 430 + near * 120, { rot: r.range(-0.9, 0.9), sx: 0.55 + near * 0.6, sy: (0.55 + near * 0.6) * 0.62, shadow: { dx: 1, dy: 1.6, blur: 1.2, alpha: 0.3, color: '#5b6a48' } });
  }
  bloom(ctx, { threshold: 0.86, radius: 6, amount: 0.16 });
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'ribbons', draw: ribbons, shadowOn: 'back' },
  { name: 'flowers', draw: flowers, shadowOn: ['back', 'ribbons'] },
];
