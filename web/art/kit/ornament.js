// Drawn ornament: scrolling vines, paisley, mandalas, borders. These trace flat shapes with the current fill and stroke,
// so they can be painted straight on, or handed to relief().raise() to become carved gold.

import { TAU, clamp, lerp, makeCanvas, rng, smooth } from './core.js';
import { distanceTo } from './relief.js';

/** A stroke whose width changes: points [[x,y], ...], width(t). Filled, with round ends. */
export function ribbon(ctx, points, width) {
  const n = points.length - 1;
  const left = [];
  const right = [];
  points.forEach(([x, y], i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = width(i / n) / 2;
    left.push([x - ((b[1] - a[1]) / l) * w, y + ((b[0] - a[0]) / l) * w]);
    right.unshift([x + ((b[1] - a[1]) / l) * w, y - ((b[0] - a[0]) / l) * w]);
  });
  ctx.beginPath();
  [...left, ...right].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fill();
  for (const i of [0, n]) {
    ctx.beginPath();
    ctx.arc(...points[i], width(i / n) / 2, 0, TAU);
    ctx.fill();
  }
}
/** A flowing acanthus leaf: curved, with lobes along its sides, growing along +x. groove cuts a gap and a midrib around it (use it when carving). */
export function acanthus(ctx, { x = 0, y = 0, rot = 0, size = 12, curl = 0.5, lobes = 3, flip = 1, groove = 0 }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size, size * flip);
  const spine = (t) => [t * Math.cos(curl * t * 0.9), t * Math.sin(curl * t * 0.9) * 1.1];
  const side = (s) => {
    const out = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const scallop = lobes ? 0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * (lobes + 0.5))) : 1;
      const w = 0.24 * Math.sin(Math.PI * t ** 0.7) * scallop * (s > 0 ? 1 : 0.8);
      const [px, py] = spine(t);
      const a = curl * t * 1.8;
      out.push([px - Math.sin(a) * w * s, py + Math.cos(a) * w * s]);
    }
    return out;
  };
  ctx.beginPath();
  [...side(1), ...side(-1).reverse()].forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
  ctx.closePath();
  if (groove) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = (groove * 2) / size;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fill();
  if (groove && size > 7) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = (groove * 0.7) / size;
    ctx.beginPath();
    for (let i = 1; i <= 14; i++) {
      const p = spine((i / 14) * 0.8);
      ctx[i > 1 ? 'lineTo' : 'moveTo'](...p);
    }
    ctx.stroke();
  }
  ctx.restore();
}
/** A small flat flower. gap leaves a groove between the petals so that they read when carved. */
export function floret(ctx, { x = 0, y = 0, r = 6, petals = 6, rot = 0, heart = 0.24, gap = 0.12, pointed = false }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const half = (Math.PI / petals) * (1 - gap);
  const reach = r * 0.98;
  for (let i = 0; i < petals; i++) {
    ctx.rotate(TAU / petals);
    const b = r * heart * 0.9;
    const w = Math.tan(Math.min(half, 1)) * reach * 0.8;
    ctx.beginPath();
    ctx.moveTo(b, 0);
    ctx.bezierCurveTo(r * 0.5, w * 1.25, pointed ? r * 0.8 : reach, w * 1.05, reach, 0);
    ctx.bezierCurveTo(pointed ? r * 0.8 : reach, -w * 1.05, r * 0.5, -w * 1.25, b, 0);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * heart, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Room left at every point of a region: used to fit scrolls. */
function roomIn(region, box, step) {
  const w = Math.ceil(box.w / step);
  const h = Math.ceil(box.h / step);
  const c = makeCanvas(w + 2, h + 2);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / step, 0, 0, 1 / step, 1 - box.x / step, 1 - box.y / step);
  g.fill(typeof region === 'string' ? new Path2D(region) : region, 'evenodd');
  const d = g.getImageData(0, 0, w + 2, h + 2).data;
  const m = new Float32Array((w + 2) * (h + 2));
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
  return { w: w + 2, h: h + 2, field: distanceTo(m, w + 2, h + 2, true) };
}
/**
 * Fill any region with scrolling vines. Circles are fitted into the region, each touching the one it grew from and
 * turning the other way, so the stem always flows from scroll to scroll.
 *   region  path string       box  its bounds { x, y, w, h }       start  [x, y] where the vine begins
 *   only    'flowers' or 'stems' traces just that part, to colour them apart
 *   groove  gap cut around each leaf, about 0.5 when carving, 0 when painting
 *   radius  [smallest, largest] scroll       stem  width of the vine      flowers  share of scrolls ending in a flower
 */
export function vines(
  ctx,
  region,
  { box, start, radius = [5, 20], stem = 1.5, seed = 1, flowers = 0.6, leaves = 1, gap = 1, turns = 1.35, petals = 7, groove = 0, only } = {},
) {
  const rand = rng(seed);
  const step = 1;
  const room = roomIn(region, box, step);
  const spots = [];
  for (let y = 0; y < room.h; y += 1)
    for (let x = 0; x < room.w; x += 1) {
      const r = room.field[y * room.w + x] * step - gap;
      if (r >= radius[0]) spots.push([box.x + (x - 1) * step, box.y + (y - 1) * step, r]);
    }
  const circles = [];
  const fit = ([x, y, r], parent) => {
    let free = Math.min(r, radius[1]);
    for (const c of circles) {
      const d = Math.hypot(c.x - x, c.y - y) - c.r;
      if (c === parent) {
        if (d < radius[0] || d > free + gap) return 0;
        free = d;
      } else free = Math.min(free, d - gap);
      if (free < radius[0]) return 0;
    }
    return free;
  };
  const origin = start ?? [box.x + box.w / 2, box.y + box.h / 2];
  let first = null;
  for (const s of spots) {
    const score = Math.min(s[2], radius[1]) - Math.hypot(s[0] - origin[0], s[1] - origin[1]) * 0.35;
    if (!first || score > first.score) first = { score, x: s[0], y: s[1], r: Math.min(s[2], radius[1]) };
  }
  if (!first) return;
  circles.push({ ...first, spin: 1, from: Math.atan2(origin[1] - first.y, origin[0] - first.x) });
  for (let tries = 0; tries < 260; tries++) {
    let best = null;
    for (const s of spots)
      for (let k = Math.max(0, circles.length - 14); k < circles.length; k++) {
        const p = circles[k];
        const r = fit(s, p);
        if (r && (!best || r > best.r)) best = { x: s[0], y: s[1], r, parent: p };
      }
    if (!best)
      for (const s of spots)
        for (const p of circles) {
          const r = fit(s, p);
          if (r && (!best || r > best.r)) best = { x: s[0], y: s[1], r, parent: p };
        }
    if (!best) break;
    best.spin = -best.parent.spin;
    best.from = Math.atan2(best.parent.y - best.y, best.parent.x - best.x);
    circles.push(best);
  }
  for (const c of circles) {
    const points = [];
    const inner = 0.3;
    const wind = TAU * turns;
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const a = c.from + c.spin * wind * t;
      const r = c.r * lerp(1, inner, t ** 1.15);
      points.push([c.x + r * Math.cos(a), c.y + r * Math.sin(a)]);
    }
    const w = stem * clamp(c.r / radius[1], 0.55, 1);
    const green = only !== 'flowers';
    if (green) ribbon(ctx, points, (t) => w * lerp(1, 0.6, t));
    const count = Math.round(lerp(4, 9, clamp(c.r / 22)) * leaves);
    for (let i = 0; i < count; i++) {
      // leaves peel off the winding stem in the direction it grows, most of them outwards
      const t = lerp(0.06, 0.7, (i + rand.range(-0.15, 0.15)) / count);
      const p = points[Math.round(clamp(t) * 70)];
      const heading = c.from + c.spin * (wind * t + Math.PI / 2);
      const inward = i % 3 === 1;
      const size = c.r * lerp(0.56, 0.34, t) * (inward ? 0.8 : 1);
      if (green)
        acanthus(ctx, {
          x: p[0],
          y: p[1],
          rot: heading + c.spin * (inward ? 0.3 : -0.32),
          size,
          curl: inward ? 0.9 : 0.75,
          lobes: c.r > 8 ? 3 : 0,
          flip: c.spin * (inward ? 1 : -1),
          groove,
        });
    }
    const blooms = rand.chance(flowers) || c.r > radius[1] * 0.8;
    const turn = rand() * 6;
    if (blooms && only !== 'stems') floret(ctx, { x: c.x, y: c.y, r: c.r * 0.4, petals, rot: turn });
    else if (!blooms && green)
      acanthus(ctx, {
        x: points[70][0],
        y: points[70][1],
        rot: c.from + c.spin * (wind + 1.2),
        size: c.r * 0.5,
        curl: 1,
        lobes: 0,
        flip: c.spin,
        groove,
      });
  }
}

