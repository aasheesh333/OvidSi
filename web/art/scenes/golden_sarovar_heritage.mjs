// Sunrise over still water: a gilded marble pavilion and its mirror image, a marble walkway, saffron and navy silk, white flowers.

import {
  archPath,
  border,
  bouquet,
  curtain,
  dome,
  fbm,
  finial,
  garland,
  garlandFlowers,
  glint,
  glow,
  gold,
  H,
  haze,
  jasmine,
  leaf,
  lightPath,
  mirrored,
  mix,
  paste,
  peony,
  pillar,
  pixels,
  plumb,
  rectPath,
  relief,
  rgb,
  rng,
  rose,
  sheet,
  silk,
  sky,
  smooth,
  spray,
  Sprite,
  swag,
  treeline,
  variants,
  W,
  water,
} from '../kit/index.js';
import { ivoryStone } from '../kit/nikah-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cormorant', ink: '#1d2c55', nameBox: { x: 50, y: 27, w: 50 } };

const SHORE = 378;
const SUN = { x: 92, y: 340 };

/** A long pale arcade on the far bank. */
function arcade(ctx, { x, w, y, h, color, step }) {
  ctx.save();
  const face = ctx.createLinearGradient(0, y - h, 0, y);
  face.addColorStop(0, mix(color, '#fffdf4', 0.55));
  face.addColorStop(1, color);
  ctx.fillStyle = face;
  ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = mix(color, '#fffdf4', 0.8);
  ctx.fillRect(x - 1, y - h - 1.4, w + 2, 1.6);
  for (let i = 0; i < Math.floor(w / step); i++) {
    const inside = ctx.createLinearGradient(0, y - h * 0.8, 0, y);
    inside.addColorStop(0, mix(color, '#8a6a84', 0.5));
    inside.addColorStop(1, mix(color, '#c79a80', 0.3));
    ctx.fillStyle = inside;
    ctx.fill(new Path2D(archPath({ kind: 'pointed', x: x + (i + 0.5) * step, top: y - h * 0.76, bottom: y - 1.6, w: step * 0.7, rise: h * 0.34 })));
  }
  ctx.restore();
}

