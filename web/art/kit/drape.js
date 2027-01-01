// Cloth: swags across the top, curtains at the sides, woven gold borders, fringes, tassels.

import { TAU, curve, lerp, makeCanvas, noise, rng, smooth } from './core.js';
import { ball, petal } from './flora.js';
import { gold } from './materials.js';
import { lathe, model, pose } from './mesh.js';
import { acanthus, floret, paisley } from './ornament.js';

/** Turn a flat drawing (white on clear, w x h units) into thread: a repeating sampler (u, v) => 0..1 for paint(). */
export function weave(w, h, draw, detail = 6) {
  const c = makeCanvas(w * detail, h * detail);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(detail, detail);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = 'round';
  draw(g, w, h);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const W = c.width;
  const H = c.height;
  return (u, v) => {
    const x = Math.floor((((u % 1) + 1) % 1) * W);
    const y = Math.floor((((v % 1) + 1) % 1) * H);
    return d[(y * W + x) * 4 + 3] / 255;
  };
}
/** Ready woven borders: 'zari' vine with flowers, 'paisley' row, 'temple' steps, 'plain' lines. Each is one repeat. */
export const zariBorder = (kind = 'zari') =>
  weave(30, 16, (g, w, h) => {
    g.fillRect(0, 0, w, 0.9);
    g.fillRect(0, 1.7, w, 0.5);
    g.fillRect(0, h - 0.9, w, 0.9);
    g.fillRect(0, h - 2.2, w, 0.5);
    if (kind === 'temple') {
      for (let i = 0; i < 4; i++) {
        const x = (i + 0.5) * (w / 4);
        g.beginPath();
        g.moveTo(x - w / 8, h - 2.6);
        g.lineTo(x, 3);
        g.lineTo(x + w / 8, h - 2.6);
        g.fill();
      }
      return;
    }
    if (kind === 'plain') {
      g.fillRect(0, h / 2 - 0.6, w, 1.2);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc((i + 0.5) * (w / 6), h / 2, 1.9, 0, TAU);
        g.fill();
      }
      return;
    }
    if (kind === 'paisley') {
      for (const x of [w * 0.25, w * 0.75]) paisley(g, { x, y: h / 2, size: 11, line: 0.7, dots: 0 });
      return;
    }
    g.lineWidth = 0.7;
    for (const s of [0, 1]) {
      g.save();
      g.translate(s * (w / 2), 0);
      if (s) {
        g.translate(0, h);
        g.scale(1, -1);
      }
      g.beginPath();
      g.moveTo(0, h * 0.5);
      g.bezierCurveTo(w * 0.1, h * 0.12, w * 0.4, h * 0.12, w * 0.5, h * 0.5);
      g.stroke();
      floret(g, { x: w * 0.25, y: h * 0.56, r: 3, petals: 6 });
      acanthus(g, { x: w * 0.08, y: h * 0.34, rot: 0.9, size: 5, lobes: 2 });
      acanthus(g, { x: w * 0.42, y: h * 0.34, rot: 2.2, size: 5, lobes: 2, flip: -1 });
      g.restore();
    }
  });
/** A scattering of small woven motifs for the body of a cloth. */
export const booti = (size = 1) =>
  weave(20, 20, (g) => {
    for (const [x, y] of [
      [5, 5],
      [15, 15],
    ]) {
      floret(g, { x, y: y - 0.6 * size, r: 2 * size, petals: 5 });
      g.lineWidth = 0.35 * size;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 2.8 * size);
      g.stroke();
      acanthus(g, { x, y: y + 2 * size, rot: -0.5, size: 2 * size, lobes: 0 });
      acanthus(g, { x, y: y + 2 * size, rot: Math.PI + 0.5, size: 2 * size, lobes: 0, flip: -1 });
    }
  });

const pleat = (p) => {
  const f = p - Math.floor(p);
  return Math.sin(Math.PI * f ** 0.72);
};
const shadowOf = (s) => (s === undefined ? { dx: 3, dy: 7, blur: 7, alpha: 0.5 } : s);

