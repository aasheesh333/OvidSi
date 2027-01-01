// One light for every picture: a warm key from the upper left, a cool sky, a warm bounce from the floor.
// shade() turns heights and normals into painted pixels, with crevices darkened and soft cast shadows.

import { clamp, makeCanvas, noise, ramp, smooth } from './core.js';

/** Direction towards the key light (x right, y down, z towards the viewer). */
export const KEY = (() => {
  const v = [-0.52, -0.62, 0.72];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();

const LUT = 160;
/** Brightness of a polished surface for every direction it can face: what the studio around it looks like. */
function mirrorTable({ contrast = 1, rim = 0.5, mid = 0.47 }) {
  const t = new Float32Array(LUT * LUT);
  for (let j = 0; j < LUT; j++) {
    for (let i = 0; i < LUT; i++) {
      const x = (i / (LUT - 1)) * 2 - 1;
      const y = (j / (LUT - 1)) * 2 - 1;
      const r2 = Math.min(0.999, x * x + y * y);
      const z = Math.sqrt(1 - r2);
      const rx = 2 * z * x;
      const ry = 2 * z * y;
      const rz = 2 * z * z - 1;
      const softbox = Math.exp(-((rx + 0.6) ** 2 * 3.2 + (ry + 0.52) ** 2 * (ry > -0.52 ? 1.5 : 3)));
      const strip = Math.exp(-((rx - 0.9) ** 2 * 18 + (ry + 0.1) ** 2 * 1.2)) * rim;
      const sky = 0.22 * smooth(0.4, -0.9, ry);
      const horizon = -0.26 * Math.exp(-((ry - 0.36) ** 2) * 9) * (0.5 + 0.5 * smooth(-0.6, 0.7, rx));
      const floor = 0.28 * smooth(0.5, 0.98, ry) * smooth(0.9, -0.6, rx);
      const away = -0.34 * Math.exp(-((rx - 0.42) ** 2) * 7) * smooth(-0.95, 0.05, ry);
      const v = mid + 0.6 * softbox + 0.36 * strip + sky + horizon + floor + away - 0.1 * smooth(0, -0.8, rz);
      t[j * LUT + i] = clamp(0.5 + (v - 0.5) * contrast, 0.02, 1.15);
    }
  }
  return t;
}

/**
 * A material is a colour ramp from deepest shadow to highest light plus how it answers the light.
 *   metal      0..1 share of mirror-like shading            gloss, shine   tightness and strength of highlights
 *   occlude    how much crevices darken                     shadow         how dark cast shadows are
 *   sheen      light caught at grazing angles (velvet)      glow           0..1 lit from within, ignores light
 *   sweep      slow drift of light across flat areas, so a plain face is never one dead tone
 *   lift       shifts the whole ramp up or down             wrap           softness of the light's edge (petals, skin of wax)
 */
export function material(stops, options = {}) {
  const m = {
    metal: 0,
    gloss: 24,
    shine: 0.1,
    occlude: 0.55,
    shadow: 0.4,
    sheen: 0,
    glow: 0,
    lift: 0,
    wrap: 0.35,
    grain: 0,
    contrast: 1,
    rim: 0.5,
    ...options,
  };
  m.sweep = options.sweep ?? m.metal * 0.2;
  m.ramp = stops instanceof Float32Array ? stops : ramp(stops);
  if (m.metal > 0) m.mirror = mirrorTable(m);
  return m;
}

/** Box blur, three passes, close to a true gaussian. Works in place on a copy. */
export function blurField(src, w, h, radius) {
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  const r = Math.max(1, Math.round(radius * 0.58));
  const k = 1 / (2 * r + 1);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = a[row] * r;
      for (let x = 0; x < r; x++) sum += a[row + Math.min(x, w - 1)];
      for (let x = 0; x < w; x++) {
        sum += a[row + Math.min(x + r, w - 1)];
        b[row + x] = sum * k;
        sum -= a[row + Math.max(x - r, 0)];
      }
    }
    [a, b] = [b, a];
    const sums = new Float64Array(w);
    for (let x = 0; x < w; x++) sums[x] = a[x] * r;
    for (let y = 0; y < r; y++) {
      const row = Math.min(y, h - 1) * w;
      for (let x = 0; x < w; x++) sums[x] += a[row + x];
    }
    for (let y = 0; y < h; y++) {
      const add = Math.min(y + r, h - 1) * w;
      const sub = Math.max(y - r, 0) * w;
      const row = y * w;
      for (let x = 0; x < w; x++) {
        sums[x] += a[add + x];
        b[row + x] = sums[x] * k;
        sums[x] -= a[sub + x];
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

/** How enclosed each point is, 0 open to 1 buried, from heights z (pixels) at several sizes. */
function enclosure(z, cover, w, h, radii) {
  const out = new Float32Array(z.length);
  const masked = new Float32Array(z.length);
  for (let i = 0; i < z.length; i++) masked[i] = z[i] * cover[i];
  for (const r of radii) {
    const a = blurField(masked, w, h, r);
    const c = blurField(cover, w, h, r);
    for (let i = 0; i < z.length; i++) {
      if (cover[i] > 0) {
        const d = (a[i] / (c[i] || 1) - z[i]) / r;
        if (d > 0) out[i] += Math.min(1, d * 1.5) * Math.min(1, c[i] * 1.6);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = 1 - Math.exp(-out[i] * 1.1);
  return out;
}

/** Soft shadow each height throws away from the key light. */
function castShadow(z, cover, w, h, reach) {
  const out = new Float32Array(z.length);
  const flat = Math.hypot(KEY[0], KEY[1]);
  const dx = KEY[0] / flat;
  const dy = KEY[1] / flat;
  const slope = KEY[2] / flat;
  const steps = 12;
  const offsets = Array.from({ length: steps }, (_, s) => {
    const t = reach * ((s + 1) / steps) ** 1.5;
    return [Math.round(dx * t), Math.round(dy * t), t];
  });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!cover[i]) continue;
      let worst = 0;
      const z0 = z[i];
      for (let s = 0; s < steps; s++) {
        const [ox, oy, t] = offsets[s];
        const xx = x + ox;
        const yy = y + oy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) break;
        const j = yy * w + xx;
        if (cover[j] < 0.5) continue;
        const over = (z[j] - z0 - t * slope) / (1.5 + t * 0.35);
        if (over > worst) worst = over;
      }
      out[i] = worst > 1 ? 1 : worst;
    }
  }
  return blurField(out, w, h, 1.4);
}

/**
 * Paint a buffer. All fields are row-major w x h.
 *   z        height in pixels        cover  0..1 coverage       nx, ny   normals (taken from z when absent)
 *   which    index into materials    tone   -1..1 shift along the ramp      emit   0..1 extra light
 *   reach    how far shadows and crevices look, in pixels      px   pixels per design unit
 */
export function shade({ w, h, z, cover, nx, ny, which, tone, materials, reach = 30, px = 4 }) {
  const canvas = makeCanvas(w, h);
  const g = canvas.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  const buried = enclosure(
    z,
    cover,
    w,
    h,
    [reach * 0.08, reach * 0.25, reach * 0.8].filter((r) => r >= 1),
  );
  const shadow = castShadow(z, cover, w, h, reach);
  const [lx, ly, lz] = KEY;
  const hl = Math.hypot(lx, ly, lz + 1);
  const hx = lx / hl;
  const hy = ly / hl;
  const hz = (lz + 1) / hl;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (!cover[i]) continue;
      let ax;
      let ay;
      if (nx) {
        ax = nx[i];
        ay = ny[i];
      } else {
        const x0 = x > 0 && cover[i - 1] ? i - 1 : i;
        const x1 = x < w - 1 && cover[i + 1] ? i + 1 : i;
        const y0 = y > 0 && cover[i - w] ? i - w : i;
        const y1 = y < h - 1 && cover[i + w] ? i + w : i;
        const gx = (z[x0] - z[x1]) / (x1 - x0 || 1);
        const gy = (z[y0] - z[y1]) / ((y1 - y0) / w || 1);
        const n = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        ax = gx * n;
        ay = gy * n;
      }
      const az = Math.sqrt(Math.max(0.0001, 1 - ax * ax - ay * ay));
      const m = materials[which ? which[i] : 0];
      const sh = shadow[i];
      const ao = buried[i];
      let v;
      let white = 0;
      if (m.glow > 0) v = 0.55 + 0.45 * az;
      else {
        const ndl = ax * lx + ay * ly + az * lz;
        const soft = clamp((ndl + m.wrap) / (1 + m.wrap));
        v = 0.2 + 0.1 * (0.5 - 0.5 * ay) + 0.06 * Math.max(0, ay) + 0.56 * soft * (1 - m.shadow * sh);
        if (m.sheen) v += m.sheen * (1 - az) ** 2 * (0.5 - 0.35 * ay);
        if (m.metal) {
          const u = Math.round((ax * 0.5 + 0.5) * (LUT - 1));
          const q = Math.round((ay * 0.5 + 0.5) * (LUT - 1));
          v +=
            (m.mirror[q * LUT + u] * (1 - m.shadow * sh) - v) * m.metal +
            m.sweep * noise(x / (px * 70) + y / (px * 46), y / (px * 120) - x / (px * 90), 5);
        }
        v *= 1 - m.occlude * ao;
        white = m.shine * Math.max(0, ax * hx + ay * hy + az * hz) ** m.gloss * (1 - sh) * (1 - ao);
      }
      v += m.lift + (tone ? tone[i] : 0) * (m.glow > 0 ? 1 : 0.5);
      if (m.grain) v += m.grain * ((Math.imul(x * 374761 + y * 668265, 1274126177) >>> 24) / 255 - 0.5);
      const k = (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0) * 3;
      const o = i * 4;
      const over = Math.max(0, v - 1) * 90 + white * 255;
      const r = m.ramp[k];
      const gr = m.ramp[k + 1];
      const b = m.ramp[k + 2];
      d[o] = r + over * 0.98;
      d[o + 1] = gr + over * 0.94;
      d[o + 2] = b + over * 0.82;
      d[o + 3] = cover[i] * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
