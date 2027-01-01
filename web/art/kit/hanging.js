// Things that hang: flower garlands, door torans, strings of beads and bells. Everything follows a real hanging curve.

import { TAU, lerp, mix, rng, tune } from './core.js';
import { ball, leaf, marigold, mogra, variants } from './flora.js';
import { brass, gold, pearl } from './materials.js';
import { lathe, model, pose } from './mesh.js';

/** Points of a chain hung between two places; sag is how far its lowest point falls below the straight line. */
export function catenary([x0, y0], [x1, y1], sag = 40, n = 60) {
  const k = 2.1;
  const low = Math.cosh(k / 2) - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [lerp(x0, x1, t), lerp(y0, y1, t) + sag * (1 - (Math.cosh(k * (t - 0.5)) - 1) / low)];
  });
}
/** A straight drop with a slight natural curve. */
export const plumb = (x, y, length, sway = 2, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [x + sway * Math.sin(t * 2.6) * t, y + length * t];
  });

/** Walk along points at even steps: put(x, y, angle, i, t). */
export function walk(points, step, put) {
  let left = step / 2;
  let i = 0;
  const total = points.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - points[k][0], p[1] - points[k][1]), 0);
  let done = 0;
  for (let k = 1; k < points.length; k++) {
    const [ax, ay] = points[k - 1];
    const [bx, by] = points[k];
    const l = Math.hypot(bx - ax, by - ay);
    while (left <= l) {
      const t = left / l;
      put(lerp(ax, bx, t), lerp(ay, by, t), Math.atan2(by - ay, bx - ax), i++, (done + left) / total);
      left += step;
    }
    left -= l;
    done += l;
  }
}

/** Flower sprites for garlands, kept so that many strings cost one set. size is the flower's radius. */
export function garlandFlowers({ size = 6, seed = 1, orange = '#f2860f', yellow = '#ffc62b', green = '#4f8034', red = '#c8203a' } = {}) {
  const set = (color, deep) =>
    variants(5, (i) => marigold({ size, color, deep, seed: seed + i, tilt: 0.25 * ((i % 3) - 1), turn: 0.3 * ((i % 2) * 2 - 1), full: 0.8 }));
  return {
    o: set(orange),
    y: set(yellow, tune(mix(yellow, '#b84a06', 0.5), { chroma: 1.05 })),
    r: set(red, '#5e0717'),
    w: variants(5, (i) => mogra({ size: size * 0.8, seed: seed + i, tilt: 0.2 * (i % 3) })),
    g: variants(4, (i) => leaf({ size: size * 2.1, kind: 'mango', color: green, seed: i, bend: 0.2 * (i - 1.5) })),
  };
}
const SOFT = { dx: 1.6, dy: 2.4, blur: 1.8, alpha: 0.36 };
/**
 * Thread flowers along points. pattern is a repeating string of keys from garlandFlowers ('o','y','r','w','g').
 *   step    distance between flowers       rows   1 a single string, 2 or 3 a thick rope of blossom       scale  flower size
 */
export function garland(ctx, points, flowers, { pattern = 'o', step = 8, rows = 1, scale = 1, seed = 1, shadow = SOFT } = {}) {
  const rand = rng(seed);
  const list = [];
  walk(points, step, (x, y, a, i) => {
    for (let r = 0; r < rows; r++) {
      const off = (r - (rows - 1) / 2) * step * 0.72;
      list.push({
        x: x - Math.sin(a) * off + rand.range(-0.5, 0.5),
        y: y + Math.cos(a) * off + rand.range(-0.5, 0.5),
        a,
        key: pattern[i % pattern.length],
        r,
      });
    }
  });
  const under = list.filter((f) => f.key === 'g');
  const over = list.filter((f) => f.key !== 'g');
  over.sort((p, q) => (p.r % 2) - (q.r % 2));
  for (const f of under)
    for (const s of [1, -1]) rand.pick(flowers.g).draw(ctx, f.x, f.y, { rot: f.a + Math.PI / 2 + s * 1.5, scale: scale * 0.9, shadow });
  // Flowers are lit from the upper left, so they may only turn a little.
  for (const f of over)
    rand.pick(flowers[f.key]).draw(ctx, f.x, f.y, { rot: rand.range(-0.35, 0.35), scale: scale * rand.range(0.92, 1.08), shadow });
}
/** A door toran: mango leaves hanging from a flower string between two points. */
export function toran(
  ctx,
  from,
  to,
  {
    sag = 12,
    flowers,
    leaves = variants(5, (i) => leaf({ size: 30, kind: 'mango', color: '#4b7a35', seed: i, bend: 0.14 * (i - 2), turn: 0.25 * (i - 2) })),
    step = 11,
    scale = 1,
    pattern = 'oy',
    drop,
  } = {},
) {
  const points = catenary(from, to, sag);
  const rand = rng(8);
  walk(points, step, (x, y, a, i) => {
    rand.pick(leaves).draw(ctx, x, y + 1, { rot: Math.PI + a * 0.4 + rand.range(-0.12, 0.12), scale: scale * rand.range(0.92, 1.06), shadow: SOFT });
    if (drop && i % drop === drop >> 1) garland(ctx, plumb(x, y, 30 * scale, 1), flowers, { pattern: 'owo', step: 7 * scale, scale: scale * 0.8 });
  });
  garland(ctx, points, flowers, { pattern, step: 8.4 * scale, scale });
}
/** A string of beads: kinds are sprites used in turn. */
export function beads(
  ctx,
  points,
  { r = 1.6, material = pearl(), step = r * 2.02, every = 0, big = gold.k22(), shadow = { dx: 0.9, dy: 1.4, blur: 1, alpha: 0.35 } } = {},
) {
  const small = model()
    .add(ball(r), { grid: [16, 12], material })
    .render({ reach: r });
  const large = every
    ? model()
        .add(ball(r * 1.7), { grid: [20, 16], material: big })
        .render({ reach: r })
    : null;
  walk(points, step, (x, y, a, i) => (every && i % every === 0 ? large : small).draw(ctx, x, y, { shadow }));
}
/** A temple bell hanging from the origin. */
export function bell({ h = 30, material = brass(), chain = h * 0.3 } = {}) {
  const k = h / 30;
  const y = (v) => chain + v * k;
  const m = model();
  if (chain)
    m.add((u, v) => [0.5 * k * Math.cos(u * TAU) * (0.6 + 0.4 * Math.abs(Math.sin(v * 20))), v * chain, 0.5 * k * Math.sin(u * TAU)], {
      grid: [8, 60],
      material,
    });
  m.add(ball(1.9 * k), { grid: [18, 14], material, move: pose({ y: y(27) }) });
  m.add(
    lathe(
      [
        [0, y(0)],
        [1.6 * k, y(0.4)],
        [1.2 * k, y(2)],
        [4, 3].map((v, i) => (i ? y(v) : v * k)),
        [6.4 * k, y(5)],
        [7.2 * k, y(10)],
        [7.8 * k, y(16)],
        [9.4 * k, y(21)],
        [12 * k, y(24.6)],
        [12.2 * k, y(25.6)],
        [11 * k, y(25.8)],
      ],
      { wave: (a, v, yy) => (Math.abs(yy - y(8)) < 0.7 * k || Math.abs(yy - y(18)) < 0.6 * k ? 0.35 * k : 0) },
    ),
    { grid: [60, 120], material },
  );
  return m.render({ reach: 6 * k });
}
