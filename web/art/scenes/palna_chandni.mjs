// A carved cradle by a lattice window: moonlight in teal and ivory, sheer curtains, cloth stars on threads. The cradle is ready and empty.

import {
  H,
  W,
  archPath,
  ball,
  border,
  bouquet,
  brass,
  catenary,
  cloud,
  contactShadow,
  curtain,
  diya,
  fbm,
  floret,
  frame,
  godRays,
  gold,
  haze,
  hills,
  jasmine,
  jasmineBud,
  lathe,
  lattice,
  leaf,
  lightDiya,
  material,
  mirrored,
  model,
  moon,
  nightfall,
  noise,
  paste,
  pixels,
  puffStar,
  rectPath,
  relief,
  rgba,
  rng,
  sky,
  smooth,
  solid,
  sparks,
  spray,
  stars,
  treeline,
  variants,
  vines,
  walk,
  wood,
  zariBorder,
} from '../kit/index.js';
import { soft } from '../kit/moments-kit.js';

export const look = {
  names: ['The Kapoor', 'family'],
  font: 'italiana',
  ink: '#fdf3dc',
  scale: 1.18,
  nameBox: { x: 50, y: 37, w: 44 },
  card: 'night',
};

const CX = W / 2;
const OUTER = { kind: 'ogee', x: CX, top: 34, bottom: 404, w: 262, rise: 150 };
const INNER = { kind: 'ogee', x: CX, top: 82, bottom: 404, w: 190, rise: 116 };
const MOON = { x: 178, y: 133, r: 20 };
const FLOOR = 404;
const ivory = (o) =>
  material(
    [
      [0, '#2c4650'],
      [0.22, '#6f8f92'],
      [0.42, '#b9c9c0'],
      [0.6, '#e9e8d8'],
      [0.8, '#fbf7ea'],
      [1, '#ffffff'],
    ],
    { wrap: 0.34, shine: 0.1, gloss: 24, occlude: 0.72, shadow: 0.55, ...o },
  );

/** The garden and the sky outside. */
function night({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#082a36', '#0c3a47', '#124d58', '#1d666e', '#5b9c99'],
      clouds: 0.3,
      cloudLight: '#4f8d90',
      cloudShade: '#0c3742',
      horizon: 372,
      seed: 6,
      sun: { x: MOON.x, y: MOON.y, r: 150, color: '#bfe9e2', power: 0.36 },
    }),
  );
  stars(ctx, { count: 120, box: [70, 60, 250, 250], color: '#fbf7e6', size: [0.3, 0.9] });
  moon(ctx, { ...MOON, color: '#fffbea', shade: '#d5d8c0' });
  cloud(ctx, { x: 214, y: 146, w: 112, h: 18, color: '#c6e3dc', shade: '#3c7f86', alpha: 0.5, seed: 4 });
  hills(ctx, { y: 376, height: 56, color: '#3b7f84', air: '#9cc8bd', mist: 0.7, seed: 8, depth: 10 });
  hills(ctx, { y: 376, height: 30, color: '#2b6a70', air: '#7fb3ac', mist: 0.6, seed: 3, depth: 30 });
  haze(ctx, { y: 330, h: 50, color: '#cfe6dc', alpha: 0.36, peak: 0.9 });
  treeline(ctx, { y: 388, height: 22, color: '#123f48', light: '#3f8284', x0: 60, x1: 330, density: 1.4 });
}

