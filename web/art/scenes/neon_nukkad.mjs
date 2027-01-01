// A street corner after rain: old balconies, glowing neon shapes, bulbs strung over the lane, an auto rickshaw on the wet road.

import {
  H,
  TAU,
  W,
  archPath,
  catenary,
  clamp,
  contactShadow,
  fairyLights,
  fbm,
  garland,
  garlandFlowers,
  glow,
  haze,
  makeCanvas,
  mirrored,
  mix,
  nightfall,
  noise,
  paste,
  pixels,
  rectPath,
  relief,
  rgba,
  rng,
  sheet,
  silver,
  sky,
  skyline,
  smooth,
  solid,
  stars,
  vignette,
} from '../kit/index.js';
import { neon, pane, shine, soft, wallInto } from '../kit/moments-kit.js';

export const look = { names: ['Nisha'], font: 'yeseva', ink: '#fff1fb', scale: 1.35, nameBox: { x: 50, y: 36, w: 48 }, card: 'night' };

const CX = W / 2;
const EYE = 352;
const GROUND = 82;
const HALF = 207;
const MAGENTA = '#ff3d9e';
const TEAL = '#22e0d2';
const AMBER = '#ffb13d';
const VIOLET = '#9a6bff';

// ---- houses ----

const FLAT = { w: 330, h: 412 };
/** One house front, drawn flat: shop below, two floors with balconies, a parapet. */
function houseFront({ plaster, paintwork, seed, lamps }) {
  const s = sheet();
  const { w, h } = FLAT;
  const r = relief({ x: 0, y: 0, w, h });
  r.raise(rectPath(0, 26, w, h), { height: 2, bevel: 1 });
  r.raise(rectPath(-4, 14, w + 8, 16), { height: 4, bevel: 3 });
  for (const y of [60, 170, 284]) r.raise(rectPath(-4, y, w + 8, 7), { height: 3.4, bevel: 2, tone: 0.05 });
  const bays = [18, 128, 238];
  const open = [];
  for (const [f, top] of [
    [0, 84],
    [1, 194],
  ])
    for (const x of bays) {
      const shape = archPath({ kind: f ? 'multifoil' : 'pointed', x: x + 37, top, bottom: top + 74, w: 40, rise: 22, foils: 7 });
      r.raise(
        (g) => {
          g.lineWidth = 8;
          g.stroke(new Path2D(shape));
          g.fill(new Path2D(shape));
        },
        { height: 2.2, bevel: 1.5, tone: 0.1 },
      );
      r.engrave(shape, { depth: 4, bevel: 1 });
      open.push([x + 37, top, shape, f]);
      for (const side of [-1, 1]) {
        const sx = x + 37 + side * 33 - 11;
        r.raise(rectPath(sx, top + 14, 22, 60), { height: 1.8, bevel: 0.8, material: 1 });
        r.engrave(
          (g) => {
            for (let i = 0; i < 11; i++) g.fillRect(sx + 3, top + 18 + i * 5, 16, 2.6);
          },
          { depth: 0.9, bevel: 0.9 },
        );
      }
    }
  // balcony of the first floor
  r.raise(rectPath(4, 268, w - 8, 10), { height: 9, bevel: 3 });
  r.raise(
    (g) => {
      g.lineWidth = 2.2;
      g.strokeRect(6, 232, w - 12, 36);
      for (let x = 12; x < w - 8; x += 13) {
        g.beginPath();
        g.arc(x + 4, 250, 5.4, 0, TAU);
        g.stroke();
        g.fillRect(x - 2.6, 233, 1.6, 34);
      }
    },
    { height: 7, bevel: 1, material: 2 },
  );
  for (let i = 0; i < 6; i++) r.raise(`M${20 + i * 56} 278h12v8q-2 12 -12 14z`, { height: 6, bevel: 2 });
  // shops: one lit, one shuttered
  r.engrave(rectPath(14, 312, 138, 100), { depth: 4, bevel: 1 });
  r.raise(rectPath(178, 312, 130, 100), { height: 1, bevel: 1, material: 2, tone: -0.1 });
  r.ripple((x, y) => (x > 178 && x < 308 && y > 314 ? 0.9 * Math.abs(Math.sin(y * 0.62)) : 0));
  r.raise(rectPath(158, 300, 12, 112), { height: 3, bevel: 2 });
  r.raise(rectPath(112, 70, 3.4, 342), { height: 3, bevel: 1.6, material: 2 });
  r.age(
    (x, y) =>
      0.14 * fbm(x * 0.03, y * 0.012, { seed }) - 0.16 * smooth(380, 412, y) - 0.1 * smooth(0.1, 0.6, fbm(x * 0.05, y * 0.01, { seed: seed + 3 })),
  );
  r.render([solid(plaster, { wrap: 0.3 }), solid(paintwork, { shine: 0.1 }), solid('#3b4a5c', { shine: 0.3 })]).draw(s);
  nightfall(s, { color: '#1d1650', alpha: 0.86, lamps });

  const rand = rng(seed);
  for (const [x, top, shape, f] of open) {
    const on = rand.chance(0.72);
    const tone = on ? rand.pick(['#ffbf62', '#ffd38a', '#ff9f5a', '#ffb46e']) : '#2a2460';
    s.save();
    s.clip(new Path2D(shape));
    pane(
      s,
      [
        [x - 20, top],
        [x + 20, top],
        [x + 20, top + 74],
        [x - 20, top + 74],
      ],
      [mix(tone, '#3a1030', 0.35), tone, mix(tone, '#5a1a30', on ? 0.3 : 0.1)],
      [x, top],
      [x, top + 74],
    );
    if (on) {
      const cloth = rand.pick(['#a8235c', '#1f7f86', '#c46a1c']);
      pane(
        s,
        [
          [x - 20, top],
          [x - 5, top],
          [x - 13, top + 74],
          [x - 20, top + 74],
        ],
        [cloth, mix(cloth, '#ffe2a0', 0.4), cloth, mix(cloth, '#1a0620', 0.4)],
        [x - 20, 0],
        [x - 5, 0],
      );
    }
    s.fillStyle = 'rgba(30,14,40,.85)';
    s.fillRect(x - 0.9, top, 1.8, 74);
    s.fillRect(x - 20, top + 30, 40, 1.6);
    s.restore();
    if (on && !f) glow(s, x, top + 40, 52, tone, 0.35);
  }
  shop(s, rand);
  return s;
}
/** The lit shop: shelves with jars, a hanging bulb, a striped awning. */
function shop(s, rand) {
  pane(
    s,
    [
      [14, 312],
      [152, 312],
      [152, 412],
      [14, 412],
    ],
    ['#ffd98c', '#f59a3c', '#a8401e'],
    [0, 312],
    [0, 412],
  );
  for (const y of [338, 362, 388]) {
    for (let x = 20; x < 138; x += 15) {
      const tall = rand.range(13, 17);
      const c = rand.pick(['#a8234a', '#1c8a8e', '#e0921e', '#7a3a86', '#f4dca0', '#4d8f4c']);
      s.save();
      s.beginPath();
      s.roundRect(x, y - tall, 12, tall, 3);
      s.clip();
      pane(
        s,
        [
          [x, y],
          [x, y - tall],
          [x + 12, y - tall],
          [x + 12, y],
        ],
        [mix(c, '#3a0c1c', 0.35), mix(c, '#fff3cc', 0.6), c, mix(c, '#3a0c1c', 0.45)],
        [x, 0],
        [x + 12, 0],
      );
      s.restore();
      s.fillStyle = '#7a1f2c';
      s.fillRect(x + 1.5, y - tall - 2.4, 9, 3.4);
    }
    s.fillStyle = '#5b2315';
    s.fillRect(14, y, 138, 3);
  }
  glow(s, 84, 330, 84, '#fff0b8', 0.6);
  for (let i = 0; i < 10; i++) {
    const c = i % 2 ? '#1c9aa0' : '#f6e6cf';
    const x = 8 + i * 15;
    pane(
      s,
      [
        [x + 3, 300],
        [x + 18, 300],
        [x + 15, 322],
        [x, 322],
      ],
      [mix(c, '#1a1040', 0.35), mix(c, '#1a1040', 0.1)],
      [0, 300],
      [0, 322],
    );
    s.beginPath();
    s.arc(x + 7.5, 322, 7.5, 0, Math.PI);
    s.fillStyle = mix(c, '#3a1450', 0.3);
    s.fill();
  }
}