/**
 * A swag hung from (x, y) to (x + w, y + dy), its hem drop below. Folds gather at the two ends.
 *   folds, depth    how many and how deep       material  silk() or velvet()
 *   trim  { material, weave, size, repeat }     woven border along the hem       body  { weave, material, repeat }  motifs in the cloth
 *   fringe  { length, material }  hangs from the hem
 */
export function swag(
  ctx,
  {
    x = 0,
    y = 0,
    w = 200,
    dy = 0,
    drop = 90,
    rise = 0.16,
    folds = 5,
    depth = 7,
    gather = 16,
    material,
    trim,
    body,
    fringe,
    seed = 1,
    shadow,
    ss = 2,
  } = {},
) {
  const belly = (u) => {
    const t = 2 * u - 1;
    return 1 - Math.cosh(t * 1.5) / Math.cosh(1.5);
  };
  const full = belly(0.5);
  const surface = (u, v) => {
    const b = belly(u) / full;
    const wander = noise(u * 2.2 + seed, v * 2.5, seed) * 0.16;
    const deep = drop * lerp(rise, 1, v ** 0.92);
    const p = v * folds + wander * folds * 0.5 + (u - 0.5) * 0.35;
    const open = 0.35 + 0.65 * (1 - b) + 0.25 * (1 - v);
    const ridge = pleat(p);
    return [x + u * w + (u - 0.5) * 6 * v * (1 - b), y + u * dy + deep * b + gather * v * (1 - b) - ridge * 1.6, depth * open * ridge + 5 * b * v];
  };
  const band = trim ? { weave: zariBorder(), size: 0.17, repeat: Math.round(w / 26), ...trim } : null;
  const all = trim || body ? [band?.material ?? gold.k22(), body?.material ?? band?.material ?? gold.k22()] : [];
  const paint = (u, v, o) => {
    o.tone = noise(u * 9, v * 30, seed) * 0.05;
    if (band && v > 1 - band.size) {
      const k = band.weave(u * band.repeat, (v - 1 + band.size) / band.size);
      if (k > 0.4) {
        o.material = 1;
        o.bump = 0.3;
      } else o.tone -= 0.14;
    } else if (body && body.weave(u * (body.repeat ?? 6), v * (body.rows ?? 4)) > 0.5) {
      o.material = 2;
      o.bump = 0.2;
    }
  };
  const sprite = model()
    .add(surface, { grid: [110, 90], material, paint, extra: all })
    .render({ ss, reach: depth * 1.6, inPlace: true });
  if (fringe) {
    const points = [];
    for (let i = 0; i <= 90; i++) {
      const p = surface(i / 90, 0.995);
      points.push([p[0], p[1] - 0.5]);
    }
    sprite.draw(ctx, 0, 0, { shadow: shadowOf(shadow) });
    hangFringe(ctx, points, fringe);
  } else sprite.draw(ctx, 0, 0, { shadow: shadowOf(shadow) });
  return { hem: (u) => surface(u, 1).slice(0, 2) };
}
/** Threads with a beaded heading and small tassels, hanging from a line of points. */
export function hangFringe(ctx, points, { length = 9, material = gold.k22(), step = 7, tassels = true } = {}) {
  const t = tassels ? tassel({ h: length, r: length * 0.17, material, cord: 0 }) : null;
  const bead = model()
    .add(ball(0.95), { grid: [12, 10], material })
    .render({ reach: 1 });
  let travelled = step / 2;
  let beads = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const l = Math.hypot(bx - ax, by - ay);
    while (beads <= l) {
      bead.draw(ctx, lerp(ax, bx, beads / l), lerp(ay, by, beads / l));
      beads += 1.9;
    }
    beads -= l;
    while (travelled <= l) {
      t?.draw(ctx, lerp(ax, bx, travelled / l), lerp(ay, by, travelled / l) + 0.6, { shadow: { dx: 1, dy: 1.6, blur: 1.2, alpha: 0.35 } });
      travelled += step;
    }
    travelled -= l;
  }
}
/**
 * A hanging curtain from (x, y). Tied back at tie { at: 0..1 down the drop, w, x } and falling open below.
 * inner: +1 when the free edge (the one with the border) is on the right, -1 on the left.
 */
