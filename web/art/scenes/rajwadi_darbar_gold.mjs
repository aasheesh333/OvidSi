// The lid of a royal jewel case: hammered gold, leaves and flowers in green and red enamel, rubies, emeralds and pearls around an ivory heart.

import {
  W,
  along,
  ball,
  border,
  glow,
  gold,
  mirrored,
  model,
  palmette,
  paper,
  damask,
  paste,
  pearl,
  rectPath,
  relief,
  rng,
  solid,
  variants,
  vines,
  vignette,
} from '../kit/index.js';
import { cartouche, jewel, sparkle } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'marcellus', upper: true, ink: '#5f0f24', scale: 1.16, nameBox: { x: 50, y: 40.5, w: 44 }, card: 'ivory' };

const RUBY = '#b50d33';
const EMERALD = '#0c8a5c';
const DIAMOND = '#e6ded2';
const shape = { x: W / 2, y: 227, w: 204, h: 270, lobes: 8 };
const heart = cartouche(shape);
const SOFT = { dx: 1.6, dy: 2.2, blur: 1.6, alpha: 0.5, color: '#3a1404' };
let places = [];

function ivory({ ctx }) {
  paste(ctx, damask(paper({ color: '#fbf2df', tooth: 0.5 }), (g, c) => palmette(g, { size: c * 0.5, y: c * 0.2 }), { cell: 34, alpha: 0.1, color: '#c99a4a' }));
  glow(ctx, W / 2, 226, 130, '#fffaf0', 0.9);
  // A fine gold line follows the edge of the heart.
  const line = relief({ x: 80, y: 78, w: 230, h: 300 });
  for (const [inset, width] of [
    [17, 1.3],
    [21, 0.6],
  ]) {
    const inner = cartouche({ ...shape, w: shape.w - inset * 2, h: shape.h - inset * 2 });
    line.raise(
      (g) => {
        g.lineWidth = width;
        g.stroke(new Path2D(inner));
      },
      { height: 0.8, bevel: width / 2 },
    );
  }
  line.render(gold.k22()).draw(ctx, 0, 0, { shadow: { dx: 0.5, dy: 0.8, blur: 0.6, alpha: 0.3, color: '#6b3d10' } });
  vignette(ctx, { color: '#a8743a', alpha: 0.5, clear: 0.12, y: 227 });
}

/** Shallow overlapping dents, as left by a round hammer. */
function hammer(seed) {
  const rand = rng(seed);
  const cell = 10;
  const columns = 64;
  const dents = Array.from({ length: columns * 90 }, () => [rand.range(0.1, 0.9), rand.range(0.1, 0.9), rand.range(0.7, 1.1)]);
  return (x, y) => {
    const i = Math.floor(x / cell);
    const j = Math.floor(y / cell);
    let low = 0;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const [dx, dy, r] = dents[((j + b + 2) * columns + i + a + 2) % dents.length] ?? [0.5, 0.5, 1];
        const d = Math.hypot(x / cell - i - a - dx, y / cell - j - b - dy) / r;
        if (d < 1) low -= (1 - d * d) ** 1.25;
      }
    return low * 0.5;
  };
}

