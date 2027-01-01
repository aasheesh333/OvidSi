// Pillars, plinths and finials, turned and carved. Sprites stand on the origin: (0, 0) is the middle of the foot.

import { TAU, clamp, smooth } from './core.js';
import { lathe, model, pose } from './mesh.js';

/** A ring of carved petals around a turned shape. y0 is where they attach, y1 where the tips are. Returns extra radius. */
export function petalRing(angle, y, { y0, y1, count = 12, depth = 1.4, turn = 0 }) {
  const t = (y - y0) / (y1 - y0);
  if (t < 0 || t > 1) return 0;
  const u = Math.abs((((((angle / TAU) * count + turn) % 1) + 1) % 1) - 0.5) * 2;
  const half = t < 0.35 ? 0.94 : 0.94 * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2.2));
  if (u >= half) return 0;
  const e = 1 - u / half;
  return depth * (0.35 + 0.65 * t) * Math.min(1, e * 2.6) ** 0.5 * (1 - 0.3 * smooth(0.12, 0, e > 0.9 ? 1 - e : 1));
}

const SHAPES = {
  // [radius factor, height measured from the foot] in units of the shaft radius; 'H' rows are placed from the top.
  mughal: (H) => [
    [0, 0],
    [2, 0],
    [2, 1.1],
    [1.75, 1.3],
    [1.75, 2],
    [2, 2.3],
    [1.9, 3],
    [1.2, 3.5],
    [1.35, 4.3],
    [1.62, 5.6],
    [1.3, 7.4],
    [0.98, 8],
    [1.12, 8.4],
    [1, 8.8],
    [0.94, 9.2],
    [0.86, H - 9],
    [0.84, H - 8.6],
    [1.08, H - 8.2],
    [1.08, H - 7.8],
    [0.9, H - 7.4],
    [0.95, H - 6.6],
    [1.3, H - 4.9],
    [1.72, H - 3.4],
    [1.45, H - 3],
    [1.45, H - 2.7],
    [2, H - 2],
    [2, H - 1.5],
    [2.15, H - 1.3],
    [2.15, H],
    [0, H],
  ],
  fluted: (H) => [
    [0, 0],
    [1.9, 0],
    [1.9, 0.9],
    [1.5, 1.1],
    [1.7, 1.6],
    [1.5, 2.1],
    [1.15, 2.3],
    [1.3, 2.7],
    [1.05, 3.1],
    [1, 3.5],
    [0.86, H - 3.6],
    [1.05, H - 3.3],
    [0.94, H - 3],
    [1.05, H - 2.4],
    [1.55, H - 1.5],
    [1.6, H - 1.2],
    [1.95, H - 1],
    [1.95, H],
    [0, H],
  ],
  temple: (H) => [
    [0, 0],
    [2.1, 0],
    [2.1, 1.2],
    [1.6, 1.4],
    [1.9, 2.4],
    [1.6, 3.2],
    [1.2, 3.5],
    [1.2, 5.5],
    [1.5, 5.8],
    [1.5, 6.3],
    [1.15, 6.6],
    [1.05, H * 0.5 - 1],
    [1.35, H * 0.5 - 0.6],
    [1.5, H * 0.5],
    [1.35, H * 0.5 + 0.6],
    [1.05, H * 0.5 + 1],
    [1, H - 6.4],
    [1.3, H - 6],
    [1.3, H - 5.6],
    [1, H - 5.3],
    [1.5, H - 4],
    [1.75, H - 3.2],
    [1.3, H - 2.6],
    [1.7, H - 1.8],
    [2.3, H - 1],
    [2.3, H],
    [0, H],
  ],
  slim: (H) => [
    [0, 0],
    [1.9, 0],
    [1.9, 0.8],
    [1.3, 1.1],
    [1.5, 1.9],
    [1, 2.5],
    [0.86, 3.2],
    [0.8, H - 3.4],
    [1.1, H - 3],
    [0.9, H - 2.6],
    [1.3, H - 1.4],
    [1.7, H - 0.9],
    [1.7, H],
    [0, H],
  ],
};
const CARVING = {
  mughal: (a, y, H) =>
    y > 9.4 && y < H - 9.2
      ? 0.06 * Math.abs(Math.sin(a * 8)) - 0.03
      : petalRing(a, y, { y0: 3.5, y1: 7.6, count: 10, depth: 0.2 }) +
        petalRing(a, y, { y0: H - 7.2, y1: H - 3.3, count: 12, depth: 0.22 }) +
        petalRing(a, y, { y0: H - 9.4, y1: H - 11.6, count: 12, depth: 0.1, turn: 0.5 }) +
        petalRing(a, y, { y0: 9.4, y1: 12, count: 12, depth: 0.1 }),
  fluted: (a, y, H) => (y > 3.6 && y < H - 3.7 ? -0.1 * Math.abs(Math.cos(a * 10)) ** 1.4 * smooth(3.6, 4.2, y) * smooth(H - 3.7, H - 4.3, y) : 0),
  temple: (a, y, H) =>
    petalRing(a, y, { y0: 3.3, y1: 1.5, count: 14, depth: 0.14 }) +
    petalRing(a, y, { y0: H - 5.2, y1: H - 3.1, count: 14, depth: 0.16 }) +
    (y > 6.7 && y < H * 0.5 - 1 ? 0.05 * Math.abs(Math.sin(a * 6)) : 0) +
    (y > H * 0.5 + 1 && y < H - 6.5 ? petalRing(a, y, { y0: H * 0.5 + 1, y1: H * 0.5 + 3.4, count: 12, depth: 0.09 }) : 0),
  slim: () => 0,
};