export function curtain(
  ctx,
  { x = 0, y = 0, w = 90, h = 380, tie, foot = w * 0.6, folds = 6, depth = 6, material, trim, body, inner = 1, seed = 1, shadow, ss = 2 } = {},
) {
  const at = tie?.at ?? 2;
  const tw = tie?.w ?? w;
  const shape = (v) => {
    // width and how far the free edge has been pulled
    if (!tie) return w * lerp(1, 0.96, v) + Math.sin(v * 5 + seed) * 1.5;
    if (v < at) {
      const t = v / at;
      return lerp(w, tw, t ** 2.2 * (3 - 2 * t) * 0.5 + 0.5 * smooth(0.1, 1, t));
    }
    return lerp(tw, foot, smooth(at, Math.min(1, at + 0.42), v) ** 0.8);
  };
  const surface = (u, v) => {
    const width = shape(v);
    const tight = Math.min(1, width / w);
    const s = inner > 0 ? u : 1 - u;
    const sway = noise(s * 1.5 + seed, v * 2.2, seed) * 0.22;
    const p = s * folds + sway * (1 + v);
    const ridge = pleat(p);
    const near = tie ? Math.exp(-(((v - at) / 0.05) ** 2)) : 0;
    return [
      x + (inner > 0 ? s * width : w - s * width) + inner * (ridge - 0.5) * 1.2,
      y + v * h - (tie ? s * 7 * near : 0),
      depth * (0.55 + 0.45 * tight) * ridge * (1 - near * 0.55) - near * 2,
    ];
  };
  const band = trim ? { weave: zariBorder(), size: 0.16, repeat: Math.round(h / 26), ...trim } : null;
  const paint = (u, v, o) => {
    const s = inner > 0 ? u : 1 - u;
    o.tone = noise(s * 20, v * 8, seed) * 0.05;
    if (band && s > 1 - band.size) {
      const k = band.weave(v * band.repeat, (s - 1 + band.size) / band.size);
      if (k > 0.4) {
        o.material = 1;
        o.bump = 0.3;
      } else o.tone -= 0.14;
    } else if (body && body.weave(s * (body.repeat ?? 3), v * (body.rows ?? 11)) > 0.5) {
      o.material = 2;
      o.bump = 0.2;
    }
  };
  model()
    .add(surface, {
      grid: [110, 120],
      material,
      paint,
      extra: trim || body ? [band?.material ?? gold.k22(), body?.material ?? band?.material ?? gold.k22()] : [],
    })
    .render({ ss, reach: depth * 1.8, inPlace: true })
    .draw(ctx, 0, 0, { shadow: shadowOf(shadow) });
  if (tie) {
    const cy = y + at * h;
    const from = inner > 0 ? x - 2 : x + w + 2;
    const to = inner > 0 ? x + tw + 1 : x + w - tw - 1;
    rope(
      ctx,
      [
        [from, cy - 7],
        [(from + to) / 2, cy + 3],
        [to, cy - 3],
      ],
      { r: 2.1, material: tie.material ?? gold.k22() },
    );
  }
}
/** A twisted cord through points. */
export function rope(ctx, points, { r = 1.6, material = gold.k22(), twist = 1, shadow = { dx: 1.2, dy: 2, blur: 1.6, alpha: 0.4 } } = {}) {
  const line = curve(points);
  const length = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
  const turns = (length / (r * 5)) * twist;
  const pick = (v) => {
    const f = v * 60;
    const i = Math.min(59, Math.floor(f));
    return [0, 1].map((j) => lerp(line[i][j], line[i + 1][j], f - i));
  };
  model()
    .add(
      (u, v) => {
        const c = pick(v);
        const a = pick(Math.max(0, v - 0.01));
        const b = pick(Math.min(1, v + 0.01));
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const w = u * TAU;
        const q = r * (0.84 + 0.24 * Math.abs(Math.sin(w * 1.5 + v * turns * Math.PI)));
        return [c[0] - ((b[1] - a[1]) / l) * Math.cos(w) * q, c[1] + ((b[0] - a[0]) / l) * Math.cos(w) * q, Math.sin(w) * q];
      },
      { grid: [24, Math.ceil(length * 1.6)], material },
    )
    .render({ reach: r * 1.5, inPlace: true })
    .draw(ctx, 0, 0, { shadow });
}
/** A silk tassel hanging from the origin on a cord. */
export function tassel({ h = 40, r = h * 0.15, material = gold.k22(), head = material, cord = h * 0.3, seed = 1 } = {}) {
  const m = model();
  const rand = rng(seed);
  const top = cord;
  if (cord) m.add((u, v) => [Math.cos(u * TAU) * r * 0.16, v * (cord + r * 0.2), Math.sin(u * TAU) * r * 0.16], { grid: [8, 10], material });
  m.add(
    lathe([
      [0, top],
      [r * 0.4, top + r * 0.1],
      [r * 0.85, top + r * 0.8],
      [r * 0.62, top + r * 1.5],
      [r * 0.5, top + r * 1.7],
      [r * 0.8, top + r * 1.95],
      [r * 0.55, top + r * 2.2],
      [0, top + r * 2.3],
    ]),
    { grid: [40, 40], material: head },
  );
  const skirt = h - r * 2;
  m.add(
    lathe(
      [
        [r * 0.5, top + r * 2],
        [r * 0.78, top + r * 2.5],
        [r * 0.95, top + r * 2 + skirt * 0.5],
        [r * 1.12, top + r * 2 + skirt],
      ],
      { wave: (a, v) => r * (0.09 * Math.sin(a * 23 + seed) + 0.05 * Math.sin(a * 41 + v * 2)) * (0.3 + v) },
    ),
    {
      grid: [180, 30],
      material,
      paint: (u, v, o) => {
        o.tone = noise(u * 60, v * 2, seed) * 0.3;
        o.hole = v > 0.93 + 0.07 * noise(u * 70, 0.5, seed + 1) + rand.range(0, 0.01);
      },
    },
  );
  return m.render({ reach: r * 1.1 });
}
/** A ribbon bow, centred on its knot. */
export function bow({ size = 30, material, tails = 1, seed = 1 } = {}) {
  const m = model();
  const k = size / 30;
  for (const s of [1, -1]) {
    m.add(
      (u, v) => {
        const a = v * TAU;
        const loop = Math.sin(v * Math.PI);
        return [
          s * k * (1 + 15 * loop + 2 * Math.sin(a)),
          k * ((u - 0.5) * (3.4 + 7 * loop) - 5 * loop + 2.4 * Math.sin(a)),
          k * (4.5 * Math.cos(a) * loop + 1.2 * Math.sin(u * 9 + v * 4) * loop + 3),
        ];
      },
      { grid: [18, 46], material },
    );
    if (tails)
      m.add(
        (u, v) => [
          s * k * (1.5 + 10 * v + (u - 0.5) * (3.4 + 4.4 * v)),
          k * (v * 24 * tails - Math.abs(u - 0.5) * 5 * v * v),
          k * (1.6 * Math.sin(v * 7 + u * 3 + seed)),
        ],
        { grid: [12, 40], material },
      );
  }
  m.add(
    (u, v) => {
      const a = u * TAU;
      return [k * 2.6 * Math.cos(a), k * (v - 0.5) * 6.4, k * (3.2 * Math.sin(a) + 4)];
    },
    { grid: [18, 8], material },
  );
  return m.render({ reach: 6 * k });
}
/** A single loose petal lying flat, for scattering. */
export const loosePetal = ({ size = 8, material, seed = 1 } = {}) => {
  const r = rng(seed);
  return model()
    .add(petal({ length: size, width: size * 0.85, open: 88, curl: r.range(10, 50), cup: r.range(0.4, 1.1), seed }), {
      grid: [12, 12],
      material,
      move: pose({ y: size / 2, rx: r.range(-0.4, 0.4), ry: r.range(-0.5, 0.5) }),
    })
    .render({ reach: size * 0.3 });
};
