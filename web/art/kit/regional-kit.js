// Pieces for the regional family: temple pillars, a gopuram, banana plants, dot-grid kolams on a floor seen in perspective.

import { TAU, clamp, curve, lerp, mix, noise, rng, smooth, spline } from './core.js';
import { ball, blossom, leaf, pointedPetal } from './flora.js';
import { brass, gem, gold, leafSkin, pearl, sandstone, solid } from './materials.js';
import { chain, lathe, model, pose, tube } from './mesh.js';
import { petalRing } from './pillars.js';
import { relief } from './relief.js';
import { weave } from './drape.js';
import { border, floret, mandala, ribbon } from './ornament.js';

export const disc = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};

// ---- stone ----

const LOTUS_BLOCK = weave(
  40,
  40,
  (g) => {
    g.lineWidth = 1.6;
    g.strokeRect(2.6, 2.6, 34.8, 34.8);
    mandala(g, {
      x: 20,
      y: 20,
      r: 14.5,
      rings: [
        { kind: 'dot', n: 1, r0: -0.15, r1: 0.15 },
        { kind: 'petal', n: 8, r0: 0.22, r1: 0.66 },
        { kind: 'lotus', n: 16, r0: 0.68, r1: 1 },
      ],
    });
    for (const [x, y] of [
      [7, 7],
      [33, 7],
      [7, 33],
      [33, 33],
    ])
      disc(g, x, y, 1.6);
  },
  10,
);

/**
 * A temple hall pillar, square blocks between faceted shafts, standing on the origin. r is half the width of a block.
 * Heights are shares of h, from the foot up: [from, to, 'square' | 'facet' | 'round', width factor at the foot, and at the top].
 */
export function templePillar({ h = 380, r = 17, material = sandstone(), ss = 2 } = {}) {
  const parts = [
    [0, 0.035, 'square', 1.3, 1.3],
    [0.035, 0.06, 'square', 1.16, 1.05],
    [0.06, 0.2, 'square', 1, 1],
    [0.2, 0.43, 'facet', 0.94, 0.9],
    [0.43, 0.55, 'square', 0.98, 0.98],
    [0.55, 0.77, 'facet', 0.88, 0.84],
    [0.77, 0.79, 'round', 1.02, 1.02],
    [0.79, 0.84, 'pot', 0.8, 1.14],
    [0.84, 0.86, 'round', 0.84, 0.84],
    [0.86, 0.91, 'petals', 0.9, 1.4],
    [0.91, 0.935, 'square', 1.46, 1.46],
    [0.935, 1, 'square', 1.02, 1.02],
  ];
  const edge = (kind, a) => {
    if (kind === 'square') return 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    if (kind === 'facet') {
      const slice = TAU / 8;
      return 1 / Math.cos(((((a + slice / 2) % slice) + slice) % slice) - slice / 2);
    }
    return 1;
  };
  const m = model();
  for (const [from, to, kind, w0, w1] of parts) {
    const tall = (to - from) * h;
    const carved = kind === 'square' && to - from > 0.1;
    m.add(
      (u, v) => {
        const a = Math.PI * (1 - u);
        const swell = kind === 'pot' ? Math.sin(Math.PI * (0.12 + v * 0.76)) ** 0.7 * 1.16 : lerp(w0, w1, kind === 'petals' ? v ** 1.6 : v);
        const y = -(from * h + v * tall);
        const q = r * (swell * edge(kind, a) + (kind === 'petals' ? petalRing(a, v, { y0: 0, y1: 0.96, count: 14, depth: 0.16 }) : 0));
        return [q * Math.cos(a), y, q * Math.sin(a)];
      },
      {
        grid: [96, Math.max(2, Math.round(tall))],
        material,
        move: pose({ rx: 0.03 }),
        paint: (u, v, o) => {
          const end = Math.min(v, 1 - v) * tall;
          o.tone = noise(u * 9, v * tall * 0.12, 4) * 0.14 - 0.3 * smooth(2.2, 0, end);
          if (kind === 'facet') {
            // A cuff of petals at each end of the shaft, a fine line along every edge.
            const face = (((u * 4 + 0.5) % 1) + 1) % 1;
            const reach = 8 * Math.sqrt(Math.max(0, 1 - (2 * face - 1) ** 2)) + 3;
            if (end < reach) o.bump = 0.7 * Math.min(1, (reach - end) / 1.4);
            else o.tone -= 0.12 * smooth(3, 0, end - reach);
            if (end > 13 && end < 14.4) o.bump = 0.5;
          }
          if (!carved || u < 0.25 || u > 0.75) return;
          const x = 0.5 - 0.5 / Math.tan(Math.PI * u);
          const raised = LOTUS_BLOCK(x, v * Math.max(1, Math.round(tall / (2 * r))));
          o.bump = raised * 0.8;
          o.tone += raised ? 0.08 : -0.16;
        },
      },
    );
    // The flat top of every step.
    if (to < 1)
      m.add(
        (u, v) => {
          const a = Math.PI * (1 - u);
          return [r * w1 * v * edge(kind, a) * Math.cos(a), -to * h, r * w1 * v * edge(kind, a) * Math.sin(a)];
        },
        { grid: [48, 2], material, move: pose({ rx: 0.03 }) },
      );
  }
  return m.render({ ss, reach: r * 0.7 });
}