/** A paisley (boteh): outer drop, inner drop, floret and a fringe of dots. size is its height; the curl leans right. */
export function paisley(ctx, { x = 0, y = 0, size = 30, rot = 0, flip = 1, line = 1.2, dots = 15, solid = false } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale((size / 100) * flip, size / 100);
  const drop = (k, cx = 0, cy = 18) => {
    ctx.beginPath();
    const q = (a, b) => [cx + (a - cx) * k, cy + (b - cy) * k];
    ctx.moveTo(...q(22, -30));
    ctx.bezierCurveTo(...q(34, -34), ...q(38, -48), ...q(24, -52));
    ctx.bezierCurveTo(...q(4, -56), ...q(-12, -34), ...q(-24, -12));
    ctx.bezierCurveTo(...q(-44, 16), ...q(-30, 50), ...q(2, 50));
    ctx.bezierCurveTo(...q(36, 50), ...q(46, 14), ...q(26, -4));
    ctx.bezierCurveTo(...q(12, -14), ...q(10, -26), ...q(22, -30));
    ctx.closePath();
  };
  ctx.lineWidth = (line * 100) / size;
  if (solid) {
    drop(1);
    ctx.fill();
  } else {
    drop(1);
    ctx.stroke();
    drop(0.74, 2, 20);
    ctx.stroke();
    floret(ctx, { x: 2, y: 22, r: 15, petals: 8 });
    acanthus(ctx, { x: 0, y: 4, rot: -1.2, size: 22, curl: 0.6, lobes: 0 });
  }
  for (let i = 0; i < dots; i++) {
    const a = lerp(-0.35, 3.75, i / (dots - 1));
    ctx.beginPath();
    ctx.arc(2 + 47 * Math.cos(a) * 0.98, 16 + 43 * Math.sin(a), 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** One ring of a mandala. kinds: petal, lotus, leaf, drop, arc, dot, ring, spoke, paisley, triangle, scallop, floret */
function mandalaRing(ctx, { kind, n = 16, r0, r1, line = 1, turn = 0, fill, stroke, width = 1, double = false }) {
  if (fill) ctx.fillStyle = fill;
  if (stroke) ctx.strokeStyle = stroke;
  ctx.lineWidth = line;
  const mid = (r0 + r1) / 2;
  const h = r1 - r0;
  if (kind === 'ring') {
    ctx.beginPath();
    ctx.arc(0, 0, mid, 0, TAU);
    ctx.lineWidth = h;
    ctx.stroke();
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = ((i + turn) / n) * TAU;
    const w = ((mid * TAU) / n) * 0.5 * width;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(r0, 0);
    ctx.beginPath();
    const finish = () => {
      if (stroke && !fill) ctx.stroke();
      else ctx.fill();
    };
    if (kind === 'petal') {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(h * 0.3, w * 1.2, h * 0.8, w * 1.1, h, 0);
      ctx.bezierCurveTo(h * 0.8, -w * 1.1, h * 0.3, -w * 1.2, 0, 0);
      finish();
    } else if (kind === 'lotus') {
      ctx.moveTo(0, -w * 0.5);
      ctx.bezierCurveTo(h * 0.35, -w * 1.25, h * 0.7, -w * 0.5, h, 0);
      ctx.bezierCurveTo(h * 0.7, w * 0.5, h * 0.35, w * 1.25, 0, w * 0.5);
      finish();
    } else if (kind === 'leaf') {
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(h * 0.5, w, h, 0);
      ctx.quadraticCurveTo(h * 0.5, -w, 0, 0);
      finish();
    } else if (kind === 'drop') {
      ctx.arc(h * 0.66, 0, h * 0.34, -1.9, 1.9);
      ctx.lineTo(0, 0);
      ctx.closePath();
      finish();
    } else if (kind === 'dot') {
      ctx.arc(h / 2, 0, h / 2, 0, TAU);
      finish();
    } else if (kind === 'spoke') {
      ctx.moveTo(0, 0);
      ctx.lineTo(h, 0);
      ctx.stroke();
    } else if (kind === 'triangle') {
      ctx.moveTo(0, -w);
      ctx.lineTo(h, 0);
      ctx.lineTo(0, w);
      ctx.closePath();
      finish();
    } else if (kind === 'scallop') {
      ctx.moveTo(0, -w * 1.02);
      ctx.bezierCurveTo(h * 1.25, -w, h * 1.25, w, 0, w * 1.02);
      ctx.stroke();
    } else if (kind === 'arc') {
      ctx.ellipse(0, 0, h, w * 0.96, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    } else if (kind === 'paisley') paisley(ctx, { x: h / 2, size: h, rot: Math.PI / 2, line, dots: 0 });
    else if (kind === 'floret') floret(ctx, { x: h / 2, r: h / 2, petals: 6 });
    if (double && (kind === 'petal' || kind === 'lotus' || kind === 'leaf')) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.ellipse(h * 0.45, 0, h * 0.24, w * 0.36, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
/** Mandala or rosette from a list of rings, innermost first: [{ kind, n, r0, r1, fill, stroke, line, turn, width, double }], radii 0..1 of r. */
export function mandala(ctx, { x = 0, y = 0, r = 60, rings = mandalaRings(1), rot = 0, flat = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, flat);
  ctx.rotate(rot);
  for (const ring of rings) {
    ctx.save();
    mandalaRing(ctx, { ...ring, r0: ring.r0 * r, r1: ring.r1 * r });
    ctx.restore();
  }
  ctx.restore();
}
/** A balanced set of rings for a seed. fold is the basic symmetry; colours are used in turn when given. */
export function mandalaRings(seed = 1, { fold = 12, colors = [], line = 0.9 } = {}) {
  const rand = rng(seed);
  const out = [];
  let r = 0.1;
  let i = 0;
  const color = () => (colors.length ? { fill: colors[i++ % colors.length] } : {});
  out.push({ kind: 'dot', n: 1, r0: -0.06, r1: 0.06, ...color() }, { kind: 'petal', n: fold / 2, r0: 0.07, r1: 0.19, ...color() });
  r = 0.2;
  const plan = [
    ['ring', 0.015],
    ['lotus', 0.16],
    ['dot', 0.035],
    ['ring', 0.014],
    [rand.pick(['leaf', 'drop', 'floret']), 0.11],
    ['scallop', 0.07],
    ['ring', 0.014],
    [rand.pick(['lotus', 'paisley', 'petal']), 0.2],
    ['dot', 0.03],
    ['scallop', 0.06],
    ['drop', 0.06],
  ];
  for (const [kind, h] of plan) {
    const n = r < 0.34 ? fold : r < 0.6 ? fold * 2 : kind === 'dot' || kind === 'drop' ? fold * 4 : fold * 2;
    const c = color();
    out.push({
      kind,
      n,
      r0: r,
      r1: r + h,
      line,
      double: kind === 'lotus' && r > 0.3,
      turn: out.length % 2 ? 0.5 : 0,
      ...c,
      ...(c.fill ? { stroke: ['ring', 'scallop', 'paisley'].includes(kind) ? c.fill : undefined } : {}),
    });
    r += h + 0.008;
  }
  return out;
}

/** Repeat a small motif along a straight band: border(ctx, { x, y, w, h, kind }). kinds: beads, petals, dentil, rope, wave, diamonds, scallops */
export function border(ctx, { x = 0, y = 0, w = 200, h = 8, kind = 'petals', step } = {}) {
  const s = step ?? { beads: h * 1.05, petals: h * 0.8, dentil: h * 0.9, rope: h * 0.55, wave: h * 2.6, diamonds: h * 1.3, scallops: h * 1.4 }[kind];
  const n = Math.max(1, Math.round(w / s));
  const d = w / n;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * d;
    const cy = y + h / 2;
    ctx.beginPath();
    if (kind === 'beads') ctx.arc(cx, cy, Math.min(d, h) * 0.46, 0, TAU);
    else if (kind === 'petals') {
      ctx.moveTo(cx - d * 0.45, y);
      ctx.bezierCurveTo(cx - d * 0.5, y + h * 0.66, cx - d * 0.2, y + h * 0.8, cx, y + h);
      ctx.bezierCurveTo(cx + d * 0.2, y + h * 0.8, cx + d * 0.5, y + h * 0.66, cx + d * 0.45, y);
    } else if (kind === 'dentil') ctx.rect(cx - d * 0.33, y, d * 0.66, h);
    else if (kind === 'rope') {
      ctx.moveTo(cx - d * 0.9, y + h);
      ctx.quadraticCurveTo(cx - d * 0.3, y + h * 0.4, cx + d * 0.3, y);
      ctx.lineTo(cx + d * 1.1, y);
      ctx.quadraticCurveTo(cx + d * 0.5, y + h * 0.6, cx - d * 0.1, y + h);
    } else if (kind === 'diamonds') {
      ctx.moveTo(cx - d * 0.46, cy);
      ctx.lineTo(cx, y + h * 0.08);
      ctx.lineTo(cx + d * 0.46, cy);
      ctx.lineTo(cx, y + h * 0.92);
      ctx.closePath();
    } else if (kind === 'scallops') {
      ctx.arc(cx, y, d * 0.48, 0, Math.PI);
    } else if (kind === 'wave') {
      const up = i % 2 ? 1 : -1;
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        pts.push([x + (i + t) * d, cy + up * Math.sin(t * Math.PI) * h * 0.3]);
      }
      ribbon(ctx, pts, () => h * 0.12);
      acanthus(ctx, { x: x + (i + 0.3) * d, y: cy + up * h * 0.22, rot: -up * 0.3, size: h * 0.9, curl: -0.9, lobes: 2, flip: up });
      floret(ctx, { x: cx, y: cy - up * h * 0.16, r: h * 0.26, petals: 5 });
      continue;
    }
    ctx.fill();
  }
  ctx.restore();
}
/** An upright crest of leaves (finial, top of a frame): a symmetric palmette growing up from (x, y). */
export function palmette(ctx, { x = 0, y = 0, size = 30, leaves = 7, spread = 1.15, groove = 0 } = {}) {
  const order = Array.from({ length: leaves }, (_, i) => (leaves === 1 ? 0 : (i / (leaves - 1)) * 2 - 1)).sort((p, q) => Math.abs(q) - Math.abs(p));
  for (const t of order)
    acanthus(ctx, {
      x: x + t * size * 0.06,
      y,
      rot: -Math.PI / 2 + t * spread,
      size: size * (1 - 0.42 * Math.abs(t) ** 1.3),
      curl: t * 0.55,
      lobes: 0,
      groove,
    });
  ctx.beginPath();
  ctx.arc(x, y, size * 0.1, 0, TAU);
  ctx.fill();
  for (const s of [1, -1]) {
    const p = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const a = Math.PI / 2 - s * smooth(0, 1, t) * 5;
      const r = size * 0.17 * (1 - t * 0.62);
      p.push([x + s * size * 0.3 + r * Math.cos(a), y + size * 0.02 - r * Math.sin(a) + size * 0.12]);
    }
    ribbon(ctx, p, (t) => size * 0.05 * (1 - t * 0.4));
  }
}