/** The whole street above the road; also used for the reflections. */
function street(ctx) {
  paste(
    ctx,
    sky({
      stops: ['#0b0826', '#1a0f45', '#3a1a68', '#7a2b7e', '#c4508a'],
      clouds: 0.26,
      cloudLight: '#8a4a9a',
      cloudShade: '#1c1048',
      horizon: EYE + 10,
    }),
  );
  stars(ctx, { count: 70, box: [60, 0, 270, 190], size: [0.25, 0.7] });
  skyline(ctx, {
    kind: 'town',
    x: 100,
    w: 190,
    y: EYE + 22,
    h: 92,
    color: '#4b2a78',
    light: '#8a4a96',
    dark: '#2a1655',
    windows: '#ffc26e',
    seed: 5,
  });
  haze(ctx, { y: EYE - 60, h: 90, color: '#e0609c', alpha: 0.42, peak: 0.85 });
  const block = (s0, s1, g, art) => wallInto(g, art, { x0: CX - HALF * s0, x1: CX - HALF * s1, s0, s1, horizon: EYE, ground: GROUND, ...FLAT });
  const left = houseFront({
    plaster: '#c98a92',
    paintwork: '#2f9aa0',
    seed: 3,
    lamps: [
      { x: 60, y: 130, r: 150, color: '#ff7ac0', power: 0.5 },
      { x: 250, y: 180, r: 160, color: '#5fe8e0', power: 0.5 },
      { x: 84, y: 350, r: 120, color: '#ffc27a', power: 0.9 },
    ],
  });
  const right = houseFront({
    plaster: '#7fa6b4',
    paintwork: '#b8487a',
    seed: 8,
    lamps: [
      { x: 70, y: 110, r: 150, color: '#6ff0e6', power: 0.5 },
      { x: 230, y: 190, r: 160, color: '#ff7ac0', power: 0.55 },
      { x: 84, y: 350, r: 120, color: '#ffc27a', power: 0.9 },
    ],
  });
  // the far block across the lane, in haze
  const far = makeCanvas(ctx.canvas.width, ctx.canvas.height).getContext('2d');
  far.setTransform(ctx.getTransform());
  block(0.41, 0.24, far, right);
  far.save();
  far.translate(W, 0);
  far.scale(-1, 1);
  block(0.43, 0.24, far, left);
  far.restore();
  far.globalCompositeOperation = 'source-atop';
  far.fillStyle = rgba('#8a3a86', 0.42);
  far.fillRect(0, 0, W, H);
  paste(ctx, far.canvas);
  block(1.03, 0.47, ctx, left);
  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(-1, 1);
  block(1.03, 0.47, ctx, right);
  ctx.restore();
}

