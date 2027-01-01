// Light and air laid over a picture: glows, bloom, rays, haze, vignette, sparkles.

import { H, TAU, W, clamp, lerp, makeCanvas, mix, rgba, rng } from './core.js';
import { castLight, isCasting } from './sprite.js';

/** A soft ball of light. */
export function glow(ctx, x, y, r, color = '#ffcf7a', alpha = 0.6, { blend = 'screen', flat = 1 } = {}) {
  const strength = ctx.globalAlpha * alpha;
  const paint = (g, mode) => {
    g.save();
    g.globalCompositeOperation = mode;
    g.globalAlpha = strength;
    g.translate(x, y);
    g.scale(1, flat);
    const ball = g.createRadialGradient(0, 0, 0, 0, 0, r);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      ball.addColorStop(t, rgba(color, (1 - t) ** 2.6));
    }
    g.fillStyle = ball;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  };
  if (isCasting()) castLight(ctx, (g) => paint(g, blend));
  paint(ctx, isCasting() ? 'source-atop' : blend);
}
/** Let the brightest parts of everything drawn so far bleed light. Call last in a layer. */
export function bloom(ctx, { threshold = 0.72, radius = 8, amount = 0.5 } = {}) {
  const src = ctx.canvas;
  const c = makeCanvas(src.width / 2, src.height / 2);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    const k = clamp((l - threshold) / (1 - threshold));
    d[i + 3] *= k * k;
  }
  g.putImageData(img, 0, 0);
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = amount;
  ctx.filter = `blur(${radius * 2}px)`;
  ctx.drawImage(c, 0, 0, src.width, src.height);
  ctx.restore();
}
/** Shafts of light from a point, fading with distance. angle points where they travel. */
export function godRays(
  ctx,
  { x = 40, y = -20, angle = 1.1, spread = 0.8, count = 9, length = 620, color = '#fff1cf', alpha = 0.3, seed = 2, blur = 5 } = {},
) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.filter = `blur(${blur * ctx.getTransform().a}px)`;
  ctx.translate(x, y);
  for (let i = 0; i < count; i++) {
    const a = angle + ((i + rand.range(-0.3, 0.3)) / (count - 1) - 0.5) * spread;
    const w = rand.range(0.012, 0.055);
    const l = length * rand.range(0.7, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, l);
    const k = alpha * rand.range(0.4, 1);
    g.addColorStop(0, rgba(color, k));
    g.addColorStop(0.55, rgba(color, k * 0.45));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(l * Math.cos(a - w), l * Math.sin(a - w));
    ctx.lineTo(l * Math.cos(a + w), l * Math.sin(a + w));
    ctx.fill();
  }
  ctx.restore();
}
/** Darken (or tint) the edges. clear is the share of the picture left untouched in the middle. */
export function vignette(ctx, { color = '#1a0a10', alpha = 0.45, clear = 0.45, x = W / 2, y = H * 0.44 } = {}) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, H * 0.72);
  g.addColorStop(clear, rgba(color, 0));
  g.addColorStop((clear + 1) / 2, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, alpha));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
/** The soft dark pool under something standing on the ground. */
export function contactShadow(ctx, x, y, w, h = w * 0.22, { alpha = 0.5, color = '#1a0c08' } = {}) {
  ctx.save();
  ctx.filter = `blur(${h * 0.35 * ctx.getTransform().a}px)`;
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.05, y, w / 2, h / 2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
/** Air between planes: a band of haze over what is already drawn. */
export function haze(ctx, { y = 200, h = 200, color = '#ffe9cf', alpha = 0.6, peak = 0.6 } = {}) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(peak, rgba(color, alpha));
  g.addColorStop(1, rgba(color, alpha * 0.2));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, h);
  ctx.restore();
}
/** Out-of-focus lights. */
export function bokeh(
  ctx,
  { count = 40, box = [0, 0, W, H], r = [2, 9], colors = ['#ffcf7a', '#ff9d52', '#fff0c4'], alpha = [0.12, 0.45], seed = 3 } = {},
) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const x = rand.range(box[0], box[0] + box[2]);
    const y = rand.range(box[1], box[1] + box[3]);
    const q = rand.range(...r);
    const c = rand.pick(colors);
    const g = ctx.createRadialGradient(x, y, 0, x, y, q);
    g.addColorStop(0, rgba(c, 0.75));
    g.addColorStop(0.72, rgba(c, 0.85));
    g.addColorStop(0.88, rgba(c, 1));
    g.addColorStop(1, rgba(c, 0));
    ctx.globalAlpha = rand.range(...alpha);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, q, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
