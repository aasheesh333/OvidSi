// Aubergine silk with a woven roundel of peacocks and lotus, pearl strings at the sides, green glass bangles set down on the cloth.

import {
  H,
  TAU,
  W,
  acanthus,
  ball,
  beads,
  catenary,
  curve,
  floret,
  gem,
  gold,
  mandala,
  material,
  mirrored,
  model,
  noise,
  pearl,
  silk,
  smooth,
  tassel,
  vignette,
} from '../kit/index.js';
import { bangle, wovenCloth, wovenPeacock } from '../kit/regional-kit.js';

export const look = { names: ['Ishita', '&', 'Dhruv'], font: 'yeseva', ink: '#ffe9c4', nameBox: { x: 50, y: 52, w: 54 }, card: 'night' };

const ROUNDEL = { x: W / 2, y: 112, r: 92 };
const EDGE = 30;

/** Folds: the cloth hangs in soft pleats at the sides, is pulled smooth behind the names, and gathers again at the foot. */
const folds = (x, y) => {
  const side = smooth(92, 190, Math.abs(x - W / 2));
  const low = smooth(360, 520, y);
  const flow = noise(x * 0.006, y * 0.004, 3) * 60;
  const long = Math.sin((x + flow + y * 0.1) * 0.115) * 5.4 * side;
  const sweep = Math.sin((x * 0.5 + y + flow * 1.6) * 0.06) * 6 * low;
  const calm = Math.sin((x * 0.55 + y * 0.36 + flow) * 0.03) * 2.2;
  return long + sweep + calm * 0.6;
};

const inRoundel = (g, { x, y, r }, draw) => {
  g.save();
  g.translate(x, y);
  g.scale(r / 100, r / 100);
  draw(g);
  g.restore();
};
const SIDE = [
  { x: 2, y: 250, r: 46 },
  { x: W - 2, y: 250, r: 46 },
  { x: 2, y: 470, r: 46 },
  { x: W - 2, y: 470, r: 46 },
];
const lotusFan = (g, n, length, width, y0 = 66) => {
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * 1.25;
    g.save();
    g.translate(0, y0);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-width, -length * 0.5, 0, -length);
    g.quadraticCurveTo(width, -length * 0.5, 0, 0);
    g.fill();
    g.restore();
  }
};
const ring = (g, r, width) => {
  g.lineWidth = width;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.stroke();
};
const dotsOn = (g, r, n, size) => {
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, size, 0, TAU);
    g.fill();
  }
};

const LOTUS_RINGS = [
  { kind: 'dot', n: 1, r0: -0.1, r1: 0.1 },
  { kind: 'petal', n: 8, r0: 0.14, r1: 0.42 },
  { kind: 'lotus', n: 16, r0: 0.44, r1: 0.72 },
  { kind: 'dot', n: 24, r0: 0.76, r1: 0.82 },
  { kind: 'ring', r0: 0.87, r1: 0.91 },
  { kind: 'lotus', n: 28, r0: 0.92, r1: 1.1 },
];

function goldThread(g) {
  inRoundel(g, ROUNDEL, () => {
    ring(g, 98, 3);
    ring(g, 88, 1.8);
    dotsOn(g, 93, 64, 2.1);
    for (let i = 0; i < 40; i++) {
      g.save();
      g.rotate((i / 40) * TAU);
      g.beginPath();
      g.moveTo(-6.4, -101);
      g.quadraticCurveTo(-5, -109, 0, -116);
      g.quadraticCurveTo(5, -109, 6.4, -101);
      g.fill();
      g.restore();
    }
    mirrored(g, (q) => wovenPeacock(q, 'gold'), 0);
    lotusFan(g, 9, 27, 10, 74);
    g.fillRect(-27, 73, 54, 2.4);
    // A flower on a stalk between the two beaks.
    g.fillRect(-0.9, -26, 1.8, 76);
    for (const side of [-1, 1]) acanthus(g, { y: 40, rot: -Math.PI / 2 + side * 0.9, size: 15, flip: side, lobes: 0 });
    floret(g, { y: -30, r: 8, petals: 8 });
  });
  for (const place of SIDE) inRoundel(g, place, () => mandala(g, { r: 100, rings: LOTUS_RINGS }));
  // Small gold coins sprinkled over the ground, none near the names.
  for (let row = 0, y = 16; y < H; row++, y += 22)
    for (let x = EDGE + 8 + (row % 2) * 13; x < W - EDGE; x += 26) {
      const free = Math.hypot(x - ROUNDEL.x, y - ROUNDEL.y) > ROUNDEL.r * 1.28 && SIDE.every((c) => Math.hypot(x - c.x, y - c.y) > c.r * 1.25);
      if (free && !(Math.abs(x - W / 2) < 124 && y > 196 && y < 392)) floret(g, { x, y, r: 2.5, petals: 4, gap: 0.3 });
    }
}
const peacocks = (part, more) => (g) =>
  inRoundel(g, ROUNDEL, () => {
    mirrored(g, (q) => wovenPeacock(q, part), 0);
    more?.(g);
  });
