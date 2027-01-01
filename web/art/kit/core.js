// Canvas size, seeded random, noise and colour. Everything else builds on this.

export const W = 390;
export const H = 560;
export const SCALE = 2;

export const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const TAU = Math.PI * 2;
export const rad = (deg) => (deg * Math.PI) / 180;

/** Seeded random. The same seed always gives the same picture. */
export function rng(seed = 1) {
  let s = typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) : seed * 2654435761;
  s >>>= 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = () => next();
  r.range = (a, b) => a + (b - a) * next();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = (list) => list[Math.floor(next() * list.length)];
  r.around = (mid, spread) => mid + (next() + next() - 1) * spread;
  r.chance = (p) => next() < p;
  return r;
}

const PERM = (() => {
  const r = rng(77);
  const p = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return Uint8Array.from({ length: 512 }, (_, i) => p[i & 255]);
})();
const GX = Float32Array.from({ length: 256 }, (_, i) => Math.cos(i * 0.7853981 + i * 0.13));
const GY = Float32Array.from({ length: 256 }, (_, i) => Math.sin(i * 0.7853981 + i * 0.13));

/** A smooth curve through points [[x, y, ...], ...]: returns fn(t) for t in 0..1. */
export function spline(points) {
  const last = points.length - 1;
  return (t) => {
    const f = clamp(t) * last;
    const i = Math.min(last - 1, Math.floor(f));
    const k = f - i;
    const around = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(last, i + 2)]];
    return points[0].map((_, j) => {
      const [a, b, c, d] = around.map((p) => p[j]);
      return 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3);
    });
  };
}
/** The same curve as a list of n + 1 points. */
export const curve = (points, n = 60) => {
  const at = spline(points);
  return Array.from({ length: n + 1 }, (_, i) => at(i / n));
};

/** Smooth gradient noise, about -1..1. */
export function noise(x, y, seed = 0) {
  x += seed * 37.17;
  y += seed * 91.73;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const X = xi & 255;
  const Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = PERM[PERM[X] + Y];
  const b = PERM[PERM[X + 1] + Y];
  const c = PERM[PERM[X] + Y + 1];
  const d = PERM[PERM[X + 1] + Y + 1];
  const n0 = GX[a] * fx + GY[a] * fy;
  const n1 = GX[b] * (fx - 1) + GY[b] * fy;
  const n2 = GX[c] * fx + GY[c] * (fy - 1);
  const n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return 1.5 * (n0 + (n1 - n0) * u + (n2 - n0) * v + (n0 - n1 - n2 + n3) * u * v);
}

/** Layered noise, about -1..1. */
export function fbm(x, y, { octaves = 4, gain = 0.5, seed = 0 } = {}) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, seed + i);
    norm += amp;
    amp *= gain;
    x *= 2.03;
    y *= 2.03;
  }
  return sum / norm;
}

// ---- colour ----

