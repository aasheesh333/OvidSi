// The front door of a new home stands open to the morning: mango-leaf toran, a brass pot of rice on the sill, rangoli, plants in the sun.

import {
  H,
  TAU,
  W,
  border,
  bouquet,
  brass,
  contactShadow,
  dapple,
  fbm,
  floret,
  garland,
  garlandFlowers,
  glow,
  godRays,
  gold,
  lathe,
  leaf,
  mandala,
  marigold,
  mirrored,
  model,
  noise,
  paste,
  pixels,
  plumb,
  pose,
  rectPath,
  relief,
  rgba,
  rng,
  sandstone,
  sheet,
  smooth,
  solid,
  spray,
  toran,
  variants,
  vignette,
} from '../kit/index.js';
import { pane, poly, soft, wallInto } from '../kit/moments-kit.js';

export const look = { names: ['The Mehra', 'family'], font: 'yeseva', ink: '#6a2414', scale: 1.0, nameBox: { x: 50, y: 40, w: 46 }, card: 'ivory' };

const CX = W / 2;
const DOOR = { l: 74, r: 316, top: 96, sill: 400 };
const EYE = 256;
const DEEP = 0.62;
const inRoom = (x, y, s = DEEP) => [CX + (x - CX) * s, EYE + (y - EYE) * s];
const SHADE = '#5a1d12';

/** What the open door shows: a pale, sunny, empty room. */
function interior({ ctx }) {
  const { l, r, top, sill } = DOOR;
  ctx.fillStyle = '#f6dfba';
  ctx.fillRect(0, 0, W, H);
  const a = inRoom(l - 20, top - 50);
  const b = inRoom(r + 20, sill);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const sun = Math.exp(-(((x - 150) / 120) ** 2) - ((y - 190) / 150) ** 2);
      const k = 1 + 0.022 * fbm(x * 0.012, y * 0.012, { seed: 5 });
      return [(244 + 11 * sun) * k, (222 + 24 * sun) * k, (184 + 42 * sun) * k];
    }),
  );
  // side walls and floor
  pane(ctx, [[l - 30, top - 60], a, [a[0], b[1]], [l - 30, sill + 20]], ['#d9a878', '#efcfa0'], [l, 0], [a[0], 0]);
  pane(ctx, [[r + 30, top - 60], [b[0], a[1]], b, [r + 30, sill + 20]], ['#f3d9ae', '#e2b583'], [b[0], 0], [r, 0]);
  pane(ctx, [[a[0], b[1]], b, [r + 30, sill + 24], [l - 30, sill + 24]], ['#e6c394', '#d8a672'], [0, b[1]], [0, sill + 20]);
  ctx.strokeStyle = rgba('#b67a4c', 0.35);
  ctx.lineWidth = 0.7;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(...inRoom(CX + i * 34, sill));
    ctx.lineTo(...inRoom(CX + i * 34, sill, 1.1));
    ctx.stroke();
  }
  for (const s of [0.68, 0.76, 0.87]) {
    ctx.beginPath();
    ctx.moveTo(...inRoom(l - 30, sill, s));
    ctx.lineTo(...inRoom(r + 30, sill, s));
    ctx.stroke();
  }
  // a window's worth of sun on the wall and on the floor
  soft(ctx, 2.2, (g) => {
    g.fillStyle = 'rgba(255,250,226,.62)';
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const x = 150 + i * 40;
        const y = 132 + j * 50 + i * 11;
        g.fill(
          new Path2D(
            poly([
              [x, y],
              [x + 36, y + 10],
              [x + 36, y + 56],
              [x, y + 46],
            ]),
          ),
        );
      }
    g.fillStyle = 'rgba(255,246,214,.8)';
    g.fill(new Path2D(poly([inRoom(150, sill, 0.66), inRoom(260, sill, 0.66), inRoom(300, sill, 0.95), inRoom(160, sill, 0.95)])));
  });
  relief({ x: a[0] - 2, y: b[1] - 10, w: b[0] - a[0] + 4, h: 12 })
    .raise(rectPath(a[0] - 2, b[1] - 7, b[0] - a[0] + 4, 7), { height: 1, bevel: 0.8 })
    .render(solid('#efd2a6', { wrap: 0.5 }))
    .draw(ctx);
  // two brass pots with young plants at the foot of the far wall
  const small = pot(
    [
      [0, 0],
      [7, 0],
      [10, -6],
      [10.6, -12],
      [8, -17],
      [9.4, -19],
      [8, -19],
    ],
    gold.k18(),
  );
  const green = variants(4, (i) => leaf({ size: 20, kind: 'plain', color: ['#7f9a58', '#6b8a4e'][i % 2], seed: i, bend: 0.2 * (i - 1.5) }));
  const rand = rng(3);
  for (const x of [a[0] + 15, b[0] - 15]) {
    for (const rot of [-0.7, -0.2, 0.25, 0.75])
      spray(ctx, green, {
        x,
        y: b[1] - 14,
        rot,
        length: 30,
        bend: rot,
        pairs: 3,
        scale: 0.62,
        rand,
        shadow: { dx: 3, dy: 3, blur: 3, alpha: 0.2, color: SHADE },
      });
    small.draw(ctx, x, b[1] + 3, { scale: 0.95, shadow: { dx: 4, dy: 2, blur: 4, alpha: 0.35, color: SHADE } });
  }
}
function pot(profile, material, paint, extra = []) {
  return model()
    .add(lathe(profile), { grid: [120, 160], material, paint, extra, move: pose({ rx: -0.12 }) })
    .render({ reach: 8 });
}

