// Far planes: skies, moons, hills, trees, palms, city and palace skylines, water. Distance is made with air: the further
// back, the nearer a thing's colour comes to the sky behind it.

import { H, TAU, W, clamp, fbm, lerp, makeCanvas, mix, noise, pixels, ramp, rgba, rng, smooth } from './core.js';
import { glow } from './fx.js';

/** A sky with soft clouds. stops run from top to bottom; sun = { x, y, r, color, power } warms the air around it. */
export function sky({
  w = W,
  h = H,
  stops = ['#31406f', '#8b7fae', '#f0b49a', '#ffdcae'],
  clouds = 0.35,
  cloudLight = '#fff0dc',
  cloudShade = mix(stops[0], '#7c6a92', 0.3),
  sun,
  seed = 2,
  horizon = h,
} = {}) {
  const table = ramp(stops);
  const light = ramp([cloudShade, cloudLight]);
  const glowColor = sun ? ramp(['#000000', sun.color ?? '#ffd9a0']) : null;
  return pixels(w, h, (x, y) => {
    const k = Math.round(clamp(y / horizon) * 255) * 3;
    let c = [table[k], table[k + 1], table[k + 2]];
    if (clouds) {
      const s = 1 + y / h;
      const a = fbm(x * 0.009 * s + 3, y * 0.024 * s, { octaves: 5, seed });
      const b = fbm((x - 5) * 0.009 * s + 3, (y - 6) * 0.024 * s, { octaves: 4, seed });
      const d = smooth(0.02, 0.55, a + 0.12) * clouds * smooth(1.02, 0.7, y / horizon);
      const q = Math.round(clamp(0.55 + (b - a) * -2.4 + 0.1) * 255) * 3;
      c = c.map((v, i) => lerp(v, light[q + i], d));
    }
    if (sun) {
      const d = Math.hypot(x - sun.x, (y - sun.y) * 1.15) / (sun.r ?? 200);
      const p = (sun.power ?? 0.7) * Math.exp(-d * d * 2.2);
      c = c.map((v, i) => 255 - ((255 - v) * (255 - glowColor[255 * 3 + i] * p)) / 255);
    }
    return c;
  });
}
/** Stars, denser towards the top. */
export function stars(ctx, { count = 130, box = [0, 0, W, 300], color = '#fff6e0', seed = 7, size = [0.25, 0.9] } = {}) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand.range(box[0], box[0] + box[2]);
    const y = box[1] + box[3] * rand() ** 1.5;
    const s = lerp(size[0], size[1], rand() ** 3);
    ctx.save();
    ctx.globalAlpha = rand.range(0.3, 1) * (1 - 0.6 * ((y - box[1]) / box[3]));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (s > size[1] * 0.75) glow(ctx, x, y, s * 7, color, 0.35);
  }
}
/** A moon with seas and a halo. phase: 1 full, 0.3 a crescent lit from the left, negative lit from the right. */
export function moon(ctx, { x = 290, y = 90, r = 34, phase = 1, color = '#fff3d4', shade = '#cdbb9a', halo = 1, seed = 3 } = {}) {
  if (halo) {
    glow(ctx, x, y, r * 5.2, color, 0.3 * halo);
    glow(ctx, x, y, r * 2.1, color, 0.42 * halo);
  }
  const a = rampOf(shade, color);
  const cut = (1 - Math.abs(phase)) * 2;
  const dir = Math.sign(phase) || 1;
  const disc = pixels(
    r * 2 + 2,
    r * 2 + 2,
    (px, py) => {
      const dx = (px - r - 1) / r;
      const dy = (py - r - 1) / r;
      const d = Math.hypot(dx, dy);
      const t = clamp(0.78 + 0.5 * fbm(px * (2.6 / r) + 5, py * (2.6 / r), { octaves: 5, seed }) - 0.22 * d * d - 0.12 * dx * dir);
      const edge = smooth(1, 1 - 1.4 / r, d);
      const bite = cut > 0 ? smooth(1 - 2 / r, 1 + 2 / r, Math.hypot(dx - dir * cut * 0.5, dy) + cut * 0.06) : 1;
      const k = Math.round(t * 255) * 3;
      return [a[k], a[k + 1], a[k + 2], edge * bite];
    },
    4,
  );
  ctx.drawImage(disc.canvas, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
}
const rampOf = (a, b) =>
  ramp([
    [0, a],
    [1, b],
  ]);

/**
 * A range of hills whose highest points reach about y - height, melting into air at its foot.
 * peaks: true for mountains (snow: colour of the high slopes), false for soft ridges.
 */
export function hills(
  ctx,
  { y = 320, height = 50, rough = 1, color = '#5a6d86', air = '#e9cdb8', mist = 0.6, seed = 1, depth = 120, peaks = false, snow } = {},
) {
  const line = (x) => {
    const a = fbm(x * 0.006 * rough + seed * 3.3, seed, { octaves: peaks ? 6 : 3, seed });
    return height * (1.02 - (peaks ? 1.12 - 1.5 * Math.abs(a) : 0.62 + a * 0.75) * 0.96);
  };
  const raw = Float32Array.from({ length: W * 2 + 1 }, (_, i) => line(i / 2));
  const top0 = Math.min(...raw);
  const tops = raw.map((v) => (height * (v - top0)) / (height - Math.min(0, top0)) + 1);
  const face = ramp([mix(color, '#12142c', 0.42), color, mix(color, snow ?? '#fff0da', 0.5), snow ?? mix(color, '#fff0da', 0.66)]);
  const far = ramp([air, air]);
  const s = pixels(W, height + depth, (x, py) => {
    const top = tops[Math.min(W * 2, Math.round(x * 2))];
    const d = py - top;
    if (d < -0.5) return [0, 0, 0, 0];
    const k = 0.05 * rough;
    const q = (a, b) => fbm(a * k * 0.55 + seed, b * k * 0.34, { octaves: 5, seed: seed + 2 });
    const rib = peaks ? Math.abs(q(x - 2.2, py - 1.5)) - Math.abs(q(x, py)) : (q(x - 3, py) - q(x, py)) * 0.5;
    const slope = tops[Math.min(W * 2, Math.round(x * 2) + 8)] - tops[Math.max(0, Math.round(x * 2) - 8)];
    const light = clamp(
      0.4 - slope * 0.028 * Math.exp(-d / (height * 0.6)) + rib * (peaks ? 2.7 : 1.3) + (snow ? 0.34 * Math.exp(-d / (height * 0.3)) : 0),
    );
    const t = Math.round(light * 255) * 3;
    const m = clamp(mist * smooth(0, height * 0.9 + depth * 0.5, d) * 1.25);
    return [0, 1, 2].map((i) => lerp(face[t + i], far[i], m)).concat(clamp(d + 0.5));
  });
  ctx.drawImage(s.canvas, 0, y - height, W, height + depth);
}
/** A belt of trees. kind: 'round' gardens, 'fir' slopes, 'cypress' Mughal gardens */
export function treeline(
  ctx,
  { y = 360, height = 26, kind = 'round', color = '#2f4a44', light = '#7f9a70', seed = 2, x0 = -10, x1 = W + 10, density = 1 } = {},
) {
  const rand = rng(seed);
  ctx.save();
  for (let x = x0; x < x1; x += (kind === 'round' ? 6 : 7) / density) {
    const h = height * rand.range(0.55, 1.1);
    const cx = x + rand.range(-3, 3);
    if (kind === 'round') {
      for (let i = 0; i < 11; i++) {
        const a = rand() * TAU;
        const r = h * rand.range(0.14, 0.26);
        const px = cx + Math.cos(a) * h * 0.3;
        const py = y - h * 0.6 + Math.sin(a) * h * 0.32;
        const g = ctx.createRadialGradient(px - r * 0.4, py - r * 0.5, 0, px, py, r * 1.1);
        g.addColorStop(0, mix(color, light, rand.range(0.2, 0.75) * (py < y - h * 0.5 ? 1 : 0.4)));
        g.addColorStop(1, rgba(color, 0.92));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx, y - h * 0.2, h * 0.5, h * 0.34, 0, 0, TAU);
      ctx.fill();
    } else if (kind === 'cypress') {
      const w = h * 0.13;
      const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
      g.addColorStop(0, mix(color, light, 0.7));
      g.addColorStop(0.45, color);
      g.addColorStop(1, mix(color, '#0a1418', 0.5));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, y - h * 1.5);
      ctx.bezierCurveTo(cx + w * 1.5, y - h * 0.8, cx + w * 1.3, y, cx, y);
      ctx.bezierCurveTo(cx - w * 1.3, y, cx - w * 1.5, y - h * 0.8, cx, y - h * 1.5);
      ctx.fill();
    } else {
      const tiers = 6;
      for (let i = 0; i < tiers; i++) {
        const t = i / tiers;
        const w = h * 0.34 * (0.24 + t);
        const ty = y - h * (1 - t);
        ctx.fillStyle = mix(color, light, 0.34 * (1 - t) * rand());
        ctx.beginPath();
        ctx.moveTo(cx, ty - h * 0.14);
        ctx.quadraticCurveTo(cx + w * 0.3, ty + h * 0.12, cx + w, ty + h * 0.2);
        ctx.quadraticCurveTo(cx, ty + h * 0.12, cx - w, ty + h * 0.2);
        ctx.quadraticCurveTo(cx - w * 0.3, ty + h * 0.12, cx, ty - h * 0.14);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
/** A coconut palm standing at (x, y). lean in units of its height. */
export function palm(
  ctx,
  {
    x = 60,
    y = 420,
    h = 180,
    lean = 0.18,
    fronds = 17,
    color = '#274a3c',
    light = '#9fb56a',
    trunk = '#6a4a38',
    seed = 3,
    crown = 0.42,
    alpha = 1,
  } = {},
) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalAlpha *= alpha;
  const top = [x + lean * h, y - h];
  const at = (t) => [x + lean * h * t ** 1.7, y - h * t];
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    const [px, py] = at(t);
    const w = lerp(h * 0.03, h * 0.014, t ** 0.6) + (t < 0.05 ? h * 0.01 : 0);
    const g = ctx.createLinearGradient(px - w, 0, px + w, 0);
    g.addColorStop(0, mix(trunk, '#ffe3b8', 0.45));
    g.addColorStop(0.5, trunk);
    g.addColorStop(1, mix(trunk, '#140c14', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(px - w, py - h / 64, w * 2, h / 62);
    ctx.fillStyle = rgba('#1a0f10', 0.22);
    ctx.fillRect(px - w, py, w * 2, h * 0.0022);
  }
  const order = Array.from({ length: fronds }, (_, i) => -Math.PI / 2 + ((i / (fronds - 1)) * 2 - 1) * 2.15 + rand.range(-0.12, 0.12)).sort(
    (a, b) => Math.sin(b) - Math.sin(a),
  );
  for (const a of order) {
    const L = h * crown * rand.range(0.8, 1.1);
    const drop = L * rand.range(0.3, 0.62);
    const tip = mix(color, light, clamp(0.45 - Math.sin(a) * 0.35 - Math.cos(a) * 0.22));
    const p = (t) => [top[0] + Math.cos(a) * L * t, top[1] + Math.sin(a) * L * t * 0.72 + drop * t * t];
    ctx.strokeStyle = mix(color, light, 0.5);
    ctx.lineWidth = h * 0.006;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) ctx[i ? 'lineTo' : 'moveTo'](...p(i / 16));
    ctx.stroke();
    for (let i = 3; i < 34; i++) {
      const t = i / 34;
      const [px, py] = p(t);
      const [qx, qy] = p(t + 0.02);
      const d = Math.atan2(qy - py, qx - px);
      const l = L * 0.27 * Math.sin(Math.PI * (0.1 + t * 0.86)) * rand.range(0.85, 1.1);
      for (const s of [1, -1]) {
        const b = d + s * (0.95 - t * 0.45);
        ctx.strokeStyle = mix(s * Math.cos(d) < 0 ? tip : color, color, rand() * 0.4);
        ctx.lineWidth = h * 0.0062 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          px + Math.cos(b) * l * 0.6,
          py + Math.sin(b) * l * 0.6,
          px + Math.cos(b) * l * 0.9,
          py + Math.sin(b) * l * 0.9 + l * 0.28,
        );
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const px = top[0] + rand.range(-0.02, 0.02) * h;
    const py = top[1] + h * rand.range(0.015, 0.035);
    const r = h * 0.015;
    const g = ctx.createRadialGradient(px - r * 0.4, py - r * 0.4, 0, px, py, r);
    g.addColorStop(0, '#c9a25c');
    g.addColorStop(1, '#4b3320');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---- buildings: simple solids lit from the left, drawn in two tones and air ----

class Mason {
  constructor(ctx, { color, light, dark, glowing, seed }) {
    Object.assign(this, { ctx, color, light, dark, glowing, rand: rng(seed) });
  }
  tone(x, w) {
    const g = this.ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, this.light);
    g.addColorStop(0.38, this.color);
    g.addColorStop(1, this.dark);
    return g;
  }
  block(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = this.tone(x, w);
    ctx.fillRect(x, y, w, h);
  }
  ledge(x, y, w, h = 1.6) {
    const { ctx } = this;
    ctx.fillStyle = this.light;
    ctx.fillRect(x - 1, y, w + 2, h);
    ctx.fillStyle = rgba(this.dark, 0.6);
    ctx.fillRect(x, y + h, w, h * 0.9);
  }
  onion(x, y, r, swell = 1) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x - r * 0.45, y - r * 0.9, r * 0.1, x, y - r * 0.5, r * 1.35);
    g.addColorStop(0, mix(this.light, '#fffaf0', 0.45));
    g.addColorStop(0.45, this.color);
    g.addColorStop(1, this.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y);
    ctx.bezierCurveTo(x - r * (1.05 + 0.25 * swell), y - r * 0.75, x - r * 0.5, y - r * 1.12, x, y - r * 1.62);
    ctx.bezierCurveTo(x + r * 0.5, y - r * 1.12, x + r * (1.05 + 0.25 * swell), y - r * 0.75, x + r * 0.9, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.light;
    ctx.lineWidth = Math.max(0.4, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.55);
    ctx.lineTo(x, y - r * 2.1);
    ctx.stroke();
    ctx.fillStyle = this.light;
    ctx.beginPath();
    ctx.arc(x, y - r * 1.78, r * 0.085, 0, TAU);
    ctx.fill();
  }
  opening(x, y, w, h, lit) {
    const { ctx } = this;
    const on = lit ?? (this.glowing && this.rand.chance(0.62));
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h * 0.42);
    ctx.quadraticCurveTo(x + w * 0.06, y + h * 0.16, x + w / 2, y);
    ctx.quadraticCurveTo(x + w * 0.94, y + h * 0.16, x + w, y + h * 0.42);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    if (on) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, mix(this.glowing, '#a33c0a', 0.35));
      g.addColorStop(1, mix(this.glowing, '#fff6d8', 0.5));
      ctx.fillStyle = g;
    } else ctx.fillStyle = mix(this.dark, '#0d0a18', 0.35);
    ctx.fill();
    if (on && w > 2) glow(ctx, x + w / 2, y + h * 0.6, h * 1.1, this.glowing, 0.35);
  }
  arcade(x, y, w, h, n) {
    const s = w / n;
    for (let i = 0; i < n; i++) this.opening(x + i * s + s * 0.2, y + h * 0.18, s * 0.6, h * 0.82);
  }
  pavilion(x, y, w, h = w * 0.9) {
    const r = w * 0.42;
    this.opening(x - w * 0.28, y - h * 0.5, w * 0.56, h * 0.5, this.glowing ? true : undefined);
    for (const s of [-0.42, -0.14, 0.14, 0.42]) this.block(x + s * w - w * 0.035, y - h * 0.52, w * 0.07, h * 0.52);
    this.ledge(x - w * 0.56, y - h * 0.56, w * 1.12, w * 0.06);
    this.onion(x, y - h * 0.56, r);
    this.ledge(x - w * 0.5, y - w * 0.05, w, w * 0.05);
  }
  parapet(x, y, w, step = 4) {
    const { ctx } = this;
    ctx.fillStyle = this.color;
    for (let i = 0; i < w / step; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * step, y);
      ctx.quadraticCurveTo(x + i * step + step * 0.1, y - step * 0.7, x + (i + 0.5) * step, y - step);
      ctx.quadraticCurveTo(x + (i + 0.9) * step, y - step * 0.7, x + (i + 1) * step, y);
      ctx.fill();
    }
  }
  tower(x, y, w, h) {
    this.block(x - w / 2, y - h, w, h);
    for (let i = 1; i < 4; i++) this.ledge(x - w / 2, y - (h * i) / 4, w, w * 0.08);
    for (let i = 0; i < 3; i++) this.opening(x - w * 0.16, y - h * (0.2 + i * 0.25), w * 0.32, w * 0.6);
    this.pavilion(x, y - h, w * 1.25);
  }
  spire(x, y, w, h) {
    const { ctx } = this;
    const edge = (t) => (w / 2) * (1 - t ** 2.1) * (1 - 0.1 * t) + w * 0.05;
    const n = 22;
    const g = this.tone(x - w / 2, w);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const e = edge(t);
      ctx.fillStyle = g;
      ctx.fillRect(x - e, y - h * (t + 1 / n), e * 2, h / n + 0.4);
      ctx.fillStyle = rgba(this.dark, 0.35);
      ctx.fillRect(x - e, y - h * t - h * 0.008, e * 2, h * 0.009);
      ctx.fillStyle = rgba(this.light, 0.5);
      ctx.fillRect(x - e, y - h * (t + 1 / n), e * 2, h * 0.006);
    }
    for (const s of [-0.5, -0.2, 0.2, 0.5]) {
      ctx.strokeStyle = rgba(s < 0 ? this.light : this.dark, 0.4);
      ctx.lineWidth = w * 0.03;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) ctx[i ? 'lineTo' : 'moveTo'](x + edge(i / 20) * s * 1.3, y - (h * i) / 20);
      ctx.stroke();
    }
    const r = w * 0.13;
    ctx.fillStyle = this.tone(x - r, r * 2);
    ctx.beginPath();
    ctx.ellipse(x, y - h - r * 0.4, r * 1.25, r * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - h - r * 1.5, r * 0.6, 0, TAU);
    ctx.fill();
    ctx.fillRect(x - r * 0.1, y - h - r * 3.2, r * 0.2, r * 2);
  }
}
/**
 * A skyline standing on y. kind: 'palace' galleries, towers and pavilions | 'temple' curved spires | 'domes' a garden palace of domes
 *   | 'town' roofs at many heights.   color is already mixed with air by you: far things pale, near things deep. windows: glow colour or null.
 */
