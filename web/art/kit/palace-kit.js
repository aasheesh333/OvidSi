// Helpers for the palace family: a camera, pictures laid on floors and walls in perspective, a crystal chandelier, cut jewels.

import { H, SCALE, TAU, W, clamp, lerp, makeCanvas, rng } from './core.js';
import { ball } from './flora.js';
import { glint, glow } from './fx.js';
import { gem, gold } from './materials.js';
import { lathe, model } from './mesh.js';

/** A camera for one-point perspective: eye at (x, y) on the page, f its focal length. Returns (X, Y, Z) => [x, y, z] with Z the distance. */
export const camera =
  ({ x = W / 2, y = 390, f = 400 } = {}) =>
  (X, Y, Z) => [x + (X * f) / Z, y + (Y * f) / Z, -f * Math.log(Z / f)];

/** The projective map that takes the unit square to four corners: top left, top right, bottom right, bottom left. */
function homography([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const k = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k, 1];
}
const inverse = ([a, b, c, d, e, f, g, h, i]) => [
  e * i - f * h,
  c * h - b * i,
  b * f - c * e,
  f * g - d * i,
  a * i - c * g,
  c * d - a * f,
  d * h - e * g,
  b * g - a * h,
  a * e - b * d,
];
/** Lay a flat picture (a sheet or canvas) on a plane in perspective. quad: where its corners fall, from the top left, clockwise. */
export function lay(ctx, source, quad, { alpha = 1, blend = 'source-over', blur = 0, clip } = {}) {
  const canvas = source.canvas ?? source;
  const from = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const out = makeCanvas(W * SCALE, H * SCALE);
  const g = out.getContext('2d');
  const to = g.createImageData(out.width, out.height);
  const m = inverse(homography(quad));
  const rows = quad.map(([, y]) => y * SCALE);
  const columns = quad.map(([x]) => x * SCALE);
  const top = Math.max(0, Math.floor(Math.min(...rows)));
  const end = Math.min(out.height, Math.ceil(Math.max(...rows)));
  const left = Math.max(0, Math.floor(Math.min(...columns)));
  const right = Math.min(out.width, Math.ceil(Math.max(...columns)));
  const N = 4;
  for (let y = top; y < end; y++)
    for (let x = left; x < right; x++) {
      const sum = [0, 0, 0, 0];
      for (let s = 0; s < N * N; s++) {
        const px = (x + ((s % N) + 0.5) / N) / SCALE;
        const py = (y + (Math.floor(s / N) + 0.5) / N) / SCALE;
        const q = m[6] * px + m[7] * py + m[8];
        const u = (m[0] * px + m[1] * py + m[2]) / q;
        const v = (m[3] * px + m[4] * py + m[5]) / q;
        if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
        const i = (Math.floor(v * canvas.height) * canvas.width + Math.floor(u * canvas.width)) * 4;
        const a = from.data[i + 3];
        for (let c = 0; c < 3; c++) sum[c] += from.data[i + c] * a;
        sum[3] += a;
      }
      if (!sum[3]) continue;
      const i = (y * out.width + x) * 4;
      for (let c = 0; c < 3; c++) to.data[i + c] = sum[c] / sum[3];
      to.data[i + 3] = sum[3] / (N * N);
    }
  g.putImageData(to, 0, 0);
  ctx.save();
  if (clip) ctx.clip(new Path2D(clip));
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = blend;
  if (blur) ctx.filter = `blur(${blur * ctx.getTransform().a}px)`;
  ctx.drawImage(out, 0, 0, W, H);
  ctx.restore();
}

/** Cut glass: every facet of a turned shape takes its own brightness, so that it glitters. */
function cutGlass(profile, { sides = 8, rows = 5, color, seed = 1, lift = 0 }) {
  const rand = rng(seed);
  const tones = Array.from({ length: sides * rows }, () => rand.range(-0.5, 0.55));
  return model()
    .add(lathe(profile, { smoothed: false }), {
      grid: [sides * 4, rows * 4],
      material: gem(color, { gloss: 60, lift }),
      paint: (u, v, o) => {
        o.tone = tones[(Math.floor(u * sides) % sides) + Math.min(rows - 1, Math.floor(v * rows)) * sides];
      },
    })
    .render({ ss: 4, reach: 2 });
}
/**
 * A great chandelier of crystal strands: a tent from the crown to the main ring, a basin below it, lamps and cut drops.
 * x, y  where its crown hangs       w  width of the main ring       Returns the places of its brightest crystals, for glints.
 */