// ---- neon ----

const SIGNS = [
  { shape: chai, x: 64, y: 128, size: 1.18, wall: -1 },
  { shape: lotusSign, x: 74, y: 238, size: 0.86, wall: -1 },
  { shape: kite, x: 328, y: 116, size: 1.16, wall: 1 },
  { shape: dhol, x: 318, y: 236, size: 0.86, wall: 1 },
];
function chai(g) {
  neon(g, [
    ['M-13 -6L-9.5 21Q-9 24.5 -5.5 24.5H5.5Q9 24.5 9.5 21L13 -6', TEAL, 2],
    ['M-13 -6A13 3.2 0 0 0 13 -6A13 3.2 0 0 0 -13 -6Z', TEAL, 1.6],
    ['M-10.6 5Q-5 8.5 0 5.6T10.6 5', AMBER, 1.8],
    ['M-5.4 10.5L-4.2 19.5M0 10.8V19.8M5.4 10.5L4.2 19.5', AMBER, 1.5],
    ['M-5 -14C-11 -19 1 -23 -5 -30M5 -14C-1 -19 11 -23 5 -30', MAGENTA, 1.8],
  ]);
}
function lotusSign(g) {
  neon(g, [
    ['M0 12C-11 2 -9 -12 0 -22C9 -12 11 2 0 12Z', MAGENTA, 2.1],
    ['M-4 12C-20 8 -21 -6 -17 -14C-12 -12 -9 -8 -8 -5', MAGENTA, 2.1],
    ['M4 12C20 8 21 -6 17 -14C12 -12 9 -8 8 -5', MAGENTA, 2.1],
    ['M-8 13C-24 13 -28 3 -28 -3C-24 -4 -20 -2 -18 0', VIOLET, 2],
    ['M8 13C24 13 28 3 28 -3C24 -4 20 -2 18 0', VIOLET, 2],
    ['M-24 19Q0 27 24 19', TEAL, 2],
  ]);
}
function kite(g) {
  g.save();
  g.rotate(0.28);
  neon(g, [
    ['M0 -28L19 -6L0 17L-19 -6Z', TEAL, 2],
    ['M0 -28V17', AMBER, 1.5],
    ['M-19 -6Q0 -22 19 -6', AMBER, 1.5],
    ['M0 17C7 22 -6 26 2 32C8 36 2 40 -4 41', MAGENTA, 1.7],
    ['M-2 17L-6 23H4L0 17', MAGENTA, 1.7],
  ]);
  g.restore();
}
function dhol(g) {
  g.save();
  g.rotate(-0.16);
  neon(g, [
    ['M-17 -12Q0 -19 17 -12M-17 13Q0 20 17 13', AMBER, 2],
    ['M-17 -12A4.6 12.6 0 0 0 -17 13A4.6 12.6 0 0 0 -17 -12Z', MAGENTA, 2],
    ['M17 -12A4.6 12.6 0 0 1 17 13', MAGENTA, 2],
    ['M-12 -13L-6 16L0 -16L6 16L12 -13', TEAL, 1.5],
    ['M-31 -19L-20 -3M30 -24C34 -16 29 -8 23 -3', VIOLET, 2],
  ]);
  g.restore();
}
/** A blade sign: bracket on the wall, dark panel, the neon shape. */
function signs({ ctx }) {
  for (const { shape, x, y, size, wall } of SIGNS) {
    const [w, h] = [31 * size, 42 * size];
    const arm = relief({ x: x - 90, y: y - h - 10, w: 180, h: 2 * h + 20 });
    for (const dy of [-h * 0.62, h * 0.62]) arm.raise(rectPath(wall < 0 ? x - w - 26 : x + w - 2, y + dy - 1.2, 28, 2.4), { height: 1, bevel: 1 });
    arm.raise(rectPath(x - w, y - h, 2 * w, 2 * h, 7), { height: 3, bevel: 1.4 });
    arm.raise(rectPath(x - w + 2.4, y - h + 2.4, 2 * w - 4.8, 2 * h - 4.8, 5.4), { height: -1.6, bevel: 0.8, material: 1 });
    arm
      .render([solid('#3a3560', { shine: 0.5, metal: 0.5 }), solid('#150f30', { wrap: 0.3 })])
      .draw(ctx, 0, 0, { shadow: { dx: wall < 0 ? 5 : -2, dy: 6, blur: 6, alpha: 0.6, color: '#05020f' } });
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    shape(ctx);
    ctx.restore();
  }
}

