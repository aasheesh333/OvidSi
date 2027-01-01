// A white marble pavilion at sunrise: inlaid vines, a gilded scalloped arch, a domed garden palace in the mist, roses at the edges.

import {
  W,
  archPath,
  border,
  bouquet,
  catenary,
  dapple,
  fiveflower,
  garland,
  garlandFlowers,
  glow,
  godRays,
  gold,
  haze,
  jali,
  jasmine,
  leaf,
  lightPath,
  mandala,
  marbleStone,
  mirrored,
  moulding,
  paste,
  peony,
  pillar,
  plumb,
  rectPath,
  relief,
  rng,
  rose,
  sky,
  skyline,
  solid,
  spray,
  treeline,
  variants,
  vignette,
  vines,
  water,
  fbm,
} from '../kit/index.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cormorant', ink: '#6a2a2c', nameBox: { x: 50, y: 46, w: 46 } };

const arch = { kind: 'multifoil', x: W / 2, top: 124, bottom: 600, w: 206, rise: 112, foils: 11 };
const opening = archPath(arch);
const innerArch = { ...arch, top: 139, w: 184, rise: 104 };
const windows = [rectPath(9, 196, 43, 236, 0), rectPath(W - 52, 196, 43, 236, 0)];

function back({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#f6d3c4', '#fbe3d2', '#fdf0de', '#fff4df', '#fbdcb4'],
      clouds: 0.22,
      cloudLight: '#fffaf2',
      cloudShade: '#eec3b8',
      horizon: 392,
      sun: { x: 120, y: 330, r: 190, color: '#ffd59a', power: 0.5 },
    }),
  );
  skyline(ctx, { kind: 'town', x: 60, w: 270, y: 392, h: 34, color: '#e6c3b4', light: '#fbe4d2', dark: '#d2a8a4', windows: null, alpha: 0.55 });
  skyline(ctx, { kind: 'domes', x: 118, w: 154, y: 392, h: 62, color: '#f0d5c6', light: '#fffaf0', dark: '#c79c9a', windows: null });
  haze(ctx, { y: 340, h: 60, color: '#fff0dc', alpha: 0.75, peak: 0.95 });
  treeline(ctx, { y: 396, height: 22, kind: 'cypress', color: '#7d8f78', light: '#d9d8a6', x0: -5, x1: 128 });
  treeline(ctx, { y: 396, height: 22, kind: 'cypress', color: '#7d8f78', light: '#d9d8a6', x0: 268, x1: 400, seed: 5 });
  haze(ctx, { y: 366, h: 40, color: '#ffeeda', alpha: 0.5, peak: 0.8 });
  water(ctx, { y: 396, color: '#eccfbd', deep: '#b98c8a', alpha: 0.3, ripple: 0.7, glints: 70, shine: '#fff6e0' });
  lightPath(ctx, { x: 150, y: 398, h: 90, w: 22, color: '#fff3d0', alpha: 0.5 });
  glow(ctx, W / 2, 250, 170, '#fffaf0', 0.55);
}