/** The pavilion, standing on y = 0 around x = 0: marble below, gilded above, a lotus dome between four small ones. */
function pavilion(ctx, x, y) {
  const marble = ivoryStone({ shine: 0.2 });
  const gild = gold.k22({ shine: 0.34, lift: 0.04 });
  const dusk = { dx: 1.5, dy: 2, blur: 1.5, alpha: 0.4, color: '#5a2f16' };
  ctx.save();
  ctx.translate(x, y);
  const openings = (n, w, top, bottom, width, at = 0) =>
    Array.from({ length: n }, (_, i) =>
      archPath({ kind: 'multifoil', foils: 7, x: at + (i - (n - 1) / 2) * (w / n), top, bottom, w: width, rise: width * 0.62 }),
    ).join('');
  const lower = openings(5, 138, -43, -11, 18);
  const upper = openings(9, 112, -74, -58, 7.6);

  // Warm rooms behind the openings, each with a second arch further in.
  const room = (top, bottom, half) => {
    const light = ctx.createLinearGradient(0, top, 0, bottom);
    light.addColorStop(0, '#8d4512');
    light.addColorStop(0.45, '#e79a3c');
    light.addColorStop(1, '#ffe0a0');
    ctx.fillStyle = light;
    ctx.fillRect(-half, top, half * 2, bottom - top);
  };
  room(-76, -57, 54);
  room(-46, -9, 68);
  ctx.fillStyle = 'rgba(120,58,16,.5)';
  ctx.fill(new Path2D(`${rectPath(-68, -46, 136, 37)}${openings(5, 138, -37, -11, 10.5)}`), 'evenodd');

  const centre = dome({ r: 25, onion: 0.75, ribs: 26, material: gild, petals: 22 });
  const small = dome({ r: 8.6, onion: 0.8, ribs: 16, material: gild, petals: 12 });
  const spike = finial({ h: 20, material: gild });
  const tiny = finial({ h: 9, material: gild });
  const kiosk = (kx, ky, s) => {
    ctx.fillStyle = '#7a3c12';
    ctx.fillRect(kx - 6 * s, ky - 12 * s, 12 * s, 12 * s);
    relief({ x: kx - 12, y: ky - 20, w: 24, h: 22, ss: 3 })
      .raise(rectPath(kx - 8 * s, ky - 13 * s, 16 * s, 13 * s), { height: 1, bevel: 0.6 })
      .cut(openings(1, 1, ky - 11 * s, ky, 7.4 * s, kx))
      .raise(rectPath(kx - 10.5 * s, ky - 14.6 * s, 21 * s, 2.2 * s), { height: 2, bevel: 0.8 })
      .render([gild], { reach: 3 })
      .draw(ctx, 0, 0, { shadow: dusk });
    small.draw(ctx, kx, ky - 14.4 * s, { scale: s, shadow: dusk });
    tiny.draw(ctx, kx, ky - 26.4 * s, { scale: s });
  };
  for (const s of [-1, 1]) kiosk(s * 30, -86, 0.86);

  // The drum and the great dome.
  relief({ x: -30, y: -102, w: 60, h: 20, ss: 3 })
    .raise(rectPath(-24, -98, 48, 14), { height: 1.4, bevel: 0.8 })
    .raise((g) => border(g, { x: -24, y: -94, w: 48, h: 7, kind: 'petals' }), { height: 0.9, bevel: 1, inside: true })
    .raise(rectPath(-27, -99.4, 54, 2.6), { height: 2, bevel: 1 })
    .render([gild], { reach: 3 })
    .draw(ctx, 0, 0, { shadow: dusk });
  centre.draw(ctx, 0, -99, { shadow: dusk });
  spike.draw(ctx, 0, -141);

  const wall = relief({ x: -110, y: -92, w: 220, h: 94, ss: 3 })
    .raise(`${rectPath(-57, -80, 114, 24)}${upper}`, { height: 1.4, bevel: 0.6, material: 1 })
    .raise((g) => border(g, { x: -60, y: -89, w: 120, h: 5.4, kind: 'beads', step: 5 }), { height: 1.2, bevel: 1.2, material: 1 })
    .raise(rectPath(-62, -84, 124, 4.6), { height: 3, bevel: 1.6, material: 1 })
    .raise((g) => border(g, { x: -57, y: -79.4, w: 114, h: 2.6, kind: 'scallops', step: 3.8 }), { height: 0.8, bevel: 0.7, inside: true })
    .raise(`${rectPath(-72, -52, 144, 44)}${lower}`, { height: 1.6, bevel: 0.7 })
    .raise(rectPath(-79, -57, 158, 4.4), { height: 3.4, bevel: 1.8, material: 1 })
    .raise((g) => border(g, { x: -75, y: -52.6, w: 150, h: 3.4, kind: 'petals' }), { height: 1, bevel: 1, inside: true })
    .raise(rectPath(-92, -8.6, 184, 4.6), { height: 3, bevel: 1.4 })
    .raise(rectPath(-100, -4.4, 200, 4.6), { height: 4, bevel: 1.4 })
    .raise(rectPath(-92, -7.4, 184, 0.9), { height: 0.6, bevel: 0.4, material: 1, inside: true });
  // Gilded rims on the lower arches.
  wall.raise(
    (g) => {
      g.lineWidth = 1.1;
      g.stroke(new Path2D(lower));
    },
    { height: 0.8, bevel: 0.5, material: 1, inside: true },
  );
  wall.render([marble, gild], { reach: 5 }).draw(ctx, 0, 0, { shadow: dusk });
  // The outer bays turn away from us: the left one towards the sun, the right one out of it.
  ctx.save();
  for (const [from, to, top, tone, blend] of [
    [-72, -42, -52, 'rgba(255,240,204,.3)', 'screen'],
    [42, 72, -52, 'rgb(214,172,148)', 'multiply'],
    [-57, -38, -80, 'rgba(255,238,180,.24)', 'screen'],
    [38, 57, -80, 'rgb(196,142,110)', 'multiply'],
  ]) {
    ctx.globalCompositeOperation = blend;
    ctx.fillStyle = tone;
    ctx.fillRect(from, top, to - from, top === -52 ? 43 : 23);
  }
  ctx.restore();
  const shaft = pillar({ style: 'slim', h: 43.4, r: 1.7, material: gild, ss: 4 });
  for (const px of [-71, -42, 42, 71]) shaft.draw(ctx, px, -8.6, { shadow: dusk });
  for (const s of [-1, 1]) {
    kiosk(s * 50, -86, 1);
    kiosk(s * 82, -8, 0.92);
  }
  glint(ctx, -9, -124, 10, { alpha: 0.9 });
  ctx.restore();
}