// ---- the front of the house ----

/** One door leaf drawn flat: planks, two sunk panels with a carved sun, brass studs and a ring. */
function doorLeaf() {
  const [w, h] = [112, DOOR.sill - DOOR.top];
  const s = sheet();
  const r = relief({ x: 0, y: 0, w, h });
  r.raise(rectPath(0, 0, w, h), { height: 3, bevel: 1.5 });
  for (const [y, tall] of [
    [14, 118],
    [150, 138],
  ]) {
    r.raise(rectPath(13, y, w - 26, tall), { height: 1.4, bevel: 1.6, inside: true });
    r.engrave(rectPath(19, y + 6, w - 38, tall - 12), { depth: 2.8, bevel: 2 });
    r.raise(
      (g) => {
        const c = [w / 2, y + tall / 2];
        floret(g, { x: c[0], y: c[1], r: 27, petals: 12, heart: 0.24, gap: 0.2 });
        for (const [dx, dy] of [
          [-22, -1],
          [22, -1],
          [-22, 1],
          [22, 1],
        ])
          floret(g, { x: c[0] + dx, y: c[1] + dy * (tall / 2 - 20), r: 7.5, petals: 6, heart: 0.3 });
      },
      { height: 1.8, bevel: 1.6, inside: true },
    );
  }
  r.raise(
    (g) => {
      for (const y of [7, 141, h - 7])
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          g.arc(10 + i * 18.4, y, 2.7, 0, TAU);
          g.fill();
        }
    },
    { height: 2.2, bevel: 2.4, material: 1 },
  );
  r.raise(
    (g) => {
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(w - 8, 158, 7, 0, TAU);
      g.stroke();
    },
    { height: 2.4, bevel: 1.2, material: 1 },
  );
  r.render([solid('#2f7d6d', { shine: 0.14, gloss: 18 }), brass()]).draw(s);
  return { s, w, h };
}
const clayPaint = { shade: '#6b2414', light: '#f2b68a', wrap: 0.4 };