/** The carved bracket between a pillar and its beam: two scrolls ending in hanging lotus buds. Its top middle is the origin. */
export function bracket({ w = 90, h = 30, material = sandstone() } = {}) {
  const half = w / 2;
  const box = { x: -half - 2, y: -1, w: w + 4, h: h + 16, ss: 3 };
  const arm = `M${-half} 0H${half}V${h * 0.3}C${half * 0.8} ${h * 0.34} ${half * 0.72} ${h * 0.5} ${half * 0.66} ${h * 0.7}C${half * 0.5} ${h * 0.62} ${half * 0.4} ${h * 0.8} ${half * 0.3} ${h}H${-half * 0.3}C${-half * 0.4} ${h * 0.8} ${-half * 0.5} ${h * 0.62} ${-half * 0.66} ${h * 0.7}C${-half * 0.72} ${h * 0.5} ${-half * 0.8} ${h * 0.34} ${-half} ${h * 0.3}Z`;
  const r = relief(box).raise(arm, { height: 4, bevel: 2.4 });
  for (const s of [-1, 1]) {
    r.raise((g) => floret(g, { x: s * half * 0.48, y: h * 0.36, r: h * 0.2, petals: 8 }), { height: 1, bevel: 1, inside: true });
    r.raise(
      (g) => {
        g.translate(s * half * 0.68, h * 0.66);
        for (const a of [-0.5, 0.5, 0]) {
          g.save();
          g.rotate(a);
          g.beginPath();
          g.ellipse(0, h * 0.2, h * 0.11, h * 0.24, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      },
      { height: 2.2, bevel: 1.8 },
    );
  }
  r.raise((g) => border(g, { x: -half, y: h * 0.06, w, h: h * 0.1, kind: 'beads' }), { height: 0.8, bevel: 0.8, inside: true });
  return r.render(material, { reach: 7 });
}

/** A temple gateway tower of plain storeys, niches and arched gables, no figures. It stands on the origin. */
export function gopuram({ w = 70, h = 110, tiers = 6, material = sandstone() } = {}) {
  const base = h * 0.2;
  const crown = h * 0.15;
  const r = relief({ x: -w * 0.56, y: -h - 6, w: w * 1.12, h: h + 7, ss: 3 });
  const box = (x, y, bw, bh) => `M${x - bw / 2} ${y}h${bw}v${bh}h${-bw}Z`;
  r.raise(box(0, -base, w, base), { height: 2, bevel: 0.8 });
  for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1) r.raise(box((i * w) / 9.4, -base * 0.86, w * 0.03, base * 0.86), { height: 0.9, bevel: 0.6, inside: true });
  r.raise(box(0, -base * 1.04, w * 1.06, base * 0.1), { height: 1.6, bevel: 1 });
  r.cut(box(0, -base * 0.74, w * 0.16, base * 0.75));
  let y = -base;
  const unit = (h - base - crown) / Array.from({ length: tiers }, (_, i) => 0.87 ** i).reduce((a, b) => a + b);
  for (let i = 0; i < tiers; i++) {
    const tall = unit * 0.87 ** i;
    const t = (-y - base) / (h - base - crown);
    const wide = w * lerp(0.92, 0.46, t ** 0.9);
    r.raise(box(0, y - tall, wide, tall), { height: 2, bevel: 0.7 });
    r.raise(box(0, y - tall * 0.26, wide * 1.07, tall * 0.26), { height: 1.5, bevel: 0.8 });
    const bays = Math.max(5, 9 - i);
    for (let b = 0; b < bays; b++) {
      const x = ((b + 0.5) / bays - 0.5) * wide;
      const bw = (wide / bays) * (b === (bays - 1) / 2 ? 0.94 : 0.7);
      const shrine = `M${x - bw / 2} ${y - tall * 0.26}v${-tall * 0.4}a${bw / 2} ${tall * 0.32} 0 0 1 ${bw} 0v${tall * 0.4}Z`;
      r.raise(shrine, { height: 1.2, bevel: 0.8, inside: true });
      r.engrave(box(x, y - tall * 0.66, bw * 0.34, tall * 0.38), { depth: 1.3, bevel: 0.3, tone: -0.5 });
    }
    y -= tall;
  }
  const cw = w * 0.45;
  const vault = `M${-cw / 2} ${y}C${-cw * 0.62} ${y - crown * 0.5} ${-cw * 0.46} ${y - crown * 0.82} ${-cw * 0.34} ${y - crown * 0.84}H${cw * 0.34}C${cw * 0.46} ${y - crown * 0.82} ${cw * 0.62} ${y - crown * 0.5} ${cw / 2} ${y}Z`;
  r.raise(vault, { height: 2.6, bevel: 2.4 });
  for (let i = -3; i <= 3; i++) r.engrave(box((i * cw) / 8, y - crown * 0.8, 0.5, crown * 0.7), { depth: 0.5, bevel: 0.3 });
  for (let i = -2; i <= 2; i++)
    r.raise(
      (g) => {
        const x = (i * cw) / 6.4;
        disc(g, x, y - crown * 0.94, w * 0.016);
        g.fillRect(x - w * 0.005, y - crown * 1.24, w * 0.01, crown * 0.32);
      },
      { height: 1.4, bevel: 0.7 },
    );
  return r.render(material, { reach: 4 });
}

// ---- plants ----

/** One banana leaf growing up from the origin: a stout midrib, a fine cross rib, a few tears along the edge. */
export function bananaLeaf({ size = 130, width = 0.27, bend = 0.9, turn = 0, tears = 5, color = '#5f8f3c', seed = 1 } = {}) {
  const rand = rng(seed);
  const cuts = Array.from({ length: tears }, () => ({ side: rand.pick([0, 1]), at: rand.range(0.25, 0.9), deep: rand.range(0.35, 0.85) }));
  const spine = (v) => {
    const a = bend * v * v;
    return [Math.sin(a) * v * size * 0.94, -Math.cos(a) * v * size];
  };
  const shape = (v) => (v < 0.1 ? 0.06 + v * 0.5 : 0.11 + 0.89 * Math.sin(Math.PI * clamp((v - 0.1) / 0.9) ** 0.62) ** 0.75);
  const skin = leafSkin(color, { shine: 0.2, gloss: 20 });
  const rib = solid(mix(color, '#e9edb0', 0.6), { shine: 0.2 });
  return model()
    .add(
      (u, v) => {
        const [x, y] = spine(v);
        const [ax, ay] = spine(Math.max(0, v - 0.01));
        const [bx, by] = spine(Math.min(1, v + 0.01));
        const l = Math.hypot(bx - ax, by - ay) || 1;
        const s = (u - 0.5) * 2;
        const half = size * width * 0.5 * shape(v) * Math.cos(turn * 0.8 + s * 0.14);
        const droop = size * 0.05 * s * s * shape(v);
        const wave = Math.sin(v * 34 + s * 2 + seed) * 0.5 * Math.abs(s);
        return [x + (-(by - ay) / l) * half * s, y + ((bx - ax) / l) * half * s + droop, -Math.abs(s) * half * 0.34 * (1 + turn * s) + wave * 1.3];
      },
      {
        grid: [26, 110],
        material: skin,
        extra: [rib],
        paint: (u, v, o) => {
          const s = Math.abs(u - 0.5) * 2;
          const lean = v * size - s * size * 0.05;
          o.tone = 0.07 * Math.sin(lean * 2.1) + noise(u * 3, v * 7, seed) * 0.14 + (u < 0.5 ? 0.06 : -0.08) + 0.12 * smooth(0.9, 1, s);
          if (s < 0.055 / (shape(v) + 0.05)) {
            o.material = 1;
            o.tone = 0;
            o.bump = 0.5;
          }
          for (const c of cuts) if ((u > 0.5 ? 1 : 0) === c.side && s > c.deep && Math.abs(v - c.at - (s - c.deep) * 0.05) < 0.011 * (s - c.deep) * 4) o.hole = true;
        },
      },
    )
    .render({ reach: size * 0.06 });
}

/** A hanging bunch of green bananas with the purple flower at its end, on a stalk that arches out of the crown. The stalk starts at the origin. */
export function bananaBunch({ h = 90, out = 22 } = {}) {
  const k = h / 90;
  const m = model();
  const fruit = solid('#a9bf4e', { shade: '#48601f', light: '#f1eea6', shine: 0.3, gloss: 18 });
  const stalk = solid('#8fa850', { shine: 0.12 });
  m.add(tube([[0, 6 * k], [out * 0.5, -3 * k], [out * 0.95, 6 * k], [out, 26 * k], [out, 68 * k]], (t) => (2.3 - t * 1.1) * k), { grid: [16, 50], material: stalk });
  for (let row = 0; row < 5; row++) {
    const y = (17 + row * 8.4) * k;
    const r = (13.5 - row * 1.5) * k;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + row * 0.4;
      const q = (t) => {
        const away = r * (0.12 + 1.02 * Math.sin(t * 1.75));
        return [out + Math.cos(a) * away, y + (8 - 6 * t - 4 * t * t) * k, Math.sin(a) * away];
      };
      m.add(tube([q(0), q(0.35), q(0.7), q(1)], (t) => 2.7 * k * Math.sin(Math.PI * clamp(0.08 + t * 0.86)) ** 0.5), {
        grid: [14, 16],
        material: fruit,
        paint: (u, v, o) => {
          o.tone = 0.1 * Math.cos(u * TAU * 4) - 0.5 * smooth(0.92, 1, v);
        },
      });
    }
  }
  const bell = [
    [0.8, 64],
    [3.8, 67],
    [6.2, 73],
    [5.4, 81],
    [2.2, 88],
    [0, 91],
  ];
  m.add(lathe(bell.map(([a, b]) => [a * k, b * k]), { wave: (a, v) => 0.5 * k * Math.abs(Math.sin(a * 2.5 + v * 2)) }), {
    grid: [60, 40],
    material: solid('#7c2548', { light: '#e09aaa', shine: 0.25 }),
    move: ([x, y, z]) => [x + out, y, z],
  });
  return m.render({ reach: 6 * k });
}

