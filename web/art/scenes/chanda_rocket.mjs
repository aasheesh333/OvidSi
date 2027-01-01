// A clay rocket leaving a small moon base: ringed planets, puffed stars, a trail of dough-soft smoke, deep blue night.

import { H, TAU, W, clamp, curve, fbm, glow, lathe, model, paste, pixels, pose, ramp, rng, smooth, stars, tube, vignette } from '../kit/index.js';
import { clay, disc, puff, starShape, thumbed, toybox } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'baloo', ink: '#fff1cf', scale: 1.9, nameBox: { x: 44, y: 45, w: 46 }, card: 'night' };

const CREAM = '#fbeed2';
const CORAL = '#f2694f';
const TEAL = '#3fb8b4';
const BUTTER = '#fbc94d';
const LILAC = '#a58be8';
const PINK = '#f59ab0';
const night = (color, o) => clay(color, { shade: '#3a2f86', ...o });
const drop = { dx: 6, dy: 9, blur: 7, alpha: 0.5, color: '#080b35' };
const plain = ([x, y, z]) => [x, y, -z];
const round = (r, y = 0, n = 18) => Array.from({ length: n + 1 }, (_, i) => [r * Math.sin((i / n) * Math.PI), y - r * Math.cos((i / n) * Math.PI)]);

function space({ ctx }) {
  const table = ramp(['#0b1145', '#142069', '#24348f', '#4145a8', '#7a5fba', '#c983b4']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const swirl = fbm(x * 0.006 + y * 0.004, y * 0.009 - x * 0.004, { octaves: 4, seed: 4 });
      const k = Math.round(clamp(y / 470 + swirl * 0.13) * 255) * 3;
      const milk = 26 * smooth(0.05, 0.5, fbm(x * 0.008 + 5, y * 0.012 + x * 0.007, { octaves: 5, seed: 9 })) * smooth(460, 120, y);
      return [table[k] + milk * 0.7, table[k + 1] + milk * 0.75, table[k + 2] + milk];
    }),
  );
  glow(ctx, 40, 30, 260, '#6d7df0', 0.3);
  stars(ctx, { count: 120, box: [0, 0, W, 360], size: [0.3, 1.1] });
  const r = rng(12);
  const bead = [BUTTER, CREAM, PINK].map((c) =>
    puff({ x: -4, y: -4, w: 8, h: 8 })
      .add(disc(0, 0, 2.6), { material: night(c) })
      .render(),
  );
  for (let i = 0; i < 34; i++) {
    const [x, y] = [r.range(6, W - 6), r.range(8, 350)];
    if (((x - 184) / 120) ** 2 + ((y - 256) / 62) ** 2 > 1)
      r.pick(bead).draw(ctx, x, y, { scale: r.range(0.4, 0.95), shadow: { dx: 1.5, dy: 2, blur: 2, alpha: 0.5, color: '#080b35' } });
  }
}

/** A banded ball with a ring of pressed clay rolls. */
function ringed({ r, color, band, ring, tilt = -0.36, lean = -0.32 }) {
  const m = model().add(lathe(round(r)), {
    grid: [70, 60],
    material: night(color),
    extra: [night(band)],
    move: pose({ rx: tilt, rz: lean }),
    paint: (u, v, out) => {
      const wave = v + 0.012 * Math.sin(u * 19) + 0.008 * Math.sin(u * 41 + 2);
      if ([0.24, 0.44, 0.68].some((at, i) => Math.abs(wave - at) < [0.045, 0.06, 0.035][i])) out.material = 1;
      out.bump = thumbed(u * 200, v * 100);
    },
  });
  ring.forEach((c, i) => {
    const mid = r * (1.38 + i * 0.2);
    m.add(
      (u, v) => {
        const a = v * TAU;
        const q = mid + r * 0.1 * Math.cos(u * TAU);
        return [q * Math.cos(a), r * 0.045 * Math.sin(u * TAU), q * Math.sin(a)];
      },
      { grid: [14, 160], material: night(c), move: pose({ rx: tilt, rz: lean }) },
    );
  });
  return m.render({ reach: r * 0.5 });
}

