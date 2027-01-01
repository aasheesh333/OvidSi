// Helpers for the nikah family: glazed star tiling, embroidery in gold thread, graded pearls, chinar leaves.

import { TAU, clamp, darken, fbm, lerp, lighten, makeCanvas, noise, rgb, rng, smooth } from './core.js';
import { distanceTo, relief } from './relief.js';
import { ball } from './flora.js';
import { material } from './light.js';
import { model, pose } from './mesh.js';

// ---- glazed tiles ----

/** A glassy ceramic glaze: deep where it pools at the edges, bright where it lies thin. */
export const glaze = (color, o) =>
  material(
    [
      [0, darken(color, 0.72)],
      [0.3, darken(color, 0.34)],
      [0.58, color],
      [0.82, lighten(color, 0.3)],
      [1, lighten(color, 0.78)],
    ],
    { metal: 0.22, contrast: 1.15, gloss: 70, shine: 0.55, wrap: 0.3, occlude: 0.55, shadow: 0.45, sweep: 0.12, ...o },
  );

/** Warm ivory stone, carved and polished; creamier than marbleStone. */
export const ivoryStone = (o) =>
  material(
    [
      [0, '#57432c'],
      [0.2, '#9a8160'],
      [0.4, '#cdb892'],
      [0.58, '#ebdfc4'],
      [0.78, '#fbf5e6'],
      [1, '#fffefa'],
    ],
    { wrap: 0.3, shine: 0.16, gloss: 30, occlude: 0.72, shadow: 0.55, ...o },
  );

/** Basra pearl: warm cream with a rosy shadow. */
export const warmPearl = (o) =>
  material(
    [
      [0, '#7d6055'],
      [0.28, '#bb9c8c'],
      [0.5, '#e6d2c2'],
      [0.74, '#fdf3e6'],
      [1, '#ffffff'],
    ],
    { metal: 0.34, contrast: 1.1, gloss: 60, shine: 0.75, wrap: 0.6, occlude: 0.5, ...o },
  );

/**
 * The fields of the classic ten-point pattern, for decagons with apothem 1 and the bow ties between them. Every strap lies on a
 * straight line from the middle of one side to the middle of another, crossing each side at 54 degrees.
 * a and b are the steps of the repeat.
 */
const TEN = (() => {
  const on = (r, deg, [cx, cy] = [0, 0]) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  const reach = Math.cos(0.3 * Math.PI);
  const knee = reach / Math.cos(Math.PI / 5);
  const heart = reach / Math.cos(Math.PI / 10);
  const fields = [];
  const star = [];
  for (let k = 0; k < 10; k++) {
    const d = k * 36;
    star.push(on(heart, d), on(heart * 0.6, d + 18));
    fields.push({ name: 'ray', points: [on(1, d), on(knee, d + 18), on(heart, d), on(knee, d - 18)] });
    fields.push({ name: 'petal', points: [on(knee, d + 18), on(heart, d), on(heart * 0.6, d + 18), on(heart, d + 36)] });
  }
  fields.push({ name: 'star', points: star });
  const a = [2, 0];
  const b = on(2, 72);
  // The bow tie, drawn lying on its side around the middle of the cell.
  const side = 2 * Math.tan(Math.PI / 10);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const turn = ([x, y]) => {
    const [c, s] = [Math.cos(Math.PI / 5), Math.sin(Math.PI / 5)];
    return [mid[0] + x * c - y * s, mid[1] + x * s + y * c];
  };
  const q = (x, y) => [x * side, y * side];
  const above = [0, 2 * Math.sin(Math.PI / 5)];
  const beside = [-2 * Math.cos(Math.PI / 5), 0];
  const towards = (from, to) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [from[0] + ((to[0] - from[0]) / l) * knee, from[1] + ((to[1] - from[1]) / l) * knee];
  };
  const corner = q(-0.951, 0.5);
  const top = [0, above[1] - knee];
  for (const sx of [1, -1]) {
    const flip = (points, sy = 1) => points.map(([x, y]) => turn([x * sx, y * sy]));
    fields.push({ name: 'kite', points: flip([q(-0.951, 0), q(-0.4755, 0.3455), q(-0.363, 0), q(-0.4755, -0.3455)]) });
    for (const sy of [1, -1])
      fields.push({
        name: 'pentagon',
        points: flip(
          [
            q(-0.951, 0),
            q(-0.4755, 0.3455),
            towards(above, corner),
            [(above[0] + beside[0]) / 2, (above[1] + beside[1]) / 2],
            towards(beside, corner),
          ],
          sy,
        ),
      });
  }
  const half = [top, q(-0.4755, 0.3455), q(-0.363, 0), q(-0.4755, -0.3455)];
  fields.push({ name: 'shield', points: [...half, ...half.map(([x, y]) => [-x, -y])].map(turn) });
  return { a, b, fields };
})();

