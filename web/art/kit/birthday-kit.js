// Toys for birthday scenes: shapes blown up like cushions or clay, stitched felt, rounded wooden blocks, cut paper.

import { SCALE, TAU, W, clamp, fbm, lerp, lighten, makeCanvas, mix, noise, rng, spline, tune } from './core.js';
import { blurField, material, shade } from './light.js';
import { solid } from './materials.js';
import { chain, lathe, model, pose } from './mesh.js';
import { distanceTo } from './relief.js';
import { Sprite } from './sprite.js';

// ---- materials ----

/** Wool felt: matte, soft at the edge of the light. */
export const felt = (color, o) =>
  solid(color, { shade: mix(color, '#2f3a66', 0.34), light: lighten(color, 0.42), wrap: 0.75, shine: 0, grain: 0.05, occlude: 0.6, ...o });
/** Modelling clay: satin, with a broad soft highlight. */
export const clay = (color, o) => solid(color, { wrap: 0.5, shine: 0.16, gloss: 14, occlude: 0.62, shadow: 0.5, ...o });
/** The same colour in shadow, still clean: for toys that must not turn brown. */
const inShade = (color) => mix(tune(color, { light: -0.2, chroma: 1.05 }), '#2b2a68', 0.12);
/** Latex of party balloons: clear colour, one bright highlight, light glowing through at the far edge. */
export const latex = (color, o) =>
  solid(color, { shade: inShade(color), wrap: 0.75, gloss: 70, shine: 0.85, occlude: 0.3, shadow: 0.3, metal: 0.1, sheen: 0.12, ...o });
/** Lacquered toy wood. */
export const lacquer = (color, o) => solid(color, { shade: inShade(color), wrap: 0.38, shine: 0.42, gloss: 42, occlude: 0.62, shadow: 0.5, ...o });
/** Foil and chrome balloons: a mirror with a colour. */
export const chrome = (stops, o) => material(stops, { metal: 0.9, gloss: 60, shine: 0.5, occlude: 0.5, shadow: 0.4, contrast: 1.15, ...o });

/** Matted fibres for felt: use as bump. */
export const fibres = (x, y) => 0.13 * noise(x * 2.1 + y * 0.6, y * 1.5, 3) + 0.1 * noise(x * 0.9, y * 2.4 - x * 0.5, 8);
/** The faint dents that fingers leave in clay. */
export const thumbed = (x, y) => 0.5 * fbm(x * 0.09, y * 0.09, { octaves: 3, seed: 5 });

// ---- puffed shapes ----

/** Height of a membrane blown up inside the mask, squared, in pixels: a disc becomes half a ball, a strip half a tube. */
function inflate(mask, w, h) {
  const levels = [{ m: mask, w, h }];
  while (Math.min(levels[0].w, levels[0].h) > 12) {
    const from = levels[0];
    const nw = Math.ceil(from.w / 2);
    const nh = Math.ceil(from.h / 2);
    const m = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++)
      for (let x = 0; x < nw; x++) {
        const x1 = Math.min(from.w - 1, x * 2 + 1);
        const y1 = Math.min(from.h - 1, y * 2 + 1);
        m[y * nw + x] = (from.m[y * 2 * from.w + x * 2] + from.m[y * 2 * from.w + x1] + from.m[y1 * from.w + x * 2] + from.m[y1 * from.w + x1]) / 4;
      }
    levels.unshift({ m, w: nw, h: nh });
  }
  let u = new Float32Array(levels[0].m.length);
  levels.forEach((level, n) => {
    const { m, w: lw, h: lh } = level;
    if (n > 0) {
      const last = levels[n - 1];
      const fine = new Float32Array(lw * lh);
      for (let y = 0; y < lh; y++)
        for (let x = 0; x < lw; x++) {
          const fx = clamp(x / 2 - 0.25, 0, last.w - 1);
          const fy = clamp(y / 2 - 0.25, 0, last.h - 1);
          const ix = Math.min(last.w - 2, Math.floor(fx));
          const iy = Math.min(last.h - 2, Math.floor(fy));
          const [a, b] = [fx - ix, fy - iy];
          const k = iy * last.w + ix;
          fine[y * lw + x] = 4 * ((u[k] * (1 - a) + u[k + 1] * a) * (1 - b) + (u[k + last.w] * (1 - a) + u[k + last.w + 1] * a) * b);
        }
      u = fine;
    }
    const rounds = n === 0 ? 160 : n === levels.length - 1 ? 14 : 36;
    for (let r = 0; r < rounds; r++)
      for (let odd = 0; odd < 2; odd++)
        for (let y = 1; y < lh - 1; y++)
          for (let x = 1 + ((y + odd) % 2); x < lw - 1; x += 2) {
            const i = y * lw + x;
            const open = clamp(m[i] * 2 - 0.5);
            u[i] += 1.5 * ((u[i - 1] + u[i + 1] + u[i - lw] + u[i + lw] + 4) * 0.25 * open - u[i]);
            if (!open) u[i] = 0;
          }
  });
  return blurField(u, w, h, 1.5);
}

