// A jungle cut from paper, sheet behind sheet: an elephant, a toucan, a tiger cub and a giraffe look out around a gold-rimmed sun.

import { H, TAU, W, glow, gold, mirrored, mix, paste, pixels, ramp, relief, rng, clamp, vignette } from '../kit/index.js';
import { card, disc, limb, taper } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'baloo', ink: '#1d4a35', scale: 1.9, nameBox: { x: 50, y: 42, w: 50 } };

const SUN = { x: W / 2, y: 232, r: 112 };
const GREENS = ['#d3e8a4', '#a3d183', '#62b072', '#2f8a63', '#155a4b'];
const CORAL = '#f4694c';
const SHADE = '#0b3a36';
const INK = '#24333a';
const turned = (x, y, rot, draw) => (g) => {
  g.translate(x, y);
  g.rotate(rot);
  draw(g);
};
const path = (d) => (g) => g.fill(new Path2D(d));
const gap = (g, draw) => {
  g.globalCompositeOperation = 'destination-out';
  draw(g);
  g.globalCompositeOperation = 'source-over';
};

// ---- leaves: each grows upwards from the origin, s tall ----

const LEAVES = {
  monstera: (s) => (g) => {
    g.beginPath();
    g.moveTo(0, -s * 0.06);
    g.bezierCurveTo(s * 0.3, s * 0.12, s * 0.56, -s * 0.16, s * 0.46, -s * 0.5);
    g.bezierCurveTo(s * 0.38, -s * 0.8, s * 0.14, -s * 0.94, 0, -s);
    g.bezierCurveTo(-s * 0.14, -s * 0.94, -s * 0.38, -s * 0.8, -s * 0.46, -s * 0.5);
    g.bezierCurveTo(-s * 0.56, -s * 0.16, -s * 0.3, s * 0.12, 0, -s * 0.06);
    g.fill();
    gap(g, () => {
      for (const side of [-1, 1])
        for (const [y, tilt, l] of [
          [0.24, 0.1, 0.36],
          [0.42, 0.34, 0.34],
          [0.59, 0.56, 0.3],
          [0.74, 0.8, 0.22],
        ]) {
          g.save();
          g.translate(side * s * 0.13, -s * y);
          g.scale(side, 1);
          g.rotate(-tilt);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(s * l * 0.5, -s * 0.05, s * l * 1.25, -s * 0.045);
          g.lineTo(s * l * 1.25, s * 0.035);
          g.quadraticCurveTo(s * l * 0.5, s * 0.03, 0, 0);
          g.fill();
          g.restore();
        }
    });
  },
  banana: (s) => (g) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(s * 0.24, -s * 0.16, s * 0.22, -s * 0.7, 0, -s);
    g.bezierCurveTo(-s * 0.22, -s * 0.7, -s * 0.24, -s * 0.16, 0, 0);
    g.fill();
    gap(g, () => {
      for (const [side, y, l] of [
        [1, 0.34, 0.12],
        [-1, 0.46, 0.13],
        [1, 0.62, 0.1],
        [-1, 0.7, 0.08],
      ]) {
        g.beginPath();
        g.moveTo(side * s * 0.05, -s * (y - 0.03));
        g.lineTo(side * s * (0.06 + l * 1.4), -s * (y + 0.05));
        g.lineTo(side * s * (0.06 + l * 1.4), -s * (y + 0.085));
        g.fill();
      }
    });
  },
  palm: (s) => (g) => {
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -s * 0.95);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const t = 0.1 + (i / 11) * 0.84;
      const l = s * 0.5 * Math.sin(Math.PI * (0.2 + t * 0.72));
      for (const side of [-1, 1]) {
        g.save();
        g.translate(0, -s * t);
        g.scale(side, 1);
        g.rotate(-0.42 - t * 0.5);
        g.beginPath();
        g.moveTo(0, s * 0.012);
        g.quadraticCurveTo(l * 0.45, -s * 0.05, l, 0);
        g.quadraticCurveTo(l * 0.45, s * 0.045, 0, s * 0.03);
        g.fill();
        g.restore();
      }
    }
  },
  plain: (s) => path(`M0 0C${s * 0.34} ${-s * 0.2} ${s * 0.3} ${-s * 0.74} 0 ${-s}C${-s * 0.3} ${-s * 0.74} ${-s * 0.34} ${-s * 0.2} 0 0Z`),
};
const VEINS = { monstera: 5, banana: 9, palm: 0, plain: 6 };