function facade({ ctx }) {
  const { l, r, top, sill } = DOOR;
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const sun = 1 - Math.hypot(x - 30, y - 70) / 520;
      const k =
        0.9 +
        0.17 * sun +
        0.1 * fbm(x * 0.018, y * 0.018, { octaves: 5, seed: 9 }) +
        0.045 * noise(x * 0.16, y * 0.16, 3) -
        0.07 * smooth(330, 400, y);
      return [212 * k, 112 * k, 72 * k];
    }),
  );
  // plinth and steps
  const base = relief({ x: -6, y: sill - 46, w: W + 12, h: 90 })
    .raise(rectPath(-6, sill - 40, W + 12, 46), { height: 2, bevel: 1.6, material: 1 })
    .raise((g) => border(g, { x: -6, y: sill - 34, w: W + 12, h: 9, kind: 'petals' }), { height: 0.6, bevel: 0.8, inside: true, material: 2 })
    .raise(rectPath(l - 34, sill, r - l + 68, 13), { height: 5, bevel: 2.4, material: 2, flatten: 0 })
    .raise(rectPath(l - 54, sill + 13, r - l + 108, 17), { height: 3.4, bevel: 2, material: 2, flatten: 0, tone: -0.12 });
  base
    .render([solid('#d0704a', clayPaint), solid('#a94a2c', clayPaint), sandstone('#e9c79c')])
    .draw(ctx, 0, 0, { shadow: { dx: 4, dy: 5, blur: 5, alpha: 0.4, color: SHADE } });
  // ground tiles
  paste(
    ctx,
    pixels(W, H - sill - 30, (x, y) => {
      const d = 1 + y * 0.011;
      const u = (x - CX) / d / 42 + 40.5;
      const v = Math.log(1 + y * 0.02) * 4.4;
      const seam = Math.min(u % 1, 1 - (u % 1)) * 42 * d < 0.7 || Math.min(v % 1, 1 - (v % 1)) * 10 < 0.35;
      const k = (0.94 + 0.1 * noise(Math.floor(u) * 2.3, Math.floor(v) * 3.7, 4) + 0.04 * noise(x * 0.1, y * 0.2, 2)) * (seam ? 0.84 : 1);
      return [198 * k, 112 * k, 76 * k];
    }),
    { y: sill + 30 },
  );
  const under = ctx.createLinearGradient(0, sill + 30, 0, sill + 44);
  under.addColorStop(0, rgba(SHADE, 0.5));
  under.addColorStop(1, rgba(SHADE, 0));
  ctx.fillStyle = under;
  ctx.fillRect(l - 54, sill + 30, r - l + 108, 14);

  // white painted border around the door, as done by hand
  ctx.fillStyle = rgba('#fff1da', 0.86);
  const band = (g, length) => {
    border(g, { x: 0, y: 0, w: length, h: 7, kind: 'petals' });
    border(g, { x: 0, y: 9, w: length, h: 3.4, kind: 'beads', step: 6 });
  };
  const edge = 23;
  for (const [x, y, rot, length] of [
    [l - edge - 1, sill - 42, -Math.PI / 2, sill - 42 - top + edge + 12],
    [l - edge - 12, top - edge - 1, 0, r - l + 2 * edge + 24],
    [r + edge + 1, top - edge - 12, Math.PI / 2, sill - 42 - top + edge + 12],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, -1);
    band(ctx, length);
    ctx.restore();
  }

  // opening, leaves, frame
  const hole = rectPath(l, top, r - l, sill - top);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.fill(new Path2D(hole));
  ctx.restore();
  const { s, w, h } = doorLeaf();
  mirrored(ctx, (g, side) => {
    wallInto(g, s, { x0: l, x1: l + 27, s0: 1, s1: 0.82, horizon: EYE, ground: sill - EYE, w, h });
    pane(
      g,
      [
        [l, top],
        [l + 27, EYE - (EYE - top) * 0.82],
        [l + 27, EYE + (sill - EYE) * 0.82],
        [l, sill],
      ],
      side > 0 ? ['rgba(20,40,36,.5)', 'rgba(20,40,36,.12)'] : ['rgba(20,40,36,.24)', 'rgba(255,240,200,.16)'],
      [l, 0],
      [l + 27, 0],
    );
  });
  const timber = solid('#8a4a2a', { shine: 0.16, gloss: 24, shade: '#3c160d', light: '#dd9c66' });
  const jamb = relief({ x: l - 26, y: top - 30, w: r - l + 52, h: sill - top + 34 });
  const around = (grow) => `${rectPath(l - grow, top - grow, r - l + 2 * grow, sill - top + grow)}${hole}`;
  jamb.raise(around(17), { height: 4, bevel: 2 });
  jamb.raise(around(5), { height: 1.8, bevel: 1.4, inside: true });
  jamb.raise(
    (g) => {
      for (let y = top + 8; y < sill - 8; y += 19) for (const x of [l - 10.8, r + 10.8]) floret(g, { x, y, r: 5, petals: 6, heart: 0.26 });
      for (let x = l + 6; x < r; x += 19.2) floret(g, { x, y: top - 10.8, r: 5, petals: 6, heart: 0.26 });
    },
    { height: 1.3, bevel: 1.1, inside: true },
  );
  jamb.render(timber).draw(ctx, 0, 0, { shadow: { dx: 6, dy: 8, blur: 6, alpha: 0.46, color: SHADE } });
  tiles(ctx);

  const shadowLeaves = variants(4, (i) => leaf({ size: 30, kind: i % 2 ? 'plain' : 'mango', seed: i, bend: 0.3 }));
  dapple(ctx, shadowLeaves, { x: -20, y: 60, w: 110, h: 320, count: 34, scale: 1.5, color: '#7a2a1c', alpha: 0.3, blur: 3.4, angle: 2.2 });
  dapple(ctx, shadowLeaves, { x: 310, y: 120, w: 90, h: 240, count: 22, scale: 1.5, color: '#7a2a1c', alpha: 0.28, blur: 3.4, angle: 2.2, seed: 5 });
  godRays(ctx, { x: -30, y: -70, angle: 0.95, spread: 0.7, color: '#ffe9b8', alpha: 0.26, blur: 9 });
  vignette(ctx, { color: '#6a1e10', alpha: 0.34, clear: 0.5 });
}
/** The little tiled roof over the door. */
function tiles(ctx) {
  const rows = model();
  const clay = variants(5, (i) => solid(['#c4603a', '#b5522f', '#d0704a', '#bd5a36', '#a84a2c'][i], { wrap: 0.35, shine: 0.05 }));
  const rand = rng(12);
  for (let row = 2; row >= 0; row--)
    for (let i = -1; i < 19; i++) {
      const x = 12 + i * 21 + (row % 2) * 10.5 - 6;
      const y = 4 + row * 15;
      rows.add(
        (u, v) => {
          const a = (u - 0.5) * Math.PI;
          return [x + 10.5 + Math.sin(a) * (9.6 + v), y + v * 22, 6 * Math.cos(a) + row * 4 + v * 3];
        },
        {
          grid: [18, 10],
          material: rand.pick(clay),
          paint: (u, v, o) => {
            o.tone = v > 0.93 ? 0.2 : 0.05 * noise(u * 6, v * 9 + i, 4);
          },
        },
      );
    }
  rows.render({ inPlace: true, reach: 7 }).draw(ctx, 0, -14, { shadow: { dx: 9, dy: 15, blur: 8, alpha: 0.5, color: SHADE } });
}

