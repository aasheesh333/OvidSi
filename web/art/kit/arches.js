// Arch openings as SVG path strings, and carved frames around them.

import { lerp } from './core.js';
import { relief } from './relief.js';

const n2 = (v) => v.toFixed(2);

/** Points along half the curve of an arch, from the left springing up to the crown. */
function leftCurve(kind, x, top, half, rise) {
  const spring = top + rise;
  const out = [];
  const N = 60;
  const bezier = (p) => {
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const q = 1 - t;
      out.push([0, 1].map((k) => q ** 3 * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t ** 3 * p[3][k]));
    }
    return out;
  };
  if (kind === 'ogee')
    return bezier([
      [x - half, spring],
      [x - half, top + rise * 0.16],
      [x - half * 0.2, top + rise * 0.34],
      [x, top],
    ]);
  if (kind === 'pointed')
    return bezier([
      [x - half, spring],
      [x - half, top + rise * 0.42],
      [x - half * 0.52, top + rise * 0.16],
      [x, top],
    ]);
  return bezier([
    [x - half, spring],
    [x - half, top + rise * 0.448],
    [x - half * 0.552, top],
    [x, top],
  ]);
}

/**
 * The outline of an opening, closed at the bottom.
 *   kind    'round' | 'pointed' | 'ogee' | 'horseshoe' | 'trefoil' | 'multifoil'
 *   x       centre       top, bottom   crown and floor       w  width between the jambs       rise  height of the curved part
 *   foils   number of scallops (multifoil, odd keeps a pointed crown)       base  curve the scallops follow
 */
export function archPath({
  kind = 'multifoil',
  x = 195,
  top = 120,
  bottom = 420,
  w = 200,
  rise = w * 0.6,
  foils = 9,
  base = 'pointed',
  depth = 0.56,
} = {}) {
  const half = w / 2;
  const spring = top + rise;
  const L = x - half;
  const R = x + half;
  const close = (curve) => `M${n2(L)} ${n2(bottom)}L${n2(L)} ${n2(spring)}${curve}L${n2(R)} ${n2(bottom)}Z`;
  if (kind === 'horseshoe') {
    const r = half * 1.14;
    const cy = spring - Math.sqrt(r * r - half * half);
    const t = cy - r;
    const s = top - t;
    const y = (v) => n2(v + s * ((spring - v) / (spring - t)));
    return close(
      `A${n2(r)} ${n2(r)} 0 0 1 ${n2(x - r)} ${y(cy)}C${n2(x - r)} ${y(cy - r * 0.62)} ${n2(x - r * 0.46)} ${y(cy - r * 0.86)} ${n2(x)} ${n2(top)}C${n2(x + r * 0.46)} ${y(cy - r * 0.86)} ${n2(x + r)} ${y(cy - r * 0.62)} ${n2(x + r)} ${y(cy)}A${n2(r)} ${n2(r)} 0 0 1 ${n2(R)} ${n2(spring)}`,
    );
  }
  if (kind === 'trefoil') {
    const a = half * 0.56;
    const sh = top + rise * 0.62;
    return close(
      `A${n2(a)} ${n2(a)} 0 0 1 ${n2(x - half * 0.56)} ${n2(sh)}C${n2(x - half * 0.72)} ${n2(top + rise * 0.3)} ${n2(x - half * 0.34)} ${n2(top + rise * 0.16)} ${n2(x)} ${n2(top)}C${n2(x + half * 0.34)} ${n2(top + rise * 0.16)} ${n2(x + half * 0.72)} ${n2(top + rise * 0.3)} ${n2(x + half * 0.56)} ${n2(sh)}A${n2(a)} ${n2(a)} 0 0 1 ${n2(R)} ${n2(spring)}`,
    );
  }
  const left = leftCurve(kind === 'multifoil' ? base : kind, x, top, half, rise);
  if (kind !== 'multifoil')
    return close(
      left
        .slice(1)
        .concat(
          left
            .slice(0, -1)
            .reverse()
            .map(([px, py]) => [2 * x - px, py]),
        )
        .map(([px, py]) => `L${n2(px)} ${n2(py)}`)
        .join(''),
    );

  const full = left.concat(
    left
      .slice(0, -1)
      .reverse()
      .map(([px, py]) => [2 * x - px, py]),
  );
  const along = [0];
  for (let i = 1; i < full.length; i++) along.push(along[i - 1] + Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]));
  const at = (d) => {
    let i = 1;
    while (i < along.length - 1 && along[i] < d) i++;
    const t = (d - along[i - 1]) / (along[i] - along[i - 1]);
    return [lerp(full[i - 1][0], full[i][0], t), lerp(full[i - 1][1], full[i][1], t)];
  };
  const total = along[along.length - 1];
  const crown = foils % 2 ? 1.35 : 1;
  const unit = total / (foils - 1 + crown);
  const mid = (foils - 1) / 2;
  let d = 0;
  let from = at(0);
  let s = '';
  for (let i = 0; i < foils; i++) {
    const isCrown = foils % 2 && i === mid;
    d += isCrown ? unit * crown : unit;
    const to = i === foils - 1 ? [R, spring] : at(d);
    const chord = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (isCrown) {
      const c = chord;
      const y = from[1];
      s += `C${n2(from[0] + c * 0.02)} ${n2(y - c * 0.44)} ${n2(x - c * 0.1)} ${n2(y - c * 0.34)} ${n2(x)} ${n2(y - c * 0.74)}C${n2(x + c * 0.1)} ${n2(y - c * 0.34)} ${n2(to[0] - c * 0.02)} ${n2(y - c * 0.44)} ${n2(to[0])} ${n2(to[1])}`;
    } else s += `A${n2(chord * depth)} ${n2(chord * depth)} 0 0 1 ${n2(to[0])} ${n2(to[1])}`;
    from = to;
  }
  return close(s);
}