// ---- road ----

/** Mirror every column of the street in the wet road, below the line where its wall meets the ground. */
function wetRoad(ctx, above) {
  const foot = (x) => {
    const s = clamp(Math.abs(x - CX) / HALF, 0.24, 1.1);
    return EYE + GROUND * s;
  };
  const mirror = makeCanvas(ctx.canvas.width, ctx.canvas.height).getContext('2d');
  mirror.scale(2, 2);
  for (let x = 0; x < W; x += 0.5) {
    const y = foot(x);
    mirror.save();
    mirror.translate(0, 2 * y);
    mirror.scale(1, -1);
    mirror.drawImage(above.canvas, x * 2, 0, 1, y * 2, x, 0, 0.6, y);
    mirror.restore();
  }
  const road = new Path2D(`M0 ${foot(0)}L${CX - HALF * 0.24} ${foot(CX)}H${CX + HALF * 0.24}L${W} ${foot(W)}V${H}H0Z`);
  ctx.save();
  ctx.clip(road);
  paste(
    ctx,
    pixels(W, H - 360, (x, y) => {
      const d = 1 + y * 0.012;
      const n = fbm(((x - CX) / d) * 0.05, (y * 0.16) / d, { seed: 6 });
      return [20 + 9 * n, 14 + 7 * n, 42 + 14 * n];
    }),
    { y: 360 },
  );
  // broken by ripples, strongest where the puddles are
  for (let y = 364; y < H; y += 0.5) {
    const d = (y - 360) / 200;
    const shift = noise(y * (0.9 - d * 0.5), 1.5, 3) * (0.8 + d * 5);
    const puddle = 0.6 + 0.34 * noise(y * 0.045, 4.2, 9);
    ctx.globalAlpha = puddle;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(mirror.canvas, 0, y * 2, W * 2, 1, shift, y, W, 0.6);
  }
  ctx.restore();
  soft(
    ctx,
    5,
    (g) => {
      g.beginPath();
      g.save();
      g.clip(road);
      g.drawImage(mirror.canvas, 0, 0, W, H);
      g.restore();
    },
    { alpha: 0.4, blend: 'screen' },
  );
  // kerbs
  mirrored(ctx, (g) =>
    pane(
      g,
      [
        [-2, foot(0) + 5],
        [CX - HALF * 0.24, foot(CX) + 1],
        [CX - HALF * 0.24, foot(CX) - 1],
        [-2, foot(0) - 4],
      ],
      ['#6a4a86', '#2b1c52'],
      [0, foot(0) - 4],
      [0, foot(0) + 5],
    ),
  );
  const end = ctx.createLinearGradient(0, 430, 0, H);
  end.addColorStop(0, 'rgba(10,6,30,0)');
  end.addColorStop(1, 'rgba(10,6,30,.8)');
  ctx.fillStyle = end;
  ctx.fillRect(0, 430, W, H);
}
function back({ ctx }) {
  street(ctx);
  const above = makeCanvas(W * 2, H * 2).getContext('2d');
  above.scale(2, 2);
  above.drawImage(ctx.canvas, 0, 0, W, H);
  signs({ ctx: above });
  glow(above, CX, EYE, 90, '#ffb070', 0.5);
  wetRoad(ctx, above);
  glow(ctx, CX, EYE + 8, 110, '#ff8ab0', 0.36, { flat: 0.5 });
  vignette(ctx, { color: '#07041a', alpha: 0.5, clear: 0.5 });
}