/** One leaf of cut paper with a folded middle and pressed veins. */
function leaf(ctx, { kind = 'plain', x, y, rot = 0, s = 60, color, shadow }) {
  const box = { x: x - s * 1.1, y: y - s * 1.1, w: s * 2.2, h: s * 2.2 };
  const shape = turned(x, y, rot, LEAVES[kind](s));
  const stack = card(box).add(shape, color);
  const inside = { within: shape, lift: 0, edge: 0.25 };
  if (kind !== 'palm') {
    stack.add(
      turned(x, y, rot, (g) => g.fillRect(0, -s * 1.1, s, s * 1.3)),
      mix(color, SHADE, 0.13),
      inside,
    );
    stack.add(
      turned(x, y, rot, (g) => {
        g.lineWidth = s * 0.018;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -s * 0.97);
        for (let i = 0; i < VEINS[kind]; i++) {
          const t = 0.16 + (i / VEINS[kind]) * 0.7;
          for (const side of [-1, 1]) {
            g.moveTo(0, -s * t);
            g.quadraticCurveTo(side * s * 0.16, -s * (t + 0.05), side * s * 0.4, -s * (t + 0.2));
          }
        }
        g.stroke();
      }),
      mix(color, '#fbffdc', 0.24),
      inside,
    );
  }
  stack.sprite().draw(ctx, 0, 0, { shadow });
}

/** A whole sheet with a leafy opening around the sun. */
function sheetOf(ctx, { rx, ry, color, seed, kinds, size, count, depth, dy = 0 }) {
  const r = rng(seed);
  const shadow = { dx: depth * 0.8, dy: depth * 1.15, blur: depth * 0.9, alpha: 0.42, color: SHADE };
  const [cx, cy] = [SUN.x, SUN.y + dy];
  card({ x: -24, y: -24, w: W + 48, h: H + 48, ss: 1 })
    .add(
      (g) => {
        g.beginPath();
        g.rect(-24, -24, W + 48, H + 48);
        for (let i = 0; i <= 120; i++) {
          const a = -(i / 120) * TAU;
          const k = 1.16 + 0.05 * Math.sin(a * 5 + seed) + 0.04 * Math.sin(a * 9 + seed * 2);
          g.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
        }
        g.fill('evenodd');
      },
      mix(color, SHADE, 0.12),
    )
    .sprite()
    .draw(ctx, 0, 0, { shadow });
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => ((a * 7) % count) - ((b * 7) % count));
  for (const i of order) {
    const a = (i / count) * TAU + r.range(-0.1, 0.1);
    const s = size * r.range(0.8, 1.2);
    const [x, y] = [cx + Math.cos(a) * (rx + s * 0.78), cy + Math.sin(a) * (ry + s * 0.78)];
    if (x < -s || x > W + s || y > H + s * 0.4) continue;
    leaf(ctx, {
      kind: r.pick(kinds),
      x,
      y,
      s,
      rot: a - Math.PI / 2 + r.range(-0.55, 0.55),
      color: mix(color, r.chance(0.5) ? '#f6f3a8' : SHADE, r.range(0, 0.16)),
      shadow: { dx: 2, dy: 3, blur: 2.6, alpha: 0.34, color: SHADE },
    });
  }
}

// ---- animals, around their own origin ----

const eye = (stack, x, y, r) => stack.add(disc(x, y, r), INK, { lift: 0.3 }).add(disc(x - r * 0.3, y - r * 0.35, r * 0.36), '#ffffff', { lift: 0 });
const both = (draw) => (g) => mirrored(g, draw, 0);