/** Fireflies or sparks: tiny hot points with a halo. avoid = [x, y, rx, ry] keeps the names clear. */
export function sparks(ctx, { count = 30, box = [0, 0, W, H], color = '#ffe08a', size = [0.5, 1.3], halo = 7, seed = 4, avoid } = {}) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand.range(box[0], box[0] + box[2]);
    const y = rand.range(box[1], box[1] + box[3]);
    if (avoid && ((x - avoid[0]) / avoid[2]) ** 2 + ((y - avoid[1]) / avoid[3]) ** 2 < 1) continue;
    const s = rand.range(...size);
    const a = rand.range(0.35, 1);
    glow(ctx, x, y, s * halo, color, 0.55 * a);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = mix(color, '#ffffff', 0.6);
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
/** A four-point glint for jewels and polished edges. */
export function glint(ctx, x, y, r = 8, { color = '#fff6da', alpha = 0.9, rot = 0 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < 2; i++) {
    const g = ctx.createLinearGradient(-r, 0, r, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, rgba(color, 1));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.045 + 0.18, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
  glow(ctx, x, y, r * 0.5, color, 0.6 * alpha);
}
/** Flecks of gold leaf, thickest where density(x, y) is 1. */
export function goldFlecks(
  ctx,
  { count = 120, density = () => 1, colors = ['#8a5a1c', '#c9973a', '#f3d586', '#fff3c8'], size = [0.5, 2.2], seed = 5, box = [0, 0, W, H] } = {},
) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand.range(box[0], box[0] + box[2]);
    const y = rand.range(box[1], box[1] + box[3]);
    if (rand() > density(x, y)) continue;
    const s = rand.range(...size) * rand();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    ctx.fillStyle = rand.pick(colors);
    ctx.beginPath();
    const n = rand.int(4, 6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const q = 0.4 + s * rand.range(0.5, 1);
      ctx[k ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a) * 0.7);
    }
    ctx.fill();
    ctx.restore();
  }
}
/** Pull everything drawn so far towards one light: shadows take one colour, lights another. */
export function grade(ctx, { shadows = '#2a1038', lights = '#ffe2b0', amount = 0.16 } = {}) {
  ctx.save();
  ctx.resetTransform();
  const { width, height } = ctx.canvas;
  const keep = makeCanvas(width, height);
  keep.getContext('2d').drawImage(ctx.canvas, 0, 0);
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = 'lighten';
  ctx.fillStyle = shadows;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = lights;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(keep, 0, 0);
  ctx.restore();
}
/** Fade what is drawn so far to nothing: from full at y0 to clear at y1. */
export function fadeOut(ctx, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `rgba(0,0,0,${lerp(1, 0, i / 6)})`);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
/**
 * Turn day pieces into night pieces: everything drawn so far sinks into one dark colour, except around the lamps.
 * lamps: [{ x, y, r, color, power }]. Only touches what is already painted in this layer.
 */
export function nightfall(ctx, { color = '#22306b', alpha = 0.72, lamps = [] } = {}) {
  const k = ctx.getTransform().a;
  const veil = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  const g = veil.getContext('2d');
  g.scale(k, k);
  g.fillStyle = rgba(mix('#ffffff', color, alpha));
  g.fillRect(0, 0, W, H);
  for (const { x, y, r, color: c = '#ffdca0', power = 1 } of lamps) {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, rgba(c, power * (1 - i / 8) ** 1.7));
    g.fillStyle = q;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Multiplied by hand: the canvas blend mode would leave pale fringes on soft edges.
  const size = [0, 0, ctx.canvas.width, ctx.canvas.height];
  const picture = ctx.getImageData(...size);
  const p = picture.data;
  const v = g.getImageData(...size).data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) for (let j = 0; j < 3; j++) p[i + j] = (p[i + j] * v[i + j]) / 255;
  ctx.putImageData(picture, 0, 0);
}
/** Sunlight falling through leaves: soft blurred shadows drifting over a wall. leaves: sprites to throw the shadow. */
export function dapple(
  ctx,
  leaves,
  { x = 40, y = 40, w = 330, h = 380, count = 26, scale = 2.6, color = '#7a4a52', alpha = 0.16, blur = 4, angle = 2.3, seed = 12 } = {},
) {
  const rand = rng(seed);
  const c = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  const g = c.getContext('2d');
  const k = ctx.getTransform().a;
  g.scale(k, k);
  for (let i = 0; i < count; i++) {
    const leaf = rand.pick(leaves);
    g.save();
    g.translate(x + rand() * w, y + rand() * h);
    g.rotate(angle + rand.range(-0.7, 0.7));
    const s = scale * rand.range(0.6, 1.2);
    g.drawImage(leaf.silhouette(color), leaf.x * s, leaf.y * s, leaf.w * s, leaf.h * s);
    g.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.filter = `blur(${blur * k}px)`;
  ctx.drawImage(c, 0, 0, W, H);
  ctx.restore();
}
