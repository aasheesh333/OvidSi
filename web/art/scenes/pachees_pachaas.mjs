// Navy silk, a wreath with one silver and one golden branch, two linked rings where they meet, and a few small candles.

import {
  H,
  TAU,
  W,
  ball,
  border,
  bouquet,
  clamp,
  contactShadow,
  fbm,
  flame,
  glint,
  glow,
  glowing,
  gold,
  jasmine,
  lathe,
  leaf,
  mirrored,
  model,
  noise,
  paste,
  pearl,
  pixels,
  pose,
  rectPath,
  relief,
  ribbon,
  rng,
  rose,
  silk,
  silver,
  smooth,
  solid,
  sparks,
  swag,
  tassel,
  variants,
  vignette,
  zariBorder,
} from '../kit/index.js';

export const look = { names: ['Kiara', '&', 'Veer'], font: 'bodoni', ink: '#fbf1da', scale: 1.1, nameBox: { x: 50, y: 37, w: 46 }, card: 'night' };

const CX = W / 2;
const WREATH = { x: CX, y: 206, rx: 128, ry: 142 };
const RINGS = [CX, 350];
const TABLE = 408;
const DARK = '#03061a';
const shade = { dx: 4, dy: 6, blur: 5, alpha: 0.6, color: DARK };

/** Silk hung on the wall: calm in the middle, deep folds towards the sides. */
function cloth({ ctx }) {
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const away = smooth(70, 210, Math.hypot((x - CX) * 1.15, (y - 205) * 0.8));
      const bend = 26 * fbm(x * 0.006, y * 0.005, { seed: 4 }) + Math.abs(x - CX) * 0.05;
      const q = (x + bend * 2.2 + (y - 60) * 0.1 * Math.sign(x - CX)) * 0.094;
      const fold = Math.sin(q + 1.6 * noise(x * 0.012, y * 0.004, 7));
      const crest = Math.max(0, fold) ** 2.4;
      const key = clamp(1.05 - Math.hypot(x - 90, y - 110) / 430);
      const sheen = 0.16 * fbm(x * 0.008 + 2, y * 0.01, { seed: 9 });
      const k = 0.3 + 0.34 * key + sheen + away * (0.34 * crest - 0.2 * Math.max(0, -fold)) * (0.5 + 0.7 * key);
      const thread = 1 + 0.018 * Math.sin((x - y) * 4.2);
      return [(7 + 44 * k ** 1.6) * thread, (12 + 60 * k ** 1.4) * thread, (32 + 106 * k) * thread];
    }),
  );
  glow(ctx, CX, 200, 170, '#7f97d8', 0.2);
  // the table, its edge and its runner
  paste(
    ctx,
    pixels(W, H - TABLE, (x, y) => {
      const ripple = Math.sin(x * 0.11 + 1.8 * noise(x * 0.02, 3, 2));
      const face = smooth(14, 20, y);
      const k = face ? 0.34 + 0.2 * ripple - 0.16 * smooth(20, 150, y) : 0.62 - y * 0.012;
      return [7 + 36 * k, 11 + 50 * k, 32 + 88 * k];
    }),
    { y: TABLE },
  );
  const hem = relief({ x: -4, y: TABLE - 2, w: W + 8, h: 150 });
  hem
    .raise(rectPath(-4, TABLE + 15, W + 8, 1.6), { height: 0.8, bevel: 0.7 })
    .raise((g) => border(g, { x: -4, y: TABLE + 18, w: W + 8, h: 9, kind: 'petals' }), { height: 0.8, bevel: 0.9, material: 1 })
    .raise(rectPath(-4, TABLE + 29, W + 8, 1.6), { height: 0.8, bevel: 0.7 });
  hem
    .raise((g) => border(g, { x: -4, y: H - 38, w: W + 8, h: 12, kind: 'petals' }), { height: 0.8, bevel: 0.9, material: 1 })
    .raise(rectPath(-4, H - 42, W + 8, 1.6), { height: 0.8, bevel: 0.7 })
    .raise(rectPath(-4, H - 23, W + 8, 1.6), { height: 0.8, bevel: 0.7 });
  hem.render([gold.k18({ lift: -0.06 }), silver({ lift: -0.1 })]).draw(ctx, 0, 0, { shadow: { dx: 0.6, dy: 1.2, blur: 1, alpha: 0.6, color: DARK } });
  glow(ctx, 62, TABLE - 4, 120, '#ffb66a', 0.5, { flat: 0.35 });
  glow(ctx, W - 62, TABLE - 4, 120, '#ffb66a', 0.5, { flat: 0.35 });
  glow(ctx, 50, TABLE - 60, 130, '#ffa860', 0.34);
  glow(ctx, W - 50, TABLE - 60, 130, '#ffa860', 0.34);
  vignette(ctx, { color: DARK, alpha: 0.72, clear: 0.42 });
}

// ---- the wreath ----

