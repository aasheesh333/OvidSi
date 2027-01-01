// Curved things. A surface is fn(u, v) giving [x, y, z] in design units (x right, y down, z to the viewer), u and v in 0..1.
// Petals, silk, balloons, pillars and lamps are all built from such sheets, then lit by the same light as the carvings.

import { SCALE, TAU, spline } from './core.js';
import { shade } from './light.js';
import { Sprite } from './sprite.js';

/** A movement: scale, then turn about x, y, z (radians), then shift. Returns point => point. */
export function pose({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return ([a, b, c]) => {
    a *= s;
    b *= s;
    c *= s;
    let t = b * cx - c * sx;
    c = b * sx + c * cx;
    b = t;
    t = a * cy + c * sy;
    c = -a * sy + c * cy;
    a = t;
    t = a * cz - b * sz;
    b = a * sz + b * cz;
    a = t;
    return [a + x, b + y, c + z];
  };
}
export const chain =
  (...moves) =>
  (p) =>
    moves.reduce((q, m) => m(q), p);

/** A turned shape: profile is a list of [radius, y]. wave(angle, v) may add to the radius (flutes, facets, petals). */
export function lathe(profile, { wave, smoothed = true, from = -0.25, sweep = 1 } = {}) {
  const lengths = [0];
  for (let i = 1; i < profile.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const pick = (v) => {
    const d = v * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    if (!smoothed) return [0, 1].map((k) => profile[i - 1][k] + (profile[i][k] - profile[i - 1][k]) * t);
    const p = [profile[Math.max(0, i - 2)], profile[i - 1], profile[i], profile[Math.min(profile.length - 1, i + 1)]];
    return [0, 1].map(
      (k) =>
        0.5 *
        (2 * p[1][k] +
          (p[2][k] - p[0][k]) * t +
          (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
          (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3),
    );
  };
  return (u, v) => {
    const a = (u * sweep + from) * TAU;
    const [r0, y] = pick(v);
    const r = Math.max(0, r0) + (wave ? wave(a, v, y) : 0);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
}

/** A tube along points [[x,y,z?], ...]; radius is a number or fn(t). */
export function tube(points, radius = 1) {
  const r = typeof radius === 'function' ? radius : () => radius;
  const on = spline(points.map(([x, y, z = 0]) => [x, y, z]));
  return (u, v) => {
    const c = on(v);
    const a = on(v - 0.01);
    const b = on(v + 0.01);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const w = u * TAU;
    const q = r(v);
    return [c[0] + nx * Math.cos(w) * q, c[1] + ny * Math.cos(w) * q, c[2] + Math.sin(w) * q];
  };
}

export class Model {
  constructor() {
    this.parts = [];
    this.materials = [];
  }

  /**
   * Add a surface.
   *   grid      [columns, rows]      move   a pose() applied to every point     material
   *   paint     (u, v, out) => void: out.tone shifts along the ramp, out.bump adds fine height (design units),
   *             out.material swaps to another number from extra, out.hole = true leaves a gap. out.back is true on the far side.
   *   extra     materials that paint can pick, numbered from 1
   */
  add(surface, { grid = [16, 16], move, material, paint, extra = [] } = {}) {
    const base = this.materials.length;
    this.materials.push(material, ...extra);
    const [nu, nv] = grid;
    const cols = nu + 1;
    const p = new Float32Array(cols * (nv + 1) * 3);
    for (let j = 0, k = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++, k += 3) {
        const q = surface(i / nu, j / nv);
        p.set(move ? move(q) : q, k);
      }
    this.parts.push({ p, nu, nv, paint, base });
    return this;
  }

  /** Light everything and return a Sprite whose origin is the model's own origin. inPlace: the points are positions on the page. */
  render({ ss = 3, reach = 8, pad = 1, clip, inPlace = false } = {}) {
    const px = SCALE * ss;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { p } of this.parts)
      for (let k = 0; k < p.length; k += 3) {
        x0 = Math.min(x0, p[k]);
        x1 = Math.max(x1, p[k]);
        y0 = Math.min(y0, p[k + 1]);
        y1 = Math.max(y1, p[k + 1]);
      }
    if (clip) {
      x0 = Math.max(x0, clip.x);
      y0 = Math.max(y0, clip.y);
      x1 = Math.min(x1, clip.x + clip.w);
      y1 = Math.min(y1, clip.y + clip.h);
    }
    x0 -= pad;
    y0 -= pad;
    x1 += pad;
    y1 += pad;
    const w = Math.ceil((x1 - x0) * px);
    const h = Math.ceil((y1 - y0) * px);
    const n = w * h;
    const b = {
      w,
      h,
      z: new Float32Array(n).fill(-1e9),
      cover: new Float32Array(n),
      nx: new Float32Array(n),
      ny: new Float32Array(n),
      which: new Uint16Array(n),
      tone: new Float32Array(n),
      bump: new Float32Array(n),
    };
    for (const part of this.parts) fillPart(b, part, px, x0, y0);
    applyBump(b);
    let low = Infinity;
    for (let i = 0; i < n; i++) if (b.cover[i] && b.z[i] < low) low = b.z[i];
    for (let i = 0; i < n; i++) if (!b.cover[i]) b.z[i] = low;
    return new Sprite(shade({ ...b, materials: this.materials, reach: reach * px, px }), x0, y0, px, !inPlace);
  }
}
/** Start a model. See Model. */
export const model = () => new Model();

function normals(p, nu, nv) {
  const cols = nu + 1;
  const out = new Float32Array(p.length);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = (j * cols + i) * 3;
      const l = (j * cols + Math.max(0, i - 1)) * 3;
      const r = (j * cols + Math.min(nu, i + 1)) * 3;
      const t = (Math.max(0, j - 1) * cols + i) * 3;
      const d = (Math.min(nv, j + 1) * cols + i) * 3;
      const ax = p[r] - p[l];
      const ay = p[r + 1] - p[l + 1];
      const az = p[r + 2] - p[l + 2];
      const bx = p[d] - p[t];
      const by = p[d + 1] - p[t + 1];
      const bz = p[d + 2] - p[t + 2];
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      const m = Math.hypot(x, y, z) || 1;
      out[k] = x / m;
      out[k + 1] = y / m;
      out[k + 2] = z / m;
    }
  }
  return out;
}

function fillPart(b, { p, nu, nv, paint, base }, px, x0, y0) {
  const nrm = normals(p, nu, nv);
  const cols = nu + 1;
  const out = {};
  const corner = (i, j) => {
    const k = (j * cols + i) * 3;
    return [(p[k] - x0) * px, (p[k + 1] - y0) * px, p[k + 2] * px, nrm[k], nrm[k + 1], nrm[k + 2], i / nu, j / nv];
  };
  const triangle = (A, B, C) => {
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-9) return;
    const left = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - 0.5));
    const right = Math.min(b.w - 1, Math.floor(Math.max(A[0], B[0], C[0]) - 0.5));
    const top = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - 0.5));
    const bottom = Math.min(b.h - 1, Math.floor(Math.max(A[1], B[1], C[1]) - 0.5));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const fx = x + 0.5;
        const fy = y + 0.5;
        const wb = ((fx - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (fy - A[1])) / area;
        const wc = ((B[0] - A[0]) * (fy - A[1]) - (fx - A[0]) * (B[1] - A[1])) / area;
        const wa = 1 - wb - wc;
        if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
        const z = wa * A[2] + wb * B[2] + wc * C[2];
        const i = y * b.w + x;
        if (z <= b.z[i]) continue;
        let nx = wa * A[3] + wb * B[3] + wc * C[3];
        let ny = wa * A[4] + wb * B[4] + wc * C[4];
        const nz = wa * A[5] + wb * B[5] + wc * C[5];
        const m = Math.hypot(nx, ny, nz) || 1;
        const flip = nz < 0 ? -1 / m : 1 / m;
        out.tone = 0;
        out.bump = 0;
        out.material = 0;
        out.hole = false;
        out.back = nz * area > 0;
        if (paint) {
          paint(wa * A[6] + wb * B[6] + wc * C[6], wa * A[7] + wb * B[7] + wc * C[7], out);
          if (out.hole) continue;
        }
        nx *= flip;
        ny *= flip;
        b.z[i] = z;
        b.cover[i] = 1;
        b.nx[i] = nx;
        b.ny[i] = ny;
        b.which[i] = base + out.material;
        b.tone[i] = out.tone;
        b.bump[i] = out.bump * px;
      }
    }
  };
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const A = corner(i, j);
      const B = corner(i + 1, j);
      const C = corner(i, j + 1);
      const D = corner(i + 1, j + 1);
      triangle(A, B, C);
      triangle(B, D, C);
    }
}

function applyBump({ w, h, cover, nx, ny, bump, z }) {
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!cover[i] || !cover[i - 1] || !cover[i + 1] || !cover[i - w] || !cover[i + w]) continue;
      const gx = (bump[i - 1] - bump[i + 1]) / 2;
      const gy = (bump[i - w] - bump[i + w]) / 2;
      if (gx === 0 && gy === 0) continue;
      // Neighbours on another petal or fold would give a false edge.
      if (Math.abs(z[i - 1] - z[i + 1]) > 6 || Math.abs(z[i - w] - z[i + w]) > 6) continue;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx[i] ** 2 - ny[i] ** 2));
      const a = nx[i] + gx * nz;
      const c = ny[i] + gy * nz;
      const m = Math.hypot(a, c, nz);
      nx[i] = a / m;
      ny[i] = c / m;
    }
}
