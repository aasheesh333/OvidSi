// Lattices. Star patterns are built the traditional way: tile the plane with polygons, then let two lines leave the
// middle of every side at one fixed angle and run until they meet (polygons in contact).

import { TAU, rad } from './core.js';
import { relief } from './relief.js';
import { rectPath } from './arches.js';

const polygon = (n, cx, cy, r, turn) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos(turn + (i * TAU) / n), cy + r * Math.sin(turn + (i * TAU) / n)]);

/** Tilings with side length 1: lattice vectors a, b and the polygons of one cell. */
const TILINGS = {
  hexagon() {
    const ap = Math.sqrt(3) / 2;
    return { a: [2 * ap, 0], b: [ap, 1.5], tiles: [polygon(6, 0, 0, 1, Math.PI / 6)] };
  },
  star8() {
    const L = 1 + Math.SQRT2;
    return {
      a: [L, 0],
      b: [0, L],
      tiles: [polygon(8, 0, 0, 1 / (2 * Math.sin(Math.PI / 8)), Math.PI / 8), polygon(4, L / 2, L / 2, Math.SQRT1_2, 0)],
    };
  },
  star10() {
    const R = 1 / (2 * Math.sin(Math.PI / 10));
    const ap = R * Math.cos(Math.PI / 10);
    const a = [2 * ap, 0];
    const b = [2 * ap * Math.cos(rad(72)), 2 * ap * Math.sin(rad(72))];
    const deca = polygon(10, 0, 0, R, Math.PI / 10);
    const at = (p, i, j) => [p[0] + a[0] * i + b[0] * j, p[1] + a[1] * i + b[1] * j];
    // The gap between four decagons is the concave "bow tie": six corners taken from the decagons around it.
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const near = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ].flatMap(([i, j]) => deca.map((p) => at(p, i, j)));
    const ring = [];
    near.sort((p, q) => Math.hypot(p[0] - c[0], p[1] - c[1]) - Math.hypot(q[0] - c[0], q[1] - c[1]));
    for (const p of near) if (ring.length < 6 && !ring.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01)) ring.push(p);
    ring.sort((p, q) => Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(q[1] - c[1], q[0] - c[0]));
    return { a, b, tiles: [deca, ring] };
  },
  star12() {
    const R = 1 / (2 * Math.sin(Math.PI / 12));
    const ap = R * Math.cos(Math.PI / 12);
    const L = 2 * ap;
    const t = 1 / Math.sqrt(3);
    const h = (L * Math.sqrt(3)) / 2;
    return {
      a: [L, 0],
      b: [L / 2, h],
      tiles: [
        polygon(12, 0, 0, R, Math.PI / 12),
        polygon(3, L / 2, h / 3, t, (Math.PI / 2) * 3 + Math.PI),
        polygon(3, L, (2 * h) / 3, t, (Math.PI / 2) * 3),
      ],
    };
  },
};
const CONTACT = { hexagon: 60, star8: 67.5, star10: 54, star12: 60 };

/** The star lines inside one polygon. */
function starLines(poly, contact) {
  let area = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  const inward = area > 0 ? 1 : -1;
  const rays = [];
  poly.forEach((p, e) => {
    const q = poly[(e + 1) % poly.length];
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const along = Math.atan2(q[1] - p[1], q[0] - p[0]);
    rays.push({ e, m, a: along + inward * contact }, { e, m, a: along + Math.PI - inward * contact });
  });
  const pairs = [];
  for (let i = 0; i < rays.length; i++)
    for (let j = i + 1; j < rays.length; j++) {
      const r = rays[i];
      const s = rays[j];
      if (r.e === s.e) continue;
      const dx = s.m[0] - r.m[0];
      const dy = s.m[1] - r.m[1];
      const c = Math.cos(r.a) * Math.sin(s.a) - Math.sin(r.a) * Math.cos(s.a);
      if (Math.abs(c) < 1e-6) {
        // two lines facing each other along one straight line
        const d = Math.hypot(dx, dy);
        if (Math.abs(dx * Math.sin(r.a) - dy * Math.cos(r.a)) < 1e-6 && dx * Math.cos(r.a) + dy * Math.sin(r.a) > 0)
          pairs.push({ i, j, cost: d, p: [(r.m[0] + s.m[0]) / 2, (r.m[1] + s.m[1]) / 2] });
        continue;
      }
      const t = (dx * Math.sin(s.a) - dy * Math.cos(s.a)) / c;
      const k = (dx * Math.sin(r.a) - dy * Math.cos(r.a)) / c;
      if (t > 1e-6 && k > 1e-6) pairs.push({ i, j, cost: t + k, p: [r.m[0] + t * Math.cos(r.a), r.m[1] + t * Math.sin(r.a)] });
    }
  pairs.sort((u, v) => u.cost - v.cost);
  const used = new Set();
  const lines = [];
  for (const { i, j, p } of pairs)
    if (!used.has(i) && !used.has(j)) {
      used.add(i);
      used.add(j);
      lines.push([rays[i].m, p, rays[j].m]);
    }
  return lines;
}

