// Carving. Shapes drawn flat become raised, moulded, engraved and lit: gold frames, stone arches, filigree, inlay.
// Heights and widths are in design units. A shape is an SVG path string, a Path2D, or a function that draws with ctx.

import { SCALE, clamp, makeCanvas } from './core.js';
import { blurField, shade } from './light.js';
import { Sprite } from './sprite.js';

const FAR = 1e10;

function distance1d(f, d, v, z, n, offset, stride) {
  for (let q = 0; q < n; q++) f[q] = d[offset + q * stride];
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  for (let q = 0, j = 0; q < n; q++) {
    while (z[j + 1] < q) j++;
    const r = v[j];
    d[offset + q * stride] = f[r] + (q - r) ** 2;
  }
}

/** Distance in pixels from every point to where the mask is filled. Uses soft edges, so it is finer than a pixel. */
export function distanceTo(mask, w, h, inverted = false) {
  const d = new Float64Array(mask.length);
  const n = Math.max(w, h);
  for (let i = 0; i < mask.length; i++) {
    const a = inverted ? 1 - mask[i] : mask[i];
    d[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
  }
  const f = new Float64Array(n);
  const v = new Uint16Array(n + 1);
  const z = new Float64Array(n + 2);
  for (let x = 0; x < w; x++) distance1d(f, d, v, z, h, x, w);
  for (let y = 0; y < h; y++) distance1d(f, d, v, z, w, y * w, 1);
  const out = new Float32Array(mask.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(d[i]);
  return out;
}

const EDGE = {
  round: (t) => Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))),
  soft: (t) => t * t * (3 - 2 * t),
  chamfer: (t) => t,
  cushion: (t) => Math.sin((t * Math.PI) / 2) ** 0.8,
};

// How each strip of a moulding moves from the height before it (a) to its own height (b), t across the strip.
const STRIP = {
  flat: (a, b) => b,
  slope: (a, b, t) => a + (b - a) * t,
  ogee: (a, b, t) => a + (b - a) * t * t * (3 - 2 * t),
  cove: (a, b, t) => (b > a ? a + (b - a) * (1 - Math.sqrt(Math.max(0, 1 - t * t))) : b + (a - b) * (1 - Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)))),
  bead: (a, b, t) => a + (b - a) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
};

export class Relief {
  /** A block of material covering the box x, y, w, h. ss is the number of samples per baked pixel. */
  constructor({ x = 0, y = 0, w = 390, h = 560, ss = 2 } = {}) {
    Object.assign(this, { x, y, px: SCALE * ss });
    this.w = Math.ceil(w * this.px);
    this.h = Math.ceil(h * this.px);
    const n = this.w * this.h;
    this.z = new Float32Array(n);
    this.cover = new Float32Array(n);
    this.which = new Uint8Array(n);
    this.tone = new Float32Array(n);
  }

  mask(shape) {
    this.pad ??= makeCanvas(this.w, this.h).getContext('2d', { willReadFrequently: true });
    const g = this.pad;
    g.resetTransform();
    g.clearRect(0, 0, this.w, this.h);
    g.setTransform(this.px, 0, 0, this.px, -this.x * this.px, -this.y * this.px);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 1;
    g.setLineDash([]);
    g.save();
    if (typeof shape === 'function') shape(g);
    else g.fill(typeof shape === 'string' ? new Path2D(shape) : shape, 'evenodd');
    g.restore();
    const d = g.getImageData(0, 0, this.w, this.h).data;
    const m = new Float32Array(this.w * this.h);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
    return m;
  }

  /** How deep each point lies inside the mask, in pixels; worked out only around the shape. */
  depthInside(m) {
    let x0 = this.w;
    let y0 = this.h;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0, i = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++, i++)
        if (m[i]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    const out = new Float32Array(m.length);
    if (x1 < x0) return out;
    x0 = Math.max(0, x0 - 2);
    y0 = Math.max(0, y0 - 2);
    const w = Math.min(this.w, x1 + 3) - x0;
    const h = Math.min(this.h, y1 + 3) - y0;
    const part = new Float32Array(w * h);
    for (let y = 0; y < h; y++) part.set(m.subarray((y + y0) * this.w + x0, (y + y0) * this.w + x0 + w), y * w);
    const d = blurField(distanceTo(part, w, h, true), w, h, 1);
    for (let y = 0; y < h; y++) out.set(d.subarray(y * w, (y + 1) * w), (y + y0) * this.w + x0);
    return out;
  }