/** Wall, carved window and floor. */
function room({ ctx }) {
  const outer = archPath(OUTER);
  const inner = archPath(INNER);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const beam = Math.exp(-(((x * 0.8 + y * 0.35 - 250) / 190) ** 2));
      const k =
        1 + 0.16 * fbm(x * 0.016, y * 0.016, { octaves: 5, seed: 3 }) + 0.05 * noise(x * 0.13, y * 0.13, 5) + 0.2 * beam - 0.22 * smooth(250, 420, y);
      return [38 * k, 96 * k, 104 * k];
    }),
  );
  // small stencilled stars on the wall
  const rand = rng(4);
  ctx.fillStyle = rgba('#e9efdc', 0.3);
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 11; i++) {
      const x = i * 39 + (j % 2 ? 19.5 : 0);
      const y = 10 + j * 34;
      ctx.globalAlpha = rand.range(0.55, 1);
      floret(ctx, { x, y, r: 3.6, petals: 8, heart: 0.16, gap: 0.5, pointed: true });
    }
  ctx.globalAlpha = 1;
  // floor boards running into the room, with a patch of moonlight through the lattice
  paste(
    ctx,
    pixels(W, H - FLOOR, (x, y) => {
      const d = 1 + y * 0.016;
      const board = (x - CX) / d / 34 + 40.5;
      const seam = Math.min(board % 1, 1 - (board % 1)) * 34 * d;
      const grain = noise(board * 9, (y * 0.05) / d, 4) * 0.12 + noise(Math.floor(board) * 3.1, 2, 7) * 0.16;
      const k = (1 + grain) * (seam < 0.7 ? 0.62 : 1) * (1.05 - 0.45 * smooth(0, 156, y));
      return [74 * k, 84 * k, 82 * k];
    }),
    { y: FLOOR },
  );
  soft(
    ctx,
    1.6,
    (g) => {
      g.translate(CX + 24, FLOOR);
      g.transform(1, 0, 0.5, 0.42, 0, 0);
      g.beginPath();
      g.rect(-96, 26, 190, 270);
      g.clip();
      g.fillStyle = 'rgba(214,240,228,.34)';
      g.fillRect(-96, 26, 190, 270);
      g.globalCompositeOperation = 'destination-out';
      g.lineWidth = 7;
      lattice(g, { x: -96, y: 26, w: 190, h: 270, kind: 'star8', cell: 62 });
    },
    { blend: 'screen' },
  );

  const r = relief({ x: 0, y: 0, w: W, h: FLOOR + 30 });
  r.raise(
    (g) => {
      g.clip(new Path2D(outer + inner), 'evenodd');
      g.lineWidth = 2.3;
      g.lineJoin = 'miter';
      lattice(g, { x: 60, y: 30, w: 270, h: 380, kind: 'star8', cell: 31 });
    },
    { height: 1.8, bevel: 1.1 },
  );
  const jaliArt = r.render(ivory());
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.fill(new Path2D(outer));
  ctx.restore();
  jaliArt.draw(ctx, 0, 0, { shadow: { dx: 4, dy: 6, blur: 3, alpha: 0.5, color: '#06242c' } });
  const white = ivory();
  const above = rectPath(0, 0, W, FLOOR - 10);
  frame(outer, { name: 'royal', width: 15, material: white, clip: above }).draw(ctx, 0, 0, {
    shadow: { dx: 4, dy: 6, blur: 5, alpha: 0.5, color: '#06242c' },
  });
  frame(inner, { name: 'slim', width: 7, material: white, clip: above }).draw(ctx, 0, 0, {
    shadow: { dx: 3, dy: 5, blur: 3, alpha: 0.45, color: '#06242c' },
  });
  // skirting and window ledge
  relief({ x: -4, y: FLOOR - 16, w: W + 8, h: 22 })
    .raise(rectPath(-4, FLOOR - 12, W + 8, 14), { height: 2, bevel: 1.2 })
    .raise(rectPath(-4, FLOOR - 14, W + 8, 4), { height: 2.4, bevel: 1.6 })
    .raise((g) => border(g, { x: -4, y: FLOOR - 8, w: W + 8, h: 6, kind: 'petals' }), { height: 0.8, bevel: 0.9, inside: true })
    .render(ivory({ lift: -0.16 }))
    .draw(ctx, 0, 0, { shadow: { dx: 1, dy: 5, blur: 5, alpha: 0.5, color: '#06242c' } });
  nightfall(ctx, {
    color: '#2f7480',
    alpha: 0.42,
    lamps: [
      { x: 120, y: 110, r: 210, color: '#f2fbee', power: 0.75 },
      { x: 250, y: 300, r: 180, color: '#dff2e6', power: 0.4 },
      { x: CX, y: 470, r: 150, color: '#e6f6ea', power: 0.5 },
    ],
  });
  godRays(ctx, { x: 60, y: -60, angle: 1.05, spread: 0.55, color: '#d3f0e6', alpha: 0.2, blur: 10, count: 7 });
  const cup = diya({ size: 21, material: brass() });
  for (const x of [80, 311]) lightDiya(ctx, cup, x, FLOOR - 12, { flameH: 15 });
}