/** A banana stem of wrapped sheaths, standing on the origin. */
export function bananaStem({ h = 260, r = 9 } = {}) {
  const skin = solid('#8c9f58', { shade: '#39451f', light: '#e8e9b4', shine: 0.16, gloss: 18 });
  const old = solid('#9b7a48', { shade: '#4a3119', light: '#dcc48d' });
  return model()
    .add((u, v) => [Math.cos(u * TAU) * r * lerp(1.12, 0.66, v), -v * h, Math.sin(u * TAU) * r * lerp(1.12, 0.66, v)], {
      grid: [40, 120],
      material: skin,
      extra: [old],
      paint: (u, v, o) => {
        const wrap = (v * 5 + u * 2.4) % 1;
        o.tone = 0.1 * Math.sin(u * 190) * 0.4 + noise(u * 22, v * 5, 2) * 0.16 - 0.34 * smooth(0.06, 0, wrap) + 0.1 * smooth(0.2, 0.06, wrap);
        if (noise(u * 7, v * 9, 8) > 0.42 && v < 0.6) o.material = 1;
      },
    })
    .render({ reach: r });
}

// ---- floor and kolam ----

/** A floor seen in perspective: at(x, z) gives [x, y, size] on the page. z is 1 at the near edge and grows with distance. */
export const floorPlane = ({ x = 195, horizon = 262, near = 560 } = {}) => {
  const at = (px, z) => [x + px / z, horizon + (near - horizon) / z, 1 / z];
  /** The depth at which the floor shows at height y. */
  at.depth = (y) => (near - horizon) / (y - horizon);
  return at;
};

const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/**
 * The unbroken loops of a knotted kolam. dots: [[i, j], ...]; closed(i, j, side) shuts a side although it has a neighbour,
 * which changes the knot. Each loop weaves around every dot it passes and returns to its start. Returns lists of points in dot units.
 */