  /** Raise a shape. bevel: width of its rounded edge. lower: height may be negative to engrave. inside: only where material is already. */
  raise(shape, { height = 2, bevel = 1.5, edge = 'round', material, tone = 0, inside = false, flatten = false } = {}) {
    const m = this.mask(shape);
    const d = this.depthInside(m);
    const curve = EDGE[edge];
    const wide = bevel * this.px;
    const tall = height * this.px;
    const base = flatten === false ? null : flatten * this.px;
    for (let i = 0; i < m.length; i++) {
      if (!m[i]) continue;
      if (inside && !this.cover[i]) continue;
      if (base !== null) this.z[i] += (base - this.z[i]) * m[i];
      this.z[i] += tall * curve(clamp(d[i] / wide)) * m[i];
      if (!inside) this.cover[i] = Math.max(this.cover[i], m[i]);
      if (m[i] > 0.5) {
        if (material !== undefined) this.which[i] = material;
        this.tone[i] += tone;
      }
    }
    return this;
  }

  engrave(shape, { depth = 1, bevel = 0.8, edge = 'soft', ...rest } = {}) {
    return this.raise(shape, { height: -depth, bevel, edge, inside: true, ...rest });
  }

  /** Run a moulding around the outside of a shape. strips, from the edge outwards: [{ w, h, shape, material }]. */
  mould(shape, strips, { start = 0, material } = {}) {
    const m = this.mask(shape);
    const d = blurField(distanceTo(m, this.w, this.h), this.w, this.h, 1);
    let from = start * this.px;
    let a = 0;
    const list = strips.map((s) => {
      const item = {
        from,
        to: from + s.w * this.px,
        a,
        b: s.h * this.px,
        curve: STRIP[s.shape ?? 'flat'],
        material: s.material ?? material,
        tone: s.tone ?? 0,
      };
      from = item.to;
      if (s.shape !== 'bead') a = item.b;
      return item;
    });
    const end = from;
    const begin = start * this.px;
    for (let i = 0; i < d.length; i++) {
      const q = d[i];
      if (q <= begin - 0.5 || q > end + 0.5 || (begin === 0 && m[i] === 1)) continue;
      const s = list.find((item) => q <= item.to) ?? list[list.length - 1];
      this.z[i] = s.curve(s.a, s.b, clamp((q - s.from) / (s.to - s.from)));
      this.cover[i] = Math.max(this.cover[i], begin === 0 ? Math.min(1 - m[i], clamp(end - q + 0.5)) : clamp(Math.min(q - begin, end - q) + 0.5));
      if (s.material !== undefined) this.which[i] = s.material;
      this.tone[i] = s.tone;
    }
    return this;
  }

  /** Cut a shape clean through. */
  cut(shape) {
    const m = this.mask(shape);
    for (let i = 0; i < m.length; i++) this.cover[i] *= 1 - m[i];
    return this;
  }
  /** Keep only what lies inside a shape. */
  keep(shape) {
    const m = this.mask(shape);
    for (let i = 0; i < m.length; i++) this.cover[i] *= m[i];
    return this;
  }
  /** Change material without changing height (inlay, paint). */
  inlay(shape, material, tone = 0) {
    const m = this.mask(shape);
    for (let i = 0; i < m.length; i++)
      if (m[i] > 0.5) {
        this.which[i] = material;
        this.tone[i] += tone;
      }
    return this;
  }
  /** Add fn(x, y) design units of height: hammer marks, cloth folds, worn stone. */
  ripple(fn) {
    this.each((i, x, y) => {
      this.z[i] += fn(x, y) * this.px;
    });
    return this;
  }
  /** Shift colour along the ramp by fn(x, y), -1..1: veins, stains, age. */
  age(fn) {
    this.each((i, x, y) => {
      this.tone[i] += fn(x, y);
    });
    return this;
  }
  /** Melt hard edges a little. */
  soften(radius = 0.3) {
    this.z = blurField(this.z, this.w, this.h, radius * this.px);
    return this;
  }

  each(fn) {
    for (let y = 0, i = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++, i++) if (this.cover[i]) fn(i, this.x + x / this.px, this.y + y / this.px);
  }

  /** Light it. materials: one, or a list matching the numbers used above. Returns a Sprite at its own place. */
  render(materials, { reach = 9 } = {}) {
    const { w, h, z, cover, which, tone } = this;
    return new Sprite(
      shade({ w, h, z, cover, which, tone, materials: [].concat(materials), reach: reach * this.px, px: this.px }),
      this.x,
      this.y,
      this.px,
    );
  }
}
/** Start a carving. See Relief. */
export const relief = (options) => new Relief(options);