/** One branch from the rings up to the crown: paired leaves of metal, berries between them. */
function branch(ctx, side, metal, berry, seed) {
  const rand = rng(seed);
  const at = (t) => {
    const a = Math.PI / 2 - side * (0.16 + t * (Math.PI - 0.36));
    return [
      WREATH.x + WREATH.rx * Math.cos(a),
      WREATH.y + WREATH.ry * Math.sin(a),
      Math.atan2(-side * WREATH.ry * Math.cos(a), side * WREATH.rx * Math.sin(a)),
    ];
  };
  const stem = Array.from({ length: 60 }, (_, i) => at(i / 59).slice(0, 2));
  const twig = relief({ x: side < 0 ? 40 : CX - 10, y: 50, w: 160, h: 310 }).raise((g) => ribbon(g, stem, (t) => 3.4 - 2.2 * t), {
    height: 1.6,
    bevel: 1.2,
  });
  twig.render(metal()).draw(ctx, 0, 0, { shadow: shade });
  const leaves = variants(9, (i) =>
    leaf({ size: 42, kind: i % 2 ? 'plain' : 'mango', material: metal(), seed: i + seed, bend: 0.15 * (i - 4), turn: 0.18 * (i - 4), fold: 0.46 }),
  );
  const n = 27;
  const put = (i, s, spread, size) => {
    const t = (i + 0.4) / n;
    const [x, y, a] = at(t);
    rand
      .pick(leaves)
      .draw(ctx, x, y, {
        rot: a + Math.PI / 2 + s * spread * rand.range(0.9, 1.1),
        scale: size * (1 - 0.4 * t) * rand.range(0.92, 1.08),
        shadow: shade,
      });
  };
  // three rows: wide leaves outside, shorter inside, a last row lying along the stem
  for (let i = 0; i < n; i++) put(i, -side, 0.95, 1.12);
  for (let i = 0; i < n; i++) put(i, side, 0.72, 0.8);
  for (let i = 0; i < n; i += 2) put(i, i % 4 ? 1 : -1, 0.3, 0.82);
  for (let i = 1; i < n; i += 4) {
    const t = (i + 0.9) / n;
    const [x, y, a] = at(t);
    for (const [along, off] of [
      [-3, 2.5],
      [3, 3.5],
      [0.5, -3],
    ]) {
      const [c, q] = [Math.cos(a), Math.sin(a)];
      berry.draw(ctx, x + c * along - q * off, y + q * along + c * off, {
        scale: 1 - 0.3 * t,
        shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.6, color: DARK },
      });
    }
  }
  const [x, y, a] = at(1);
  leaves[3].draw(ctx, x, y, { rot: a + Math.PI / 2, scale: 0.66, shadow: shade });
}
const whiteGold = (o) => silver({ lift: 0.05, shine: 0.34, ...o });
/** Two wedding bands, truly linked: both are in one model, so each passes through the other. */
function bands(ctx) {
  const m = model();
  const hoop = (material, edge, move) =>
    m.add(
      (u, v) => {
        const a = u * TAU;
        const b = v * TAU;
        const r = 33 + 2.1 * Math.cos(b);
        return [r * Math.cos(a), r * Math.sin(a), 5.2 * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.7];
      },
      {
        grid: [180, 48],
        material,
        extra: [edge],
        move,
        paint: (u, v, o) => {
          // a beaded line near each rim
          const side = Math.abs(Math.sin(v * TAU));
          if (Math.cos(v * TAU) > 0 && side > 0.62 && side < 0.86) {
            o.bump = 0.5 * Math.abs(Math.sin(u * TAU * 46));
            o.material = 1;
          }
        },
      },
    );
  hoop(whiteGold(), silver({ lift: -0.08 }), pose({ rx: 0.34, ry: -0.62, x: -19 }));
  hoop(gold.k22({ shine: 0.4 }), gold.k22({ lift: -0.1 }), pose({ rx: 0.34, ry: 0.62, x: 19 }));
  m.render({ reach: 8 }).draw(ctx, ...RINGS, { shadow: { dx: 7, dy: 10, blur: 6, alpha: 0.65, color: DARK } });
  glint(ctx, RINGS[0] - 40, RINGS[1] - 20, 15);
  glint(ctx, RINGS[0] + 33, RINGS[1] - 27, 12);
}
function wreath({ ctx }) {
  const bead = (material) =>
    model()
      .add(ball(3.3), { grid: [26, 20], material })
      .render({ reach: 3 });
  branch(ctx, 1, gold.k18, bead(pearl()), 4);
  branch(ctx, -1, whiteGold, bead(pearl()), 9);
  const ivory = (i, size) => rose({ size, base: '#d9b99a', tip: '#fffaf0', seed: i, turn: 0.2 * ((i % 3) - 1), tilt: 0.3 });
  const green = variants(4, (i) =>
    leaf({ size: 40, kind: 'plain', material: i % 2 ? gold.k18() : whiteGold(), seed: i + 30, bend: 0.2 * (i - 1.5) }),
  );
  const star = variants(3, (i) => jasmine({ size: 11, petals: 5 + (i % 2), seed: i + 3, base: '#c9c6b4', tilt: 0.3 }));
  const [x, y] = [RINGS[0], RINGS[1] - 30];
  bouquet(
    ctx,
    [
      { sprite: green[0], x: x - 34, y, rot: -1.5 },
      { sprite: green[1], x: x + 34, y, rot: 1.5 },
      { sprite: green[2], x: x - 42, y: y + 6, rot: -2.2 },
      { sprite: green[3], x: x + 42, y: y + 6, rot: 2.2 },
      { sprite: green[2], x: x - 22, y: y - 6, rot: -0.5, scale: 0.8 },
      { sprite: green[1], x: x + 22, y: y - 6, rot: 0.5, scale: 0.8 },
      { sprite: ivory(3, 21), x: x - 46, y: y - 4 },
      { sprite: ivory(5, 21), x: x + 46, y: y - 4 },
      { sprite: ivory(8, 16), x: x - 72, y: y - 20 },
      { sprite: ivory(2, 16), x: x + 72, y: y - 20 },
      { sprite: ivory(6, 25), x, y: y - 2 },
      { sprite: star[0], x: x - 24, y: y + 8 },
      { sprite: star[1], x: x + 25, y: y + 9 },
      { sprite: star[2], x: x - 60, y: y + 12, scale: 0.9 },
      { sprite: star[0], x: x + 61, y: y + 12, scale: 0.9 },
    ],
    { shadow: shade },
  );
  bands(ctx);
}