function sarovar({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#a9c6dc', '#cfdcdf', '#f3e6d4', '#ffdcae', '#ffc98a'],
      clouds: 0.34,
      cloudLight: '#fffaf0',
      cloudShade: '#e9b9a4',
      horizon: SHORE,
      sun: { x: SUN.x, y: SUN.y, r: 190, color: '#ffd28a', power: 0.75 },
      seed: 5,
    }),
  );
  glow(ctx, SUN.x, SUN.y, 90, '#fff3cf', 0.95);
  glow(ctx, SUN.x, SUN.y, 24, '#ffffff', 0.9);
  const trees = sheet();
  treeline(trees, { y: SHORE - 10, height: 25, color: '#bd9d86', light: '#ffe6ba', seed: 4, density: 1.6 });
  paste(ctx, trees, { blur: 1.3, alpha: 0.9 });
  haze(ctx, { y: SHORE - 62, h: 62, color: '#ffe0b2', alpha: 0.82, peak: 0.85 });
  arcade(ctx, { x: -8, w: 410, y: SHORE, h: 16, color: '#f0d9bf', step: 11.5 });
  haze(ctx, { y: SHORE - 20, h: 22, color: '#ffe9c8', alpha: 0.4, peak: 0.95 });
  glow(ctx, W / 2, SHORE - 60, 130, '#ffe7ae', 0.5);
  pavilion(ctx, W / 2, SHORE);
  water(ctx, { y: SHORE, color: '#e9bf94', deep: '#5d7f9c', alpha: 0.12, ripple: 0.6, glints: 90, shine: '#fff2d2', seed: 8 });
  lightPath(ctx, { x: SUN.x, y: SHORE + 2, h: 90, w: 24, color: '#fff0c4', alpha: 0.75 });
  // The ripples pull the mirror image in from the sides; stretch the water back over the edges.
  const k = ctx.canvas.width / W;
  const lake = document.createElement('canvas');
  lake.width = ctx.canvas.width;
  lake.height = (H - SHORE) * k;
  lake.getContext('2d').drawImage(ctx.canvas, 0, -SHORE * k);
  ctx.drawImage(lake, -7, SHORE, W + 14, H - SHORE);
  walkway(ctx);
}