function pavilion({ ctx }) {
  const box = { x: 0, y: 0, w: W, h: 560 };
  const jade = solid('#5f8f78', { shine: 0.1 });
  const coral = solid('#c4553f', { shine: 0.12 });
  const lapis = solid('#41608f', { shine: 0.12 });
  const stone = marbleStone();
  const gild = gold.k18({ shine: 0.2 });
  const inlays = [stone, gild, jade, coral, lapis];
  for (const [i, x] of [9, W - 52].entries())
    jali({ x, y: 196, w: 43, h: 236, kind: 'star8', cell: 43, bar: 2.8, depth: 2, border: 2, material: marbleStone({ lift: -0.06 }) }).draw(
      ctx,
      0,
      0,
      { shadow: { dx: 1.5, dy: 2, blur: 1.5, alpha: i ? 0.22 : 0.3, color: '#6b3d3a' } },
    );

  // The far edge of the archway, seen through the near one: this is what makes the wall thick.
  const far = archPath(innerArch);
  const reveal = relief(box).mould(
    far,
    [
      { w: 1.3, h: 1.6, shape: 'bead', material: 1 },
      { w: 1, h: 0.8, shape: 'flat' },
      { w: 5, h: 3, shape: 'ogee' },
      { w: 30, h: 3.4, shape: 'slope' },
    ],
    { material: 0 },
  );
  reveal
    .render([marbleStone({ lift: -0.17 }), gold.k18({ lift: -0.08 })], { reach: 8 })
    .draw(ctx, 0, 0, { shadow: { dx: 2, dy: 3, blur: 5, alpha: 0.28, color: '#8a4f45' } });

  const wall = relief(box).raise(`${rectPath(-4, -4, W + 8, 570)}${opening}${windows.join('')}`, { height: 3, bevel: 1, edge: 'soft' });
  const vein = (x, y) => {
    const k =
      1 -
      Math.abs(
        fbm(x * 0.011 + fbm(x * 0.012, y * 0.01, { seed: 4 }) * 0.7, y * 0.007 + fbm(x * 0.01, y * 0.012, { seed: 8 }) * 0.7, {
          octaves: 5,
          seed: 12,
        }),
      ) *
        9;
    return (
      -0.34 * Math.max(0, k) ** 2 * (0.4 + 0.6 * Math.max(0, fbm(x * 0.008, y * 0.008, { seed: 21 }) + 0.4)) +
      fbm(x * 0.012, y * 0.012, { seed: 3 }) * 0.1
    );
  };
  wall.age(vein);
  // A gilded panel with inlaid vines; the arch moulding is laid over it.
  for (const [inset, width, material] of [
    [0, 1.3, 1],
    [3.4, 0.7, 1],
  ])
    wall.raise(
      (g) => {
        g.beginPath();
        g.rect(70 + inset, 78 + inset, 250 - inset * 2, 520);
        g.lineWidth = width;
        g.stroke();
      },
      { height: 1.2, bevel: width / 2, material, inside: true },
    );
  const spandrel = `M74.5 82.5H194V${arch.top - 26}C150 ${arch.top + 2} 96 ${arch.top + 26} 77 ${arch.top + 74}V300H74.5Z`;
  const scrolls = {
    box: { x: 72, y: 80, w: 124, h: 160 },
    start: [76, 84],
    radius: [3.4, 17],
    stem: 1.25,
    seed: 5,
    gap: 1.2,
    flowers: 0.8,
    petals: 6,
  };
  const both = (draw) => (g) => mirrored(g, draw);
  wall
    .engrave(
      both((g) => vines(g, spandrel, { ...scrolls, only: 'stems' })),
      { depth: 0.25, bevel: 0.3, material: 2 },
    )
    .engrave(
      both((g) => vines(g, spandrel, { ...scrolls, only: 'flowers' })),
      { depth: -0.5, bevel: 1, edge: 'round', material: 3 },
    );
  wall.mould(
    opening,
    [
      { w: 1.6, h: 2.4, shape: 'bead', material: 1 },
      ...moulding('stone', 13, 6),
      { w: 1.4, h: 3.4, shape: 'flat' },
      { w: 1.8, h: 5, shape: 'bead', material: 1 },
      { w: 1.2, h: 3, shape: 'slope' },
    ],
    { material: 0 },
  );
  // Cornice: petals, a gold bead, an inlaid vine.
  wall
    .raise(rectPath(-4, 62, W + 8, 5), { height: 2.4, bevel: 2, inside: true })
    .raise((g) => border(g, { x: -3, y: 50, w: W + 6, h: 11, kind: 'petals' }), { height: 2.2, bevel: 2.6, inside: true })
    .raise((g) => border(g, { x: -2, y: 46, w: W + 4, h: 2.6, kind: 'beads' }), { height: 1.3, bevel: 1.3, material: 1, inside: true });
  wall
    .engrave(
      both((g) =>
        vines(g, rectPath(0, 22.5, 195, 20), {
          box: { x: 0, y: 22, w: 196, h: 21 },
          start: [195, 32],
          radius: [3, 9],
          stem: 1,
          seed: 3,
          flowers: 1,
          petals: 6,
        }),
      ),
      { depth: 0.3, bevel: 0.4, material: 2 },
    )
    .raise(rectPath(-4, 17, W + 8, 3.4), { height: 1.6, bevel: 1.6, material: 1, inside: true });
  // Window frames and side pilasters.
  for (const x of [9, W - 52]) {
    wall
      .raise(
        (g) => {
          g.lineWidth = 4;
          g.strokeRect(x - 2.5, 193.5, 48, 241);
        },
        { height: 1.8, bevel: 1.9, inside: true },
      )
      .raise(
        (g) => {
          g.lineWidth = 0.9;
          g.strokeRect(x - 5.6, 190.4, 54.2, 247.2);
        },
        { height: 0.9, bevel: 0.5, material: 1, inside: true },
      );
  }
  for (const x of [30.5, W - 30.5])
    wall
      .engrave(
        (g) => {
          g.translate(x, 148);
          mandala(g, {
            r: 21,
            rings: [
              { kind: 'petal', n: 8, r0: 0.16, r1: 0.6 },
              { kind: 'leaf', n: 8, r0: 0.56, r1: 1, turn: 0.5 },
            ],
          });
        },
        { depth: 0.3, bevel: 0.4, material: 2 },
      )
      .raise(
        (g) => {
          g.beginPath();
          g.arc(x, 148, 2.6, 0, 7);
          g.fill();
        },
        { height: 1.4, bevel: 2.6, material: 1, inside: true },
      );
  wall.render(inlays, { reach: 11 }).draw(ctx, 0, 0, { shadow: { dx: 5, dy: 7, blur: 6, alpha: 0.42, color: '#6e3c38' } });

  // The jambs: paired marble pillars with gilded rings.
  const shaft = pillar({ style: 'mughal', h: 262, r: 7.4, material: marbleStone({ shine: 0.2 }) });
  for (const x of [84, W - 84]) shaft.draw(ctx, x, 500, { shadow: { dx: 6, dy: 3, blur: 5, alpha: 0.36, color: '#5b3236' } });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const warm = ctx.createLinearGradient(0, 0, W, 560);
  warm.addColorStop(0, 'rgba(255,226,186,.30)');
  warm.addColorStop(0.5, 'rgba(255,240,226,.06)');
  warm.addColorStop(1, 'rgba(120,80,120,.24)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, 560);
  dapple(
    ctx,
    variants(4, (i) => leaf({ size: 26, kind: 'plain', bend: 0.3 * (i - 1.5), seed: i })),
    { alpha: 0.2 },
  );
  godRays(ctx, { x: -30, y: 10, angle: 0.82, spread: 0.6, count: 8, alpha: 0.34, color: '#ffe9c4', blur: 7 });
  vignette(ctx, { color: '#5a2f3c', alpha: 0.28, clear: 0.55 });
  ctx.restore();
}

function garden({ ctx }) {
  const small = garlandFlowers({ size: 4.6, seed: 4, red: '#d9707c' });
  const soft = { dx: 2, dy: 3, blur: 3, alpha: 0.3, color: '#5b2f35' };
  const string = { pattern: 'w', step: 4.4, rows: 2, shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.24, color: '#5b3236' } };
  mirrored(ctx, (g) => {
    garland(g, catenary([26, 8], [W / 2, 20], 46), small, string);
    garland(g, plumb(58, 12, 168, 1), small, { ...string, pattern: 'wwwwwwwwwr' });
  });
  const blush = variants(3, (i) =>
    rose({ size: 27 - i * 3, base: '#cf6f7c', tip: '#fde3df', seed: i + 2, roll: i * 0.6, tilt: 0.3 + i * 0.16, turn: 0.34 * (i - 1) }),
  );
  const cream = variants(2, (i) => peony({ size: 33 - i * 5, base: '#d99a78', tip: '#fff3e4', seed: i + 4, tilt: 0.3, turn: i ? -0.3 : 0.25 }));
  const coral = variants(2, (i) => rose({ size: 20, base: '#b53c3d', tip: '#f4a78f', seed: i + 8, roll: i, tilt: 0.5, turn: i ? 0.4 : -0.4 }));
  const white = variants(3, (i) => jasmine({ size: 11, seed: i, roll: i * 0.7, turn: 0.3 * (i - 1) }));
  const tiny = variants(2, (i) => fiveflower({ size: 8, seed: i, base: '#e88f94', tip: '#fff0ec' }));
  const green = variants(6, (i) =>
    leaf({
      size: 34,
      kind: 'rose',
      color: ['#4f7352', '#5f8460', '#42664b'][i % 3],
      seed: i,
      bend: 0.25 * (i - 2.5) * 0.6,
      turn: 0.28 * (i - 2.5),
      fold: 0.4,
    }),
  );
  const olive = variants(5, (i) => leaf({ size: 26, kind: 'olive', color: '#8aa183', seed: i, bend: 0.2 * (i - 2), turn: 0.3 * (i - 2) }));
  const gilt = variants(3, (i) => leaf({ size: 24, kind: 'plain', material: gold.k18(), bend: 0.2 * (i - 1), turn: 0.2 * i }));
  const cluster = (g, side) => {
    const r = rng(side > 0 ? 3 : 7);
    const shadow = soft;
    for (const [x, y, rot, length] of [
      [20, 20, 2.5, 120],
      [44, 16, 1.95, 110],
      [10, 44, 3.05, 150],
      [74, 8, 1.72, 92],
    ])
      spray(g, olive, { x, y, rot, length, bend: 0.35, pairs: 7, rand: r, stem: '#7c7a55', shadow });
    for (const [x, y, rot, length] of [
      [34, 30, 2.3, 70],
      [14, 56, 3.2, 84],
    ])
      spray(g, green, { x, y, rot, length, bend: -0.3, pairs: 4, scale: 0.86, rand: r, shadow });
    spray(g, gilt, { x: 52, y: 26, rot: 2.15, length: 74, bend: 0.5, pairs: 4, scale: 0.8, rand: r, stem: '#b58a3c', shadow });
    bouquet(
      g,
      [
        { sprite: white[0], x: 88, y: 20 },
        { sprite: white[1], x: 20, y: 106 },
        { sprite: tiny[0], x: 72, y: 48 },
        { sprite: blush[1], x: 66, y: 16 },
        { sprite: blush[2], x: 12, y: 78 },
        { sprite: coral[0], x: 46, y: 50, scale: 0.9 },
        { sprite: cream[side > 0 ? 0 : 1], x: 26, y: 24, scale: side > 0 ? 1 : 1.16 },
        { sprite: white[2], x: 54, y: 72 },
        { sprite: tiny[1], x: 30, y: 94 },
      ],
      { shadow },
    );
  };
  mirrored(ctx, cluster);
  // Two arrangements growing up from behind the details card.
  const standing = (g, side) => {
    const r = rng(side > 0 ? 11 : 15);
    for (const [x, y, rot, length] of [
      [22, 470, 0.16, 150],
      [44, 472, 0.5, 126],
      [4, 470, -0.14, 128],
      [64, 474, 0.86, 96],
    ])
      spray(g, olive, { x, y, rot, length, bend: 0.24, pairs: 8, rand: r, stem: '#7c7a55', shadow: soft });
    for (const [x, y, rot, length] of [
      [34, 462, 0.3, 86],
      [10, 462, -0.1, 92],
      [58, 466, 0.9, 74],
    ])
      spray(g, green, { x, y, rot, length, bend: 0.3, pairs: 4, scale: 0.95, rand: r, shadow: soft });
    spray(g, gilt, { x: 40, y: 458, rot: 0.64, length: 96, bend: 0.35, pairs: 5, scale: 0.84, rand: r, stem: '#b58a3c', shadow: soft });
    bouquet(
      g,
      [
        { sprite: white[0], x: 12, y: 376 },
        { sprite: tiny[0], x: 50, y: 372 },
        { sprite: white[1], x: 78, y: 412 },
        { sprite: blush[1], x: 10, y: 404 },
        { sprite: coral[1], x: 52, y: 398, scale: 1.05 },
        { sprite: blush[0], x: 78, y: 446 },
        { sprite: cream[side > 0 ? 1 : 0], x: 30, y: 438, scale: side > 0 ? 1.2 : 1 },
        { sprite: coral[0], x: 4, y: 462, scale: 1.1 },
        { sprite: white[2], x: 58, y: 470 },
        { sprite: blush[2], x: 98, y: 478 },
      ],
      { shadow: soft },
    );
  };
  mirrored(ctx, standing);
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'arch', draw: pavilion, shadowOn: 'back' },
  { name: 'front', draw: garden, shadowOn: 'arch' },
];
