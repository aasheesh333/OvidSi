// Drawing helpers of the "moments" family: deco steps, glassware.

import { H, SCALE, TAU, W, makeCanvas, mix, rgba, rng, spline } from './core.js';
import { material } from './light.js';
import { castLight, isCasting } from './sprite.js';
import { glint, glow } from './fx.js';

/** Black piano lacquer with a warm gleam. */
export const lacquerBlack = (o) =>
  material(
    [
      [0, '#040305'],
      [0.35, '#0d0a0d'],
      [0.6, '#1c1718'],
      [0.82, '#4a3c30'],
      [1, '#d9bf8f'],
    ],
    { metal: 0.6, gloss: 60, shine: 0.35, occlude: 0.6, shadow: 0.5, ...o },
  );

/** Champagne gold: between 14 and 18 karat, warm in the shade. */
export const champagne = (o) =>
  material(
    [
      [0, '#24160c'],
      [0.18, '#5f4223'],
      [0.38, '#a68049'],
      [0.56, '#d4b175'],
      [0.74, '#efd7a2'],
      [0.9, '#fdf2d4'],
      [1, '#ffffff'],
    ],
    { metal: 0.92, gloss: 46, shine: 0.26, occlude: 0.72, shadow: 0.5, grain: 0.01, ...o },
  );

/** Outline of a stepped opening. steps: [[in, up], ...] from the shoulders to the crown. grow moves every edge outwards. */
export function stepped({
  x = 195,
  half = 120,
  top = 140,
  bottom = 560,
  steps = [
    [14, 12],
    [14, 12],
  ],
  grow = 0,
} = {}) {
  const left = [];
  let px = x - half - grow;
  let py = top + steps.reduce((s, [, up]) => s + up, 0) - grow;
  left.push([px, bottom], [px, py]);
  for (const [into, up] of steps) {
    px += into;
    left.push([px, py]);
    py -= up;
    left.push([px, py]);
  }
  const all = [...left, ...left.map(([a, b]) => [2 * x - a, b]).reverse()];
  return `M${all.map((p) => p.join(' ')).join('L')}Z`;
}
/** A filled polygon as a path. */
export const poly = (points) => `M${points.map((p) => p.join(' ')).join('L')}Z`;

/** Fill a polygon with a gradient running from a to b. */
export function pane(ctx, points, stops, [x0, y0], [x1, y1]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(Array.isArray(s) ? s[0] : i / (stops.length - 1), Array.isArray(s) ? s[1] : s));
  ctx.fillStyle = g;
  ctx.beginPath();
  points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
  ctx.closePath();
  ctx.fill();
}

