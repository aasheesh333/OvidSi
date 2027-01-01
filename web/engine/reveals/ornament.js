const n = (v) => Number(v.toFixed(2)).toString();

/** Working out a path is slow, and the entrances ask for the same few again and again. */
function once(draw) {
  const drawn = new Map();
  return (...numbers) => {
    const key = numbers.join();
    if (!drawn.has(key)) drawn.set(key, draw(...numbers));
    return drawn.get(key);
  };
}

const turn = (x, y, a, cx, cy) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return `${n(cx + x * c - y * s)} ${n(cy + x * s + y * c)}`;
};

/** Ring of `count` lotus petals, as one path. */
export const rosette = once((cx, cy, r, count) => {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    const p = (x, y) => turn(x * r, y * r, a, cx, cy);
    d += `M${p(0, -0.28)}C${p(-0.24, -0.55)} ${p(-0.16, -0.82)} ${p(0, -1)}C${p(0.16, -0.82)} ${p(0.24, -0.55)} ${p(0, -0.28)}Z`;
  }
  return d;
});

/** Rosette with its hub and outer ring; `paint` is a colour or gradient reference. */
export function mandala(cx, cy, r, count, paint, { width = 1.1, opacity = 1 } = {}) {
  return `<g stroke="${paint}" stroke-opacity="${opacity}" stroke-width="${width}" fill="${paint}" fill-opacity=".16"><path d="${rosette(cx, cy, r, count)}"/><circle cx="${cx}" cy="${cy}" r="${n(r * 0.24)}"/><circle cx="${cx}" cy="${cy}" r="${n(r * 1.1)}" fill="none"/></g>`;
}

/** Closed smooth blob around a circle, for wax. */
export const blob = once((cx, cy, r, points = 26) => {
  const at = (i) => {
    const a = (i * 2 * Math.PI) / points;
    const k = r * (1 + 0.032 * Math.sin(3 * a + 1) + 0.026 * Math.sin(5 * a + 2.4) + 0.018 * Math.sin(8 * a));
    return [cx + k * Math.cos(a), cy + k * Math.sin(a)];
  };
  let d = `M${at(0).map(n).join(' ')}`;
  for (let i = 0; i < points; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d + 'Z';
});

/**
 * Cusped arch opening with a pointed crown, drawn from the left spring point to the right one.
 * `half` is the half width, `rise` the height of the crown above `spring`.
 */
export const cuspedArch = once((cx, half, spring, rise, lobes = 9) => {
  const on = (i) => {
    const a = Math.PI - (i * Math.PI) / lobes;
    return [cx + half * Math.cos(a), spring - rise * 0.84 * Math.sin(a)];
  };
  let d = `M${n(cx - half)} ${n(spring)}`;
  const middle = (lobes - 1) / 2;
  for (let i = 0; i < lobes; i++) {
    const [a, b] = [on(i), on(i + 1)];
    if (i === middle) {
      const tip = spring - rise;
      d += `C${n(a[0] + half * 0.02)} ${n(a[1] - rise * 0.09)} ${n(cx - half * 0.07)} ${n(tip + rise * 0.07)} ${n(cx)} ${n(tip)}C${n(cx + half * 0.07)} ${n(tip + rise * 0.07)} ${n(b[0] - half * 0.02)} ${n(b[1] - rise * 0.09)} ${n(b[0])} ${n(b[1])}`;
    } else {
      const r = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.56;
      d += `A${n(r)} ${n(r)} 0 0 1 ${n(b[0])} ${n(b[1])}`;
    }
  }
  return d;
});