export function crystalChandelier(ctx, { x = W / 2, y = 0, w = 250, color = '#e9d3c8', metal = gold.k18(), lamps = 16, strands = 56, seed = 3 } = {}) {
  const k = w / 250;
  const rand = rng(seed);
  const TILT = 0.17; // seen from a little below
  const at = (a, r, h) => [x + r * k * Math.cos(a), y + h * k - r * k * Math.sin(a) * TILT, Math.sin(a)];
  const bead = (r, s) => cutGlass([[0, -r], [r * 0.8, -r * 0.6], [r, 0], [r * 0.8, r * 0.6], [0, r]], { color, seed: s, lift: 0.02 * (s % 4) });
  const drop = (h, s) => cutGlass([[0, 0], [h * 0.09, h * 0.1], [h * 0.06, h * 0.2], [h * 0.24, h * 0.62], [h * 0.16, h * 0.84], [0, h]], { color, seed: s, sides: 6, rows: 5, lift: 0.04 });
  const beads = Array.from({ length: 8 }, (_, i) => bead(1.9 * k, i + 1));
  const drops = Array.from({ length: 5 }, (_, i) => drop(17 * k, i + 11));
  const bright = [];

  // Each tier: from radius r0 at height h0 to r1 at h1, curving by bulge (outwards above 0).
  const tiers = [
    { r0: 22, h0: 12, r1: 122, h1: 104, bulge: -20 },
    { r0: 122, h0: 110, r1: 66, h1: 164, bulge: 13 },
    { r0: 64, h0: 167, r1: 9, h1: 200, bulge: 9 },
  ];
  const strand = ({ r0, h0, r1, h1, bulge }, a, front) => {
    const length = Math.hypot(r1 - r0, h1 - h0) + Math.abs(bulge) * 0.4;
    const n = Math.round(length / 3.7);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const arc = 4 * t * (1 - t) * bulge;
      const wide = lerp(r0, r1, t) + arc * 0.7;
      const [px, py] = at(a, wide, lerp(h0, h1, t) - arc * (r1 > r0 ? -0.5 : -0.7));
      const big = lerp(0.72, 1.14, r1 > r0 ? t : 1 - t);
      rand.pick(beads).draw(ctx, px, py, { scale: big, alpha: front ? 1 : 0.5 });
      if (front && rand.chance(0.02)) bright.push([px, py]);
    }
  };
  const ring = (r, h, thick, from, to) =>
    model()
      .add(
        (u, v) => {
          const a = from + u * (to - from);
          const b = v * TAU;
          const q = r * k + thick * k * 0.5 * Math.cos(b);
          return [q * Math.cos(a), thick * k * Math.sin(b) * 1.5 - q * Math.sin(a) * TILT, q * Math.sin(a)];
        },
        { grid: [180, 18], material: metal, paint: (u, v, o) => (o.bump = 0.3 * Math.sin(u * TAU * 45)) },
      )
      .render({ ss: 3, reach: 3 })
      .draw(ctx, x, y + h * k, { shadow: { dx: 1, dy: 2, blur: 2, alpha: 0.3, color: '#4a1420' } });
  const around = (n, from, to, put) => {
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * (i + 0.5)) / n;
      put(a, i);
    }
  };
  const rings = (from, to) => {
    ring(122, 107, 2.6, from, to);
    ring(65, 165.5, 1.9, from, to);
    ring(22, 12, 2.2, from, to);
  };
  const halves = [
    [Math.PI, TAU, false],
    [0, Math.PI, true],
  ];

  glow(ctx, x, y + 96 * k, 190 * k, '#ffdba8', 0.6);
  for (const [from, to, front] of halves) {
    if (!front) rings(from, to);
    for (const tier of tiers) around(Math.round(strands / 2), from, to, (a) => strand(tier, a, front));
    if (!front) {
      // light inside the glass
      glow(ctx, x, y + 84 * k, 92 * k, '#fff0cf', 0.75, { flat: 0.6 });
      glow(ctx, x, y + 138 * k, 104 * k, '#ffe2b4', 0.8, { flat: 0.5 });
      model()
        .add(lathe([[0, -14], [2, -12], [2, 6], [8, 12], [3, 20], [2.4, 60], [6, 72], [3, 84], [0, 86]].map(([a, b]) => [a * k, b * k])), { grid: [30, 120], material: metal })
        .render({ reach: 4 })
        .draw(ctx, x, y);
    } else rings(from, to);
  }
  // Lamps on small cups along the main ring, those at the back first.
  const cup = model()
    .add(lathe([[0, 2], [2, 1.4], [3, -0.5], [6.6, -2], [7, -3.2], [3, -3.6], [2.4, -11], [0, -11.4]].map(([a, b]) => [a * k, b * k]), { smoothed: false }), { grid: [30, 40], material: metal })
    .render({ reach: 3 });
  const places = Array.from({ length: lamps }, (_, i) => ((i + 0.5) / lamps) * TAU).sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of places) {
    const [px, py, near] = at(a, 126, 103);
    const size = near > 0 ? 1 : 0.78;
    if (near < 0) continue;
    cup.draw(ctx, px, py, { scale: size });
    glow(ctx, px, py - 17 * k, 24 * k, '#ffd08a', 0.8);
    ctx.fillStyle = '#fff6df';
    ctx.beginPath();
    ctx.ellipse(px, py - 16 * k, 2.1 * k, 5.2 * k, 0, 0, TAU);
    ctx.fill();
  }
  // Cut drops below both rings, with a short chain of beads.
  for (const [r, h, n, big] of [
    [122, 110, 26, 1],
    [65, 168, 16, 0.86],
  ])
    around(n, 0, Math.PI, (a, i) => {
      const [px, py] = at(a, r, h);
      beads[i % 8].draw(ctx, px, py + 1.5 * k, { scale: 0.9 });
      drops[i % 5].draw(ctx, px, py + 3.5 * k, { scale: big * (i % 2 ? 0.74 : 1) });
      if (i % 3 === 1) bright.push([px, py + 13 * k]);
    });
  const ball = cutGlass([[0, -11], [6, -9], [10, -5], [11.4, 0], [10, 5], [6, 9], [0, 11]].map(([a, b]) => [a * k, b * k]), { color, seed: 31, sides: 14, rows: 6, lift: 0.06 });
  ball.draw(ctx, x, y + 211 * k);
  drop(20 * k, 41).draw(ctx, x, y + 221 * k);
  bright.push([x - 3 * k, y + 207 * k]);
  return bright;
}
/** Glints for the places a chandelier or a jewel returns. */
export const sparkle = (ctx, places, { size = [5, 12], color = '#fff8ea', seed = 2 } = {}) => {
  const rand = rng(seed);
  for (const [x, y] of places) glint(ctx, x, y, rand.range(...size), { color, rot: 0.12, alpha: rand.range(0.6, 1) });
};