/** The outer edge of where field > level, as a smooth closed line of [x, y] in pixels. */
function trace(field, w, h, level) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && field[y * w + x] > level;
  let start = -1;
  for (let i = 0; i < field.length && start < 0; i++) if (field[i] > level) start = i;
  if (start < 0) return [];
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  const x0 = start % w;
  const y0 = (start - x0) / w;
  const line = [];
  let [x, y, d] = [x0, y0, 0];
  for (let guard = 0; guard < 60000; guard++) {
    line.push([x, y]);
    let next = -1;
    for (let k = 0; k < 8 && next < 0; k++) {
      const q = (d + 6 + k) % 8;
      if (inside(x + dirs[q][0], y + dirs[q][1])) next = q;
    }
    if (next < 0) break;
    d = next;
    x += dirs[d][0];
    y += dirs[d][1];
    if (x === x0 && y === y0) break;
  }
  const n = line.length;
  return line.map((_, i) => {
    let [sx, sy] = [0, 0];
    for (let k = -6; k <= 6; k++) {
      const p = line[(i + k + n * 7) % n];
      sx += p[0];
      sy += p[1];
    }
    return [sx / 13, sy / 13];
  });
}

/**
 * Soft toys and clay. Draw flat shapes; each is blown up like a cushion and lit with the others.
 *   add     a body of its own. base: how far in front it sits, puff: 1 as thick as it is wide, cap: no thicker than this,
 *           bump(x, y): fine relief, tone(x, y): shift of colour, seam: { at, thread } stitches a line that far inside the edge
 *   stick   the same, but lying on whatever is there already: eyes, buttons, patches
 *   dye     changes only the material: stripes, spots
 * A shape is an SVG path or a function that fills and strokes.
 */
export class Puff {
  constructor({ x = 0, y = 0, w = 100, h = 100, ss = 3 } = {}) {
    Object.assign(this, { x, y, px: SCALE * ss });
    this.w = Math.ceil(w * this.px);
    this.h = Math.ceil(h * this.px);
    const n = this.w * this.h;
    this.z = new Float32Array(n);
    this.cover = new Float32Array(n);
    this.nx = new Float32Array(n);
    this.ny = new Float32Array(n);
    this.tone = new Float32Array(n);
    this.which = new Uint8Array(n);
    this.materials = [];
  }