function lid({ ctx }) {
  const plate = gold.k22({ lift: -0.03 });
  const bright = gold.k22({ lift: 0.03 });
  const green = solid('#0b6b4b', { shade: '#04301f', light: '#4fc596', shine: 0.5, gloss: 50 });
  const red = solid('#a80f30', { shade: '#4a0414', light: '#f2697a', shine: 0.5, gloss: 50 });
  const white = solid('#fdf3e2', { shade: '#b08a64', shine: 0.5, gloss: 50 });
  const inks = [plate, bright, green, red, white];
  const box = { x: 0, y: 0, w: W, h: 560 };
  const panel = rectPath(38, 38, W - 76, 380);

  const lidPlate = relief(box).raise(`${rectPath(-6, -6, W + 12, 572)}${heart}`, { height: 4, bevel: 1, edge: 'soft' });
  const dent = hammer(4);
  lidPlate.ripple((x, y) => (x > 9 && x < W - 9 && y > 9 && y < 447 ? 0 : dent(x, y)));
  // The enamelled panel lies lower than the hammered rim and is quite smooth.
  lidPlate.raise(`${panel}${heart}`, { height: -2, bevel: 1, edge: 'soft', inside: true });
  const field = `M42 42H195V${shape.y - 166}C150 92 84 84 76 146V310C84 372 150 364 195 ${shape.y + 166}V414H42Z`;
  const scroll = { box: { x: 40, y: 40, w: 156, h: 376 }, start: [60, 60], radius: [4, 17], stem: 1.5, seed: 8, gap: 1.3, flowers: 0.75, petals: 7, groove: 0.35 };
  const both = (draw) => (g) => mirrored(g, draw);
  lidPlate
    .engrave(both((g) => vines(g, field, { ...scroll, only: 'stems' })), { depth: 0.7, bevel: 0.5, material: 2 })
    .raise(both((g) => vines(g, field, { ...scroll, only: 'flowers' })), { height: 1.3, bevel: 1.4, material: 3, inside: true });
  const outline = (x, width, height, material, bevel = width / 2) =>
    lidPlate.raise(
      (g) => {
        g.lineJoin = 'miter';
        g.lineWidth = width;
        g.strokeRect(x, x, W - 2 * x, 456 - 2 * x);
      },
      { height, bevel, material, inside: true },
    );
  outline(23, 24, 2.4, 1, 1);
  outline(23, 15, -1.4, 2, 0.8);
  outline(12.5, 2.4, 2.2, 1);
  outline(33.5, 2.4, 2.2, 1);
  // The moulding around the heart lies over everything else, with a red enamel channel for its stones.
  lidPlate.mould(
    heart,
    [
      { w: 1.6, h: 3, shape: 'bead' },
      { w: 3.4, h: 6.6, shape: 'cove' },
      { w: 1.6, h: 8.4, shape: 'bead' },
      { w: 9, h: 5.2, shape: 'flat', material: 3 },
      { w: 1.6, h: 8.4, shape: 'bead' },
      { w: 3, h: 3, shape: 'ogee' },
    ],
    { material: 1 },
  );
  lidPlate
    .raise((g) => border(g, { x: -2, y: 466, w: W + 4, h: 12, kind: 'petals' }), { height: 2, bevel: 2, material: 1, inside: true })
    .raise(rectPath(-4, 460, W + 8, 3), { height: 2, bevel: 1.5, material: 1, inside: true });
  lidPlate.cut(heart);
  lidPlate.render(inks, { reach: 11 }).draw(ctx, 0, 0, { shadow: { dx: 7, dy: 10, blur: 9, alpha: 0.55, color: '#5c2c0c' } });
  // Gold is warm where the light falls and deep red-brown away from it.
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const fall = ctx.createLinearGradient(0, 0, W, 520);
  fall.addColorStop(0, 'rgba(255,236,180,.26)');
  fall.addColorStop(0.45, 'rgba(255,220,150,0)');
  fall.addColorStop(1, 'rgba(70,16,6,.42)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, W, 560);
  ctx.clip(new Path2D(`${rectPath(0, 0, W, 560)}${heart}`), 'evenodd');
  ctx.globalCompositeOperation = 'soft-light';
  const sheen = ctx.createLinearGradient(0, 30, W, 330);
  [0, 0.75, 0.1, 0.05, 0.6, 0.05, 0, 0.5, 0].forEach((a, i, all) => sheen.addColorStop(i / (all.length - 1), `rgba(255,246,208,${a})`));
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, 560);
  ctx.restore();
  jewels(ctx);
}