// ---- bulbs over the lane ----

function bulbs({ ctx }) {
  const strand = (s, rise, sag, r, seed) => {
    const x = HALF * s;
    const y = EYE - rise * s;
    const points = catenary([CX - x, y], [CX + x, y + 6 * s], sag * s);
    fairyLights(ctx, points, {
      step: 17 * s,
      r: r * s,
      colors: ['#ffd98a', '#ffd98a', '#ffc46a', '#ff9ccb', '#8ff2ea'],
      wire: '#120a2a',
      halo: 7,
      seed,
    });
  };
  strand(0.33, 262, 30, 2.2, 7);
  strand(0.78, 326, 42, 2.3, 5);
  strand(1.02, 336, 66, 2.5, 2);
}

// ---- the auto rickshaw ----

const RIDE = { x: 124, y: 424, k: 1.06 };
function rickshaw() {
  const s = sheet(W, H, 2);
  s.save();
  s.translate(RIDE.x, RIDE.y);
  s.scale(RIDE.k, RIDE.k);
  const body = 'M25 -55C15 -49 7 -36 8 -24L11 -15H38L42 -12H80L86 -13H123C128 -24 128 -40 124 -53H79C77 -42 75 -34 70 -28H42C37 -36 33 -46 32 -55Z';
  const roof = 'M19 -56L33 -86C36 -92 43 -94 53 -94H107C119 -94 125 -87 126 -74L127 -51H79V-84H53C48 -84 45 -82 43 -78L32 -54Z';
  // what shows through the openings
  s.fillStyle = '#160a26';
  s.fill(new Path2D('M30 -56L44 -86H122V-20H40Z'));
  pane(
    s,
    [
      [44, -84],
      [80, -84],
      [80, -28],
      [44, -28],
    ],
    ['rgba(255,190,120,.75)', 'rgba(150,50,90,.55)', 'rgba(30,10,40,.2)'],
    [0, -84],
    [0, -26],
  );
  const inside = relief({ x: 28, y: -90, w: 60, h: 66 });
  inside.raise(rectPath(52, -46, 20, 6, 2.5), { height: 3, bevel: 2 }).raise(rectPath(67, -62, 5, 20, 2.4), { height: 3, bevel: 2 });
  inside.raise(
    (g) => {
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(30, -50);
      g.lineTo(40, -56);
      g.lineTo(46, -55);
      g.stroke();
    },
    { height: 1.4, bevel: 1, material: 1 },
  );
  inside.render([solid('#a82350'), silver()]).draw(s);
  const wheel = (x, r) => {
    const w = relief({ x: x - r - 1, y: -2 * r - 1, w: 2 * r + 2, h: 2 * r + 2, ss: 3 });
    const ring = (q) => (g) => {
      g.beginPath();
      g.arc(x, -r, q, 0, TAU);
      g.fill();
    };
    w.raise(ring(r), { height: 3, bevel: 3 })
      .raise(ring(r * 0.62), { height: -1.4, bevel: 1, material: 1 })
      .raise(ring(r * 0.3), { height: 2, bevel: 1.6, material: 1 });
    w.render([solid('#2a2438', { shine: 0.2 }), silver({ lift: -0.1 })]).draw(s);
  };
  wheel(22, 11.5);
  wheel(103, 12.5);
  const shell = relief({ x: -2, y: -98, w: 134, h: 92, ss: 3 });
  shell.raise(body, { height: 5, bevel: 7, edge: 'cushion' });
  shell.raise(roof, { height: 5, bevel: 6, edge: 'cushion', material: 1 });
  shell.cut((g) => {
    g.beginPath();
    g.arc(22, -11.5, 13.6, 0, TAU);
    g.arc(103, -12.5, 14.6, 0, TAU);
    g.fill();
  });
  shell.raise('M78 -36H126V-33H77Z', { height: 0.8, bevel: 0.7, inside: true, material: 1 });
  shell.raise('M9 -33C14 -36 26 -36 36 -33V-30C26 -33 14 -33 8.6 -30Z', { height: 0.8, bevel: 0.7, inside: true, material: 1 });
  shell.raise(rectPath(91, -80, 25, 19, 4), { height: 0.8, bevel: 0.8, inside: true, material: 3 });
  shell.engrave(rectPath(93, -78, 21, 15, 3), { depth: 1.4, bevel: 0.8, material: 2 });
  shell.raise(rectPath(79, -56, 48, 4, 2), { height: 1.4, bevel: 1.2, material: 3 });
  shell.raise(rectPath(20, -58, 15, 3.4, 1.6), { height: 1.4, bevel: 1, material: 3 });
  shell.raise(rectPath(38, -15, 48, 3, 1.4), { height: 1.4, bevel: 1, material: 3 });
  shell
    .render([
      solid('#159a94', { shine: 0.5, gloss: 40, metal: 0.25 }),
      solid('#ffbe2e', { shine: 0.16, wrap: 0.4 }),
      solid('#241640', { shine: 0.6 }),
      silver({ lift: -0.06 }),
    ])
    .draw(s);
  // glazing of the front screen and the painted lotus on the side
  s.strokeStyle = 'rgba(190,250,255,.75)';
  s.lineWidth = 1.1;
  s.stroke(new Path2D('M21 -57L34.5 -86'));
  s.fillStyle = '#ffe3b0';
  for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) {
    s.save();
    s.translate(103, -40);
    s.rotate(a);
    s.fillStyle = a ? '#ff8ac0' : '#ffe3ee';
    s.beginPath();
    s.ellipse(0, -4, 1.9, 4.6, 0, 0, TAU);
    s.fill();
    s.restore();
  }
  // number lamps: head lamp, tail lamp
  s.fillStyle = '#fff6d2';
  s.beginPath();
  s.ellipse(11, -38, 3.4, 5, 0.25, 0, TAU);
  s.fill();
  s.fillStyle = '#ff4458';
  s.fillRect(123, -47, 3, 7);
  s.restore();
  return s;
}
function ride({ ctx }) {
  const art = rickshaw();
  const at = (x, y) => [RIDE.x + x * RIDE.k, RIDE.y + y * RIDE.k];
  // its picture in the wet road
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, RIDE.y - 1, W, 110);
  ctx.clip();
  ctx.translate(0, 2 * RIDE.y - 1);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.5;
  ctx.filter = 'blur(2.4px)';
  paste(ctx, art);
  ctx.restore();
  contactShadow(ctx, ...at(66, 0), 136, 11, { alpha: 0.75, color: '#05020f' });
  glow(ctx, ...at(64, -2), 92, MAGENTA, 0.75, { flat: 0.2 });
  const lit = sheet();
  paste(lit, art);
  nightfall(lit, {
    color: '#2a1a6a',
    alpha: 0.5,
    lamps: [
      { x: at(20, -90)[0], y: at(0, -96)[1], r: 90, color: '#fff0d8', power: 0.8 },
      { x: at(128, 0)[0], y: at(0, -60)[1], r: 74, color: '#ff9ad0', power: 0.7 },
      { x: at(50, 0)[0], y: at(0, -10)[1], r: 70, color: '#ff6ab4', power: 0.55 },
    ],
  });
  paste(ctx, lit);
  const flowers = garlandFlowers({ size: 3.4 });
  garland(ctx, catenary(at(34, -84), at(124, -84), 7), flowers, { pattern: 'ooy', step: 4.6 });
  garland(ctx, catenary(at(10, -46), at(33, -54), 6), flowers, { pattern: 'oy', step: 4.4, scale: 0.85 });
  fairyLights(ctx, catenary(at(36, -92), at(125, -88), 1), { step: 7, r: 1.1, colors: ['#8ff2ea', '#ff9ccb', '#ffd98a'], halo: 6 });
  glow(ctx, ...at(8, -38), 46, '#ffe7ae', 0.8);
  shine(ctx, (g) => {
    g.filter = 'blur(8px)';
    pane(g, [at(8, -42), at(8, -34), at(-120, -2), at(-120, -58)], ['rgba(255,226,160,.7)', 'rgba(255,226,160,0)'], at(8, 0), at(-112, 0));
  });
  glow(ctx, ...at(126, -44), 20, '#ff4458', 0.7);
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'signs', draw: signs, shadowOn: 'back', lightOn: 'back' },
  { name: 'bulbs', draw: bulbs, lightOn: ['signs', 'back'] },
  { name: 'front', draw: ride, shadowOn: 'back', lightOn: 'back' },
];