/** Call each(field, points) for every field of a ten-point pattern that touches the box. at is the centre of one of its stars. */
function tenPoint({ x, y, w, h, cell, rot, at }, each) {
  const k = cell / 2;
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const n = Math.ceil(Math.hypot(w, h) / cell) + 3;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const ox = TEN.a[0] * i + TEN.b[0] * j;
      const oy = TEN.a[1] * i + TEN.b[1] * j;
      const cx = at[0] + (ox * c - oy * s) * k;
      const cy = at[1] + (ox * s + oy * c) * k;
      if (cx < x - cell * 2 || cx > x + w + cell * 2 || cy < y - cell * 2 || cy > y + h + cell * 2) continue;
      for (const f of TEN.fields)
        each(
          f,
          f.points.map(([px, py]) => [cx + (px * c - py * s) * k, cy + (px * s + py * c) * k]),
        );
    }
}
const outline = (g, points) => {
  g.beginPath();
  points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p));
  g.closePath();
};

/** The straps of a ten-point pattern alone, traced with the current stroke: for carving or faint incised lines. */
export function tenLines(ctx, { x = 0, y = 0, w = 390, h = 560, cell = 70, rot = -Math.PI / 5, at = [195, 280], only } = {}) {
  ctx.lineJoin = 'round';
  tenPoint({ x, y, w, h, cell, rot, at }, (f, points) => {
    if (only && !only.includes(f.name)) return;
    outline(ctx, points);
    ctx.stroke();
  });
}

/**
 * A wall of glazed ten-point star tiles between raised straps. Returns a Relief to carve further.
 *   cell      distance between star centres       at  centre of one star       bar, gap  width of straps and of the grout beside them
 *   fields    material number of each field: star, ray, petal, pentagon, kite, shield       strap  material of the straps
 *   spread    how much neighbouring tiles differ in tone, as hand-dipped tiles do
 */
export function starTiles({
  x = 0,
  y = 0,
  w = 390,
  h = 560,
  cell = 90,
  rot = -Math.PI / 5,
  at = [195, 280],
  bar = 2,
  gap = 0.45,
  fields,
  strap = 0,
  spread = 0.14,
  seed = 3,
  ss = 2,
}) {
  const r = relief({ x, y, w, h, ss });
  const px = r.px;
  const pattern = { x, y, w, h, cell, rot, at };
  const c = makeCanvas(r.w, r.h);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(px, 0, 0, px, -x * px, -y * px);
  // Each tile is filled with a colour that only carries its material number and its own random number.
  const rand = rng(seed);
  tenPoint(pattern, (f, points) => {
    g.fillStyle = g.strokeStyle = `rgb(${fields[f.name]},${rand.int(0, 255)},0)`;
    outline(g, points);
    g.fill();
  });
  const d = g.getImageData(0, 0, r.w, r.h).data;
  const straps = (width) => (ctx) => {
    ctx.lineWidth = width;
    tenLines(ctx, pattern);
  };
  const lines = r.mask(straps(bar + gap * 2));
  const depth = distanceTo(lines, r.w, r.h);
  for (let j = 0, i = 0; j < r.h; j++)
    for (let k = 0; k < r.w; k++, i++) {
      r.cover[i] = 1;
      if (lines[i] > 0.5) {
        r.which[i] = strap;
        r.tone[i] = -0.5;
        continue;
      }
      const [ux, uy] = [k / px, j / px];
      const own = d[i * 4 + 1] / 255;
      const edge = depth[i] / px;
      r.z[i] = (0.8 * Math.sin((clamp(edge / 1.4) * Math.PI) / 2) ** 0.7 + 0.35 * noise(ux * 0.07 + own * 90, uy * 0.07, seed)) * px;
      r.which[i] = d[i * 4];
      r.tone[i] = (own - 0.5) * 2 * spread + 0.07 * fbm(ux * 0.07 + own * 50, uy * 0.07, { octaves: 2, seed }) - 0.14 * smooth(2.2, 0, edge);
    }
  return r.raise(straps(bar), { height: 1.3, bevel: bar * 0.5, material: strap, tone: 0.5 });
}