  mask(shape) {
    this.pad ??= makeCanvas(this.w, this.h).getContext('2d', { willReadFrequently: true });
    const g = this.pad;
    g.resetTransform();
    g.clearRect(0, 0, this.w, this.h);
    g.setTransform(this.px, 0, 0, this.px, -this.x * this.px, -this.y * this.px);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 1;
    g.setLineDash([]);
    g.save();
    if (typeof shape === 'function') shape(g);
    else g.fill(typeof shape === 'string' ? new Path2D(shape) : shape);
    g.restore();
    const d = g.getImageData(0, 0, this.w, this.h).data;
    let [x0, y0, x1, y1] = [this.w, this.h, -1, -1];
    for (let y = 0, i = 3; y < this.h; y++)
      for (let x = 0; x < this.w; x++, i += 4)
        if (d[i]) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    if (x1 < 0) return null;
    x0 -= 3;
    y0 -= 3;
    const w = x1 + 4 - x0;
    const h = y1 + 4 - y0;
    const m = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [px, py] = [x + x0, y + y0];
        if (px >= 0 && py >= 0 && px < this.w && py < this.h) m[y * w + x] = d[(py * this.w + px) * 4 + 3] / 255;
      }
    return { m, w, h, x0, y0 };
  }

  slot(mat) {
    const at = this.materials.indexOf(mat);
    return at >= 0 ? at : this.materials.push(mat) - 1;
  }

  lay(shape, { base = 0, puff = 1, cap = Infinity, material: mat, bump, tone, seam, onto = false }) {
    const area = this.mask(shape);
    if (!area) return this;
    const { m, w, h, x0, y0 } = area;
    const slot = this.slot(mat);
    const u = inflate(m, w, h);
    const fine = new Float32Array(w * h);
    let depth;
    if (seam) depth = distanceTo(m, w, h, true);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        if (!m[i]) continue;
        if (bump) fine[i] = bump(this.x + (x + x0) / this.px, this.y + (y + y0) / this.px);
        if (seam) fine[i] -= (seam.dip ?? 0.9) * Math.exp(-(((depth[i] / this.px - seam.at) / 0.9) ** 2));
      }
    const limit = cap * this.px;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const [px, py] = [x + x0, y + y0];
        if (m[i] <= 0 || px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
        const o = py * this.w + px;
        if (onto && !this.cover[o]) continue;
        const ball = puff * Math.sqrt(u[i]);
        const squash = limit === Infinity ? 1 : Math.exp(-ball / limit);
        const rise = limit === Infinity ? ball : limit * (1 - squash);
        const z = (onto ? this.z[o] : base * this.px) + rise;
        if (m[i] < 0.5 && this.cover[o] >= 0.5) continue;
        if (!onto && this.cover[o] >= 0.5 && this.z[o] > z) continue;
        // The slope of a square root is endless at the edge, so it is worked out on the square, where it stays calm.
        const k = puff * puff * squash * 0.5;
        const wide = Math.max(ball, 0.35);
        let gx = (k * (u[i - 1] - u[i + 1]) * 0.5) / wide;
        let gy = (k * (u[i - w] - u[i + w]) * 0.5) / wide;
        gx += (fine[i - 1] - fine[i + 1]) * 0.5 * this.px;
        gy += (fine[i - w] - fine[i + w]) * 0.5 * this.px;
        if (onto) {
          const nz = Math.sqrt(Math.max(0.03, 1 - this.nx[o] ** 2 - this.ny[o] ** 2));
          gx += this.nx[o] / nz;
          gy += this.ny[o] / nz;
        }
        const l = Math.sqrt(gx * gx + gy * gy + 1);
        this.put(o, onto ? this.cover[o] : m[i], z, gx / l, gy / l, slot);
        if (tone) this.tone[o] = tone(this.x + px / this.px, this.y + py / this.px);
      }
    if (seam?.thread) {
      const line = trace(depth, w, h, seam.at * this.px).map(([x, y]) => [this.x + (x + x0) / this.px, this.y + (y + y0) / this.px]);
      const stitches = (g) => {
        g.lineWidth = seam.width ?? 1;
        g.setLineDash(seam.dash ?? [3.2, 2.6]);
        g.beginPath();
        for (const p of line) g.lineTo(...p);
        g.closePath();
        g.stroke();
      };
      this.stick(stitches, { material: seam.thread, puff: 0.8 });
    }
    return this;
  }

  put(o, cover, z, nx, ny, slot) {
    this.cover[o] = Math.max(this.cover[o], cover);
    this.z[o] = z;
    this.nx[o] = nx;
    this.ny[o] = ny;
    this.which[o] = slot;
    this.tone[o] = 0;
  }

  add(shape, options) {
    return this.lay(shape, options);
  }

  stick(shape, options) {
    return this.lay(shape, { puff: 0.5, ...options, onto: true });
  }

  dye(shape, mat) {
    const area = this.mask(shape);
    if (!area) return this;
    const slot = this.slot(mat);
    for (let y = 0, i = 0; y < area.h; y++)
      for (let x = 0; x < area.w; x++, i++) {
        const [px, py] = [x + area.x0, y + area.y0];
        if (area.m[i] > 0.5 && px >= 0 && py >= 0 && px < this.w && py < this.h && this.cover[py * this.w + px]) this.which[py * this.w + px] = slot;
      }
    return this;
  }

  /** Let neighbouring bodies run into each other: dough, smoke, foam. radius in design units. */
  melt(radius = 1.5) {
    const { w, h, cover } = this;
    const weight = blurField(cover, w, h, radius * this.px);
    for (const key of ['z', 'nx', 'ny']) {
      const soft = blurField(
        this[key].map((v, i) => v * cover[i]),
        w,
        h,
        radius * this.px,
      );
      this[key] = soft.map((v, i) => (cover[i] ? v / weight[i] : 0));
    }
    return this;
  }

  /** A Sprite whose origin is the origin of the shapes. Loose pieces may be drawn anywhere; keep turns below about 0.4 rad. */
  render({ reach = 8 } = {}) {
    const { w, h, z, cover, nx, ny, which, tone, materials, px } = this;
    return new Sprite(shade({ w, h, z, cover, nx, ny, which, tone, materials, reach: reach * px, px }), this.x, this.y, px, true);
  }
}
/** Start a soft toy. See Puff. */
export const puff = (options) => new Puff(options);