/** The near bank: marble slabs in perspective with an inlaid band of navy and saffron. */
function walkway(ctx) {
  const edge = 502;
  const eye = SHORE - 8;
  const slab = rgb('#f6ead6');
  const joint = rgb('#c9ab8c');
  const navy = rgb('#2b3d70');
  const saffron = rgb('#e0912e');
  const at = (x, y) => {
    const far = 1000 / (y - eye);
    const across = (x - W / 2) * far * 0.1;
    const deep = far - 1000 / (edge - eye);
    const d = -deep;
    const row = Math.floor((d - 2) / 0.9);
    let c = slab;
    if (d > 0.5 && d < 1.6) {
      const q = Math.abs(((((across / 16) % 1) + 1) % 1) - 0.5) * 2;
      const r = Math.abs(d - 1.05) / 0.55;
      c = q + r < 0.86 ? saffron : q + r < 1.02 ? slab : navy;
    } else if (Math.abs(d - 0.34) < 0.05 || Math.abs(d - 1.76) < 0.05) c = saffron;
    else if (d > 2) {
      const side = (((across / 60 + (row % 2) * 0.5) % 1) + 1) % 1;
      if ((d - 2) % 0.9 < 0.03 || side < 0.008) c = joint;
    }
    const veins = fbm(across * 0.06, d * 1.4, { seed: 3 }) * 9;
    return c.map((v) => v + veins - 16 * smooth(edge + 20, H, y) + 10 * smooth(W * 0.7, 0, x));
  };
  const floor = pixels(W, H - edge, (x, y) => {
    const sum = [0, 0, 0];
    for (const [dx, dy] of [
      [-0.15, -0.15],
      [0.15, -0.05],
      [-0.05, 0.15],
      [0.15, 0.2],
    ])
      at(x + dx, y + dy + edge).forEach((v, i) => (sum[i] += v / 4));
    return sum;
  });
  paste(ctx, floor, { y: edge });
  relief({ y: edge - 10, h: 16 })
    .raise(rectPath(-4, edge - 6, W + 8, 7), { height: 3, bevel: 2 })
    .render([ivoryStone()])
    .draw(ctx, 0, 0, { shadow: { dx: 0, dy: -3, blur: 3, alpha: 0.35, color: '#4a3a50' } });
}

/** Silk drawn across the top, ribbons falling at the sides, white flowers where they are tied. */
function front({ ctx }) {
  const saffron = silk('#e98a1c');
  const navy = silk('#23336b');
  const gild = gold.k22();
  const shade = { dx: 4, dy: 7, blur: 7, alpha: 0.38, color: '#3a2430' };
  // Two ribbons on each side, cut to swallow tails.
  const ribbon = (x, w, h, material, inner, seed) => {
    const cloth = sheet();
    curtain(cloth, { x, y: -8, w, h, folds: 2, depth: 4.5, material, inner, trim: { material: gild, size: 0.24 }, seed, shadow: null });
    cloth.globalCompositeOperation = 'destination-out';
    cloth.beginPath();
    cloth.moveTo(x - 4, h - 14);
    cloth.lineTo(x + w * 0.5, h - 30);
    cloth.lineTo(x + w + 4, h - 14);
    cloth.lineTo(x + w + 4, h + 4);
    cloth.lineTo(x - 4, h + 4);
    cloth.fill();
    new Sprite(cloth.canvas, 0, 0, 2).draw(ctx, 0, 0, { shadow: shade });
  };
  ribbon(14, 21, 250, navy, 1, 3);
  ribbon(-7, 25, 306, saffron, 1, 4);
  ribbon(W - 35, 21, 236, navy, -1, 6);
  ribbon(W - 18, 25, 292, saffron, -1, 8);
  for (const [x, seed] of [
    [-16, 2],
    [W / 2 - 4, 5],
  ]) {
    swag(ctx, { x, y: -16, w: 215, drop: 74, folds: 4, depth: 7, material: navy, trim: { material: gild, size: 0.13 }, seed, shadow: shade });
    swag(ctx, {
      x,
      y: -18,
      w: 215,
      drop: 50,
      folds: 4,
      depth: 7,
      material: saffron,
      trim: { material: gild, size: 0.16 },
      seed: seed + 1,
      shadow: shade,
    });
  }
  flowers(ctx);
}