/** The centres of the stars in a ten-point pattern, as [[x, y], ...]. */
export function starCentres({ x = 0, y = 0, w = 390, h = 560, cell = 90, rot = -Math.PI / 5, at = [195, 280] } = {}) {
  const seen = [];
  tenPoint({ x, y, w, h, cell, rot, at }, (f, points) => {
    if (f.name === 'star') seen.push([0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length));
  });
  return seen;
}

// ---- embroidery in metal thread ----

const pointAt = (list, t) => {
  const f = clamp(t) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(f));
  return [0, 1].map((k) => lerp(list[i][k], list[i + 1][k], f - i));
};

/**
 * Zardozi: padded shapes covered in laid thread, outlined with twisted cord. Collect stitches, then sew() them on a relief.
 * Pieces of one pass may not overlap each other; a later pass lies on top of an earlier one.
 * material numbers belong to the list given to sew().
 */
export class Needlework {
  constructor() {
    this.passes = new Map();
  }
  add(pass, material, height, base, threads) {
    const key = `${pass}:${material}:${height}`;
    if (!this.passes.has(key)) this.passes.set(key, { pass, material, height, base: [], threads: [] });
    const group = this.passes.get(key);
    group.base.push(base);
    group.threads.push(threads);
    return this;
  }

  /** A twisted cord along points; width may be fn(t). */
  cord(points, { width = 1.8, material = 1, pass = 0, height = firstWidth(width) * 0.6 } = {}) {
    const wide = typeof width === 'function' ? width : () => width;
    const lengths = [0];
    for (let i = 1; i < points.length; i++)
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const total = lengths[lengths.length - 1];
    const at = (d) => {
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < d) i++;
      const k = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      const a = points[i - 1];
      const b = points[i];
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
    };
    return this.add(
      pass,
      material,
      height,
      (g) => {
        for (let i = 1; i < points.length; i++) {
          g.lineWidth = wide(lengths[i] / total);
          g.beginPath();
          g.moveTo(...points[i - 1]);
          g.lineTo(...points[i]);
          g.stroke();
        }
      },
      (g) => {
        g.lineWidth = 0.62;
        for (let d = 0; d < total; d += 1.15) {
          const [x, y, a] = at(d);
          const w = wide(d / total) * 0.5;
          const [c, s] = [Math.cos(a + 0.95), Math.sin(a + 0.95)];
          g.beginPath();
          g.moveTo(x - c * w * 1.2, y - s * w * 1.2);
          g.lineTo(x + c * w * 1.2, y + s * w * 1.2);
          g.stroke();
        }
      },
    );
  }

  /** A leaf in satin stitch: thread slants from the midrib to both edges. Grows from (x, y) towards rot. */
  leaf({ x, y, rot = 0, size = 14, wide = 0.34, curl = 0.5, material = 1, pass = 1, height = 1.5, rib = true }) {
    const n = 24;
    const spine = [[x, y]];
    const turn = (t) => rot + curl * t;
    for (let i = 0; i < n; i++) {
      const a = turn((i + 0.5) / n);
      const p = spine[i];
      spine.push([p[0] + (Math.cos(a) * size) / n, p[1] + (Math.sin(a) * size) / n]);
    }
    const half = (t) => size * wide * 0.5 * Math.sin(Math.PI * clamp(t) ** 0.72) ** 0.85;
    const side = (t, s) => {
      const p = pointAt(spine, t);
      const a = turn(t) + Math.PI / 2;
      return [p[0] + Math.cos(a) * half(t) * s, p[1] + Math.sin(a) * half(t) * s];
    };
    return this.add(
      pass,
      material,
      height,
      (g) => {
        outline(g, [...range(0, n).map((i) => side(i / n, 1)), ...range(0, n).map((i) => side(1 - i / n, -1))]);
        g.fill();
        if (!rib) return;
        g.globalCompositeOperation = 'destination-out';
        g.lineWidth = 0.55;
        g.beginPath();
        range(1, n - 4).forEach((i) => g[i > 1 ? 'lineTo' : 'moveTo'](...spine[i]));
        g.stroke();
        g.globalCompositeOperation = 'source-over';
      },
      (g) => {
        g.lineWidth = 0.55;
        for (let t = -0.12; t < 1; t += 0.95 / size)
          for (const s of [1, -1]) {
            g.beginPath();
            g.moveTo(...pointAt(spine, t));
            g.lineTo(...side(Math.max(0, t + 0.16), s));
            g.stroke();
          }
      },
    );
  }

  /** A flower of padded petals; thread fans out from the heart. */
  flower({ x, y, r = 10, petals = 8, turn = 0, material = 2, pass = 2, height = 1.5, from = 0.22, wide = 0.94 }) {
    for (let i = 0; i < petals; i++) {
      const a = turn + (i / petals) * 2 * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const put = (u, v) => [x + (u * c - v * s) * r, y + (u * s + v * c) * r];
      const half = Math.tan(Math.PI / petals) * wide;
      const edge = range(0, 20).map((k) => {
        const q = (k / 20) * 2 - 1;
        const tip = Math.sqrt(Math.max(0, 1 - q * q));
        return [0.72 + 0.28 * tip, q * half * 0.84];
      });
      this.add(
        pass,
        material,
        height,
        (g) => {
          outline(g, [put(from, -half * from * 0.7), ...edge.map((p) => put(...p)), put(from, half * from * 0.7)]);
          g.fill();
        },
        (g) => {
          g.lineWidth = 0.55;
          const count = Math.max(4, Math.round((half * r * 1.7) / 0.95));
          for (let k = 0; k <= count; k++) {
            const q = (k / count) * 2 - 1;
            g.beginPath();
            g.moveTo(...put(from, q * half * from * 0.7));
            g.lineTo(...put(0.72 + 0.28 * Math.sqrt(Math.max(0, 1 - q * q)), q * half * 0.84));
            g.stroke();
          }
        },
      );
    }
    return this;
  }

  /**
   * A scrolling vine through hand-placed circles [[x, y, r], ...], each scroll turning against the one before it.
   * spin is the turn of the first. bloom(x, y, r, i) sews what stands in the heart of each scroll.
   */
  scrolls(circles, { spin = 1, start, turns = 1.12, width = 2, material = 1, leaf = 1, full = 1, bloom } = {}) {
    circles.forEach(([cx, cy, r], i) => {
      const from = i ? circles[i - 1] : (start ?? [cx, cy + r * 2]);
      const way = i % 2 ? -spin : spin;
      const first = Math.atan2(from[1] - cy, from[0] - cx);
      const wind = 2 * Math.PI * turns;
      const points = range(0, 90).map((k) => {
        const t = k / 90;
        const a = first + way * wind * t;
        const q = r * lerp(1, 0.46, t ** 1.3);
        return [cx + q * Math.cos(a), cy + q * Math.sin(a)];
      });
      this.cord(points, { width: (t) => width * (1 - 0.42 * t), material });
      const count = Math.round(lerp(7, 11, clamp((r - 14) / 26)) * full);
      for (let k = 0; k < count; k++) {
        const t = 0.07 + (0.62 * k) / count;
        const p = points[Math.round(t * 90)];
        const ahead = first + way * (wind * t + Math.PI / 2);
        const inward = k % 3 === 1;
        this.leaf({
          x: p[0],
          y: p[1],
          rot: ahead + way * (inward ? 0.62 : -0.62),
          curl: way * (inward ? 0.9 : 0.75),
          size: r * (inward ? 0.36 : lerp(0.64, 0.46, t)),
          wide: 0.46,
          material: k % 3 === 2 ? leaf : material,
        });
      }
      bloom?.(cx, cy, r, i);
    });
    return this;
  }

  /** Sew everything on and light it. Returns the relief, so that more can be raised on it before render(). */
  sew(box = {}) {
    const r = relief(box);
    const inOrder = [...this.passes.values()].sort((p, q) => p.pass - q.pass);
    const all = (list) => (g) =>
      list.forEach((draw) => {
        g.save();
        draw(g);
        g.restore();
      });
    for (const { base, threads, material: m, height } of inOrder) {
      r.raise(all(base), { height, bevel: 1.6, material: m, flatten: 0 });
      r.raise(all(threads), { height: 0.26, bevel: 0.3, inside: true });
    }
    return r;
  }
}
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const firstWidth = (w) => (typeof w === 'function' ? w(0) : w);