// ---- cut paper ----

let tooth;
/** A tile of paper fibres, mid grey, for a soft-light wash. */
function fibreTile() {
  if (tooth) return tooth;
  const size = 256;
  tooth = makeCanvas(size, size);
  const g = tooth.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i += 4) {
      // Noise on a ring in both directions, so the tile repeats without a seam.
      const n = noise(
        Math.cos((x / size) * TAU) * 12 + Math.cos((y / size) * TAU) * 9,
        Math.sin((x / size) * TAU) * 12 + Math.sin((y / size) * TAU) * 9,
        4,
      );
      img.data.set([128 + n * 70, 128 + n * 70, 128 + n * 70, 255], i);
    }
  g.putImageData(img, 0, 0);
  return tooth;
}
/**
 * Sheets of coloured card glued on top of each other. add(shape, color, { lift }) cuts the next one: it gets a lit upper left
 * edge, a dark lower right edge and a shadow on what is under it, as wide as it is lifted. within: keep to this shape.
 */
export class Card {
  constructor({ x = 0, y = 0, w = 100, h = 100, ss = 2 } = {}) {
    Object.assign(this, { x, y, px: SCALE * ss, w: Math.ceil(w * SCALE * ss), h: Math.ceil(h * SCALE * ss) });
    this.canvas = makeCanvas(this.w, this.h);
    this.g = this.canvas.getContext('2d');
    this.empty = true;
  }

  sheet(draw) {
    const g = makeCanvas(this.w, this.h).getContext('2d');
    draw(g);
    return g;
  }

  stencil(shape) {
    return this.sheet((g) => {
      g.setTransform(this.px, 0, 0, this.px, -this.x * this.px, -this.y * this.px);
      g.fillStyle = g.strokeStyle = '#fff';
      g.lineCap = g.lineJoin = 'round';
      if (typeof shape === 'function') shape(g);
      else g.fill(new Path2D(shape), 'evenodd');
      g.resetTransform();
    }).canvas;
  }