/**
 * Trace a lattice over a box with the current stroke style.
 *   kind  'honeycomb' plain hexagons | 'hexagon' six-point stars | 'star8' | 'star10' | 'star12'      cell  distance between star centres
 *   contact  angle at which lines cross the tile edges, in degrees       stars(x, y, r) is called at each star centre
 */
export function lattice(ctx, { x = 0, y = 0, w = 100, h = 100, kind = 'star8', cell = 36, contact, rot = 0, stars } = {}) {
  const plain = kind === 'honeycomb';
  const t = TILINGS[plain ? 'hexagon' : kind]();
  const s = cell / Math.hypot(...t.a);
  const angle = rad(contact ?? CONTACT[kind] ?? 60);
  const unit = t.tiles.flatMap((p) => (plain ? [[...p, p[0]]] : starLines(p, angle)));
  const cx = x + w / 2;
  const cy = y + h / 2;
  const reach = Math.hypot(w, h) / 2 / s + 3;
  const N = Math.ceil(reach) + 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = -N; i <= N; i++)
    for (let j = -N; j <= N; j++) {
      const ox = t.a[0] * i + t.b[0] * j;
      const oy = t.a[1] * i + t.b[1] * j;
      if (Math.hypot(ox, oy) > reach + 2) continue;
      for (const line of unit) line.forEach(([px, py], k) => ctx[k ? 'lineTo' : 'moveTo']((px + ox) * s, (py + oy) * s));
      stars?.(ox * s, oy * s, cell / 2);
    }
  ctx.stroke();
  ctx.restore();
}

/** A pierced screen with its own moulded frame. shape is the outline to fill (default the whole box). Returns a Sprite. */
export function jali({
  x = 0,
  y = 0,
  w = 80,
  h = 120,
  shape,
  kind = 'star8',
  cell = 26,
  bar = 2.4,
  depth = 1.6,
  border = 3,
  material,
  contact,
  groove = 0,
  rot,
  ss = 2,
  pearls = 0,
} = {}) {
  const outline = shape ?? rectPath(x + 0.5, y + 0.5, w - 1, h - 1);
  const r = relief({ x, y, w, h, ss });
  const inside = (g, draw) => {
    g.save();
    g.clip(new Path2D(outline));
    draw();
    g.restore();
  };
  r.raise(
    (g) =>
      inside(g, () => {
        g.lineWidth = bar;
        g.lineJoin = 'miter';
        lattice(g, { x, y, w, h, kind, cell, contact, rot });
      }),
    { height: depth, bevel: bar * 0.5 },
  );
  if (groove)
    r.engrave(
      (g) =>
        inside(g, () => {
          g.lineWidth = groove;
          lattice(g, { x, y, w, h, kind, cell, contact, rot });
        }),
      { depth: depth * 0.4, bevel: groove * 0.5 },
    );
  if (pearls)
    r.raise(
      (g) =>
        inside(g, () => {
          const dots = [];
          g.strokeStyle = 'transparent';
          lattice(g, { x, y, w, h, kind, cell, contact, rot, stars: (a, b) => dots.push([a, b]) });
          g.translate(x + w / 2, y + h / 2);
          if (rot) g.rotate(rot);
          g.beginPath();
          for (const [a, b] of dots) {
            g.moveTo(a + pearls, b);
            g.arc(a, b, pearls, 0, TAU);
          }
          g.fill();
        }),
      { height: pearls * 1.2, bevel: pearls },
    );
  if (border)
    r.raise(
      (g) => {
        const p = new Path2D(outline);
        g.clip(p);
        g.lineWidth = border * 2;
        g.stroke(p);
      },
      { height: depth * 1.5, bevel: border * 0.5 },
    );
  return r.render(material);
}