/** Flat spangles with a hole, each catching the light differently. Returns a few sprites to scatter. */
export const sequins = (material, r = 1.7) =>
  range(0, 4).map((i) =>
    relief({ x: -r - 1, y: -r - 1, w: r * 2 + 2, h: r * 2 + 2, ss: 3 })
      .raise(
        (g) => {
          g.beginPath();
          g.arc(0, 0, r, 0, 7);
          g.arc(0, 0, r * 0.24, 0, 7, true);
          g.fill();
        },
        { height: 0.5, bevel: r * 0.5, tone: [-0.25, 0.2, 0.6, 0, 0.9][i] },
      )
      .ripple((x, y) => x * 0.14 * (i - 2) + y * 0.1 * ((i % 3) - 1))
      .render(material),
  );

// ---- pearls ----

/**
 * A string of graded pearls along points: small at its ends, large in the middle of the run.
 *   small, large  radii       every  a gold spacer after so many pearls, 0 for none       set  from pearlSet()
 */
export function pearlString(ctx, points, set, { small = 1.6, large = small, every = 0, shadow } = {}) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const at = (d) => {
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const k = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [0, 1].map((j) => lerp(points[i - 1][j], points[i][j], k));
  };
  for (let d = 0, n = 0; d < total; n++) {
    const spacer = every && n % every === every - 1;
    const r = (spacer ? 0.72 : 1) * lerp(small, large, Math.sin((Math.PI * d) / total));
    const [x, y] = at(Math.min(total, d + r));
    (spacer ? set.gilt : set.pearls[n % set.pearls.length]).draw(ctx, x, y, { scale: r / 3, shadow });
    d += r * 2.02;
  }
}
/** Pearls of slightly different colour and a gold bead, drawn once at radius 3. */
export const pearlSet = (gilt, pearls = [warmPearl(), warmPearl({ lift: 0.05 }), warmPearl({ lift: -0.05 })]) => {
  const bead = (material) =>
    model()
      .add(ball(3), { grid: [26, 20], material })
      .render({ reach: 2.4 });
  return { pearls: pearls.map(bead), gilt: bead(gilt) };
};