/** A ball with thumb-pressed craters. */
const cratered = (r, color, dark) =>
  [
    [-0.3, -0.25, 0.26],
    [0.38, 0.05, 0.2],
    [-0.1, 0.45, 0.17],
    [0.15, -0.55, 0.13],
    [-0.62, 0.2, 0.13],
  ]
    .reduce(
      (toy, [x, y, q]) => toy.stick(disc(x * r, y * r, q * r), { material: night(dark), puff: -0.35 }),
      puff({ x: -r - 3, y: -r - 3, w: r * 2 + 6, h: r * 2 + 6 }).add(disc(0, 0, r), { material: night(color), bump: thumbed }),
    )
    .render();

function planets({ ctx }) {
  const star = (r, color) =>
    puff({ x: -r - 2, y: -r - 2, w: r * 2 + 4, h: r * 2 + 4 })
      .add(starShape({ r, round: 0.3 }), { material: night(color, { shine: 0.24 }), puff: 0.8, bump: thumbed })
      .render();
  const saturn = ringed({ r: 40, color: '#f7a35c', band: '#fbd08c', ring: [PINK, CREAM, LILAC] });
  glow(ctx, 76, 92, 110, '#ff9c6b', 0.3);
  saturn.draw(ctx, 78, 96, { shadow: drop });
  cratered(17, TEAL, '#2f8f99').draw(ctx, 192, 52, { shadow: drop });
  cratered(23, LILAC, '#7a62c9').draw(ctx, 36, 252, { shadow: drop });
  cratered(12, PINK, '#d8718f').draw(ctx, 364, 276, { shadow: drop });
  const big = star(17, BUTTER);
  const small = star(11, CREAM);
  for (const [s, x, y, rot, scale] of [
    [big, 152, 126, -0.2, 1],
    [small, 228, 128, 0.25, 0.9],
    [small, 20, 168, 0.3, 1],
    [big, 72, 318, 0.24, 0.9],
    [small, 148, 340, -0.24, 0.8],
    [small, 374, 206, -0.2, 0.9],
    [big, 284, 46, 0.3, 0.86],
    [small, 128, 26, 0.1, 0.8],
  ]) {
    glow(ctx, x, y, 38 * scale, '#ffd678', 0.4);
    s.draw(ctx, x, y, { rot, scale, shadow: drop });
  }
}

/** The moon underfoot, with craters pushed in and their rims pushed up. */
function ground(ctx) {
  const r = rng(21);
  const pits = [
    [60, 452, 30],
    [214, 428, 25],
    [330, 462, 36],
    [150, 500, 44],
    [268, 520, 26],
    [20, 520, 24],
    [380, 418, 15],
    [122, 424, 11],
    ...Array.from({ length: 16 }, () => [r.range(-5, W + 5), r.range(410, 560), r.range(4, 9)]),
  ];
  const top = (x) => 384 + ((x - 205) ** 2 / 2) * 0.00125;
  const dent = (x, y) => {
    let h = 2.2 * fbm(x * 0.022, y * 0.03, { octaves: 3, seed: 3 }) + 0.4 * fbm(x * 0.16, y * 0.2, { octaves: 2, seed: 5 });
    for (const [cx, cy, q] of pits) {
      const d = Math.hypot(x - cx, (y - cy) * 2.3) / q;
      if (d < 1.7) h += q * (0.17 * Math.exp(-((d - 1) ** 2) * 22) - 0.3 * smooth(1, 0.2, d));
    }
    return h;
  };
  model()
    .add(
      (u, v) => {
        const x = -14 + u * (W + 28);
        const y = top(x) + v * v * (H + 8 - top(x));
        return [x, y, 230 * Math.sin(Math.acos(1 - v * v * 0.62)) + 2];
      },
      {
        grid: [60, 60],
        material: night('#f0d3a8', { shade: '#7a5cb0', shine: 0.03 }),
        paint: (u, v, out) => {
          const x = -14 + u * (W + 28);
          const y = top(x) + v * v * (H + 8 - top(x));
          out.bump = dent(x, y);
          out.tone = 0.1 - 0.75 * smooth(0.18, 0.75, v);
        },
      },
    )
    .render({ ss: 2, reach: 16, inPlace: true })
    .draw(ctx, 0, 0);
}