function elephant() {
  const [skin, pale, dark] = ['#8fb0c4', '#a9c6d6', '#6d8fa6'];
  const ear = 'M-20 -30C-46 -56 -86 -42 -86 0C-86 34 -58 52 -30 34C-22 16 -16 -8 -20 -30Z';
  const inner = 'M-30 -22C-48 -38 -74 -30 -74 2C-74 26 -54 36 -36 24C-30 10 -26 -6 -30 -22Z';
  const stack = card({ x: -100, y: -74, w: 200, h: 190 });
  stack.add(path('M-62 112C-74 60 -40 20 10 22C60 24 88 60 84 112Z'), dark);
  stack.add(both(path(ear)), skin, { lift: 1.6 }).add(both(path(inner)), '#f6b9a8', { lift: 0.5 });
  stack.add(path('M0 -48C28 -48 42 -26 38 4C35 28 24 40 16 48H-16C-24 40 -35 28 -38 4C-42 -26 -28 -48 0 -48Z'), pale, { lift: 2.2 });
  for (const [x, rot] of [
    [-4, -0.3],
    [1, 0.05],
    [6, 0.35],
  ])
    stack.add(turned(x, -46, rot, path('M-2 2Q0 -12 1.6 -13Q2.6 -6 2.4 2Z')), dark, { lift: 0.4 });
  stack.add(both(path('M-17 38C-26 44 -32 56 -28 66C-20 62 -12 54 -9 44Z')), '#fff6e2', { lift: 0.9 });
  const nose = taper(
    [
      [0, 4],
      [0, 34],
      [3, 62],
      [20, 80],
      [44, 74],
      [52, 54],
      [44, 42],
    ],
    32,
    13,
  );
  const trunk = (g) => {
    nose(g);
    disc(0, 5, 16.2, 13)(g);
  };
  stack.add(trunk, pale, { lift: 2.4 });
  for (const [x0, y0, x1, y1] of [
    [-13, 26, 13, 28],
    [-12, 38, 13, 39],
    [-10, 50, 13, 50],
    [-5, 62, 14, 58],
    [5, 75, 20, 65],
  ])
    stack.add(
      limb(
        [
          [x0, y0],
          [(x0 + x1) / 2 + 1, (y0 + y1) / 2 + 3],
          [x1, y1],
        ],
        1.5,
      ),
      dark,
      { lift: 0, within: trunk, edge: 0.2 },
    );
  stack.add(both(disc(-25, 12, 6.5)), '#f6b9a8', { lift: 0 });
  for (const s of [-1, 1]) eye(stack, s * 20, -4, 5.2);
  // A flower held up in the trunk.
  blossom(stack, 42, 34, 15);
  return stack.sprite();
}

function blossom(stack, x, y, r, color = CORAL) {
  for (let i = 0; i < 5; i++)
    stack.add(
      turned(
        x,
        y,
        (i / 5) * TAU + 0.2,
        path(`M0 0C${r * 0.62} ${-r * 0.3} ${r * 0.5} ${-r * 1.08} 0 ${-r * 0.94}C${-r * 0.5} ${-r * 1.08} ${-r * 0.62} ${-r * 0.3} 0 0Z`),
      ),
      i % 2 ? color : mix(color, '#ffd0a8', 0.22),
      { lift: 0.6 },
    );
  return stack.add(disc(x, y, r * 0.24), '#ffd257', { lift: 0.6 }).add(disc(x, y, r * 0.1), '#c97a1d', { lift: 0 });
}

function toucan() {
  const stack = card({ x: -50, y: -84, w: 136, h: 140 });
  stack.add(path('M-20 -8L-38 44L-27 50L-20 42L-14 48L-4 -4Z'), '#1d3c4a');
  const body = 'M-4 -66C18 -68 27 -48 25 -28C23 -4 8 10 -10 14C-24 6 -31 -14 -29 -36C-27 -54 -18 -65 -4 -66Z';
  stack.add(path(body), '#234b5c', { lift: 1.2 });
  stack.add(path('M4 -58C22 -58 27 -40 20 -22C10 -14 -4 -22 -6 -38C-7 -50 -3 -58 4 -58Z'), '#fff0b0', { lift: 0.7 });
  stack.add(path('M-6 -20C4 -12 14 -14 20 -22C18 -12 10 -6 2 -7C-4 -9 -6 -14 -6 -20Z'), CORAL, { lift: 0.5 });
  stack.add(path('M-27 -44C-8 -46 4 -28 -2 -6C-7 4 -12 12 -18 18C-28 4 -33 -24 -27 -44Z'), '#16323e', { lift: 1.5 });
  for (const [a, b] of [
    [-36, -4],
    [-28, 4],
    [-20, 10],
  ])
    stack.add(
      limb(
        [
          [-25, a],
          [-12, a + 10],
          [-12, b],
        ],
        1.2,
      ),
      '#3b6a7c',
      { lift: 0, edge: 0.2 },
    );
  const beak = 'M12 -60C36 -74 70 -66 78 -38C78 -30 72 -28 68 -32C54 -42 32 -40 15 -38Z';
  stack.add(path('M15 -39C32 -41 54 -42 67 -32C52 -25 28 -27 14 -33Z'), '#f08a2a', { lift: 1.3 });
  stack.add(path(beak), '#ffb52e', { lift: 1.3 });
  stack.add(path('M58 -70H86V-20H62C70 -34 66 -54 58 -70Z'), '#d8432f', { lift: 0.3, within: path(beak) });
  stack.add(path('M70 -62H90V-20H70C77 -34 76 -50 70 -62Z'), INK, { lift: 0.3, within: path(beak) });
  stack.add(path('M12 -62H17C19 -52 19 -44 18 -36H12Z'), '#16323e', { lift: 0.3 });
  stack.add(disc(4, -53, 7.4), '#58c1d8', { lift: 0.5 });
  eye(stack, 4.6, -53, 4.2);
  for (const x of [-8, 2])
    stack.add(
      path(`M${x - 4} 10C${x - 4} 20 ${x - 5} 22 ${x - 3} 24C${x - 1} 21 ${x + 1} 21 ${x + 2} 24C${x + 5} 22 ${x + 3} 14 ${x + 3} 9Z`),
      '#6fb5c8',
      { lift: 0.6 },
    );
  return stack.sprite();
}