export function kolamLoops(dots, closed = () => false) {
  const key = (i, j) => `${i},${j}`;
  const has = new Set(dots.map(([i, j]) => key(i, j)));
  const open = (i, j, s) => {
    const [dx, dy] = SIDES[s];
    return has.has(key(i + dx, j + dy)) && !closed(i, j, s) && !closed(i + dx, j + dy, (s + 2) % 4);
  };
  const seen = new Set();
  const loops = [];
  for (const [i0, j0] of dots)
    for (let c0 = 0; c0 < 4; c0++) {
      if (seen.has(`${i0},${j0},${c0}`)) continue;
      const loop = [];
      // Corner c lies between sides c and c + 1. forward: walking from side c to side c + 1.
      let [i, j, c, forward] = [i0, j0, c0, true];
      do {
        seen.add(`${i},${j},${c}`);
        const mid = Math.PI * (-0.25 + c * 0.5);
        loop.push([i + Math.cos(mid) * 0.4, j + Math.sin(mid) * 0.4]);
        const s = forward ? (c + 1) % 4 : c;
        const [dx, dy] = SIDES[s];
        if (open(i, j, s)) {
          loop.push([i + dx * 0.5, j + dy * 0.5]);
          i += dx;
          j += dy;
          // Crossing the side keeps the heading, so the strand bends the other way around the next dot.
          c = forward ? (s + 1) % 4 : (s + 2) % 4;
          forward = !forward;
        } else {
          loop.push([i + dx * 0.44, j + dy * 0.44]);
          c = forward ? s : (c + 3) % 4;
        }
      } while (!(i === i0 && j === j0 && c === c0 && forward));
      loops.push(loop);
    }
  return loops;
}
/** A closed smooth curve through points, n points to each span. */
export function closedCurve(points, n = 8) {
  const m = points.length;
  const out = [];
  for (let k = 0; k < m; k++) {
    const p = [-1, 0, 1, 2].map((q) => points[(k + q + m) % m]);
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push(
        [0, 1].map(
          (q) =>
            0.5 *
            (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t ** 3),
        ),
      );
    }
  }
  return [...out, out[0]];
}
/** Rows of dots forming a diamond: 1, 3, 5 ... 5, 3, 1. */
export const dotDiamond = (n) => {
  const out = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.abs(i) + Math.abs(j) <= n) out.push([i, j]);
  return out;
};