  add(shape, color, { lift = 0.8, within, shadow = '#0b2a2c', dark = 0.42, edge = 0.5 } = {}) {
    let form = this.stencil(shape);
    if (within) {
      const keep = this.stencil(within);
      form = this.sheet((g) => {
        g.drawImage(form, 0, 0);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(keep, 0, 0);
      }).canvas;
    }
    const solidOf = (fill) =>
      this.sheet((g) => {
        g.drawImage(form, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = fill;
        g.fillRect(0, 0, this.w, this.h);
      }).canvas;
    const rim = (by, fill) =>
      this.sheet((g) => {
        g.drawImage(solidOf(fill), 0, 0);
        g.globalCompositeOperation = 'destination-out';
        g.drawImage(form, by * this.px, by * 1.2 * this.px);
      }).canvas;
    const piece = this.sheet((g) => {
      const light = g.createLinearGradient(0, 0, this.w, this.h);
      light.addColorStop(0, lighten(color, 0.16));
      light.addColorStop(0.5, color);
      light.addColorStop(1, mix(color, shadow, 0.16));
      g.drawImage(solidOf(light), 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = edge;
      g.drawImage(rim(0.42, lighten(color, 0.7)), 0, 0);
      g.globalAlpha = edge * 0.6;
      g.drawImage(rim(-0.42, mix(color, shadow, 0.75)), 0, 0);
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = 0.4;
      g.fillStyle = g.createPattern(fibreTile(), 'repeat');
      g.fillRect(0, 0, this.w, this.h);
      g.globalCompositeOperation = 'destination-in';
      g.globalAlpha = 1;
      g.drawImage(form, 0, 0);
    }).canvas;
    if (!this.empty && lift) {
      this.g.save();
      this.g.globalCompositeOperation = 'source-atop';
      this.g.filter = `blur(${lift * 0.8 * this.px}px)`;
      this.g.globalAlpha = dark;
      this.g.drawImage(solidOf(shadow), lift * 0.8 * this.px, lift * 1.1 * this.px);
      this.g.restore();
    }
    this.g.drawImage(piece, 0, 0);
    this.empty = false;
    return this;
  }

  /** The finished stack, drawn in place like a carving. */
  sprite() {
    return new Sprite(this.canvas, this.x, this.y, this.px);
  }
}
/** Start a stack of cut paper. See Card. */
export const card = (options) => new Card(options);

// ---- outlines ----

/** A star with rounded tips and valleys. */
export const starShape = ({ x = 0, y = 0, r = 20, points = 5, inner = 0.56, round = 0.22, turn = 0 } = {}) => {
  const corners = Array.from({ length: points * 2 }, (_, i) => {
    const a = turn - Math.PI / 2 + (i / (points * 2)) * TAU;
    const q = i % 2 ? r * inner : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  });
  return (g) => {
    g.beginPath();
    const last = corners.at(-1);
    g.moveTo((last[0] + corners[0][0]) / 2, (last[1] + corners[0][1]) / 2);
    corners.forEach(([cx, cy], i) => {
      const [nx, ny] = corners[(i + 1) % corners.length];
      g.arcTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2, r * round * (i % 2 ? 0.7 : 1));
    });
    g.closePath();
    g.fill();
  };
};
/** A crescent; open is how wide the bite is, 0 to 1. Lit side to the left. */
export const crescentShape =
  ({ x = 0, y = 0, r = 30, open = 0.62, turn = 0 } = {}) =>
  (g) => {
    const c = makeCanvas(g.canvas.width, g.canvas.height).getContext('2d');
    c.setTransform(g.getTransform());
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(x + Math.cos(turn) * r * open, y + Math.sin(turn) * r * open, r * 0.82, 0, TAU);
    c.fill();
    // Shave the horns to round ends.
    g.save();
    g.resetTransform();
    g.drawImage(c.canvas, 0, 0);
    g.restore();
  };
/** A cloud from overlapping discs on a flat, rounded foot. lumps: [[x, r], ...] in shares of the width. */
export const cloudShape =
  ({
    x = 0,
    y = 0,
    w = 80,
    lumps = [
      [-0.3, 0.17],
      [-0.08, 0.25],
      [0.18, 0.2],
      [0.36, 0.13],
    ],
  } = {}) =>
  (g) => {
    const foot = w * 0.13;
    g.beginPath();
    g.roundRect(x - w / 2, y - foot, w, foot * 2, foot);
    g.fill();
    for (const [at, r] of lumps) {
      g.beginPath();
      g.arc(x + at * w, y + foot - r * w, r * w, 0, TAU);
      g.fill();
    }
  };
export const disc =
  (x, y, r, ry = r, rot = 0) =>
  (g) => {
    g.beginPath();
    g.ellipse(x, y, r, ry, rot, 0, TAU);
    g.fill();
  };
/** A drop hanging by its point; r is its round end. */
export const dropShape = ({ x = 0, y = 0, r = 6 } = {}) =>
  `M${x} ${y - r * 1.5}C${x + r * 0.5} ${y - r * 0.6} ${x + r} ${y - r * 0.2} ${x + r} ${y + r * 0.35}A${r} ${r} 0 0 1 ${x - r} ${y + r * 0.35}C${x - r} ${y - r * 0.2} ${x - r * 0.5} ${y - r * 0.6} ${x} ${y - r * 1.5}Z`;
/** A thick line through points, the same width all along. */
export const limb = (points, width) => (g) => {
  g.lineWidth = width;
  g.beginPath();
  if (points.length === 2) points.forEach((p) => g.lineTo(...p));
  else {
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const end = i === points.length - 2 ? points[i + 1] : [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2];
      g.quadraticCurveTo(...points[i], ...end);
    }
  }
  g.stroke();
};