function giraffe() {
  const [hide, patch, pale] = ['#f8c65c', '#c9722e', '#fff0cf'];
  const stack = card({ x: -60, y: -62, w: 150, h: 330 });
  const neck = taper(
    [
      [0, 12],
      [10, 70],
      [22, 140],
      [30, 260],
    ],
    27,
    66,
  );
  stack.add(
    taper(
      [
        [8, 10],
        [20, 70],
        [34, 140],
        [46, 260],
      ],
      15,
      30,
    ),
    '#9c4a22',
    { lift: 0 },
  );
  stack.add(neck, hide, { lift: 1 });
  const spots = [
    [-3, 54, 7],
    [13, 62, 8],
    [3, 76, 9],
    [21, 84, 8],
    [6, 98, 10],
    [26, 106, 10],
    [10, 124, 11],
    [33, 130, 11],
    [14, 150, 12],
    [39, 156, 12],
    [16, 178, 13],
    [42, 184, 13],
    [18, 208, 14],
    [46, 214, 14],
  ];
  for (const [i, [x, y, r]] of spots.entries())
    stack.add(
      (g) => {
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + i;
          const q = r * (0.78 + 0.24 * Math.sin(i * 3.1 + k * 2.3));
          g.lineTo(x + Math.cos(a) * q * 0.86, y + Math.sin(a) * q);
        }
        g.closePath();
        g.lineWidth = 3;
        g.fill();
        g.stroke();
      },
      patch,
      { lift: 0.3, within: neck },
    );
  stack
    .add(both(path('M-13 -16C-24 -32 -42 -34 -50 -26C-46 -12 -30 -4 -15 -6Z')), hide, { lift: 1.2 })
    .add(both(path('M-19 -15C-27 -25 -38 -27 -44 -23C-40 -14 -30 -10 -19 -11Z')), '#f4a08a', { lift: 0.3 });
  stack
    .add(
      both(
        limb(
          [
            [-8, -20],
            [-11, -44],
          ],
          5.4,
        ),
      ),
      '#e0a040',
      { lift: 1 },
    )
    .add(both(disc(-11.4, -46, 5.4)), '#8a4422', { lift: 0.6 });
  stack.add(path('M-19 -16C-16 -32 16 -32 19 -16C23 0 17 16 16 28C16 42 8 48 0 48C-8 48 -16 42 -16 28C-17 16 -23 0 -19 -16Z'), hide, { lift: 2 });
  stack.add(path('M-4 -29C2 -32 8 -26 6 -16C4 -8 -5 -8 -7 -16C-8 -22 -8 -27 -4 -29Z'), patch, { lift: 0.3 });
  stack.add(path('M0 16C12 16 21 24 20 35C19 46 10 51 0 51C-10 51 -19 46 -20 35C-21 24 -12 16 0 16Z'), pale, { lift: 1.2 });
  stack.add(both(disc(-7, 27, 2.1, 2.9, 0.3)), '#a9643c', { lift: 0 });
  stack.add(
    limb(
      [
        [-9, 38],
        [0, 45],
        [9, 38],
      ],
      1.8,
    ),
    '#a9643c',
    { lift: 0 },
  );
  stack.add(both(disc(-15, 12, 4.4)), '#f4a08a', { lift: 0 });
  for (const s of [-1, 1]) {
    for (const k of [0, 1, 2])
      stack.add(
        limb(
          [
            [s * 15, -5],
            [s * (21 + k), -8 + k * 3.4],
          ],
          1.3,
        ),
        INK,
        { lift: 0 },
      );
    eye(stack, s * 13, -3, 5);
  }
  return stack.sprite();
}