// ---- greetings at the door ----

function welcome({ ctx }) {
  const { l, r, top, sill } = DOOR;
  const flowers = garlandFlowers({ size: 6.2 });
  const soften = { dx: 4, dy: 6, blur: 4, alpha: 0.34, color: SHADE };
  for (const x of [l - 9, r + 9]) {
    garland(ctx, plumb(x, top - 2, 118, 1), flowers, { pattern: 'ooyyo', step: 8.4, shadow: soften });
    leaf({ size: 26, kind: 'mango', color: '#4b7a35', bend: 0.1 }).draw(ctx, x, top + 116, { rot: Math.PI, shadow: soften });
  }
  toran(ctx, [l - 14, top - 10], [r + 14, top - 10], { sag: 13, flowers, drop: 5, step: 12.4 });

  // rangoli on the ground
  const colors = { a: '#fff6e4', b: '#f3a21c', c: '#d6234f', d: '#2f8f7c', e: '#f7cf4a' };
  const ring = (kind, n, r0, r1, c, extra = {}) => ({
    kind,
    n,
    r0,
    r1,
    ...(['ring', 'scallop'].includes(kind) ? { stroke: c } : { fill: c }),
    ...extra,
  });
  mandala(ctx, {
    x: CX,
    y: 496,
    r: 128,
    flat: 0.4,
    rings: [
      ring('scallop', 24, 0.9, 1, colors.a, { line: 1.6 }),
      ring('dot', 24, 0.86, 0.91, colors.a, { turn: 0.5 }),
      ring('petal', 24, 0.64, 0.86, colors.c),
      ring('petal', 24, 0.66, 0.8, colors.a),
      ring('ring', 1, 0.6, 0.63, colors.a),
      ring('petal', 16, 0.34, 0.6, colors.b, { width: 1.1 }),
      ring('petal', 16, 0.38, 0.54, colors.e),
      ring('ring', 1, 0.31, 0.335, colors.a),
      ring('petal', 8, 0.06, 0.31, colors.d, { width: 1.1 }),
      ring('petal', 8, 0.1, 0.25, colors.a),
      ring('dot', 1, -0.07, 0.07, colors.c),
    ],
  });

  planters(ctx);
  ricePot(ctx, CX, sill + 9);
}
function ricePot(ctx, x, y) {
  contactShadow(ctx, x + 9, y, 74, 11, { alpha: 0.55, color: SHADE });
  const urn = pot(
    [
      [0, 0],
      [13, 0],
      [14, -2],
      [10, -5],
      [14, -8],
      [25, -17],
      [28.5, -28],
      [25, -38],
      [16, -44],
      [14.5, -47],
      [16, -50],
      [22, -53],
      [23, -55],
      [21, -56],
    ],
    gold.k18(),
    (u, v, o) => {
      if (v > 0.5 && v < 0.52) {
        o.material = 1;
      }
      if (v > 0.655 && v < 0.675) {
        o.material = 1;
      }
      if (v > 0.53 && v < 0.645) {
        const q = ((((u * 26) % 1) + 1) % 1) - 0.5;
        const e = (v - 0.588) / 0.05;
        if (Math.abs(q) * 2 < 0.8 * (1 - e * e)) o.bump = 0.7;
      }
    },
    [solid('#c4202e', { shine: 0.1 })],
  );
  const rand = rng(6);
  const lid = { dx: 2, dy: 3, blur: 2.4, alpha: 0.35, color: SHADE };
  const betel = variants(5, (i) => leaf({ size: 25, kind: 'betel', color: ['#4f8a3c', '#5f9a44'][i % 2], bend: 0.08 * (i - 2), seed: i }));
  bouquet(
    ctx,
    [-1.25, 1.25, -0.72, 0.72, 0].map((rot, i) => ({ sprite: betel[i], x: x + rot * 9, y: y - 55, rot })),
    { shadow: lid },
  );
  urn.draw(ctx, x, y, { shadow: { dx: 6, dy: 3, blur: 5, alpha: 0.4, color: SHADE } });
  // heaped rice, grain by grain
  const mound = sheet();
  const heap = (q, a) => [x + 18.5 * q * Math.cos(a), y - 55 - 20 * Math.cos((q * Math.PI) / 2) ** 0.9 + 3.4 * q * Math.sin(a)];
  model()
    .add(
      (u, v) => [
        18.5 * v * Math.cos(u * TAU),
        -55 - 20 * Math.cos((v * Math.PI) / 2) ** 0.9 + 3.4 * v * Math.sin(u * TAU),
        18.5 * v * Math.sin(u * TAU),
      ],
      {
        grid: [60, 30],
        material: solid('#f4e6cc', { shade: '#b98e62', light: '#fffdf6', wrap: 0.5 }),
      },
    )
    .render({ reach: 6 })
    .draw(mound, x, y);
  for (let i = 0; i < 320; i++) grain(mound, ...heap(Math.sqrt(rand()) * 0.97, rand() * TAU), rand);
  paste(ctx, mound);
  for (let i = 0; i < 30; i++) grain(ctx, x + rand.around(0, 50), y + rand.range(-1, 4), rand);
  marigold({ size: 7, color: '#f58a12', seed: 3 }).draw(ctx, x, y - 75, { shadow: lid });
}
const grain = (g, x, y, rand) => {
  g.save();
  g.translate(x, y);
  g.rotate(rand.range(-1.2, 1.2));
  g.fillStyle = rand.chance(0.4) ? '#e0c8a0' : '#fffaf0';
  g.beginPath();
  g.ellipse(0, 0, 1.25, 0.5, 0, 0, TAU);
  g.fill();
  g.restore();
};
function planters(ctx) {
  const shadow = { dx: 5, dy: 6, blur: 5, alpha: 0.34, color: SHADE };
  const white = solid('#fff1dc', { wrap: 0.5 });
  const painted = (u, v, o) => {
    const z = (((u * 18) % 1) + 1) % 1;
    const t = (v - 0.46) / 0.13;
    if (Math.abs(v - 0.43) < 0.008 || Math.abs(v - 0.62) < 0.008) o.material = 1;
    else if (t > 0 && t < 1 && Math.abs(z - 0.5) * 2 < t) o.material = 1;
  };
  const clay = solid('#c8683e', clayPaint);
  const big = pot(
    [
      [0, 0],
      [20, 0],
      [24, -10],
      [31, -44],
      [33, -52],
      [36, -54],
      [36, -62],
      [31, -62],
    ],
    clay,
    painted,
    [white],
  );
  const rand = rng(21);
  // a young areca on the left
  const blade = variants(6, (i) =>
    leaf({ size: 40, kind: 'olive', color: ['#5d8a3e', '#77a04a', '#4b7a3c'][i % 3], seed: i, bend: 0.16 * (i - 2.5), fold: 0.5 }),
  );
  for (const [rot, length, bend, scale] of [
    [-0.75, 104, -0.8, 0.86],
    [0.7, 88, 0.9, 0.8],
    [-0.35, 138, -0.6, 0.95],
    [0.34, 120, 0.7, 0.9],
    [-0.02, 156, 0.25, 1],
    [-1.05, 70, -0.8, 0.7],
  ])
    spray(ctx, blade, { x: 26, y: 372, rot, length, bend, pairs: 8, scale, rand, stem: '#8aa04a', spread: 0.72, shadow });
  contactShadow(ctx, 34, 430, 86, 12, { alpha: 0.5, color: SHADE });
  big.draw(ctx, 26, 430, { shadow });
  // holy basil on the right, in its square pedestal
  const basil = variants(6, (i) =>
    leaf({ size: 15, kind: 'plain', color: ['#5f8f46', '#7da653', '#4d7c40'][i % 3], seed: i, bend: 0.16 * (i - 2.5) }),
  );
  const flowers = variants(2, (i) => leaf({ size: 9, kind: 'olive', color: '#8c6a9c', seed: i }));
  for (let i = 0; i < 19; i++) {
    const rot = (i / 18 - 0.5) * 2.5;
    spray(ctx, basil, {
      x: 362 + rot * 5,
      y: 366,
      rot,
      length: rand.range(46, 84) * (1 - 0.16 * Math.abs(rot)),
      bend: -rot * 0.35,
      pairs: 5,
      scale: 1,
      rand,
      stem: '#7c7a44',
      buds: { sprites: flowers, chance: 0.08 },
      shadow: { dx: 2, dy: 3, blur: 2.4, alpha: 0.3, color: '#2a3a1c' },
    });
  }
  const shrine = relief({ x: 322, y: 352, w: 84, h: 92, ss: 3 })
    .raise(rectPath(330, 372, 66, 54), { height: 4, bevel: 2 })
    .raise(rectPath(325, 362, 76, 11), { height: 6, bevel: 3 })
    .raise(rectPath(325, 424, 76, 10), { height: 6, bevel: 3 })
    .engrave('M348 420V398C348 388 358 386 363 378C368 386 378 388 378 398V420Z', { depth: 2.6, bevel: 1.4 })
    .raise(
      (g) => {
        border(g, { x: 325, y: 365, w: 76, h: 5, kind: 'diamonds' });
        floret(g, { x: 339, y: 390, r: 4.6, petals: 6 });
        floret(g, { x: 387, y: 390, r: 4.6, petals: 6 });
      },
      { height: 0.5, bevel: 0.6, inside: true, material: 1 },
    );
  contactShadow(ctx, 368, 434, 92, 12, { alpha: 0.5, color: SHADE });
  shrine.render([solid('#c05a36', clayPaint), white]).draw(ctx, 0, 0, { shadow });
  glow(ctx, 363, 410, 22, '#ffb552', 0.7);
  ctx.fillStyle = '#ffe7a4';
  ctx.beginPath();
  ctx.ellipse(363, 410, 2, 4.4, 0, 0, TAU);
  ctx.fill();
}

export const layers = [
  { name: 'back', draw: interior },
  { name: 'wall', draw: facade, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: welcome, shadowOn: ['wall', 'back'], lightOn: ['wall', 'back'] },
];