/** A full pillar. style: 'mughal' | 'fluted' | 'temple' | 'slim'. r is the shaft radius, h the height. */
export function pillar({ style = 'mughal', h = 280, r = 11, material, tilt = 0.06, carve = 1, ss = 2 } = {}) {
  const H = h / r;
  const outline = SHAPES[style](H).map(([a, b]) => [a * r, -b * r]);
  return model()
    .add(lathe(outline, { smoothed: false, from: 0, sweep: 0.5, wave: (a, v, y) => carve * r * CARVING[style](a, -y / r, H) }), {
      grid: [150, Math.round(h * 2.2)],
      material,
      move: pose({ rx: tilt }),
    })
    .render({ ss, reach: r * 0.9 });
}
/** A finial or kalash to crown a dome, tower or frame. */
export function finial({ h = 40, material, style = 'kalash' } = {}) {
  const k = h / 40;
  const p =
    style === 'kalash'
      ? [
          [0, -40],
          [0.5, -36],
          [1, -33],
          [2.6, -30.5],
          [1.1, -28],
          [1.5, -26],
          [4.4, -23],
          [1.6, -20],
          [1.8, -18.5],
          [7.2, -13],
          [7.4, -10.5],
          [3, -6],
          [2.6, -5],
          [5.4, -3],
          [5.8, -1],
          [5.8, 0],
          [0, 0],
        ]
      : [
          [0, -40],
          [0.7, -34],
          [2.2, -24],
          [3.8, -17],
          [2, -12],
          [1.4, -10],
          [4, -7.5],
          [1.5, -5],
          [3.6, -2],
          [4, 0],
          [0, 0],
        ];
  return model()
    .add(lathe(p.map(([a, b]) => [a * k, b * k])), { grid: [72, 130], material, move: pose({ rx: 0.1 }) })
    .render({ reach: 5 });
}
/** A ribbed dome standing on the origin, for pavilions. onion 0 is a half ball, 1 swells and points. */
export function dome({ r = 40, onion = 0.6, ribs = 0, material, petals = 16 } = {}) {
  const p = [];
  const N = 36;
  for (let i = 0; i <= N; i++) {
    // a ball that swells above its neck, then draws in to a point
    const t = i / N;
    const a = t * Math.PI * 0.5;
    const swell = 1 + 0.2 * onion * Math.sin(Math.PI * clamp(t * 1.45)) ** 1.2;
    const point = onion * clamp((t - 0.55) / 0.45) ** 2.2;
    p.unshift([r * (0.94 + 0.06 * (1 - onion)) * Math.cos(a) * swell * (1 - 0.3 * point), -r * (Math.sin(a) * (1 + 0.45 * onion) + 0.34 * point)]);
  }
  return model()
    .add(
      lathe(p, {
        from: 0,
        sweep: 0.5,
        wave: (a, v, y) =>
          (ribs ? r * 0.03 * Math.abs(Math.sin((a * ribs) / 2)) : 0) + petalRing(a, y, { y0: 0, y1: -r * 0.28, count: petals, depth: r * 0.035 }),
      }),
      { grid: [140, 90], material, move: pose({ rx: 0.05 }) },
    )
    .render({ reach: r * 0.25 });
}