/** A band through points that goes from width w0 to w1: trunks, tails, branches. */
export const taper = (points, w0, w1, steps = 40) => {
  const at = spline(points);
  const sides = [[], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = at(t);
    const [ax, ay] = at(t - 0.02);
    const [bx, by] = at(t + 0.02);
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const half = lerp(w0, w1, t) / 2;
    sides[0].push([x - ((by - ay) / l) * half, y + ((bx - ax) / l) * half]);
    sides[1].unshift([x + ((by - ay) / l) * half, y - ((bx - ax) / l) * half]);
  }
  const end = at(1);
  return (g) => {
    g.beginPath();
    for (const p of sides.flat()) g.lineTo(...p);
    g.fill();
    g.beginPath();
    g.arc(end[0], end[1], w1 / 2, 0, TAU);
    g.fill();
  };
};

/** A cotton thread with a light side and a soft shadow. */
export function thread(ctx, points, { color = '#f6efe2', width = 0.9, shadow = 'rgba(40,60,90,.25)', offset = [5, 6] } = {}) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [stroke, dx, dy, lw] of [
    [shadow, ...offset, width * 1.5],
    [mix(color, '#56607a', 0.45), 0.25, 0.1, width],
    [color, -0.1, 0, width * 0.6],
  ]) {
    if (!lw || !stroke) continue;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x + dx, y + dy));
    ctx.stroke();
  }
  ctx.restore();
}

// ---- wooden blocks, standing in a space seen by a camera ----

/** Eye height up, looking straight ahead from the middle of the page; the horizon is at y. Ground is Y = 0, up is negative, Z goes away. */
export const eye =
  ({ x = W / 2, y = 350, height = 70, f = 400 } = {}) =>
  ([X, Y, Z]) => [x + (X * f) / Z, y + ((Y + height) * f) / Z, -f * Math.log(Z / f)];

// More steps near the edges, where the rounding is.
const spread = (t, half, r) => {
  if (t < 0.3) return -half + (t / 0.3) * r;
  if (t > 0.7) return half - ((1 - t) / 0.3) * r;
  return lerp(-half + r, half - r, (t - 0.3) / 0.4);
};
/** The six faces of a box with rounded edges, standing on the origin. */
function boxFaces(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const faces = [
    [0, 1, 2, -1],
    [0, 1, 2, 1],
    [2, 1, 0, -1],
    [2, 1, 0, 1],
    [0, 2, 1, -1],
    [0, 2, 1, 1],
  ];
  return faces.map(([a, b, c, side]) => (u, v) => {
    const q = [0, 0, 0];
    q[a] = spread(u, half[a], r);
    q[b] = spread(v, half[b], r);
    q[c] = half[c] * side;
    const core = q.map((value, i) => clamp(value, r - half[i], half[i] - r));
    const n = q.map((value, i) => value - core[i]);
    const l = Math.hypot(...n) || 1;
    const p = core.map((value, i) => value + (n[i] / l) * r);
    return [p[0], p[1] - h / 2, p[2]];
  });
}
/** A polygon with round corners as a dense closed outline. */
export function rounded(corners, radius = 3, each = 7) {
  const n = corners.length;
  return corners.flatMap((c, i) => {
    const [p, q] = [corners[(i + n - 1) % n], corners[(i + 1) % n]];
    const toward = (e) => {
      const l = Math.hypot(e[0] - c[0], e[1] - c[1]);
      const t = Math.min(0.48, radius / l);
      return [lerp(c[0], e[0], t), lerp(c[1], e[1], t)];
    };
    const [a, b] = [toward(p), toward(q)];
    return Array.from({ length: each }, (_, k) => {
      const t = k / (each - 1);
      return [0, 1].map((j) => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * c[j] + t * t * b[j]);
    });
  });
}
/** A door or window outline: straight sides, round top, standing on the origin. */
export const archOutline = (w, h, n = 18) => [
  [w / 2, 0],
  ...Array.from({ length: n + 1 }, (_, i) => [(w / 2) * Math.cos((i / n) * Math.PI), -h + w / 2 - (w / 2) * Math.sin((i / n) * Math.PI)]),
  [-w / 2, 0],
];
/** Front and side of an outline cut from a thick board, its front face at z = -depth / 2. */
function boardFaces(outline, depth, r) {
  const n = outline.length;
  const mid = [0, 1].map((j) => outline.reduce((sum, p) => sum + p[j], 0) / n);
  const point = (u) => {
    const f = (u % 1) * n;
    const i = Math.floor(f);
    const [a, b] = [outline[i % n], outline[(i + 1) % n]];
    return [lerp(a[0], b[0], f - i), lerp(a[1], b[1], f - i)];
  };
  const inset = (u, by) => {
    const p = point(u);
    const l = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
    return [p[0] + ((mid[0] - p[0]) / l) * by, p[1] + ((mid[1] - p[1]) / l) * by];
  };
  const front = (u, v) => {
    if (v < 0.5) {
      const q = inset(u, r);
      return [lerp(mid[0], q[0], v * 2), lerp(mid[1], q[1], v * 2), -depth / 2];
    }
    const a = (v - 0.5) * Math.PI;
    const q = inset(u, r * (1 - Math.sin(a)));
    return [...q, -depth / 2 + r * (1 - Math.cos(a))];
  };
  return [front, (u, v) => [...point(u), lerp(-depth / 2 + r, depth / 2, v)]];
}