function tiger() {
  const [fur, pale, stripe] = ['#f98f34', '#fff3de', '#5a2b1c'];
  const stack = card({ x: -56, y: -54, w: 112, h: 120 });
  const head = path('M0 -38C26 -38 45 -24 45 3C45 27 26 41 0 41C-26 41 -45 27 -45 3C-45 -24 -26 -38 0 -38Z');
  stack.add(both(disc(-31, -31, 14)), fur).add(both(disc(-31, -30, 8)), '#ffcdb0', { lift: 0.4 });
  stack.add(head, fur, { lift: 1.6 });
  stack.add(both(path('M-46 6C-38 0 -24 6 -18 18C-14 30 -20 42 -28 44C-44 40 -50 20 -46 6Z')), pale, { lift: 0.4, within: head });
  for (const d of ['M-5 -40L0 -20L5 -40Z', 'M-17 -38L-9 -22L-9 -38Z', 'M17 -38L9 -22L9 -38Z'])
    stack.add(path(d), stripe, { lift: 0.3, within: head });
  stack.add(both(path('M-48 -14Q-36 -12 -29 -6Q-38 -6 -48 -6Z')), stripe, { lift: 0.3, within: head });
  stack.add(both(path('M-48 4Q-38 5 -32 10Q-40 11 -48 12Z')), stripe, { lift: 0.3, within: head });
  stack.add(both(disc(-17, -12, 8.6, 9.4)), pale, { lift: 0.2 });
  stack.add(both(disc(-8.6, 20, 11.5, 9.6)), pale, { lift: 1 });
  stack.add(path('M-7 9Q0 6 7 9Q5 16 0 18Q-5 16 -7 9Z'), '#e8657a', { lift: 0.6 });
  stack
    .add(
      limb(
        [
          [-8, 24],
          [-3, 27],
          [0, 20],
        ],
        1.6,
      ),
      stripe,
      { lift: 0 },
    )
    .add(
      limb(
        [
          [8, 24],
          [3, 27],
          [0, 20],
        ],
        1.6,
      ),
      stripe,
      { lift: 0 },
    );
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) stack.add(disc(s * (11 + k * 4), 18 + k * 4, 0.9), stripe, { lift: 0 });
    eye(stack, s * 16, -9, 5.6);
  }
  return stack.sprite();
}

// ---- the sheets ----

function light({ ctx }) {
  const table = ramp(['#fffbe0', '#fbf2b8', '#e9efae', '#d3e6a6']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const k = Math.round(clamp(Math.hypot(x - SUN.x + 30, y - SUN.y + 40) / 330) * 255) * 3;
      return [table[k], table[k + 1], table[k + 2]];
    }),
  );
  const rim = { dx: 4, dy: 6, blur: 6, alpha: 0.3, color: '#6b8a3c' };
  relief({ x: SUN.x - 130, y: SUN.y - 130, w: 260, h: 260 })
    .raise(
      (g) => {
        g.beginPath();
        g.arc(SUN.x, SUN.y, SUN.r, 0, TAU);
        g.lineWidth = 4.4;
        g.stroke();
      },
      { height: 1.6, bevel: 2.2 },
    )
    .render(gold.k18())
    .draw(ctx, 0, 0, { shadow: rim });
  card({ x: SUN.x - 120, y: SUN.y - 120, w: 240, h: 240 })
    .add(disc(SUN.x, SUN.y, SUN.r - 2), '#fffbe6')
    .sprite()
    .draw(ctx, 0, 0);
  glow(ctx, SUN.x - 20, SUN.y - 20, 130, '#ffffff', 0.5);
  sheetOf(ctx, { rx: 126, ry: 112, color: GREENS[0], seed: 3, kinds: ['palm', 'plain', 'banana'], size: 46, count: 26, depth: 5 });
  sheetOf(ctx, { rx: 146, ry: 136, color: GREENS[1], seed: 8, kinds: ['palm', 'plain', 'monstera'], size: 60, count: 22, depth: 7 });
}