/** '#rrggbb' or [r,g,b] to [r,g,b] in 0..255. */
export const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
export const hex = (c) =>
  `#${c
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
export const rgba = (c, a = 1) => {
  const [r, g, b] = rgb(c);
  return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
};

const toLinear = (v) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function oklab(c) {
  const [r, g, b] = rgb(c).map(toLinear);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6299 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.026 * l + 0.7828 * m - 0.8087 * s];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3;
  const m = (L - 0.1056 * a - 0.0639 * b) ** 3;
  const s = (L - 0.0895 * a - 1.2915 * b) ** 3;
  return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map((v) =>
    clamp(toSrgb(Math.max(0, v)), 0, 255),
  );
}

/** Mix two colours the way the eye does (no grey middle). Returns '#rrggbb'. */
export const mix = (a, b, t) => {
  const p = oklab(a);
  const q = oklab(b);
  return hex(fromOklab(p.map((v, i) => lerp(v, q[i], t))));
};
export const lighten = (c, t) => mix(c, '#fffaf0', t);
export const darken = (c, t) => mix(c, '#160a10', t);
/** Shift hue (degrees), colourfulness and lightness. */
export function tune(c, { hue = 0, chroma = 1, light = 0 } = {}) {
  const [L, a, b] = oklab(c);
  const h = Math.atan2(b, a) + rad(hue);
  const C = Math.hypot(a, b) * chroma;
  return hex(fromOklab([clamp(L + light), C * Math.cos(h), C * Math.sin(h)]));
}

/** A colour ramp as a 256 x 3 table. Stops: [[0,'#...'],[1,'#...']] or a plain list of colours. */
export function ramp(stops) {
  const list = stops.map((s, i) => (Array.isArray(s) && typeof s[0] === 'number' && s.length === 2 ? s : [i / (stops.length - 1), s]));
  const labs = list.map(([, c]) => oklab(c));
  const out = new Float32Array(256 * 3);
  for (let i = 0, k = 0; i < 256; i++) {
    const t = i / 255;
    while (k < list.length - 2 && t > list[k + 1][0]) k++;
    const f = clamp((t - list[k][0]) / (list[k + 1][0] - list[k][0] || 1));
    out.set(fromOklab(labs[k].map((v, j) => lerp(v, labs[k + 1][j], f))), i * 3);
  }
  return out;
}
/** One colour out of a ramp table, as '#rrggbb'. */
export const at = (table, t) => {
  const i = Math.round(clamp(t) * 255) * 3;
  return hex([table[i], table[i + 1], table[i + 2]]);
};

/** WCAG contrast ratio between two colours. */
export function contrast(a, b) {
  const lum = (c) => {
    const [r, g, bl] = rgb(c).map(toLinear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// ---- canvases ----

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
/** A transparent full-size layer in design units. Returns its 2D context; draw it back with paste(). */
export function sheet(w = W, h = H, scale = SCALE) {
  const c = makeCanvas(w * scale, h * scale);
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}
/** Draw a sheet onto ctx, in design units. */
export function paste(ctx, source, { alpha = 1, blend = 'source-over', blur = 0, x = 0, y = 0 } = {}) {
  const c = source.canvas ?? source;
  const s = source.canvas ? source.getTransform().a : SCALE;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = blend;
  if (blur) ctx.filter = `blur(${blur * ctx.getTransform().a}px)`;
  ctx.drawImage(c, x, y, c.width / s, c.height / s);
  ctx.restore();
}
/** Run draw with save and restore around it, moved, turned and scaled. */
export function placed(ctx, { x = 0, y = 0, rot = 0, sx = 1, sy = sx, alpha = 1, blend }, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.globalAlpha *= alpha;
  if (blend) ctx.globalCompositeOperation = blend;
  draw(ctx);
  ctx.restore();
}
/** Draw the same thing and its mirror image about the vertical line x = cx. */
export function mirrored(ctx, draw, cx = W / 2) {
  draw(ctx, 1);
  ctx.save();
  ctx.translate(2 * cx, 0);
  ctx.scale(-1, 1);
  draw(ctx, -1);
  ctx.restore();
}
/** Fill a buffer pixel by pixel in design units: fn(x, y) returns [r, g, b, a] with a in 0..1. */
export function pixels(w, h, fn, scale = SCALE) {
  const c = makeCanvas(w * scale, h * scale);
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const d = img.data;
  for (let y = 0, i = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++, i += 4) {
      const p = fn((x + 0.5) / scale, (y + 0.5) / scale);
      // A little dither keeps large soft gradients free of banding.
      const n = ((x * 73 + y * 151 + ((x * y) % 7) * 31) % 17) / 17 - 0.5;
      d[i] = p[0] + n;
      d[i + 1] = p[1] + n;
      d[i + 2] = p[2] + n;
      d[i + 3] = 255 * (p[3] ?? 1);
    }
  }
  g.putImageData(img, 0, 0);
  g.scale(scale, scale);
  return g;
}