/**
 * Put toys in a model seen by a camera from eye(). Every piece takes x, y, z (the middle of its foot), turn and a material.
 *   box    { w, h, d, r }       board  { outline, depth, r }: roofs, arches, windows      turned { profile }: a lathe shape
 */
export function toybox(target, camera) {
  const put = (surfaces, { x = 0, y = 0, z = 400, turn = 0, tip = 0, material: mat, paint, extra, grid = [18, 18] }) => {
    const move = chain(pose({ ry: turn, rz: tip, x, y, z }), camera);
    for (const surface of surfaces) target.add(surface, { grid, material: mat, move, paint, extra });
  };
  return {
    box: ({ w, h, d, r = 3, ...rest }) => put(boxFaces(w, h, d, r), rest),
    board: ({ outline, depth = 20, r = 2, ...rest }) => put(boardFaces(outline, depth, r), { grid: [outline.length, 12], ...rest }),
    turned: ({ profile, ...rest }) => put([lathe(profile)], { grid: [40, 40], ...rest }),
    sheet: (surface, options) => put([surface], options),
  };
}

/** A mirror ball on its cord, hanging from the origin. Every tile is a small flat mirror, a little out of line with its neighbours. */
export function discoBall({ r = 40, cord = 60, rows = 20, silver: metal, tints = [], seed = 3 } = {}) {
  const r0 = rng(seed);
  const m = model();
  m.add(
    lathe([
      [0.7, 0],
      [0.7, cord - 7],
      [r * 0.12, cord - 6],
      [r * 0.13, cord + 1],
      [0, cord + 2],
    ]),
    { grid: [16, 30], material: metal },
  );
  const at = (a, b, q = r) => [q * Math.sin(b) * Math.cos(a), cord + r - q * Math.cos(b), q * Math.sin(b) * Math.sin(a)];
  m.add((u, v) => at(u * TAU, v * Math.PI, r * 0.965), { grid: [40, 30], material: solid('#2b2036') });
  for (let j = 0; j < rows; j++) {
    const [b0, b1] = [((j + 0.06) / rows) * Math.PI, ((j + 0.94) / rows) * Math.PI];
    const n = Math.max(5, Math.round(Math.sin(((j + 0.5) / rows) * Math.PI) * rows * 2));
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [((i + 0.06) / n) * TAU, ((i + 0.94) / n) * TAU];
      const corners = [at(a0, b0), at(a1, b0), at(a0, b1), at(a1, b1)];
      if (corners.every(([, , z]) => z < -r * 0.1)) continue;
      const [du, dv, tone] = [r0.range(-0.05, 0.05) * r * 0.3, r0.range(-0.05, 0.05) * r * 0.3, r0.range(-0.35, 0.5)];
      const mat = tints.length && r0.chance(0.34) ? r0.pick(tints) : metal;
      m.add(
        (u, v) => {
          const p = [0, 1, 2].map((k) => lerp(lerp(corners[0][k], corners[1][k], u), lerp(corners[2][k], corners[3][k], u), v));
          p[2] += (u - 0.5) * du + (v - 0.5) * dv;
          return p;
        },
        {
          grid: [1, 1],
          material: mat,
          paint: (u, v, out) => {
            out.tone = tone + 0.25 * (0.5 - v);
          },
        },
      );
    }
  }
  return m.render({ reach: r * 0.06 });
}