function drapes({ ctx }) {
  const sheer = solid('#cfe0d8', { shade: '#4d8288', light: '#f6f5e6', wrap: 0.6, shine: 0.02, occlude: 0.6 });
  mirrored(ctx, (g, s) =>
    curtain(g, {
      x: -16,
      y: -12,
      w: 88,
      h: 590,
      folds: 7,
      depth: 6,
      foot: 62,
      material: sheer,
      inner: 1,
      seed: s > 0 ? 2 : 5,
      tie: { at: 0.47, w: 28, material: gold.k14() },
      trim: { material: gold.k14(), weave: zariBorder('plain'), size: 0.07 },
      shadow: { dx: 6, dy: 6, blur: 7, alpha: 0.4, color: '#06242c' },
    }),
  );
  const fade = ctx.createLinearGradient(0, 330, 0, H);
  fade.addColorStop(0, 'rgba(10,48,58,0)');
  fade.addColorStop(1, 'rgba(10,48,58,.7)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 330, W, H);
  ctx.restore();
}

// ---- the cradle ----

const P = { l: 100, r: 290, top: 288, foot: 424 };
const teak = (o) => wood('#9a5d34', { shine: 0.22, gloss: 30, shade: '#3c1d14', light: '#e0aa78', ...o });
function post(h) {
  const p = [
    [0, 0],
    [9, 0],
    [9.5, -4],
    [6, -8],
    [4.4, -14],
    [6.6, -20],
    [4, -26],
    [3.6, -40],
    [5.6, -50],
    [6.2, -60],
    [4, -70],
    [3.4, -86],
    [5, -94],
    [5.4, -100],
    [3, -106],
    [3.2, -112],
    [5.6, -117],
    [5, -124],
    [2, -130],
    [2.6, -133],
    [0, -140],
  ];
  return model()
    .add(lathe(p.map(([r, y]) => [r, (y * h) / 140])), { grid: [60, 260], material: teak() })
    .render({ reach: 6 });
}
function cradle({ ctx }) {
  const shadow = { dx: 5, dy: 6, blur: 6, alpha: 0.5, color: '#06242c' };
  contactShadow(ctx, CX + 6, P.foot + 1, 226, 20, { alpha: 0.55, color: '#04181e' });
  // feet and posts
  const feet = relief({ x: 70, y: P.foot - 14, w: 250, h: 20 });
  for (const x of [P.l, P.r])
    feet.raise(`M${x - 26} ${P.foot}Q${x - 25} ${P.foot - 8} ${x - 10} ${P.foot - 9}H${x + 10}Q${x + 25} ${P.foot - 8} ${x + 26} ${P.foot}Z`, {
      height: 3,
      bevel: 3,
    });
  feet.raise(rectPath(P.l, P.foot - 8, P.r - P.l, 4), { height: 1.6, bevel: 1.6 });
  feet.render(teak({ lift: -0.05 })).draw(ctx, 0, 0, { shadow });
  for (const x of [P.l, P.r]) post(P.foot - P.top + 8).draw(ctx, x, P.foot - 6, { shadow });
  // the carved rail between the posts
  const rail = relief({ x: P.l - 4, y: P.top - 8, w: P.r - P.l + 8, h: 36, ss: 3 });
  const arc = `M${P.l} ${P.top + 10}C${P.l + 40} ${P.top + 9} ${CX - 40} ${P.top - 3} ${CX} ${P.top - 5}C${CX + 40} ${P.top - 3} ${P.r - 40} ${P.top + 9} ${P.r} ${P.top + 10}V${P.top + 17}C${P.r - 40} ${P.top + 16} ${CX + 40} ${P.top + 7} ${CX} ${P.top + 7}C${CX - 40} ${P.top + 7} ${P.l + 40} ${P.top + 16} ${P.l} ${P.top + 17}Z`;
  rail.raise(arc, { height: 3, bevel: 2.4 });
  rail.render([teak()]).draw(ctx, 0, 0, { shadow });
  // chains
  const link = model()
    .add(ball(1.25), { grid: [14, 10], material: brass() })
    .render({ reach: 1 });
  const B = { l: 122, r: 268, rim: 342 };
  const chainAt = [
    [123, 302, B.l - 3, B.rim - 15],
    [267, 302, B.r + 3, B.rim - 15],
  ];
  for (const [x0, y0, x1, y1] of chainAt) walk(catenary([x0, y0], [x1, y1], 1, 20), 2.5, (x, y) => link.draw(ctx, x, y));
  // quilt and pillow rising above the rim
  const quilt = relief({ x: 118, y: 322, w: 156, h: 50 }).raise(
    'M126 364C124 340 134 334 150 335C166 328 180 338 196 337C214 338 232 342 250 340C264 340 268 350 266 364Z',
    { height: 9, bevel: 11, edge: 'cushion' },
  );
  quilt.raise('M128 350C128 334 140 329 156 330C170 330 176 338 174 350Z', { height: 5, bevel: 8, edge: 'cushion' });
  quilt
    .ripple((x, y) => (x > 176 ? -0.9 * (Math.abs(Math.sin((x + y) * 0.26)) < 0.12 || Math.abs(Math.sin((x - y) * 0.26)) < 0.12 ? 1 : 0) : 0))
    .soften(0.5);
  quilt.render(solid('#efe9d8', { shade: '#6f9a9a', light: '#fffdf4', wrap: 0.5 })).draw(ctx, 0, 0, { shadow });
  // the basket: a boat shaped panel, carved with a lotus and vines
  const top = `M${B.l - 8} ${B.rim - 8}C${B.l + 20} ${B.rim + 4} ${CX - 30} ${B.rim + 10} ${CX} ${B.rim + 10}C${CX + 30} ${B.rim + 10} ${B.r - 20} ${B.rim + 4} ${B.r + 8} ${B.rim - 8}`;
  const hull = `${top}C${B.r + 6} ${B.rim + 20} ${B.r - 10} ${B.rim + 48} ${B.r - 24} ${B.rim + 54}C${CX + 30} ${B.rim + 62} ${CX - 30} ${B.rim + 62} ${B.l + 24} ${B.rim + 54}C${B.l + 10} ${B.rim + 48} ${B.l - 6} ${B.rim + 20} ${B.l - 8} ${B.rim - 8}Z`;
  const field = `M${B.l + 7} ${B.rim + 9}C${B.l + 30} ${B.rim + 17} ${CX - 30} ${B.rim + 21} ${CX} ${B.rim + 21}C${CX + 30} ${B.rim + 21} ${B.r - 30} ${B.rim + 17} ${B.r - 7} ${B.rim + 9}C${B.r - 10} ${B.rim + 26} ${B.r - 20} ${B.rim + 42} ${B.r - 28} ${B.rim + 46}C${CX + 30} ${B.rim + 53} ${CX - 30} ${B.rim + 53} ${B.l + 28} ${B.rim + 46}C${B.l + 20} ${B.rim + 42} ${B.l + 10} ${B.rim + 26} ${B.l + 7} ${B.rim + 9}Z`;
  const basket = relief({ x: B.l - 14, y: B.rim - 16, w: B.r - B.l + 28, h: 84, ss: 3 });
  basket.raise(hull, { height: 4, bevel: 3 });
  basket.raise(field, { height: -1.8, bevel: 1.2, inside: true });
  basket.raise(
    (g) => {
      g.clip(new Path2D(field));
      for (const s of [-1, 1]) {
        g.save();
        g.translate(CX, 0);
        g.scale(s, 1);
        const half = `M18 ${B.rim + 24}C30 ${B.rim + 23} 50 ${B.rim + 18} 63 ${B.rim + 13}C62 ${B.rim + 28} 54 ${B.rim + 40} 46 ${B.rim + 45}C36 ${B.rim + 48} 26 ${B.rim + 49} 18 ${B.rim + 49}Z`;
        vines(g, half, {
          box: { x: 16, y: B.rim + 10, w: 50, h: 42 },
          start: [20, B.rim + 36],
          radius: [3, 12],
          stem: 1.5,
          gap: 0.6,
          groove: 0.35,
          seed: 3,
        });
        g.restore();
      }
      g.translate(CX, B.rim + 46);
      for (const a of [-1.25, -0.84, -0.42, 0.42, 0.84, 1.25, 0]) {
        g.save();
        g.rotate(a);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(6.4, -7, 5, -15, 0, -21);
        g.bezierCurveTo(-5, -15, -6.4, -7, 0, 0);
        g.globalCompositeOperation = 'destination-out';
        g.lineWidth = 1;
        g.stroke();
        g.globalCompositeOperation = 'source-over';
        g.fill();
        g.restore();
      }
    },
    { height: 2.4, bevel: 1.6, inside: true },
  );
  basket.engrave(
    (g) => {
      g.lineWidth = 0.9;
      g.translate(0, 4);
      g.stroke(new Path2D(top));
    },
    { depth: 0.8 },
  );
  basket.render(teak()).draw(ctx, 0, 0, { shadow });
  // turned knobs where the chains hold
  const knob = model()
    .add(
      lathe([
        [0, 0],
        [3.4, 0],
        [4, -2],
        [2.4, -4],
        [3.6, -7],
        [3, -10],
        [0, -12],
      ]),
      { grid: [40, 60], material: gold.k18() },
    )
    .render({ reach: 2 });
  for (const x of [B.l - 3, B.r + 3]) knob.draw(ctx, x, B.rim - 4, { shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.5, color: '#06242c' } });
  nightfall(ctx, {
    color: '#3a7480',
    alpha: 0.4,
    lamps: [
      { x: 130, y: 300, r: 130, color: '#fffbe8', power: 0.95 },
      { x: 236, y: 360, r: 110, color: '#f4fbee', power: 0.55 },
    ],
  });
  // cloth stars and a little moon on threads from the rail
  const cloth = solid('#f7ecd0', { shade: '#8a9a90', light: '#ffffff', wrap: 0.5, shine: 0 });
  const gilt = gold.k18();
  const mobile = [
    [154, 300, 13, 7, gilt],
    [174, 294, 20, 8, cloth],
    [216, 294, 14, 8, gilt],
    [236, 300, 20, 7, cloth],
  ];
  ctx.strokeStyle = 'rgba(247,240,216,.8)';
  ctx.lineWidth = 0.6;
  for (const [x, y, drop, size, mat] of mobile) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + drop);
    ctx.stroke();
    puffStar({ r: size, material: mat, roll: 0.16 * ((x % 3) - 1) }).draw(ctx, x, y + drop + size * 0.8, {
      shadow: { dx: 3, dy: 4, blur: 3, alpha: 0.4, color: '#06242c' },
    });
  }
  sparks(ctx, { count: 22, box: [70, 90, 250, 240], color: '#fff6d2', size: [0.35, 0.85], avoid: [CX, 207, 92, 52], seed: 6 });
}