function base(ctx) {
  const m = model();
  const toys = toybox(m, plain);
  const coral = night(CORAL);
  const window = clay('#ffc23d', { glow: 1 });
  const dome = (x, y, z, r, color) =>
    toys.turned({
      x,
      y,
      z,
      profile: [
        [0, -r],
        [r * 0.4, -r * 0.92],
        [r * 0.75, -r * 0.67],
        [r * 0.95, -r * 0.3],
        [r, -r * 0.05],
        [r * 1.07, 0],
        [r * 1.09, r * 0.07],
        [r, r * 0.12],
      ],
      material: night(color),
      grid: [80, 70],
      extra: [coral],
      paint: (u, v, out) => {
        if (v > 0.84) out.material = 1;
        out.bump = thumbed(u * 260, v * 120);
      },
    });
  const port = (x, y, z, r) => {
    m.add(
      (u, v) => {
        const a = v * TAU;
        const q = r + r * 0.26 * Math.cos(u * TAU);
        return [x + q * Math.cos(a), y + q * Math.sin(a), z + r * 0.26 * Math.sin(u * TAU)];
      },
      { grid: [14, 60], material: night(TEAL) },
    );
    m.add((u, v) => [x + r * v * Math.cos(u * TAU), y + r * v * Math.sin(u * TAU), z + 1.5 * (1 - v * v)], { grid: [40, 8], material: window });
  };
  const mast = (points, r) => m.add(tube(points, r), { grid: [14, 10], material: night(TEAL) });
  m.add(
    tube(
      [
        [80, 398, 4],
        [112, 394, 12],
        [146, 402, 8],
      ],
      11,
    ),
    {
      grid: [28, 70],
      material: night(LILAC),
      paint: (u, v, out) => {
        out.bump = 0.9 * Math.sin(v * 52);
      },
    },
  );
  dome(56, 404, 0, 46, CREAM);
  dome(146, 407, 4, 26, '#ffd3c2');
  port(40, 376, 39, 10);
  port(74, 380, 39, 7.5);
  port(145, 391, 27, 7.5);
  mast(
    [
      [56, 362, 0],
      [56, 338, 0],
    ],
    2,
  );
  toys.turned({ x: 56, y: 335, profile: round(5.4), material: coral });
  mast(
    [
      [154, 384, 0],
      [159, 364, 0],
    ],
    1.8,
  );
  m.add(
    lathe([
      [0, 0],
      [6, -1],
      [12, -5],
      [14, -9],
      [12.6, -9],
      [6, -3],
      [0, -2],
    ]),
    { grid: [50, 40], material: night(PINK), move: pose({ x: 159, y: 362, rx: -0.5, rz: 0.55 }) },
  );
  m.render({ reach: 14, inPlace: true }).draw(ctx, 0, 0, { shadow: { dx: 10, dy: 5, blur: 6, alpha: 0.5, color: '#4a3286' } });
  for (const [x, y, r] of [
    [40, 376, 46],
    [74, 380, 34],
    [145, 391, 34],
  ])
    glow(ctx, x, y, r, '#ffb640', 0.5);
}