/** Strokes of rice flour: lines = [[[x, y], ...], ...] in floor units, put through at(x, y) to the page. */
export function riceLines(ctx, lines, at, { width = 3, color = '#fffaf0' } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  for (const line of lines) {
    const seed = line.length;
    ribbon(
      ctx,
      line.map(([x, y]) => at(x, y).slice(0, 2)),
      (t) => {
        const [x, y] = line[Math.min(line.length - 1, Math.round(t * (line.length - 1)))];
        return width * at(x, y)[2] * (1 + 0.22 * noise(t * line.length * 0.3, seed, 3));
      },
    );
  }
  ctx.restore();
}
export const riceDot = (ctx, at, x, y, r, color = '#fffaf0') => {
  const [px, py, k] = at(x, y);
  const squash = (at(x, y - 0.01)[1] - at(x, y + 0.01)[1]) / (at(x + 0.01, y)[0] - at(x - 0.01, y)[0] || 1);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(px, py, r * k, r * k * Math.min(1, Math.abs(squash)), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
};

// ---- woven silk, peacocks, bangles ----

/**
 * A whole cloth lying in folds with pictures woven into it, covering the page.
 *   height(x, y)   the folds, in design units           threads  [{ material, draw(g) }] drawn flat in page units, later ones on top
 *   coarse         size of one woven step; the larger, the more the edges look stepped like real brocade
 */
export function wovenCloth({ material, threads = [], height, coarse = 0.5, ss = 2, pull = 0.25, w = 390, h = 560, shadeThread = 0.02 } = {}) {
  const masks = threads.map((t) => weave(w, h, (g) => t.draw(g), 1 / coarse));
  const pad = 10;
  const wide = w + pad * 2;
  const tall = h + pad * 2;
  return model()
    .add(
      (u, v) => {
        const x = u * wide - pad;
        const y = v * tall - pad;
        const e = 1.5;
        const sx = (height(x + e, y) - height(x - e, y)) / (2 * e);
        const sy = (height(x, y + e) - height(x, y - e)) / (2 * e);
        return [x - sx * pull * 8, y - sy * pull * 8, height(x, y)];
      },
      {
        grid: [200, 280],
        material,
        extra: threads.map((t) => t.material),
        paint: (u, v, o) => {
          const x = u * wide - pad;
          const y = v * tall - pad;
          o.tone = shadeThread * (Math.sin(y * 5.1) * 0.5 + noise(x * 0.9, y * 0.12, 5));
          if (x < 0 || y < 0 || x >= w || y >= h) return;
          for (let i = masks.length - 1; i >= 0; i--)
            if (masks[i](x / w, y / h) > 0.5) {
              o.material = i + 1;
              o.bump = 0.3 + 0.03 * Math.sin(y * 7);
              return;
            }
        },
      },
    )
    .render({ ss, reach: 16, inPlace: true, clip: { x: -4, y: -4, w: w + 8, h: h + 8 } });
}

const BODY = curve(
  [
    [-15, -43],
    [-21, -34],
    [-20, -18],
    [-18, -3],
    [-27, 13],
    [-44, 20],
    [-62, 13],
  ],
  70,
);
const BODY_WIDTH = spline([[8], [7], [9.5], [17], [27], [24], [13]]);
const TRAIN = Array.from({ length: 81 }, (_, i) => {
  const a = lerp(Math.PI * 0.955, Math.PI * 1.475, i / 80);
  const r = lerp(60, 68, smooth(0, 0.25, i / 80));
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const trainWidth = (t) => 12 + 18 * Math.sin(Math.PI * clamp(t * 0.92 + 0.06)) ** 0.7;
/** Calls draw at the eyes of the train: two staggered rows, turned along it. */
const trainEyes = (g, draw) => {
  for (let i = 0; i < 17; i++) {
    const t = 0.07 + i * 0.053;
    const k = Math.round(t * 79);
    const [x, y] = TRAIN[k];
    const a = Math.atan2(TRAIN[k + 1][1] - y, TRAIN[k + 1][0] - x);
    const off = (i % 2 ? 1 : -1) * trainWidth(t) * 0.235;
    g.save();
    g.translate(x - Math.sin(a) * off, y + Math.cos(a) * off);
    g.rotate(a);
    draw();
    g.restore();
  }
};
/**
 * The left one of two woven peacocks that face each other inside a ring of radius 88, trains swept up along the ring.
 * part: 'gold' | 'teal' | 'overlay' (gold again, over the teal) | 'rose' | 'ivory'
 */
export function wovenPeacock(g, part) {
  if (part === 'gold') {
    ribbon(g, TRAIN, (t) => trainWidth(t) + 2);
    for (let i = 2; i < 79; i += 3) {
      const [x, y] = TRAIN[i];
      const a = Math.atan2(TRAIN[i + 1][1] - y, TRAIN[i + 1][0] - x);
      for (const side of [-1, 1]) {
        const off = side * (trainWidth(i / 80) / 2 + 1.6);
        g.beginPath();
        g.ellipse(x - Math.sin(a) * off, y + Math.cos(a) * off, 3.6, 1.7, a + side * 0.9, 0, TAU);
        g.fill();
      }
    }
    ribbon(g, BODY, (t) => BODY_WIDTH(t)[0]);
    disc(g, -15, -44, 5.4);
    g.beginPath();
    g.moveTo(-12, -48);
    g.quadraticCurveTo(-5, -46, -3, -40);
    g.quadraticCurveTo(-8, -42, -12, -40);
    g.fill();
    g.lineWidth = 1.1;
    for (const a of [-0.75, -0.25, 0.25]) {
      const [x, y] = [-17 + Math.sin(a) * 13, -48 - Math.cos(a) * 12];
      g.beginPath();
      g.moveTo(-17, -48);
      g.lineTo(x, y);
      g.stroke();
      disc(g, x, y, 1.9);
    }
    g.lineWidth = 2.2;
    for (const x of [-37, -28]) {
      g.beginPath();
      g.moveTo(x, 26);
      g.lineTo(x + 3, 44);
      g.lineTo(x - 2, 47);
      g.moveTo(x + 3, 44);
      g.lineTo(x + 8, 47);
      g.stroke();
    }
  }
  if (part === 'teal') {
    ribbon(g, TRAIN, (t) => trainWidth(t) - 2.2);
    ribbon(g, BODY.slice(3, 34), (t) => BODY_WIDTH(0.05 + t * 0.43)[0] - 3.4);
  }
  if (part === 'overlay') {
    trainEyes(g, () => {
      g.beginPath();
      g.ellipse(0, 0, 5.6, 4.7, 0, 0, TAU);
      g.fill();
    });
    for (let i = 8; i < 34; i += 5) {
      const [x, y] = BODY[i];
      disc(g, x, y, 0.9 + i * 0.02);
    }
  }
  if (part === 'rose') {
    trainEyes(g, () => disc(g, 0.6, 0, 3));
    g.beginPath();
    g.moveTo(-26, 7);
    g.bezierCurveTo(-36, 4, -48, 9, -60, 17);
    g.bezierCurveTo(-48, 25, -32, 27, -26, 7);
    g.fill();
  }
  if (part === 'ivory') {
    trainEyes(g, () => disc(g, 1, 0, 1.25));
    disc(g, -14, -45, 1.3);
    for (const [x, y] of [
      [-32, 12],
      [-38, 17],
      [-45, 17],
      [-39, 11],
    ])
      disc(g, x, y, 1.1);
  }
}

/** A glass or gold bangle lying in space: rx tips it away from the viewer, rz turns it. studs: gold dots on the glass. */
export function bangle({ size = 40, thick = 2.2, wide = thick, rx = 1.05, rz = 0, material, studs = 0, stud, twist = 0 } = {}) {
  const move = pose({ rx, rz });
  const m = model().add(
    (u, v) => {
      const a = u * TAU;
      const b = v * TAU;
      const q = size + Math.cos(b) * thick * (1 + twist * 0.3 * Math.sin(a * 40 + b));
      return [Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * wide];
    },
    { grid: [220, 20], material, move },
  );
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * TAU;
    for (const out of [1, -1]) {
      const c = move([Math.cos(a) * (size + out * thick * 0.72), Math.sin(a) * (size + out * thick * 0.72), wide * 0.72]);
      m.add(ball(thick * 0.34), { grid: [8, 8], material: stud, move: pose({ x: c[0], y: c[1], z: c[2] }) });
    }
  }
  return m.render({ reach: thick * 3 });
}

// ---- Bengal: conch, pith flowers, rice-paste painting ----

/** A conch lying on its side, spire to the left, mouth towards the viewer. size is its length; the origin is its middle. */
export function conch({ size = 80, roll = 0, tilt = 0 } = {}) {
  const shell = solid('#f3e7d6', { shade: '#a27a68', light: '#fffaf0', wrap: 0.5, shine: 0.45, gloss: 42, occlude: 0.7 });
  const lip = solid('#eda99a', { shade: '#9a4640', light: '#ffe6da', wrap: 0.5, shine: 0.4, gloss: 36 });
  const outline = spline([[0.01], [0.05], [0.09], [0.15], [0.23], [0.29], [0.285], [0.24], [0.18], [0.12], [0.075], [0.05]]);
  const move = pose({ rz: roll, ry: tilt });
  const mouthAt = Math.PI * 0.36;
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const spire = clamp(1 - v / 0.42);
        const whorl = (v * 9 * (1 - v * 0.35) + u) % 1;
        const step = spire > 0 ? 0.9 + 0.2 * smooth(0, 0.75, whorl) - 0.2 * smooth(0.82, 1, whorl) : 1;
        const gap = Math.atan2(Math.sin(a - mouthAt), Math.cos(a - mouthAt));
        const mouth = Math.exp(-((gap / 0.55) ** 2)) * smooth(0.36, 0.52, v) * smooth(1, 0.84, v);
        const flare = Math.exp(-(((gap - 0.72) / 0.3) ** 2)) * smooth(0.34, 0.5, v) * smooth(0.98, 0.72, v);
        const knob = 0.05 * Math.max(0, Math.sin(u * TAU * 7)) * Math.exp(-(((v - 0.37) / 0.05) ** 2));
        const r = size * outline(v)[0] * (step - 0.62 * mouth + 0.34 * flare + knob * 3);
        return [(v - 0.5) * size, r * Math.cos(a) * -1, r * Math.sin(a)];
      },
      {
        grid: [200, 220],
        material: shell,
        extra: [lip],
        move,
        paint: (u, v, o) => {
          const gap = Math.atan2(Math.sin(u * TAU - mouthAt), Math.cos(u * TAU - mouthAt));
          const inside = smooth(0.38, 0.5, v) * smooth(0.97, 0.86, v);
          if (Math.abs(gap) < 0.5 * inside) {
            o.material = 1;
            o.tone = -0.5 * (1 - Math.abs(gap) / 0.5) + 0.1;
          } else o.tone = 0.05 * Math.sin(v * 90 + u * 3) + noise(u * 5, v * 8, 4) * 0.14;
        },
      },
    )
    .render({ reach: size * 0.1 });
}