// ---- candles and drapes ----

/** A short candle in a metal cup, standing on the origin. */
function candle({ h = 40, r = 8, cup }) {
  const wax = solid('#f6e8cf', { shade: '#a9744a', light: '#fffdf4', wrap: 0.7, shine: 0.06 });
  const warm = glowing(['#e89a4a', '#ffd596', '#fff0cc', '#fffaf0']);
  return model()
    .add(
      lathe(
        [
          [0, 0],
          [r * 1.3, 0],
          [r * 1.35, -1.4],
          [r * 0.7, -3],
          [r * 0.6, -6],
          [r * 1.3, -10],
          [r * 1.5, -14],
          [r * 1.42, -14.6],
          [r * 1.1, -12],
        ],
        { smoothed: false },
      ),
      { grid: [70, 90], material: cup, move: pose({ rx: -0.16 }) },
    )
    .add(
      lathe(
        [
          [r, -11],
          [r, -h + 1.4],
          [r * 0.9, -h],
          [r * 0.6, -h + 1.6],
          [0, -h + 1.8],
        ],
        { smoothed: false },
      ),
      {
        grid: [60, 90],
        material: wax,
        extra: [warm],
        move: pose({ rx: -0.16 }),
        paint: (u, v, o) => {
          if (v > 0.2 && v < 0.46 + 0.04 * Math.sin(u * 18)) {
            o.tone = 0.2 * (v - 0.2);
          }
          if (v > 0.9) o.material = 1;
        },
      },
    )
    .render({ reach: 6 });
}
function near({ ctx }) {
  const set = [
    [28, 420, 74, 9, 0],
    [58, 426, 50, 8.5, 1],
    [88, 430, 32, 8.5, 0],
    [W - 28, 420, 74, 9, 1],
    [W - 58, 426, 50, 8.5, 0],
    [W - 88, 430, 32, 8.5, 1],
  ];
  for (const [x, y, h, r, metal] of set) {
    contactShadow(ctx, x + 3, y, r * 4, 7, { alpha: 0.6, color: DARK });
    candle({ h, r, cup: metal ? gold.k18() : whiteGold() }).draw(ctx, x, y, { shadow: shade });
    glow(ctx, x, y - h + 4, r * 1.9, '#ffb45a', 0.7);
    ctx.strokeStyle = '#4a2a18';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y - h + 2);
    ctx.lineTo(x, y - h - 2);
    ctx.stroke();
    flame(ctx, x, y - h - 1, 15, { lean: 0.03, halo: 0.9 });
  }
  const navy = silk('#1b2b60');
  const trim = { material: gold.k18(), weave: zariBorder('plain'), size: 0.12 };
  const drape = { dx: 4, dy: 10, blur: 8, alpha: 0.6, color: DARK };
  mirrored(ctx, (g, s) =>
    swag(g, { x: -30, y: -26, w: 232, drop: 66, folds: 5, depth: 7, material: navy, trim, seed: s > 0 ? 2 : 6, shadow: drape }),
  );
  tassel({ h: 46, material: gold.k18(), cord: 10 }).draw(ctx, CX, -6, { shadow: drape });
  sparks(ctx, { count: 26, box: [20, 80, 350, 300], color: '#ffe2a8', size: [0.3, 0.8], avoid: [CX, 206, 104, 92], seed: 5 });
}

export const layers = [
  { name: 'back', draw: cloth },
  { name: 'wreath', draw: wreath, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: near, shadowOn: ['wreath', 'back'], lightOn: ['wreath', 'back'] },
];