function jewels(ctx) {
  places = [];
  const put = (stone, x, y, options = {}) => stone.draw(ctx, x, y, { shadow: SOFT, ...options });
  // Around the heart: diamonds and emeralds in turn, with pearls between them.
  const track = cartouche({ ...shape, w: shape.w + 22, h: shape.h + 22 });
  const ring = [];
  along(track, 5.9, (x, y, a, i, n) => i < n && ring.push([x, y]));
  const small = [DIAMOND, EMERALD].map((color) => variants(3, (i) => jewel({ w: 7.6, color, seed: i + 1 })));
  const seed = model().add(ball(1.9), { grid: [18, 14], material: pearl() }).render({ reach: 1.5 });
  ring.forEach(([x, y], i) => {
    if (Math.abs(x - W / 2) < 22 && Math.abs(y - shape.y) > 120) return; // room for the crest and the drop
    if (i % 2) put(seed, x, y);
    else put(small[(i / 2) % 2][i % 3], x, y);
    if (i % 23 === 4) places.push([x - 1.5, y - 1.5]);
  });
  // In the green channel: step-cut rubies and pairs of pearls.
  const bar = variants(3, (i) => jewel({ cut: 'step', w: 15, h: 8.4, color: RUBY, seed: i + 4 }));
  const post = variants(3, (i) => jewel({ cut: 'step', w: 8.4, h: 15, color: RUBY, seed: i + 7 }));
  const bead = model().add(ball(2.5), { grid: [20, 16], material: pearl() }).render({ reach: 2 });
  const rows = (length, middle) => Array.from({ length }, (_, i) => middle + (i - (length - 1) / 2) * 31);
  for (const [i, x] of rows(11, W / 2).entries()) {
    put(bar[i % 3], x, 23);
    if (i < 10) for (const s of [-3.6, 3.6]) put(bead, x + 15.5 + s, 23);
  }
  for (const [i, y] of rows(13, 231).entries())
    for (const x of [23, W - 23]) {
      put(post[i % 3], x, y);
      if (i < 12) for (const s of [-3.6, 3.6]) put(bead, x, y + 15.5 + s);
    }
  const star = jewel({ w: 12, color: DIAMOND, seed: 2 });
  for (const [x, y] of [[23, 23], [W - 23, 23], [23, 433], [W - 23, 433]]) put(star, x, y);
  // Brooches in the four corners of the panel: an emerald in a flower of uncut diamonds.
  const petal = variants(4, (i) => jewel({ cut: 'pear', w: 8.6, h: 12.4, color: DIAMOND, seed: i + 12, rim: 0.13 }));
  const eye = jewel({ w: 13, color: EMERALD, seed: 5 });
  const tip = jewel({ w: 5, color: RUBY, seed: 6 });
  const brooch = (x, y, scale = 1) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      put(tip, x + Math.cos(a + Math.PI / 8) * 17.4 * scale, y + Math.sin(a + Math.PI / 8) * 17.4 * scale, { scale });
      put(petal[i % 4], x + Math.cos(a) * 14.4 * scale, y + Math.sin(a) * 14.4 * scale, { rot: a - Math.PI / 2 + Math.PI, scale });
    }
    put(eye, x, y, { scale });
    places.push([x - 3 * scale, y - 3 * scale]);
  };
  for (const [x, y] of [[62, 64], [W - 62, 64], [62, 392], [W - 62, 392]]) brooch(x, y);
  // The crest above the heart and the drop below it.
  const crest = jewel({ cut: 'pear', w: 19, h: 27, color: EMERALD, seed: 9 });
  const side = jewel({ cut: 'pear', w: 10, h: 15, color: RUBY, seed: 10 });
  for (const s of [-1, 1]) {
    put(side, W / 2 + s * 18, 60, { rot: s * 0.5 });
    put(side, W / 2 + s * 29, 69, { rot: s * 0.95, scale: 0.8 });
    put(side, W / 2 + s * 17, 399, { rot: s * 2.5, scale: 0.86 });
  }
  put(crest, W / 2, 55);
  put(crest, W / 2, 398, { scale: 0.9, rot: Math.PI });
  places.push([W / 2 - 4, 50], [W / 2 - 3, 394]);
}

export const layers = [
  { name: 'back', draw: ivory },
  { name: 'lid', draw: lid, shadowOn: 'back' },
  { name: 'glints', draw: ({ ctx }) => sparkle(ctx, places, { size: [6, 14] }) },
];