/** A present rolled from clay. */
function gift(ctx, x, y, w, color, band) {
  const m = model();
  const toys = toybox(m, plain);
  const turn = 0.5;
  const tilt = (p) => pose({ x, y, rx: -0.3 })(plain(p));
  const box = toybox(m, tilt).box;
  box({ z: 0, w, h: w * 0.72, d: w, r: 2.4, turn, material: night(color) });
  box({ z: 0, y: -w * 0.7, w: w * 1.12, h: w * 0.24, d: w * 1.12, r: 2.2, turn, material: night(color) });
  for (const [bw, bd] of [
    [w * 0.24, w * 1.17],
    [w * 1.17, w * 0.24],
  ])
    box({ z: 0, w: bw, h: w * 0.97, d: bd, r: 1.4, turn, material: night(band) });
  for (const s of [-1, 1])
    m.add(
      tube(
        [
          [x, y - w * 0.98, 4],
          [x + s * w * 0.3, y - w * 1.34, 4],
          [x + s * w * 0.5, y - w * 1.06, 4],
          [x, y - w * 0.97, 4],
        ],
        w * 0.075,
      ),
      { grid: [12, 50], material: night(band) },
    );
  toys.turned({ x, y: y - w * 0.97, z: -5, profile: round(w * 0.11), material: night(band) });
  m.render({ reach: 6, inPlace: true }).draw(ctx, 0, 0, { shadow: { dx: 6, dy: 3, blur: 4, alpha: 0.5, color: '#5a4390' } });
}