/** A rectangle, optionally with rounded corners, as a path string. */
export const rectPath = (x, y, w, h, r = 0) =>
  r
    ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
    : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

/** Moulding recipes, from the opening outwards. Scale them with moulding(name, width). */
const MOULDINGS = {
  slim: [
    [1, 1, 'bead'],
    [0.5, 0.6, 'flat'],
    [1.6, 1.6, 'ogee'],
    [0.5, 1.6, 'flat'],
    [1, 0.6, 'bead'],
  ],
  royal: [
    [1.2, 1.4, 'bead'],
    [0.6, 0.7, 'flat'],
    [2.2, 2.8, 'cove'],
    [0.7, 3, 'flat'],
    [1.6, 4.2, 'bead'],
    [0.6, 2.6, 'flat'],
    [2.4, 1.4, 'ogee'],
    [0.5, 1.4, 'flat'],
    [1, 2.2, 'bead'],
    [0.5, 0.8, 'slope'],
  ],
  stone: [
    [2.4, 1.6, 'slope'],
    [0.6, 1.6, 'flat'],
    [2.8, 3, 'cove'],
    [0.8, 3, 'flat'],
    [2, 4, 'bead'],
    [1.2, 2, 'ogee'],
  ],
  deco: [
    [1.2, 1, 'flat'],
    [1.2, 2, 'flat'],
    [1.2, 3, 'flat'],
    [1.2, 2, 'flat'],
    [1.2, 1, 'flat'],
  ],
};
export function moulding(name, width, height = width * 0.34) {
  const list = MOULDINGS[name];
  const w = list.reduce((s, b) => s + b[0], 0);
  const h = Math.max(...list.map((b) => b[1]));
  return list.map(([a, b, shape]) => ({ w: (a / w) * width, h: (b / h) * height, shape }));
}

/** A lit moulding around any outline: frame(path, { name, width, material }). Returns a Sprite. */
export function frame(
  path,
  { name = 'royal', width = 16, height, material, box = { x: 0, y: 0, w: 390, h: 560 }, clip, ss = 2, start = 0, reach = 7 },
) {
  const r = relief({ ...box, ss }).mould(path, moulding(name, width, height), { start });
  if (clip) r.keep(clip);
  return r.render(material, { reach });
}

/** Call put(x, y, angle, i) at even steps along a path: for pearl rows, lamps and flowers on an arch. */
export function along(path, step, put, { from = 0, to = 1 } = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  el.setAttribute('d', path);
  const total = el.getTotalLength();
  const a = from * total;
  const span = (to - from) * total;
  const n = Math.max(1, Math.round(span / step));
  for (let i = 0; i <= n; i++) {
    const d = a + (span * i) / n;
    const p = el.getPointAtLength(d);
    const q = el.getPointAtLength(Math.min(total, d + 0.5));
    const o = el.getPointAtLength(Math.max(0, d - 0.5));
    put(p.x, p.y, Math.atan2(q.y - o.y, q.x - o.x), i, n);
  }
}