const roseThread = (g) => {
  peacocks('rose', () => lotusFan(g, 9, 17, 4.6, 73))(g);
  for (const place of SIDE) inRoundel(g, place, () => dotsOn(g, 58, 16, 3));
};

const thread = (color, lift = 0) => silk(color, { metal: 0.3, contrast: 1, lift });

function cloth({ ctx }) {
  const aubergine = material(['#09010d', '#1c0623', '#3a0e3d', '#551a52', '#8a3f78', '#dca0bb'], {
    metal: 0.46,
    contrast: 1.3,
    wrap: 0.18,
    gloss: 14,
    shine: 0.05,
    occlude: 0.9,
    shadow: 0.6,
    sweep: 0.16,
  });
  const zari = gold.k22({ metal: 0.74, shine: 0.18, gloss: 24, grain: 0.03 });
  wovenCloth({
    material: aubergine,
    height: folds,
    threads: [
      { material: zari, draw: goldThread },
      { material: thread('#0b7f7a', 0.05), draw: peacocks('teal') },
      { material: zari, draw: peacocks('overlay') },
      { material: thread('#c4215a', 0.04), draw: roseThread },
      { material: thread('#f6e7c2', 0.1), draw: peacocks('ivory') },
    ],
  }).draw(ctx, 0, 0);
  vignette(ctx, { color: '#0d0212', alpha: 0.6, clear: 0.42 });
}

function pearls({ ctx }) {
  const bead = { dx: 1.4, dy: 2.4, blur: 1.6, alpha: 0.55, color: '#0b0110' };
  const white = pearl();
  const tail = tassel({ h: 34, r: 4.4, material: gold.k22(), cord: 2 });
  const knot = model().add(ball(5.6), { grid: [40, 30], material: gold.k22() }).render({ reach: 4 });
  // Strings gathered by a gold bead, then falling free to their tassels.
  mirrored(ctx, (g) => {
    for (const [i, x] of [6, 17, 28, 39, 50].entries()) {
      const lean = (i - 2) / 2;
      const upper = curve([
        [x, -16],
        [x - lean * 2, 70],
        [30 + lean * 9, 150],
        [30 + lean * 2, 204],
      ]);
      const lower = curve([
        [30 + lean * 2, 210],
        [30 + lean * 8, 240],
        [30 + lean * 11, 288 - Math.abs(lean) * 26],
      ]);
      beads(g, upper, { r: 1.9, material: white, every: 9 + ((i * 3) % 5), shadow: bead });
      beads(g, lower, { r: 1.9, material: white, every: 7 + (i % 3), shadow: bead });
      tail.draw(g, ...lower.at(-1), { shadow: bead, scale: 0.86 });
    }
    knot.draw(g, 30, 207, { shadow: bead });
  });
  for (const sag of [12, 20]) beads(ctx, catenary([34, -8], [W - 34, -8], sag + 4), { r: 1.9, material: white, every: 9, shadow: bead });
}

function bangles({ ctx }) {
  const shadow = { dx: 3, dy: 5, blur: 4, alpha: 0.6, color: '#0b0110' };
  const glass = [gem('#0b8f4c'), gem('#0c7a45'), gem('#18a65c')].map((m) => ({ ...m, rim: 0.8 }));
  const stud = gold.k22();
  const set = (g, items) => {
    for (const [x, y, size, rx, rz, kind] of items) {
      const metal = kind === 'gold';
      bangle({
        size,
        rx,
        rz,
        thick: metal ? 3 : 2.3,
        wide: metal ? 4 : 2.8,
        material: metal ? gold.k22() : glass[kind % 3],
        studs: metal || kind === 1 ? 0 : 26,
        stud,
        twist: metal ? 1 : 0,
      }).draw(g, x, y, { shadow });
    }
  };
  // Spread over the cloth like a fan of rings, each resting on the one before.
  set(ctx, [
    [30, 400, 45, 0.34, 0, 'gold'],
    [43, 406, 45, 0.4, 0.3, 0],
    [55, 413, 45, 0.44, 0.2, 1],
    [66, 421, 45, 0.48, 0.4, 2],
    [76, 430, 45, 0.5, 0.3, 0],
    [85, 441, 45, 0.52, 0.2, 'gold'],
    [366, 410, 44, 0.36, 0, 'gold'],
    [353, 416, 44, 0.4, -0.3, 2],
    [341, 423, 44, 0.44, -0.2, 0],
    [330, 431, 44, 0.48, -0.4, 1],
    [320, 441, 44, 0.5, -0.3, 'gold'],
  ]);
}

export const layers = [
  { name: 'back', draw: cloth },
  { name: 'bangles', draw: bangles, shadowOn: 'back' },
  { name: 'pearls', draw: pearls, shadowOn: 'back' },
];