function flowers(ctx) {
  const shadow = { dx: 2, dy: 3.4, blur: 3, alpha: 0.4, color: '#3a2430' };
  const white = variants(4, (i) =>
    peony({ size: 29 - i * 3, base: '#cdb48e', tip: '#fffdf6', seed: i + 3, tilt: 0.3 + i * 0.08, turn: 0.3 * (i - 1.5) }),
  );
  const cream = variants(3, (i) =>
    rose({ size: 20 - i * 2, base: '#d3b27c', tip: '#fffaf0', seed: i + 5, roll: i, tilt: 0.35, turn: 0.35 * (i - 1) }),
  );
  const star = variants(4, (i) => jasmine({ size: 11, petals: i % 2 ? 6 : 5, seed: i + 1, roll: i * 0.7, turn: 0.3 * (i - 1.5) }));
  const gilded = variants(2, (i) => rose({ size: 13, base: '#c35c08', tip: '#ffc04f', seed: i + 9, roll: i, tilt: 0.45, turn: i ? 0.3 : -0.3 }));
  const green = variants(6, (i) =>
    leaf({
      size: 32,
      kind: i % 2 ? 'rose' : 'mango',
      color: ['#55774f', '#3f6349', '#6c8a58'][i % 3],
      seed: i,
      bend: 0.2 * (i - 2.5) * 0.6,
      turn: 0.25 * (i - 2.5),
    }),
  );
  const string = garlandFlowers({ size: 4.4, seed: 3 });
  const mogra = { pattern: 'w', step: 4.2, rows: 2, shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.3, color: '#3a2430' } };
  mirrored(ctx, (g, side) => {
    const r = rng(side > 0 ? 5 : 9);
    for (const a of [
      [30, 20, 2.3, 74],
      [14, 30, 3, 88],
      [52, 12, 1.75, 62],
    ])
      spray(g, green, { x: a[0], y: a[1], rot: a[2], length: a[3], bend: 0.3, pairs: 4, scale: 0.8, rand: r, shadow });
    garland(g, plumb(40, 30, side > 0 ? 96 : 84, 1), string, mogra);
    bouquet(
      g,
      [
        { sprite: star[0], x: 66, y: 14 },
        { sprite: star[1], x: 10, y: 72 },
        { sprite: cream[0], x: 48, y: 22 },
        { sprite: cream[1], x: 12, y: 50 },
        { sprite: gilded[side > 0 ? 0 : 1], x: 36, y: 46 },
        { sprite: white[side > 0 ? 0 : 1], x: 20, y: 20 },
        { sprite: star[2], x: 52, y: 42 },
      ],
      { shadow },
    );
    // Bushes of white flowers at the water's edge.
    for (const a of [
      [20, 486, 0.1, 124],
      [44, 490, 0.5, 104],
      [2, 486, -0.2, 110],
      [66, 494, 0.95, 78],
    ])
      spray(g, green, { x: a[0], y: a[1], rot: a[2], length: a[3], bend: 0.3, pairs: 5, scale: 0.95, rand: r, shadow });
    bouquet(
      g,
      [
        { sprite: star[3], x: 8, y: 386 },
        { sprite: star[1], x: 48, y: 392 },
        { sprite: cream[1], x: 30, y: 400 },
        { sprite: gilded[side > 0 ? 1 : 0], x: 56, y: 418 },
        { sprite: white[side > 0 ? 2 : 3], x: 8, y: 420 },
        { sprite: cream[2], x: 78, y: 440 },
        { sprite: white[side > 0 ? 1 : 0], x: 38, y: 440 },
        { sprite: star[0], x: 66, y: 462 },
        { sprite: cream[0], x: 8, y: 462 },
        { sprite: white[3], x: 48, y: 484, scale: 0.9 },
        { sprite: star[2], x: 90, y: 484 },
        { sprite: white[2], x: 10, y: 502 },
      ],
      { shadow },
    );
  });
  bouquet(
    ctx,
    [
      { sprite: green[0], x: W / 2 - 6, y: 8, rot: -2 },
      { sprite: green[1], x: W / 2 + 6, y: 8, rot: 2 },
      { sprite: green[2], x: W / 2, y: 10, rot: 3.1, scale: 0.9 },
      { sprite: star[1], x: W / 2 - 19, y: 12 },
      { sprite: star[2], x: W / 2 + 19, y: 12 },
      { sprite: gilded[0], x: W / 2, y: 25, scale: 0.8 },
      { sprite: cream[0], x: W / 2, y: 7 },
    ],
    { shadow },
  );
}

export const layers = [
  { name: 'sarovar', draw: sarovar },
  { name: 'front', draw: front, shadowOn: 'sarovar' },
];