// ---- chinar leaves ----

// Right half of a chinar leaf from the stalk to the tip, in units of its length, y upwards.
const CHINAR = [
  [0.02, 0.1],
  [0.14, 0.03],
  [0.27, 0.06],
  [0.35, -0.01],
  [0.63, 0.06],
  [0.48, 0.13],
  [0.52, 0.2],
  [0.37, 0.21],
  [0.25, 0.27],
  [0.41, 0.3],
  [0.49, 0.27],
  [0.58, 0.37],
  [0.69, 0.35],
  [0.9, 0.55],
  [0.71, 0.53],
  [0.68, 0.6],
  [0.52, 0.54],
  [0.45, 0.6],
  [0.31, 0.49],
  [0.19, 0.46],
  [0.22, 0.6],
  [0.35, 0.65],
  [0.25, 0.71],
  [0.27, 0.81],
  [0.15, 0.83],
  [0.1, 0.94],
  [0, 1.1],
];
const CHINAR_RING = [
  ...CHINAR,
  ...CHINAR.slice(0, -1)
    .reverse()
    .map(([x, y]) => [-x, y]),
];
const CHINAR_VEINS = [
  [0, 1.08],
  [0.86, 0.53],
  [-0.86, 0.53],
  [0.6, 0.07],
  [-0.6, 0.07],
];
const CHINAR_BASE = [0, 0.1];