/** Jasmine climbing over the crown of the window. */
function creeper({ ctx }) {
  const green = variants(6, (i) =>
    leaf({
      size: 24,
      kind: i % 2 ? 'plain' : 'olive',
      color: ['#4f8b7c', '#3c7a72', '#6a9f88'][i % 3],
      seed: i,
      bend: 0.15 * (i - 2.5),
      turn: 0.2 * (i - 2.5),
    }),
  );
  const white = variants(5, (i) =>
    jasmine({ size: 11, petals: i % 2 ? 6 : 5, seed: i + 1, roll: i * 0.8, tilt: 0.3, turn: 0.3 * (i - 2), base: '#b5cdb8', color: '#fffdf2' }),
  );
  const buds = variants(3, (i) => jasmineBud({ size: 8, roll: 0.2 * (i - 1) }));
  const shadow = { dx: 2.4, dy: 4, blur: 3, alpha: 0.42, color: '#06242c' };
  const rand = rng(7);
  const twig = (x, y, rot, length, bend, scale = 0.9, pairs = 5) =>
    spray(ctx, green, { x, y, rot, length, bend, pairs, scale, rand, stem: '#6d8f78', buds: { sprites: buds, chance: 0.2 }, shadow });
  for (const a of [
    [90, -6, 2.0, 92, 0.5],
    [150, -8, 1.7, 84, 0.6],
    [196, 0, 1.9, 60, 0.5, 0.8, 4],
    [110, 0, 2.7, 84, -0.3],
    [300, -6, -2.0, 92, -0.5],
    [240, -8, -1.7, 84, -0.6],
    [280, 0, -2.7, 84, 0.3],
    [194, 0, -1.9, 60, -0.5, 0.8, 4],
  ])
    twig(...a);
  const at = [
    [96, 12, 1.1],
    [124, 28, 1],
    [80, 34, 0.95],
    [150, 12, 1],
    [176, 24, 0.9],
    [196, 10, 1.05],
    [218, 26, 0.9],
    [244, 12, 1],
    [270, 30, 1],
    [296, 12, 1.1],
    [312, 36, 0.95],
    [70, 62, 0.75],
    [322, 64, 0.75],
  ];
  bouquet(
    ctx,
    at.map(([x, y, scale], i) => ({ sprite: white[i % 5], x, y, scale, rot: (i % 5) * 0.14 - 0.28 })),
    { shadow },
  );
  nightfall(ctx, { color: '#3b7f8a', alpha: 0.36, lamps: [{ x: 120, y: 20, r: 150, color: '#fbfff2', power: 0.8 }] });
}

export const layers = [
  { name: 'back', draw: night },
  { name: 'room', draw: room, shadowOn: 'back', lightOn: 'back' },
  {
    name: 'drapes',
    draw: (kit) => {
      creeper(kit);
      drapes(kit);
    },
    shadowOn: ['room', 'back'],
  },
  { name: 'cradle', draw: cradle, shadowOn: ['room', 'back'], lightOn: ['room', 'back'] },
];