const OUTLINE = {
  round: () => Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) / 2, Math.sin((i / 12) * TAU) / 2]),
  step: () => [[-0.5, -0.3], [-0.3, -0.5], [0.3, -0.5], [0.5, -0.3], [0.5, 0.3], [0.3, 0.5], [-0.3, 0.5], [-0.5, 0.3]],
  pear: () =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * TAU - Math.PI / 2;
      const s = Math.sin(a);
      return [Math.cos(a) * 0.5 * (s < 0 ? 1 + 0.62 * s * Math.abs(s) ** 0.3 + 0.1 : 1), s * 0.5 - (s < 0 ? 0.14 * s * s : 0)];
    }),
};
/** A faceted jewel in a beaded gold setting, lying flat and centred on the origin. cut: 'round' | 'step' | 'pear'. w, h its size. */
export function jewel({ cut = 'round', w = 14, h = w, color = '#b0122f', metal = gold.k22(), seed = 1, rim = 0.16 } = {}) {
  const corners = OUTLINE[cut]();
  const n = corners.length;
  const size = Math.min(w, h);
  const edge = (u) => {
    const f = (u % 1) * n;
    const i = Math.floor(f) % n;
    const t = f - Math.floor(f);
    return [0, 1].map((k) => lerp(corners[i][k], corners[(i + 1) % n][k], t) * (k ? h : w));
  };
  // height and width of each row of facets, from the girdle to the table
  const rows = cut === 'step' ? [[1, 0], [0.84, 0.13], [0.68, 0.2], [0.52, 0.23], [0, 0.235]] : [[1, 0], [0.78, 0.17], [0.54, 0.23], [0, 0.235]];
  const level = (v) => {
    const f = clamp(v, 0, 0.99999) * (rows.length - 1);
    const i = Math.floor(f);
    return [0, 1].map((k) => lerp(rows[i][k], rows[i + 1][k], f - i));
  };
  const rand = rng(seed);
  const tones = Array.from({ length: n * rows.length }, () => rand.range(-0.3, 0.34));
  return model()
    .add(
      (u, v) => {
        const [ex, ey] = edge(u);
        const [s, z] = level(v);
        return [ex * s, ey * s, z * size];
      },
      {
        grid: [n * 5, (rows.length - 1) * 6],
        material: gem(color, { shine: 1, gloss: 70 }),
        paint: (u, v, o) => {
          const row = Math.min(rows.length - 2, Math.floor(v * (rows.length - 1)));
          const [ex, ey] = edge(u);
          const [s] = level(v);
          // light goes in at the upper left and comes out at the lower right
          const through = ((ex / w + ey / h) * s + 0.1) * 0.75;
          o.tone = through + (row === rows.length - 2 ? 0.06 : tones[row * n + (Math.floor(u * n) % n)]);
        },
      },
    )
    .add(
      (u, v) => {
        const [ex, ey] = edge(u);
        const b = v * TAU;
        const d = Math.hypot(ex, ey);
        const q = 1 + ((rim * 0.5 + rim * 0.5 * Math.cos(b)) * size) / d;
        return [ex * q, ey * q, size * rim * 0.9 * Math.sin(b) + size * 0.04];
      },
      { grid: [n * 14, 14], material: metal, paint: (u, v, o) => (o.bump = size * 0.022 * Math.sin(u * TAU * Math.round((w + h) * 1.6))) },
    )
    .render({ ss: 4, reach: size * 0.2 });
}
/** A cartouche: a tall lobed medallion, pointed at the top and the bottom, as a path. lobes counts one side. */
export function cartouche({ x = W / 2, y = 230, w = 210, h = 270, lobes = 7, square = 0.74, point = 0.5 } = {}) {
  const base = (t) => {
    const a = -Math.PI / 2 + t * TAU;
    const soft = (v) => Math.sign(v) * Math.abs(v) ** square;
    return [x + (soft(Math.cos(a)) * w) / 2, y + (soft(Math.sin(a)) * h) / 2];
  };
  const N = 1200;
  const points = Array.from({ length: N + 1 }, (_, i) => base(i / N));
  const run = [0];
  for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = run[N];
  const at = (d) => points[Math.max(0, run.findIndex((v) => v >= ((d % total) + total) % total))];
  const tip = 1.5; // the pointed lobes are wider than the round ones
  const unit = total / (2 * (lobes + tip));
  const two = (p) => p.map((v) => v.toFixed(2)).join(' ');
  let d = -(unit * tip) / 2;
  let from = at(d);
  let path = `M${two(from)}`;
  for (const side of [-1, 1]) {
    d += unit * tip;
    const to = at(d);
    const c = Math.abs(to[0] - from[0]);
    const s = side; // -1 points up, 1 points down
    const lean = Math.sign(to[0] - from[0]);
    const q = (kx, ky) => two([x + kx * c * lean, from[1] + s * ky * c]);
    path += `C${q(-0.48, 0.34)} ${q(-0.12, 0.26)} ${q(0, 0.26 + point)}C${q(0.12, 0.26)} ${q(0.48, 0.34)} ${two(to)}`;
    from = to;
    for (let i = 0; i < lobes; i++) {
      d += unit;
      const next = at(d);
      const r = Math.hypot(next[0] - from[0], next[1] - from[1]) * 0.56;
      path += `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${two(next)}`;
      from = next;
    }
  }
  return `${path}Z`;
}