/** The flat outline of a chinar leaf growing from (x, y) towards rot (0 is up), for carving or painting. Fills it; veins are cut when groove is set. */
export function chinarShape(ctx, { x = 0, y = 0, size = 30, rot = 0, groove = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size, -size);
  outline(ctx, CHINAR_RING);
  ctx.lineWidth = 0.05;
  ctx.fill();
  ctx.stroke();
  if (groove) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = groove / size;
    for (const [vx, vy] of CHINAR_VEINS) {
      ctx.beginPath();
      ctx.moveTo(...CHINAR_BASE);
      ctx.lineTo(vx * 0.86, CHINAR_BASE[1] + (vy - CHINAR_BASE[1]) * 0.86);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The colours chinar leaves pass through in autumn. */
export const flame = (kind = 'orange') =>
  material(
    {
      gold: ['#5c2406', '#b9650f', '#ec9f1f', '#ffcb4e', '#fff0b0'],
      orange: ['#4a1206', '#a83a0c', '#e2701a', '#f9a43c', '#ffe09a'],
      crimson: ['#35060a', '#7f1414', '#bd2f1a', '#e8692c', '#ffc27a'],
      rust: ['#34120a', '#7a3214', '#b5581f', '#dc8a3c', '#f8d08c'],
    }[kind],
    { wrap: 0.55, shine: 0.08, gloss: 16, occlude: 0.5, shadow: 0.34 },
  );

/** One chinar leaf on its stalk, growing up from the origin; size is its length. curl lifts and rolls the lobes. */
export function chinarLeaf({ size = 40, kind = 'orange', curl = 0.5, turn = 0, tilt = 0, roll = 0, seed = 1 } = {}) {
  const centre = [0, 0.33];
  const n = CHINAR_RING.length;
  const flat = (u, v) => {
    const f = (((u % 1) + 1) % 1) * n;
    const i = Math.floor(f) % n;
    const k = f - Math.floor(f);
    const a = CHINAR_RING[i];
    const b = CHINAR_RING[(i + 1) % n];
    return [0, 1].map((j) => centre[j] + (lerp(a[j], b[j], k) - centre[j]) * v);
  };
  // How far a point lies from the nearest main vein, and how far along that vein.
  const vein = ([px, py]) => {
    let best = 9;
    for (const [vx, vy] of CHINAR_VEINS) {
      const dx = vx - CHINAR_BASE[0];
      const dy = vy - CHINAR_BASE[1];
      const t = clamp(((px - CHINAR_BASE[0]) * dx + (py - CHINAR_BASE[1]) * dy) / (dx * dx + dy * dy));
      best = Math.min(best, Math.hypot(px - CHINAR_BASE[0] - dx * t, py - CHINAR_BASE[1] - dy * t));
    }
    return best;
  };
  const surface = (u, v) => {
    const p = flat(u, v);
    const r = Math.hypot(p[0] - centre[0], p[1] - centre[1]);
    const lift =
      0.55 * Math.min(0.14, vein(p)) +
      curl * 0.34 * r * r * (1 + 0.8 * noise(p[0] * 2.4, p[1] * 2.4, seed)) +
      0.07 * noise(p[0] * 4, p[1] * 4, seed + 3);
    return [p[0] * size, -p[1] * size, lift * size];
  };
  const skin = flame(kind);
  const paint = (u, v, o) => {
    const p = flat(u, v);
    const d = vein(p);
    const twig = Math.abs(((Math.hypot(p[0], p[1] - 0.1) * 9 - d * 7) % 1) - 0.5) * 2;
    const main = smooth(0.028, 0.006, d);
    o.bump = (0.5 * main + 0.16 * smooth(0.72, 1, twig) * smooth(0.2, 0.05, d)) * size * 0.012;
    o.tone =
      0.34 * main + 0.1 * smooth(0.8, 1, twig) + 0.16 * (1 - v) - 0.24 * smooth(0.66, 1, v) + 0.26 * noise(p[0] * 2.6 + seed, p[1] * 2.6, seed);
  };
  const move = pose({ rx: tilt, ry: turn, rz: roll });
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const q = size * 0.013 * (1 + 0.5 * v);
        return [Math.cos(a) * q + Math.sin(v * 2) * size * 0.03, -size * (0.12 - v * 0.42), Math.sin(a) * q];
      },
      { grid: [8, 14], material: flame('rust'), move },
    )
    .add(surface, { grid: [n * 4, 20], material: skin, paint, move })
    .render({ reach: size * 0.12 });
}