const pith = (o) => solid('#f8f1e4', { shade: '#c3a196', light: '#fffdf8', wrap: 0.75, shine: 0.02, occlude: 0.62, shadow: 0.45, lift: 0.06, ...o });
/** A flower cut from white pith: many thin pointed petals around a small heart. */
export function pithFlower({ size = 24, layers = 4, heart = '#b3122b', seed = 1, tilt = 0.25, turn = 0 } = {}) {
  const rings = Array.from({ length: layers }, (_, i) => {
    const t = i / Math.max(1, layers - 1);
    return {
      count: 16 - i * 2,
      length: size * (1 - 0.52 * t),
      width: size * (0.34 - 0.08 * t),
      open: 86 - 44 * t,
      curl: -16 + 24 * (1 - t),
      cup: 0.9,
      lift: size * 0.05 * i,
      loose: 0.05,
      shape: pointedPetal,
    };
  });
  return blossom(rings, {
    material: pith(),
    rand: rng(seed),
    tilt,
    turn,
    paint: (u, v, o) => {
      o.tone = -0.3 * (1 - v) ** 2 + 0.16 * v;
    },
    extra: (m, whole) => m.add(ball(size * 0.17), { grid: [24, 18], material: solid(heart, { shine: 0.2 }), move: chain(pose({ z: size * 0.26 }), whole) }),
  }).render({ reach: size * 0.3 });
}
/** A round pith bead covered in fine needles, like a kadam flower. */
export const pithBall = ({ r = 6, seed = 1 } = {}) => {
  const rand = rng(seed);
  const needle = pith({ lift: 0.2 });
  const m = model().add(ball(r * 0.74), { grid: [30, 22], material: pith({ lift: 0.04 }) });
  for (let i = 0; i < 190; i++) {
    const z = 1 - (2 * (i + 0.5)) / 190;
    if (z < -0.2) continue;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - z * z);
    const long = r * rand.range(0.92, 1.06);
    m.add(tube([[q * Math.cos(a) * r * 0.6, q * Math.sin(a) * r * 0.6, z * r * 0.6], [q * Math.cos(a) * long, q * Math.sin(a) * long, z * long]], r * 0.05), {
      grid: [4, 2],
      material: needle,
    });
  }
  return m.render({ reach: r * 0.4 });
};
/** A hanging chain of round pith plaques, largest first, with pith balls between and a tuft below. Hung from (x, y). */
export function pithChain(ctx, x, y, { sizes = [30, 25, 20], gap = 13, cord = 20, shadow } = {}) {
  const foil = gold.k18({ shine: 0.35 });
  const red = solid('#b1142c', { shade: '#4b0712', shine: 0.16 });
  const bead = pithBall({ r: 5.4 });
  ctx.fillStyle = '#e9dcc4';
  const total = cord + sizes.reduce((sum, r) => sum + r * 2 + gap, 0) - gap;
  ctx.fillRect(x - 0.5, y, 1, total);
  let cy = y + cord;
  sizes.forEach((r, k) => {
    cy += r;
    const plaque = relief({ x: x - r - 4, y: cy - r - 4, w: r * 2 + 8, h: r * 2 + 8, ss: 3 });
    const round = (radius) => (g) => disc(g, x, cy, radius);
    const petals = (n, r0, r1, width, turn = 0) => (g) => {
      for (let i = 0; i < n; i++) {
        g.save();
        g.translate(x, cy);
        g.rotate(((i + turn) / n) * TAU);
        g.beginPath();
        g.moveTo(-width * 0.4, -r0);
        g.bezierCurveTo(-width, -lerp(r0, r1, 0.5), -width * 0.7, -lerp(r0, r1, 0.86), 0, -r1);
        g.bezierCurveTo(width * 0.7, -lerp(r0, r1, 0.86), width, -lerp(r0, r1, 0.5), width * 0.4, -r0);
        g.fill();
        g.restore();
      }
    };
    plaque
      .raise(petals(22, r * 0.7, r * 1.08, r * 0.14), { height: 1.6, bevel: 1.6 })
      .raise(round(r * 0.86), { height: 2, bevel: 1.2 })
      .raise(petals(18, r * 0.5, r * 0.82, r * 0.12, 0.5), { height: 1.9, bevel: 1.5, inside: true })
      .raise(round(r * 0.52), { height: 1, bevel: 0.8, material: 1 })
      .raise(petals(12, r * 0.2, r * 0.5, r * 0.13), { height: 1.8, bevel: 1.5, material: 0, inside: true })
      .raise(round(r * 0.17), { height: 1.6, bevel: r * 0.17, material: 2 });
    for (let i = 0; i < 22; i++) {
      const a = ((i + 0.5) / 22) * TAU;
      plaque.raise((g) => disc(g, x + Math.sin(a) * r * 0.9, cy - Math.cos(a) * r * 0.9, r * 0.036), { height: 0.9, bevel: 0.7, material: 2, inside: true });
    }
    plaque.render([pith({ lift: -0.02, wrap: 0.5, occlude: 0.85 }), red, foil], { reach: 7 }).draw(ctx, 0, 0, { shadow });
    cy += r;
    if (k < sizes.length - 1) bead.draw(ctx, x, cy + gap / 2, { shadow });
    cy += gap;
  });
  cy -= gap;
  for (const [dx, dy] of [
    [0, 8],
    [-7, 15],
    [7, 15],
    [0, 23],
  ])
    bead.draw(ctx, x + dx, cy + dy, { shadow, scale: dy === 23 ? 1.1 : 0.9 });
}

/** A brush loaded with rice paste: strokes swell in the middle and wander a little, as a hand does. Draws on any context. */
export const brush = (g, points, width = 2, { from = 0.45, to = 0.3, seed = 1 } = {}) =>
  ribbon(g, curve(points, Math.max(24, points.length * 10)), (t) => width * (lerp(from, to, t) + (1 - lerp(from, to, t)) * Math.sin(Math.PI * t) ** 0.7) * (1 + 0.12 * noise(t * 7, seed, 4)));