/** Nose at the top, foot of the nozzle at the origin. */
function rocket(lean) {
  const m = model();
  const move = pose({ rz: lean, ry: -0.3, rx: 0.1 });
  const paintBands = (u, v, out) => {
    out.bump = thumbed(u * 150, v * 170);
    if (v < 0.27) out.material = 1;
    else if (v < 0.3 || (v > 0.8 && v < 0.84)) out.material = 2;
  };
  const body = [
    [0, -150],
    [5, -146],
    [14, -132],
    [23, -112],
    [28.5, -88],
    [29.5, -64],
    [26.5, -40],
    [20, -20],
    [17, -14],
    [0, -14],
  ];
  m.add(lathe(body), { grid: [80, 110], material: night(CREAM), extra: [night(CORAL), night(TEAL)], paint: paintBands, move });
  m.add(
    lathe([
      [0, -16],
      [12, -15],
      [15, -8],
      [17.5, 0],
      [12, 0],
      [0, -4],
    ]),
    { grid: [50, 30], material: night('#6f66c4'), move },
  );
  m.add(lathe(round(4.6, -152)), { grid: [24, 20], material: night(BUTTER), move });
  const fin = [
    [24, -52],
    [33, -40],
    [43, -22],
    [46, -4],
    [44, 2],
    [38, 0],
    [30, -10],
    [20, -20],
  ];
  for (const a of [0.45, 0.45 + TAU / 3, 0.45 + (2 * TAU) / 3]) {
    const turn = (p) => move(pose({ ry: a })(p));
    const at = curve(fin.concat([fin[0]]), 60);
    for (const side of [-1, 1])
      m.add(
        (u, v) => {
          const q = at[Math.round(u * 60)];
          const k = Math.sqrt(Math.max(0, 1 - v * v));
          return [30 + (q[0] - 30) * v, -24 + (q[1] + 24) * v, side * 4.6 * k];
        },
        { grid: [60, 14], material: night(CORAL), move: turn },
      );
  }
  const face = (p) => move(pose({ ry: 0.22 })(p));
  m.add(
    (u, v) => {
      const a = v * TAU;
      const q = 12.5 + 3.4 * Math.cos(u * TAU);
      return [q * Math.cos(a), -84 + q * Math.sin(a), 27 + 3.4 * Math.sin(u * TAU)];
    },
    { grid: [18, 80], material: night(BUTTER), move: face },
  );
  m.add((u, v) => [11 * v * Math.cos(u * TAU), -84 + 11 * v * Math.sin(u * TAU), 27.5 + 4 * (1 - v * v)], {
    grid: [50, 14],
    material: night('#4fa9e0', { shine: 0.7, gloss: 50 }),
    move: face,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    m.add(lathe(round(1.2)), {
      grid: [10, 10],
      material: night(CORAL),
      move: (p) => face([p[0] + 12.5 * Math.cos(a), p[1] - 84 + 12.5 * Math.sin(a), p[2] + 30]),
    });
  }
  return m.render({ reach: 12 });
}

function launch({ ctx }) {
  ground(ctx);
  base(ctx);
  gift(ctx, 198, 414, 24, TEAL, CREAM);
  gift(ctx, 226, 418, 17, CORAL, BUTTER);

  // Smoke: the further from the rocket, the wider and the paler.
  const foot = [300, 212];
  const path = curve([foot, [294, 250], [297, 296], [310, 340], [314, 392]], 60);
  const r = rng(6);
  const tones = ['#ffcf8d', '#fdd3b4', '#f6d2d2', '#ecd3e6', '#e0d2f3'];
  const puffs = [];
  for (let i = 0; i < 34; i++) {
    const t = (i / 33) ** 0.9;
    const [x, y] = path[Math.round(9 + t * 51)];
    const size = 7 + t * t * 19;
    puffs.push([x + size * 0.85 * Math.sin(i * 2.3) * r.range(0.5, 1), y + r.range(-3, 3), size * r.range(0.6, 1.12), t]);
  }
  for (let i = 0; i < 20; i++) {
    const at = r.range(-1, 1);
    puffs.push([316 + at * 74, 412 - 16 * (1 - at * at) + r.range(-8, 10), r.range(10, 23) * (1 - 0.3 * Math.abs(at)), 1]);
  }
  const smoke = puff({ x: 200, y: 200, w: 215, h: 260, ss: 2 });
  const soft = (a, b) => 1.6 * fbm(a * 0.09, b * 0.09, { octaves: 3, seed: 4 });
  for (const [x, y, q, t] of puffs)
    smoke.add(disc(x, y, q), {
      base: r.range(0, 7) + t * 5,
      puff: 0.8,
      material: night(tones[Math.min(4, Math.floor(t * 4.9))], { shade: '#a487d6', shine: 0.03, wrap: 0.75, occlude: 0.5 }),
      bump: soft,
    });
  smoke
    .melt(1.7)
    .render({ reach: 12 })
    .draw(ctx, 0, 0, { shadow: { dx: 6, dy: 6, blur: 7, alpha: 0.4, color: '#1c1458' } });

  const lean = 0.27;
  const flame = (w, h) => `M0 -3C${w} 0 ${w * 0.9} ${h * 0.45} 0 ${h}C${-w * 0.9} ${h * 0.45} ${-w} 0 0 -3Z`;
  const fire = puff({ x: -20, y: -8, w: 40, h: 60 })
    .add(flame(18, 48), { material: clay('#ff6a3a', { glow: 1, lift: -0.2 }) })
    .stick(flame(12, 34), { material: clay('#ffa02e', { glow: 1, lift: -0.16 }) })
    .stick(flame(7, 21), { material: clay('#ffe066', { glow: 1, lift: -0.1 }) })
    .render();
  glow(ctx, foot[0], foot[1] + 16, 92, '#ffb057', 0.75);
  fire.draw(ctx, foot[0], foot[1], { rot: lean });
  rocket(lean).draw(ctx, foot[0], foot[1], { scale: 1.02, shadow: { dx: 10, dy: 13, blur: 9, alpha: 0.5, color: '#080b35' } });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  vignette(ctx, { color: '#0d0f46', alpha: 0.5, clear: 0.5 });
  ctx.restore();
}

export const layers = [
  { name: 'back', draw: space },
  { name: 'planets', draw: planets, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: launch, shadowOn: ['planets', 'back'], lightOn: ['planets', 'back'] },
];