/**
 * A snow range seen across a valley: a real height field looked at from low down, lit from the upper left and lost in air towards its foot.
 *   x, w, y, h   where it stands: foot on y, highest peaks near y - h       rock, snow, air  colours       line  height where snow begins, 0..1
 */
export function snowRange(
  ctx,
  { x = 0, w = 390, y = 360, h = 120, rock = '#6d82a0', snow = '#ffffff', shadow = '#8fa9cc', air = '#f1e8d8', line = 0.3, seed = 3, zoom = 1 } = {},
) {
  const px = 4;
  const c = makeCanvas(w * px, h * px);
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const ground = (u, v) => {
    let sum = 0;
    let amp = 0.62;
    let f = zoom * 0.62;
    let keep = 1;
    for (let i = 0; i < 6; i++) {
      const n = 1 - Math.abs(noise(u * f + i * 7.7, v * f * 1.15, seed + i) * 1.35);
      const ridge = n * n * keep;
      sum += ridge * amp;
      keep = clamp(ridge * 1.5);
      amp *= 0.4;
      f *= 2.15;
    }
    return sum;
  };
  const [cr, cs, cd, ca] = [rock, snow, shadow, air].map(rgb);
  const depth = 800;
  for (let i = 0; i < c.width; i++) {
    let filled = c.height;
    for (let k = 0; k < depth && filled > 0; k++) {
      const far = k / depth;
      const z = 1 + far * 1.7;
      const u = ((i / c.width - 0.5) * 3.1 * z) / 1.6;
      const v = z * 1.7;
      const rise = smooth(0, 0.34, far);
      const e = ground(u, v) * rise;
      const top = Math.round(c.height - (Math.min(0.98, e * 0.98) * c.height) / (0.72 + z * 0.28));
      if (top >= filled) continue;
      const d = 0.012;
      const gx = (ground(u + d, v) - ground(u - d, v)) / (2 * d);
      const gz = (ground(u, v + d) - ground(u, v - d)) / (2 * d);
      const l = Math.hypot(gx, gz, 1.1);
      const light = clamp((gx * 0.72 + 1.1 * 0.46 + gz * 0.3) / l);
      const white = smooth(line - 0.1, line + 0.14, e + 0.16 * noise(u * 9, v * 9, seed)) * smooth(4.2, 2.4, Math.hypot(gx, gz));
      const haze = clamp(0.1 + 0.86 * smooth(0.5, 0.04, e) + far * 0.1);
      for (let j = Math.max(0, top); j < filled; j++) {
        const o = (j * c.width + i) * 4;
        for (let q = 0; q < 3; q++) {
          const stone = cr[q] * (0.55 + 0.75 * light);
          const ice = lerp(cd[q], cs[q], smooth(0.18, 0.62, light));
          img.data[o + q] = lerp(lerp(stone, ice, white), ca[q], haze);
        }
        img.data[o + 3] = 255;
      }
      filled = top;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, x, y - h, w, h);
  ctx.restore();
}