function herd({ ctx }) {
  const far = { dx: 7, dy: 10, blur: 8, alpha: 0.45, color: SHADE };
  sheetOf(ctx, { rx: 170, ry: 160, color: GREENS[2], seed: 5, kinds: ['banana', 'monstera', 'plain'], size: 74, count: 19, depth: 9, dy: 2 });
  giraffe().draw(ctx, 322, 226, { scale: 0.98, rot: -0.03, shadow: far });
  elephant().draw(ctx, 76, 346, { scale: 0.98, rot: 0.02, shadow: far });
}

function undergrowth({ ctx }) {
  const near = { dx: 8, dy: 11, blur: 8, alpha: 0.5, color: '#062a29' };
  sheetOf(ctx, { rx: 205, ry: 200, color: GREENS[3], seed: 11, kinds: ['monstera', 'banana', 'palm'], size: 82, count: 20, depth: 9, dy: 10 });
  // A branch for the toucan.
  card({ x: -24, y: 100, w: 190, h: 90 })
    .add(
      taper(
        [
          [-20, 168],
          [30, 150],
          [80, 150],
          [136, 132],
        ],
        15,
        5,
      ),
      '#8a5a3a',
    )
    .add(
      taper(
        [
          [-20, 164],
          [30, 146.5],
          [80, 147],
          [134, 131],
        ],
        3,
        1,
      ),
      '#b98455',
      { lift: 0 },
    )
    .sprite()
    .draw(ctx, 0, 0, { shadow: near });
  for (const [x, y, rot, s] of [
    [128, 134, 1.3, 30],
    [112, 138, 2.1, 26],
    [134, 131, 0.5, 26],
  ])
    leaf(ctx, { x, y, rot, s, color: GREENS[3], shadow: near });
  toucan().draw(ctx, 64, 130, { shadow: near });
  tiger().draw(ctx, 230, 390, { scale: 0.94, rot: 0.04, shadow: near });
  const dark = GREENS[4];
  const place = (list) => {
    for (const [kind, x, y, rot, s, t = 0] of list)
      leaf(ctx, { kind, x, y, rot, s, color: mix(dark, t > 0 ? '#3f9a72' : '#08332f', Math.abs(t)), shadow: near });
  };
  place([
    ['banana', -14, -10, 2.0, 116, 0.2],
    ['banana', 82, -44, 2.75, 108],
    ['banana', 402, -10, -2.05, 132, 0.2],
    ['banana', 318, -36, -2.75, 116],
    ['palm', 196, -46, 3.1, 108, 0.1],
    ['monstera', 408, 84, -1.5, 86],
    ['palm', -26, 250, 1.2, 84, 0.3],
    ['palm', 414, 330, -1.1, 92, 0.3],
    ['banana', 110, 500, 0.3, 104, 0.3],
    ['banana', 300, 506, -0.1, 98, 0.15],
    ['monstera', 168, 510, -0.16, 96, 0.1],
    ['monstera', 20, 500, 0.4, 112, -0.1],
    ['monstera', 372, 506, -0.45, 118, -0.1],
    ['palm', 240, 540, 0.15, 112, 0.25],
    ['plain', 70, 530, 0.1, 100, 0.2],
    ['plain', 340, 540, 0.2, 92, 0.3],
    ['monstera', 200, 580, 0.1, 120, -0.2],
  ]);
  for (const [x, y, r, color] of [
    [22, 34, 25, CORAL],
    [58, 16, 17, '#ffb33f'],
    [364, 46, 25, CORAL],
    [330, 20, 17, '#ffb33f'],
    [140, 432, 20, CORAL],
    [318, 438, 22, '#ffb33f'],
    [26, 452, 24, '#ffb33f'],
    [374, 424, 22, CORAL],
  ]) {
    const stack = card({ x: -r * 1.2, y: -r * 1.2, w: r * 2.4, h: r * 2.4 });
    blossom(stack, 0, 0, r, color).sprite().draw(ctx, x, y, { shadow: near });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  glow(ctx, 20, 10, 260, '#fff6c0', 0.2);
  vignette(ctx, { color: '#04211f', alpha: 0.42, clear: 0.55 });
  ctx.restore();
}

export const layers = [
  { name: 'back', draw: light },
  { name: 'herd', draw: herd, shadowOn: 'back' },
  { name: 'front', draw: undergrowth, shadowOn: ['herd', 'back'] },
];