/** A champagne coupe standing on (x, y); w is the width of its rim. Painted glass: dark edges, a pale rim, wine lit from behind. */
export function coupe(ctx, x, y, w = 22, { wine = '#f0c064', edge = '#fff3d4', stem = 0.52 } = {}) {
  const r = w / 2;
  const deep = r * 0.72;
  const tall = w * stem;
  const top = y - tall - deep;
  const flat = 0.2;
  ctx.save();
  ctx.translate(x, top);
  const bowl = () => {
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.bezierCurveTo(-r * 0.98, deep * 0.62, -r * 0.45, deep, 0, deep);
    ctx.bezierCurveTo(r * 0.45, deep, r * 0.98, deep * 0.62, r, 0);
    ctx.ellipse(0, 0, r, r * flat, 0, 0, Math.PI, true);
    ctx.closePath();
  };
  // foot and stem
  const foot = ctx.createLinearGradient(-r * 0.6, 0, r * 0.6, 0);
  foot.addColorStop(0, rgba(edge, 0.75));
  foot.addColorStop(0.3, rgba(edge, 0.18));
  foot.addColorStop(0.7, rgba(wine, 0.3));
  foot.addColorStop(1, rgba(edge, 0.55));
  ctx.fillStyle = foot;
  ctx.beginPath();
  ctx.ellipse(0, deep + tall, r * 0.58, r * 0.13, 0, 0, TAU);
  ctx.fill();
  const s = ctx.createLinearGradient(-w * 0.035, 0, w * 0.035, 0);
  s.addColorStop(0, rgba(edge, 0.9));
  s.addColorStop(0.45, rgba(mix(wine, '#2a1606', 0.5), 0.6));
  s.addColorStop(1, rgba(edge, 0.6));
  ctx.fillStyle = s;
  ctx.beginPath();
  ctx.moveTo(-w * 0.06, deep * 0.94);
  ctx.quadraticCurveTo(-w * 0.014, deep + tall * 0.3, -w * 0.02, deep + tall * 0.75);
  ctx.quadraticCurveTo(-w * 0.03, deep + tall * 0.96, -w * 0.14, deep + tall);
  ctx.lineTo(w * 0.14, deep + tall);
  ctx.quadraticCurveTo(w * 0.03, deep + tall * 0.96, w * 0.02, deep + tall * 0.75);
  ctx.quadraticCurveTo(w * 0.014, deep + tall * 0.3, w * 0.06, deep * 0.94);
  ctx.fill();
  // glass body
  bowl();
  ctx.fillStyle = rgba(edge, 0.12);
  ctx.fill();
  // wine
  ctx.save();
  bowl();
  ctx.clip();
  const level = deep * 0.24;
  const body = ctx.createLinearGradient(-r, 0, r, 0);
  body.addColorStop(0, mix(wine, '#6a3408', 0.45));
  body.addColorStop(0.25, wine);
  body.addColorStop(0.5, mix(wine, '#fffbe8', 0.55));
  body.addColorStop(0.8, wine);
  body.addColorStop(1, mix(wine, '#5a2c08', 0.5));
  ctx.fillStyle = body;
  ctx.globalAlpha = 0.94;
  ctx.fillRect(-r, level, w, deep);
  ctx.globalAlpha = 1;
  const low = ctx.createLinearGradient(0, level, 0, deep);
  low.addColorStop(0, rgba('#5a2c08', 0));
  low.addColorStop(1, rgba('#5a2c08', 0.6));
  ctx.fillStyle = low;
  ctx.fillRect(-r, level, w, deep);
  ctx.fillStyle = mix(wine, '#fffbe8', 0.7);
  ctx.beginPath();
  ctx.ellipse(0, level, r * 0.94, r * flat * 0.9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // edges and lights
  ctx.lineWidth = w * 0.022;
  ctx.strokeStyle = rgba(edge, 0.6);
  bowl();
  ctx.stroke();
  ctx.lineWidth = w * 0.03;
  ctx.strokeStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * flat, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.64, deep * 0.42, w * 0.03, deep * 0.24, 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
  glow(ctx, x, top + deep * 0.5, w * 0.8, wine, 0.28);
}
/** Glints on the rims of glasses. */
export const sparkle = (ctx, spots) => spots.forEach(([x, y, r]) => glint(ctx, x, y, r));

/** A drawing kept apart, blurred as a whole: for light, smoke and reflections. */
export function soft(ctx, blur, draw, { alpha = 1, blend = 'source-over' } = {}) {
  const c = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  const g = c.getContext('2d');
  g.setTransform(ctx.getTransform());
  draw(g);
  ctx.save();
  const k = Math.abs(ctx.getTransform().a);
  ctx.resetTransform();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = blend;
  ctx.filter = `blur(${blur * k}px)`;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

/** Light added to the picture: falls on this layer's own pieces and on the layers named in lightOn. paint(g) draws with ordinary fills. */
export function shine(ctx, paint) {
  const run = (g, blend) => {
    g.save();
    g.globalCompositeOperation = blend;
    paint(g);
    g.restore();
  };
  if (isCasting()) castLight(ctx, (g) => run(g, 'screen'));
  run(ctx, isCasting() ? 'source-atop' : 'screen');
}
const unitOf = (ctx) => {
  const t = ctx.getTransform();
  return Math.hypot(t.a, t.b);
};
/** Bent neon tubes of one sign: lines = [[svg path, colour, width], ...]. All the light is laid down first, so every tube keeps its own colour. */
export function neon(ctx, lines, { power = 1 } = {}) {
  const pass = (g, path, w, c, blur, alpha, dx = 0, dy = 0) => {
    g.save();
    g.translate(dx, dy);
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w;
    g.strokeStyle = c;
    g.globalAlpha = alpha;
    if (blur) g.filter = `blur(${blur * unitOf(g)}px)`;
    g.stroke(path);
    g.restore();
  };
  const tubes = lines.map(([d, color, width = 2]) => [new Path2D(d), color, width]);
  for (const [path, , w] of tubes) pass(ctx, path, w * 1.5, '#05020c', w * 0.5, 0.55, w * 0.7, w);
  shine(ctx, (g) => {
    for (const [path, color, w] of tubes) {
      pass(g, path, w * 5, color, w * 6, 0.62 * power);
      pass(g, path, w * 2.6, color, w * 1.8, 0.6 * power);
    }
  });
  for (const [path, color, w] of tubes) {
    pass(ctx, path, w * 1.15, mix(color, '#14061e', 0.25), 0, 1);
    pass(ctx, path, w * 0.85, mix(color, '#ffffff', 0.14), 0, 1);
    pass(ctx, path, w * 0.34, mix(color, '#ffffff', 0.85), w * 0.08, 1);
  }
}

/** Lay a flat sheet on a wall that runs into the picture: scale goes from s0 at x0 to s1 at x1, all lines meeting at the horizon. */
export function wallInto(ctx, source, { x0, x1, s0, s1, horizon, ground, w, h }) {
  const k = source.getTransform().a;
  const step = 0.5;
  const dir = Math.sign(x1 - x0);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  for (let d = 0; d < Math.abs(x1 - x0); d += step) {
    const at = (e) => {
      const s = s0 + (s1 - s0) * Math.min(1, e / Math.abs(x1 - x0));
      return [s, (w * (1 / s - 1 / s0)) / (1 / s1 - 1 / s0)];
    };
    const [s, u0] = at(d);
    const [, u1] = at(d + step);
    const x = dir > 0 ? x0 + d : x0 - d - step;
    ctx.drawImage(source.canvas, u0 * k, 0, Math.max(1, (u1 - u0) * k), h * k, x, horizon + (ground - h) * s, step + 0.3, h * s);
  }
  ctx.restore();
}

/** A floating lotus leaf seen at a slant, with its notch and ribs. */
export function lilyPad(ctx, x, y, r, { turn = 1, color = '#5f8f7e', light = '#9cc0a4', deep = '#2b5650', flat = 0.34 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, flat);
  const disc = (dy, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, dy);
    ctx.arc(0, dy, r, turn, turn + 5.9);
    ctx.fill();
  };
  disc(r * 0.12, rgba(mix(deep, '#1c1a30', 0.4), 0.4));
  const g = ctx.createRadialGradient(-r * 0.4, -r * 0.5, 0, 0, 0, r);
  g.addColorStop(0, light);
  g.addColorStop(0.75, color);
  g.addColorStop(0.95, deep);
  g.addColorStop(1, light);
  disc(0, g);
  ctx.strokeStyle = rgba(light, 0.5);
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 12; i++) {
    const a = turn + ((i + 0.5) / 12) * 5.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

/** Incense smoke: fine veils following one rising line. points from the ember upwards. */
export function smoke(ctx, points, { color = '#ffe8cf', width = 16, strands = 26, alpha = 0.12, seed = 1, blur = 0.9 } = {}) {
  const rand = rng(seed);
  const on = spline(points);
  const lines = Array.from({ length: strands }, () => [rand.range(-1, 1), rand.range(2, 5), rand() * TAU, rand.range(0.4, 1)]);
  const g = makeCanvas(W * SCALE, H * SCALE).getContext('2d');
  g.scale(SCALE, SCALE);
  g.lineCap = 'round';
  g.strokeStyle = color;
  for (const [side, waves, phase, strength] of lines) {
    const at = (t) => {
      const [x, y] = on(t);
      const open = t ** 1.15;
      return [x + width * open * (side * 0.55 * Math.cos(t * waves + phase * 0.3) + 0.55 * Math.sin(t * waves * 1.7 + phase * 0.5)), y];
    };
    for (let i = 0; i < 90; i++) {
      const t = i / 90;
      g.globalAlpha = alpha * strength * Math.min(1, t * 14) * (1 - t) ** 0.8;
      g.lineWidth = 0.6 + 2.2 * t;
      g.beginPath();
      g.moveTo(...at(t));
      g.lineTo(...at(t + 1 / 80));
      g.stroke();
    }
  }
  shine(ctx, (to) => {
    to.filter = `blur(${blur * unitOf(to)}px)`;
    to.drawImage(g.canvas, 0, 0, W, H);
  });
}