export function skyline(
  ctx,
  {
    kind = 'palace',
    x = 0,
    y = 360,
    w = W,
    h = 90,
    color = '#8d7a96',
    light = mix(color, '#ffe8cf', 0.5),
    dark = mix(color, '#1c1430', 0.45),
    windows = '#ffc46b',
    seed = 4,
    alpha = 1,
  } = {},
) {
  const buffer = makeCanvas((w + 40) * 3, h * 1.9 * 3);
  const g = buffer.getContext('2d');
  g.scale(3, 3);
  g.translate(20 - x, h * 1.8 - y);
  const m = new Mason(g, { color, light, dark, glowing: windows, seed });
  const rand = rng(seed);
  const cx = x + w / 2;
  if (kind === 'palace') {
    for (const [a, b, c] of [
      [0.5, 0.46, 0.72],
      [0.5, 1, 0.42],
    ]) {
      const bw = w * b;
      const bh = h * c;
      const bx = x + w * a - bw / 2;
      m.block(bx, y - bh, bw, bh);
      m.ledge(bx, y - bh, bw);
      m.parapet(bx, y - bh, bw, h * 0.05);
      const floors = Math.max(1, Math.round(c * 3.4));
      for (let i = 0; i < floors; i++) {
        const fh = (bh * 0.9) / floors;
        m.arcade(bx + 2, y - bh + 3 + i * fh, bw - 4, fh * 0.84, Math.max(3, Math.round(bw / (h * 0.15))));
        m.ledge(bx, y - bh + 3 + (i + 1) * fh - 1, bw, 0.9);
      }
    }
    for (const s of [0.02, 0.98]) m.tower(x + w * s, y, h * 0.2, h * 0.66);
    for (const s of [0.28, 0.72]) m.tower(x + w * s, y, h * 0.17, h * 0.8);
    for (const s of [0.38, 0.62]) m.pavilion(x + w * s, y - h * 0.72, h * 0.17);
    m.pavilion(cx, y - h * 0.72, h * 0.34);
    for (const s of [0.1, 0.19, 0.81, 0.9]) m.pavilion(x + w * s, y - h * 0.42, h * 0.15);
  } else if (kind === 'temple') {
    const put = (px, pw, ph) => {
      m.block(px - pw * 0.62, y - ph * 0.24, pw * 1.24, ph * 0.24);
      m.ledge(px - pw * 0.62, y - ph * 0.24, pw * 1.24);
      m.arcade(px - pw * 0.56, y - ph * 0.21, pw * 1.12, ph * 0.21, 3);
      m.spire(px, y - ph * 0.24, pw, ph * 0.66);
    };
    put(cx - w * 0.3, h * 0.34, h * 0.62);
    put(cx + w * 0.3, h * 0.34, h * 0.62);
    put(cx - w * 0.17, h * 0.4, h * 0.76);
    put(cx + w * 0.17, h * 0.4, h * 0.76);
    put(cx, h * 0.54, h * 1.06);
    m.block(x, y - h * 0.09, w, h * 0.09);
    m.ledge(x, y - h * 0.09, w);
  } else if (kind === 'domes') {
    m.block(x, y - h * 0.14, w, h * 0.14);
    m.ledge(x, y - h * 0.14, w);
    m.arcade(x + 2, y - h * 0.13, w - 4, h * 0.12, Math.round(w / (h * 0.13)));
    const bw = h * 0.92;
    m.block(cx - bw / 2, y - h * 0.62, bw, h * 0.5);
    m.ledge(cx - bw / 2, y - h * 0.62, bw);
    for (const s of [-1, 1]) {
      for (const f of [0.38, 0.13]) m.opening(cx + s * bw * 0.34 - h * 0.07, y - h * (f + 0.19), h * 0.14, h * 0.19);
      m.pavilion(cx + s * bw * 0.36, y - h * 0.62, h * 0.24);
      const wing = cx + s * bw * 0.84; // low garden pavilions either side, no tall towers
      m.block(wing - h * 0.17, y - h * 0.34, h * 0.34, h * 0.22);
      m.ledge(wing - h * 0.17, y - h * 0.34, h * 0.34);
      m.opening(wing - h * 0.06, y - h * 0.31, h * 0.12, h * 0.19);
      m.onion(wing, y - h * 0.34, h * 0.12);
    }
    m.opening(cx - h * 0.15, y - h * 0.54, h * 0.3, h * 0.42);
    m.block(cx - h * 0.2, y - h * 0.74, h * 0.4, h * 0.14);
    m.onion(cx, y - h * 0.72, h * 0.25, 1.1);
  } else {
    for (let px = x; px < x + w;) {
      const bw = h * rand.range(0.16, 0.42);
      const bh = h * rand.range(0.22, 0.62);
      m.block(px, y - bh, bw, bh);
      m.ledge(px, y - bh, bw, 1.1);
      for (let fy = y - bh + 4; fy < y - 6; fy += h * 0.14) m.arcade(px + 1.5, fy, bw - 3, h * 0.1, Math.max(1, Math.round(bw / (h * 0.1))));
      if (rand.chance(0.45)) m.pavilion(px + bw / 2, y - bh, Math.min(bw * 0.7, h * 0.2));
      else if (rand.chance(0.5)) m.onion(px + bw / 2, y - bh, bw * 0.3);
      else m.parapet(px, y - bh, bw, 3);
      px += bw * rand.range(0.82, 1.04);
    }
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(buffer, x - 20, y - h * 1.8, buffer.width / 3, buffer.height / 3);
  ctx.restore();
}
/** Still water below y: mirrors what is already drawn above it, broken by ripples and tinted. */
export function water(
  ctx,
  { y = 360, h = H - y, color = '#34486e', deep = '#16213f', alpha = 0.55, ripple = 1, shine = '#ffe2b0', glints = 60, seed = 5, from = 0 } = {},
) {
  const k = ctx.getTransform().a;
  const copy = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  copy.getContext('2d').drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, W, h);
  ctx.clip();
  const base = ctx.createLinearGradient(0, y, 0, y + h);
  base.addColorStop(0, color);
  base.addColorStop(1, deep);
  ctx.fillStyle = base;
  ctx.fillRect(0, y, W, h);
  for (let d = 0; d < h; d += 0.5) {
    const src = y - d * 1.02 - 0.5;
    if (src < from) break;
    const t = d / h;
    const shift =
      ripple * (Math.sin((d * 1.5) / (1 + t * 3) + noise(d * 0.3, 1, seed) * 4) * (0.3 + t * 3.2) + noise(d * 0.9, 3, seed) * (0.4 + t * 3));
    ctx.globalAlpha = (1 - alpha) * (1 - t * 0.55) + 0.1;
    ctx.drawImage(copy, 0, src * k, copy.width, k * 0.5, shift, y + d, W, 0.55);
  }
  ctx.globalAlpha = 1;
  const veil = ctx.createLinearGradient(0, y, 0, y + h);
  veil.addColorStop(0, rgba(color, 0.1));
  veil.addColorStop(1, rgba(deep, 0.62));
  ctx.fillStyle = veil;
  ctx.fillRect(0, y, W, h);
  const rand = rng(seed);
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < glints; i++) {
    const t = rand() ** 1.6;
    const gy = y + 2 + t * h;
    const w = rand.range(3, 16) * (0.4 + t * 1.6);
    const gx = rand.range(0, W);
    ctx.globalAlpha = rand.range(0.05, 0.28);
    const g = ctx.createLinearGradient(gx - w, 0, gx + w, 0);
    g.addColorStop(0, rgba(shine, 0));
    g.addColorStop(0.5, shine);
    g.addColorStop(1, rgba(shine, 0));
    ctx.fillStyle = g;
    ctx.fillRect(gx - w, gy, w * 2, 0.35 + t * 0.5);
  }
  ctx.restore();
}
/** A path of light on water under a moon, sun or lamp at x. */
export function lightPath(ctx, { x = 290, y = 360, h = 160, w = 26, color = '#fff0c8', alpha = 0.55, seed = 6 } = {}) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let d = 0; d < h; d += 1.1) {
    const t = d / h;
    const q = w * (0.35 + t * 1.1) * rand.range(0.25, 1);
    const cx = x + rand.range(-1, 1) * w * 0.3 * (0.4 + t);
    const g = ctx.createLinearGradient(cx - q, 0, cx + q, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, rgba(color, alpha * (1 - t) ** 1.2));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - q, y + d, q * 2, 0.8);
  }
  ctx.restore();
}
/** Single drifting cloud, soft below and lit above. */
export function cloud(ctx, { x = 100, y = 80, w = 120, h = 36, color = '#fff6ea', shade = '#c7b2bd', alpha = 0.9, seed = 1 } = {}) {
  const r = rampOf(shade, color);
  const s = pixels(w, h, (px, py) => {
    const u = px / w;
    const v = py / h;
    const body = 1 - ((u - 0.5) * 2) ** 2;
    const lump = fbm(((px * 4.2) / h) * 0.5, ((py * 4.2) / h) * 0.8, { octaves: 5, seed });
    const a = smooth(0.05, 0.5, body * 0.9 - Math.abs(v - 0.62) * (v > 0.62 ? 2.6 : 1.5) + lump * 0.5);
    const k = Math.round(clamp(0.95 - v * 0.75 + lump * 0.55) * 255) * 3;
    return [r[k], r[k + 1], r[k + 2], a * alpha * smooth(0, 0.16, Math.min(u, 1 - u)) * smooth(0, 0.12, Math.min(v, 1 - v))];
  });
  ctx.drawImage(s.canvas, x - w / 2, y - h / 2, w, h);
}
/** Grass and wild flowers along the bottom edge of a plane. */
export function meadow(
  ctx,
  { y = 420, height = 26, color = '#3c5a3c', light = '#a9b96a', count = 420, flowers = [], seed = 9, x0 = -4, x1 = W + 4 } = {},
) {
  const rand = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand.range(x0, x1);
    const h = height * rand.range(0.4, 1.1);
    const b = rand.range(-0.4, 0.4) * h;
    const g = ctx.createLinearGradient(0, y, 0, y - h);
    g.addColorStop(0, rgba(color, 0.9));
    g.addColorStop(1, mix(color, light, rand()));
    ctx.strokeStyle = g;
    ctx.lineWidth = rand.range(0.5, 1.3);
    ctx.beginPath();
    ctx.moveTo(x, y + 3);
    ctx.quadraticCurveTo(x + b * 0.2, y - h * 0.6, x + b, y - h);
    ctx.stroke();
    if (flowers.length && rand.chance(0.09)) {
      ctx.fillStyle = rand.pick(flowers);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU;
        ctx.beginPath();
        ctx.ellipse(x + b + Math.cos(a) * 1.4, y - h + Math.sin(a) * 1.1, 1.3, 0.9, a, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