/** An ear of rice: a curved stalk with paired grains. */
export function riceEar(g, points, { grain = 6, width = 1.3, seed = 1 } = {}) {
  const line = curve(points, 60);
  ribbon(g, line, (t) => width * (1 - 0.5 * t));
  for (let i = 12; i < 60; i += Math.max(4, Math.round(grain * 0.9))) {
    const [x, y] = line[i];
    const a = Math.atan2(line[i + 1]?.[1] - y || 0, line[i + 1]?.[0] - x || 0);
    const s = grain * (1 - 0.4 * (i / 60)) * (1 + 0.1 * noise(i, seed, 2));
    for (const side of [-1, 1]) {
      g.save();
      g.translate(x, y);
      g.rotate(a + side * 0.62);
      g.beginPath();
      g.ellipse(s * 0.72, 0, s * 0.62, s * 0.25, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  const [x, y] = line.at(-1);
  disc(g, x, y, grain * 0.24);
}
/**
 * A painted lotus petal standing on the origin, pointing up: a double outline, a filled tongue and two rows of dots.
 * It wipes out what lies under it, so petals drawn from back to front overlap cleanly.
 */
export function paintedPetal(g, { length = 40, width = 22, line = 1.6, seed = 1, dots = length > 34 } = {}) {
  const side = (s, k) => [
    [0, -length * (1 - k) * 0.5],
    [s * width * 0.47 * k, -length * 0.36],
    [s * width * 0.45 * k, -length * 0.66],
    [0, -length * (1 - (1 - k) * 0.55)],
  ];
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  curve([...side(-1, 1), ...side(1, 1).reverse()], 60).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  g.fill();
  g.restore();
  for (const s of [-1, 1]) {
    brush(g, side(s, 1), line, { from: 0.75, to: 0.6, seed });
    brush(g, side(s, 0.72), line * 0.55, { from: 0.6, seed: seed + 3 });
  }
  g.beginPath();
  g.moveTo(0, -length * 0.2);
  g.quadraticCurveTo(-width * 0.2, -length * 0.42, 0, -length * 0.66);
  g.quadraticCurveTo(width * 0.2, -length * 0.42, 0, -length * 0.2);
  g.fill();
  if (dots) for (const s of [-1, 1]) for (const t of [0.34, 0.44, 0.54, 0.64]) disc(g, s * width * (0.22 - 0.12 * Math.abs(t - 0.42)), -length * t, width * 0.026);
}

// ---- Rajasthan: tie-dye, mirror work, a turban ornament ----

/** Tie-dyed dots: each is a small puckered ring with a dark heart. places: [[x, y, r], ...]. part: 'ring' | 'heart' */
export const tiedDots = (g, places, part) => {
  for (const [x, y, r] of places) disc(g, x, y, part === 'heart' ? r * 0.36 : r);
};
/** One repeating tile of tied dots for cloth in folds: a diamond of nine with a single one between. Returns { ring, heart } samplers. */
export const tiedTile = () => {
  const places = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) places.push([10 + (i + j) * 2.5, 10 + (i - j) * 2.5, 1.15]);
  for (const [x, y] of [
    [0, 0],
    [20, 0],
    [0, 20],
    [20, 20],
  ])
    places.push([x, y, 1.3]);
  return { ring: weave(20, 20, (g) => tiedDots(g, places, 'ring'), 8), heart: weave(20, 20, (g) => tiedDots(g, places, 'heart'), 8) };
};
/** A round mirror sewn into cloth: embroidered petals around a small bright glass. Draw it on a relief whose materials are [thread a, thread b, glass]. */
export function sewnMirror(r, x, y, size, { a = 0, b = 1, glass = 2, tone = 0 } = {}) {
  const spokes = (n, r0, r1, width, turn = 0) => (g) => {
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(x, y);
      g.rotate(((i + turn) / n) * TAU);
      g.beginPath();
      g.ellipse(0, -(r0 + r1) / 2, width, (r1 - r0) / 2, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  };
  r.raise(spokes(12, size * 0.96, size * 1.72, size * 0.2), { height: 0.8, bevel: 0.7, material: a });
  r.raise(spokes(24, size * 0.72, size * 1.06, size * 0.1), { height: 1, bevel: 0.6, material: b });
  r.raise((g) => disc(g, x, y, size * 0.76), { height: 2.2, bevel: size * 0.9, edge: 'cushion', material: glass, tone, flatten: 0.2 });
  return r;
}

/** A turban jewel: a gold plume set with rubies, emeralds and pearls. Its foot is the origin. */
export function turbanJewel({ h = 84 } = {}) {
  const k = h / 84;
  const r = relief({ x: -34 * k, y: -h - 4, w: 68 * k, h: h + 26 * k, ss: 3 });
  const at = (draw) => (g) => {
    g.scale(k, k);
    draw(g);
  };
  const drop = (x, y, rx, ry, rot = 0) =>
    at((g) => {
      g.translate(x, y);
      g.rotate(rot);
      g.beginPath();
      g.moveTo(0, -ry);
      g.bezierCurveTo(rx * 0.9, -ry * 0.3, rx, ry * 0.9, 0, ry);
      g.bezierCurveTo(-rx, ry * 0.9, -rx * 0.9, -ry * 0.3, 0, -ry);
      g.fill();
    });
  const plume = at((g) => {
    g.beginPath();
    g.moveTo(-9, -26);
    g.bezierCurveTo(-24, -44, -16, -70, 4, -80);
    g.bezierCurveTo(16, -86, 24, -76, 17, -69);
    g.bezierCurveTo(12, -64, 6, -70, 9, -74);
    g.bezierCurveTo(22, -58, 22, -40, 9, -26);
    g.fill();
  });
  for (const [x, rot, ry] of [
    [-20, -0.85, 15],
    [20, 0.85, 15],
    [-12, -0.42, 17],
    [12, 0.42, 17],
  ])
    r.raise(drop(x, -24 + Math.abs(rot) * 6, 6, ry, rot), { height: 2, bevel: 2 * k, flatten: 1 }).raise(drop(x * 1.08, -25 + Math.abs(rot) * 6, 2.6, ry * 0.5, rot), {
      height: 1.5,
      bevel: 2,
      material: Math.abs(rot) > 0.6 ? 2 : 1,
    });
  r.raise(plume, { height: 2.6, bevel: 2.6 * k, flatten: 1.6 });
  r.raise(drop(-1, -46, 7, 15, 0.1), { height: 2.4, bevel: 4 * k, material: 2 });
  for (const [x, y, s] of [
    [-8.5, -62, 1.9],
    [-1, -69, 1.9],
    [7, -73, 1.7],
    [-12, -52, 1.8],
    [13, -56, 1.7],
    [14, -46, 1.7],
    [-12, -41, 1.7],
  ])
    r.raise(at((g) => disc(g, x, y, s)), { height: 1.6, bevel: s, material: 3 });
  r.raise(at((g) => disc(g, 0, -14, 15)), { height: 2.4, bevel: 2.6 * k, flatten: 2 });
  for (let i = 0; i < 18; i++) r.raise(at((g) => disc(g, Math.cos((i / 18) * TAU) * 12.4, -14 + Math.sin((i / 18) * TAU) * 12.4, 1.6)), { height: 1.5, bevel: 1.5, material: 3 });
  r.raise(at((g) => disc(g, 0, -14, 8.6)), { height: 3, bevel: 6 * k, material: 1 });
  return r.render([gold.k22(), gem('#b50d2a'), gem('#0b7d4b'), pearl()], { reach: 6 });
}

// ---- a Tamil doorway ----

/** A round-bellied brass water pot standing on the origin. */
export function brassPot({ h = 54, material = brass(), rings = 3 } = {}) {
  const k = h / 54;
  const p = [
    [0, 0],
    [9, 0],
    [14, -1.5],
    [21, -7],
    [26, -16],
    [26.4, -23],
    [22, -32],
    [14, -38.5],
    [9.6, -42],
    [9, -45],
    [11, -48],
    [16, -51],
    [17, -52.6],
    [15.6, -54],
    [0, -52.6],
  ];
  return model()
    .add(lathe(p.map(([a, b]) => [a * k, b * k]), { from: 0, sweep: 0.5 }), {
      grid: [130, 150],
      material,
      move: pose({ rx: -0.12 }),
      paint: (u, v, o) => {
        for (let i = 0; i < rings; i++) if (Math.abs(v - 0.47 - i * 0.03) < 0.006) o.bump = -0.5 * k;
        o.tone = 0.05 * noise(u * 14, v * 9, 3);
      },
    })
    .render({ reach: 9 * k });
}
/** The welcome pot of a South Indian house: brass, a ring of mango leaves, a coconut on top, stripes of ash-white and red. Stands on the origin. */
export function welcomePot(ctx, x, y, { h = 54, scale = 1, shadow } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const pot = brassPot({ h });
  const k = h / 54;
  const green = ['#4f7f38', '#3f6f34', '#5f8f42'];
  const fan = [-1.25, 1.25, -0.9, 0.9, -0.52, 0.52, -0.16, 0.2];
  fan.forEach((rot, i) =>
    leaf({ kind: 'mango', size: 36 * k, color: green[i % 3], seed: i, bend: rot * 0.5, turn: rot * 0.3 }).draw(ctx, rot * 5 * k, -49 * k, { rot: rot * 0.82, shadow }),
  );
  const husk = solid('#9a6a3a', { shade: '#45280f', light: '#dcb887', shine: 0.06, grain: 0.05 });
  model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const b = v * Math.PI;
        const r = 11.5 * k * Math.sin(b) * (1 + 0.03 * Math.sin(a * 3));
        return [r * Math.cos(a), -62 * k - 15 * k * Math.cos(b) * (1 + 0.16 * smooth(0.25, 0, v)), r * Math.sin(a)];
      },
      { grid: [60, 50], material: husk, paint: (u, v, o) => { o.bump = 0.35 * noise(u * 40, v * 5, 2); o.tone = 0.2 * noise(u * 26, v * 4, 6); } },
    )
    .render({ reach: 5 * k })
    .draw(ctx, 0, 0, { shadow });
  pot.draw(ctx, 0, 0, { shadow });
  ctx.restore();
}

/** A tiled eave seen from the front: rows of clay tiles that end in a scalloped edge at y. */
export function tiledEave({ w = 390, y = 44, h = 50, tile = 15, color = '#b5603a' } = {}) {
  const r = relief({ x: 0, y: y - h, w, h: h + 4 });
  const rows = 3;
  for (let row = 0; row < rows; row++) {
    const foot = y - ((rows - 1 - row) * h) / rows;
    const each = tile * lerp(0.86, 1, row / (rows - 1));
    for (let i = -14; i <= 14; i++) {
      const x = w / 2 + (i + (row % 2) * 0.5) * each;
      r.raise(`M${x - each * 0.49} ${foot - h / rows - 8}H${x + each * 0.49}V${foot - each * 0.42}A${each * 0.49} ${each * 0.42} 0 0 1 ${x - each * 0.49} ${foot - each * 0.42}Z`, {
        height: 2.6,
        bevel: each * 0.34,
        flatten: row * 1.5,
        tone: 0.34 * noise(i * 3.7, row * 2.3, 5),
      });
    }
  }
  return r.render(sandstone(color, { shine: 0.06, wrap: 0.2 }), { reach: 6 });
}

/** A small three-leaved sprig as kolam lines, growing from (x, y) in the direction a. In floor units. */
export const sprigLines = (x, y, a) =>
  [-0.6, 0, 0.6].map((turn) => {
    const put = (r, off) => [x + Math.cos(a + turn) * r - Math.sin(a + turn) * off, y + Math.sin(a + turn) * r + Math.cos(a + turn) * off];
    return closedCurve([put(0.05, 0), put(0.4, -0.13), put(0.78, 0), put(0.4, 0.13)], 9);
  });
