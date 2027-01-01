// Helpers of the floral family: cotton and laid paper, light from a window, silk thread, pressed leaves, and garden flowers.

import { H, TAU, W, clamp, curve, darken, fbm, lerp, lighten, mix, noise, rng, sheet, smooth } from './core.js';
import { ball, blossom, petal, widePetal } from './flora.js';
import { material } from './light.js';
import { petalSkin } from './materials.js';
import { chain, model, pose, tube } from './mesh.js';
import { relief } from './relief.js';

// ---- paper ----

/** Heavy cotton paper as a carving material: a flat face is exactly `color`, slopes go to warm shade or to white. */
export const cotton = (color = '#f7f1e6', { shade = '#8d7660', ...o } = {}) =>
  material(
    [
      [0, darken(shade, 0.4)],
      [0.3, shade],
      [0.5, mix(shade, color, 0.62)],
      [0.66, color],
      [0.8, lighten(color, 0.75)],
      [1, '#ffffff'],
    ],
    { wrap: 0.3, shine: 0, occlude: 0.5, shadow: 0.5, ...o },
  );

/** The torn outline of handmade paper as a path string: a rectangle whose sides wander a little. */
export function deckle({ x, y, w, h, rough = 1, seed = 1 }) {
  const points = [];
  const side = (ax, ay, bx, by, nx, ny, k) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 0.8);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const d = (fbm(t * n * 0.025, k * 9.3, { seed }) * 2.4 + fbm(t * n * 0.11, k * 5.1, { octaves: 3, seed: seed + 4 }) * 1.3) * rough;
      points.push([lerp(ax, bx, t) + nx * d, lerp(ay, by, t) + ny * d]);
    }
  };
  side(x, y, x + w, y, 0, -1, 1);
  side(x + w, y, x + w, y + h, 1, 0, 2);
  side(x + w, y + h, x, y + h, 0, 1, 3);
  side(x, y + h, x, y, -1, 0, 4);
  return `M${points.map(([a, b]) => `${a.toFixed(2)} ${b.toFixed(2)}`).join('L')}Z`;
}

/**
 * Late sun through a tall window, as a sheet to paste with blend 'multiply': white where the sun falls, `color` in the shade.
 *   panes   [columns, rows]      at  [x, y] of the window's upper left corner      w, h  its size      lean  how far each side slants
 *   blur    softness at the top and at the bottom      branch(ctx)  may paint leaves that stand in the light
 */
export function windowLight({ at = [40, -30], w = 250, h = 420, panes = [2, 4], lean = [0.38, -0.2], bar = 9, color = '#cfc3c6', blur = 4, branch } = {}) {
  const s = sheet();
  s.fillStyle = color;
  s.fillRect(0, 0, W, H);
  const light = sheet();
  const [cols, rows] = panes;
  light.fillStyle = '#fff';
  light.setTransform(light.getTransform().multiply(new DOMMatrix([1, lean[1], lean[0], 1, at[0], at[1]])));
  const cw = (w - bar * (cols - 1)) / cols;
  const ch = (h - bar * (rows - 1)) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) light.fillRect(i * (cw + bar), j * (ch + bar), cw, ch);
  light.resetTransform();
  light.scale(2, 2);
  if (branch) {
    light.globalCompositeOperation = 'destination-out';
    branch(light);
  }
  s.filter = `blur(${blur * 2}px)`;
  s.drawImage(light.canvas, 0, 0, W, H);
  s.filter = 'none';
  return s;
}

// ---- thread ----

/** Spun silk: satin, with the colour kept deep in the grooves. */
export const spunSilk = (color, o) =>
  material(
    [
      [0, darken(color, 0.72)],
      [0.24, darken(color, 0.42)],
      [0.52, color],
      [0.76, lighten(color, 0.34)],
      [1, lighten(color, 0.78)],
    ],
    { metal: 0.34, contrast: 1.15, wrap: 0.3, gloss: 16, shine: 0.14, occlude: 0.72, shadow: 0.5, ...o },
  );

/**
 * A plied cord through points [[x, y, z?], ...]: z lifts it over or under another one.
 *   r  radius      plies  strands twisted together      pitch  length of one full turn, in radii
 * It is added to a model, so several cords can pass over and under each other.
 */
export function addCord(m, points, { r = 2, plies = 3, pitch = 9, material: skin = spunSilk('#b4552f'), steps, from = 0, to = 1 } = {}) {
  const fine = curve(points.map(([x, y, z = 0]) => [x, y, z]), 400);
  const along = [0];
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1] + Math.hypot(...fine[i].map((c, k) => c - fine[i - 1][k])));
  const total = along[along.length - 1];
  const at = (d) => {
    let lo = 0;
    let hi = along.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (along[mid] <= d) lo = mid;
      else hi = mid;
    }
    const t = clamp((d - along[lo]) / (along[hi] - along[lo] || 1));
    return fine[lo].map((c, k) => lerp(c, fine[hi][k], t));
  };
  const groove = 0.8 / (plies + 1);
  const surface = (u, v) => {
    const d = lerp(from, to, v) * total;
    const c = at(d);
    const a = at(Math.max(0, d - 0.6));
    const b = at(Math.min(total, d + 0.6));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = u * TAU;
    const turn = (d / (r * pitch)) * TAU;
    const q = r * (1 - groove + groove * Math.abs(Math.cos(((w + turn) * plies) / 2)) ** 0.8);
    const across = Math.cos(w) * q;
    return [c[0] - ((b[1] - a[1]) / l) * across, c[1] + ((b[0] - a[0]) / l) * across, c[2] + Math.sin(w) * q];
  };
  m.add(surface, {
    grid: [plies * 14, steps ?? Math.ceil(((to - from) * total) / (r * pitch / plies / 7))],
    material: skin,
    paint: (u, v, o) => {
      const d = lerp(from, to, v) * total;
      // Filaments run with the twist.
      const f = (u + d / (r * pitch)) * plies * 9;
      const fibre = noise(f, d * 0.05, 3);
      o.bump = 0.035 * r * fibre;
      o.tone = 0.3 * fibre + 0.12 * noise(f * 2.3, d * 0.09, 7);
    },
  });
  return m;
}
/** One cord on its own, as a sprite already in its place. */
export const cord = (points, options = {}) => addCord(model(), points, options).render({ ss: 2, reach: (options.r ?? 2) * 2, inPlace: true });

// ---- pressed plants: flat, dry, a little see-through, with every vein printed in them ----

/** The surface of a dried leaf; a flat face shows exactly `color`. */
export const dried = (color, o) =>
  material(
    [
      [0, darken(color, 0.62)],
      [0.34, darken(color, 0.36)],
      [0.66, color],
      [0.82, lighten(color, 0.26)],
      [1, lighten(color, 0.6)],
    ],
    { wrap: 0.5, shine: 0.03, gloss: 14, occlude: 0.5, shadow: 0.4, ...o },
  );

// Half width along the leaf, 0 at the stalk to 1 at the tip, as a share of its length; and how its side veins run.
const LEAVES = {
  beech: { half: (v) => 0.29 * Math.sin(Math.PI * v ** 0.78) ** 0.8, ribs: 9, rise: 0.2, bow: 0.05 },
  willow: { half: (v) => 0.105 * Math.sin(Math.PI * v ** 0.8) ** 0.85, ribs: 7, rise: 0.16, bow: 0.02 },
  coin: { half: (v) => 0.5 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * (1 - 0.12 * v), ribs: 4, rise: 0.24, bow: 0.08 },
  magnolia: { half: (v) => 0.235 * Math.sin(Math.PI * v ** 0.9) ** 0.72, ribs: 13, rise: 0.13, bow: 0.05 },
};

/**
 * One pressed leaf growing up from its stalk end at the origin.
 *   kind  beech, willow, coin (eucalyptus), magnolia      bend  sideways curve      vein  how the veins differ: + paler, - darker
 *   skeleton  true keeps only the net of veins
 */
export function pressedLeaf({ size = 50, kind = 'beech', color = '#6f7f58', bend = 0.15, vein = 0.5, stalk = 0.12, seed = 1, skeleton = false, skin } = {}) {
  const { half, ribs, rise, bow } = LEAVES[kind];
  const at = (v, s) => {
    const w = half(v) * (1 + noise(v * 4, s * 3, seed) * 0.07);
    return [size * (s * w + bend * v * v), -size * (stalk + v)];
  };
  const wide = size * (Math.max(...Array.from({ length: 20 }, (_, i) => half(i / 20))) + Math.abs(bend)) + 3;
  const r = relief({ x: -wide, y: -size * (1 + stalk) - 3, w: wide * 2, h: size * (1 + stalk) + 6, ss: 3 });
  const line = (g, points, width) => {
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
  };
  const blade = (g) => {
    g.beginPath();
    for (let i = 0; i <= 60; i++) g.lineTo(...at(i / 60, 1));
    for (let i = 60; i >= 0; i--) g.lineTo(...at(i / 60, -1));
    g.fill();
  };
  const midrib = (g) => {
    const spine = Array.from({ length: 31 }, (_, i) => at(i / 30, 0));
    for (let i = 0; i < 30; i++) line(g, [spine[i], spine[i + 1]], size * lerp(0.022, 0.007, i / 30));
    line(g, [[0, 0], at(0, 0)], size * 0.03);
  };
  const sideVein = (k, s) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * 0.97;
      return at(clamp((k + 0.4) / (ribs + 0.8) + rise * t ** 1.3 * (1 - k / ribs / 1.6) + bow * t * t), s * t);
    });
  const veins = (g) => {
    midrib(g);
    for (let k = 0; k < ribs; k++) for (const s of [1, -1]) line(g, sideVein(k, s), size * 0.0075);
  };
  const net = (g) => {
    blade(g);
    g.globalCompositeOperation = 'source-in';
    g.lineWidth = size * 0.0045;
    const cell = size * 0.032;
    g.beginPath();
    for (let y = -size * (1 + stalk); y < 0; y += cell)
      for (let x = -wide; x < wide; x += cell) {
        const p = (i, j) => [x + i * cell + noise(x + i * cell, y + j * cell, seed) * cell * 0.8, y + j * cell + noise(y + j * cell, x + i * cell, seed + 2) * cell * 0.8];
        g.moveTo(...p(0, 0));
        g.lineTo(...p(1, 0));
        g.moveTo(...p(0, 0));
        g.lineTo(...p(0, 1));
      }
    g.stroke();
  };
  if (skeleton) r.raise(net, { height: 0.25, bevel: 0.2 }).raise((g) => outline(g, at, size), { height: 0.4, bevel: 0.25 }).raise(veins, { height: 0.5, bevel: 0.35 });
  else {
    r.raise(blade, { height: 0.55, bevel: 0.55, edge: 'soft' }).raise(midrib, { height: 0.3, bevel: 0.5 });
    r.raise(veins, { height: 0.24, bevel: 0.3, tone: vein * 0.5, inside: true });
    r.ripple((x, y) => noise(x / size * 5, y / size * 5, seed) * size * 0.012);
    r.age((x, y) => fbm((x / size) * 3.4, (y / size) * 3.4, { octaves: 4, seed: seed + 6 }) * 0.2 + (noise((x / size) * 26, (y / size) * 26, seed) > 0.55 ? -0.07 : 0));
  }
  return r.render(skin ?? dried(color), { reach: 3 });
}
const outline = (g, at, size) => {
  g.lineWidth = size * 0.008;
  g.beginPath();
  for (let i = 0; i <= 60; i++) g.lineTo(...at(i / 60, 1));
  for (let i = 60; i >= 0; i--) g.lineTo(...at(i / 60, -1));
  g.stroke();
};

/** A pressed fern frond along a curve of points on the page; returns a sprite in its place. */
export function pressedFern(points, { width = 46, pairs = 24, color = '#7d8a62', seed = 1 } = {}) {
  const on = curve(points, 200);
  const r = relief();
  const pinna = (g, length, side) => {
    const n = Math.max(3, Math.round(length / 2.7));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const long = length * 0.2 * (1 - t) ** 0.7 + 0.7;
      for (const s of [1, -1]) {
        g.save();
        g.translate(t * length, t * t * length * 0.16 * side);
        g.rotate(s * 1.05);
        g.beginPath();
        g.ellipse(long * 0.5, 0, long * 0.56, Math.min(1.5, long * 0.34), 0, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(length * 0.5, 0, length, length * 0.16 * side);
    g.lineWidth = 0.9;
    g.stroke();
  };
  const each = (g, put) => {
    for (let i = 1; i <= pairs; i++) {
      const t = (i / (pairs + 0.6)) ** 0.94;
      const k = Math.round(t * 199);
      const [x, y] = on[k];
      const a = Math.atan2(on[k + 1][1] - y, on[k + 1][0] - x);
      const length = width * Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.9 * (1 + noise(i * 3.3, 0.4, seed) * 0.16);
      for (const s of [1, -1]) {
        g.save();
        g.translate(x, y);
        g.rotate(a + s * (1.22 - 0.35 * t));
        put(g, length, -s);
        g.restore();
      }
    }
  };
  r.raise((g) => each(g, pinna), { height: 0.6, bevel: 0.7 });
  r.engrave((g) => each(g, (q, length, side) => {
    q.beginPath();
    q.moveTo(0, 0);
    q.quadraticCurveTo(length * 0.5, 0, length, length * 0.16 * side);
    q.lineWidth = 0.35;
    q.stroke();
  }), { depth: 0.3, bevel: 0.2, tone: 0.3 });
  r.age((x, y) => fbm(x * 0.05, y * 0.05, { seed: seed + 3 }) * 0.28);
  return r.render(dried(color), { reach: 2 });
}

/** A fine metal stem that tapers along its points; a sprite in its place. */
export const wire = (points, { r = 1, tip = 0.45, material: metal }) => {
  const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  return model()
    .add(tube(points, (v) => lerp(r, tip, v)), { grid: [10, Math.ceil(length / 2)], material: metal })
    .render({ reach: 2, inPlace: true });
};
/** Draw things along a curve: put(x, y, heading, t). heading 0 points up, like every leaf. */
export const alongCurve = (points, n, put, { from = 0.12, to = 1 } = {}) => {
  const on = curve(points, 200);
  for (let i = 0; i < n; i++) {
    const t = lerp(from, to, n > 1 ? i / (n - 1) : 0);
    const k = Math.min(199, Math.round(t * 199));
    put(on[k][0], on[k][1], Math.atan2(on[k + 1][1] - on[k][1], on[k + 1][0] - on[k][0]) + Math.PI / 2, t, i);
  }
};

/** A pressed ginkgo fan, its stalk at the origin: ribs spread from one point and the edge is wavy with a split in the middle. */
export function ginkgo({ size = 40, skin, split = 0.3, seed = 1 } = {}) {
  const edge = (t) => {
    const a = lerp(-1.12, 1.12, t) - Math.PI / 2;
    const q = size * (0.9 + 0.1 * Math.sin(Math.PI * t) + noise(t * 9, 0.3, seed) * 0.05 - split * Math.exp(-(((t - 0.5) / 0.025) ** 2)));
    return [Math.cos(a) * q, Math.sin(a) * q - size * 0.1];
  };
  const r = relief({ x: -size - 3, y: -size * 1.2 - 3, w: size * 2 + 6, h: size * 1.75 + 6, ss: 3 });
  r.raise(
    (g) => {
      g.beginPath();
      g.moveTo(0, 0);
      for (let i = 0; i <= 120; i++) g.lineTo(...edge(i / 120));
      g.fill();
    },
    { height: 0.9, bevel: 0.8 },
  )
    .raise(
      (g) => {
        g.beginPath();
        g.moveTo(0, -size * 0.06);
        g.quadraticCurveTo(size * 0.03, size * 0.3, size * 0.16, size * 0.5);
        g.lineWidth = size * 0.035;
        g.stroke();
      },
      { height: 0.9, bevel: 0.5 },
    )
    .engrave(
      (g) => {
        g.lineWidth = 0.3;
        for (let i = 1; i < 26; i++) {
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(...edge(i / 26).map((c) => c * 0.985));
          g.stroke();
        }
      },
      { depth: 0.35, bevel: 0.25 },
    )
    .ripple((x, y) => Math.sin(Math.atan2(x, -y) * 9 + seed) * size * 0.009 * Math.min(1, Math.hypot(x, y) / size));
  return r.render(skin, { reach: 4 });
}

/** A dried umbel, as of wild carrot: wire rays from one point, each with its own small burst of seeds. base and head are page points. */
export function umbel(ctx, base, head, { r = 24, rays = 15, metal, seeds, lean = 0, seed = 1, shadow } = {}) {
  const rand = rng(seed);
  const stem = wire([base, [lerp(base[0], head[0], 0.55) + lean, lerp(base[1], head[1], 0.55)], head], { r: 0.95, tip: 0.6, material: metal });
  stem.draw(ctx, 0, 0, { shadow });
  const a0 = Math.atan2(head[1] - base[1], head[0] - base[0]);
  const m = model();
  const grain = (x, y, q) => m.add(ball(q), { grid: [8, 6], material: rand.pick(seeds), move: ([a, b, c]) => [a + x, b + y, c + 2] });
  for (let i = 0; i < rays; i++) {
    const t = (i + 0.5) / rays - 0.5;
    const a = a0 + t * 2.3;
    const q = r * (1 - 0.35 * Math.abs(t)) * rand.range(0.9, 1.08);
    const tip = [head[0] + Math.cos(a) * q, head[1] + Math.sin(a) * q];
    const mid = [head[0] + Math.cos(a0 + t * 2.9) * q * 0.5, head[1] + Math.sin(a0 + t * 2.9) * q * 0.5];
    m.add(tube([head, mid, tip], 0.32), { grid: [6, 12], material: metal });
    for (let k = 0; k < 7; k++) {
      const b = a + (k / 6 - 0.5) * 2.4;
      const l = r * 0.2 * rand.range(0.7, 1.1);
      const end = [tip[0] + Math.cos(b) * l, tip[1] + Math.sin(b) * l];
      m.add(tube([tip, [(tip[0] + end[0]) / 2, (tip[1] + end[1]) / 2], end], 0.2), { grid: [5, 4], material: metal });
      grain(...end, rand.range(0.65, 1));
    }
  }
  m.render({ reach: 2, inPlace: true }).draw(ctx, 0, 0, { shadow });
}

// ---- garden flowers ----

/** Ranunculus: a round cup of many thin petals, folded one over another, palest at their edges. size is the radius. */
export function ranunculus({ size = 24, base = '#e59a78', tip = '#fff0e0', heart = '#b9b56a', tilt = 0.3, roll = 0, turn = 0, seed = 1 } = {}) {
  const k = size / 24;
  const ring = (count, length, width, open, curl, lift, cup, from) => ({
    count,
    length: length * k,
    width: width * k,
    open,
    curl,
    cup,
    ruffle: 0.5 * k,
    waves: 1.4,
    lift: lift * k,
    base: from * k,
    shape: widePetal,
    loose: 0.07,
  });
  const skin = petalSkin(base, tip, { occlude: 0.6 });
  const green = petalSkin(heart, mix(heart, tip, 0.5), { occlude: 0.6 });
  return blossom(
    [
      ring(6, 23, 25, 84, 8, 0, 0.5, 0),
      ring(6, 21, 24, 74, -6, 1, 0.7, 0),
      ring(6, 19.5, 22, 64, -22, 2, 0.9, 1),
      ring(7, 18, 19, 54, -38, 3, 1.1, 1.6),
      ring(7, 16.5, 16.5, 44, -52, 4, 1.3, 1.8),
      ring(7, 15, 14, 34, -62, 5, 1.4, 1.6),
      ring(6, 13.6, 11.5, 25, -70, 6, 1.6, 1.3),
      ring(6, 12.4, 9, 17, -76, 7, 1.7, 1),
      ring(5, 11.4, 6.5, 10, -80, 8, 1.8, 0.6),
    ],
    {
      material: [...Array(7).fill(skin), green, green],
      rand: rng(seed),
      tilt,
      roll,
      turn,
      grid: [16, 16],
      paint: (u, v, o) => {
        const s = Math.abs(u - 0.5) * 2;
        o.tone = -0.42 * (1 - v) ** 1.5 + 0.34 * smooth(0.72, 1, Math.max(v, s * 0.96)) + 0.03 * Math.sin(u * 40);
      },
    },
  ).render({ reach: size * 0.26 });
}

/** One sweet pea bloom facing the viewer: a broad ruffled banner behind two wings and a small keel. */
export function sweetPea({ size = 20, base = '#9a7cc0', tip = '#efe4fb', wing = tip, tilt = 0.1, roll = 0, turn = 0, seed = 1 } = {}) {
  const k = size / 20;
  const m = model();
  const whole = pose({ rx: tilt, ry: turn, rz: roll });
  const veins = (u, v, o) => {
    o.tone = -0.3 * (1 - v) ** 2 + 0.05 * Math.abs(Math.sin((u - 0.5) * 9 * Math.PI * (1.2 - 0.4 * v))) + 0.22 * smooth(0.7, 1, v);
  };
  const add = (shape, skin, move) => m.add(petal({ seed, shape: widePetal, ...shape }), { grid: [24, 20], material: skin, paint: veins, move: chain(move, whole) });
  const banner = petalSkin(base, tip);
  const inner = petalSkin(mix(base, wing, 0.35), wing);
  for (const s of [1, -1]) add({ length: 20 * k, width: 23 * k, open: 80, curl: 26, cup: 0.35, ruffle: 2.1 * k, waves: 2.3, notch: 0.08, seed: seed + s }, banner, pose({ rz: s * 0.52 }));
  for (const s of [1, -1]) add({ length: 13 * k, width: 13 * k, open: 52, curl: 22, cup: 0.9, ruffle: 1.1 * k, waves: 1.6, seed: seed + 3 * s }, inner, pose({ rz: s * 0.62, y: 2.4 * k, z: 2 * k }));
  add({ length: 8 * k, width: 7 * k, open: 24, curl: -30, cup: 1.6 }, inner, pose({ y: 3.4 * k, z: 3 * k }));
  return m.render({ reach: size * 0.3 });
}

/** A silk ribbon through points; it turns as it falls, so it shows its face, its edge and its back, and ends in a swallowtail. turns: half turns along it. */
export function flyingRibbon(points, { width = 8, material: skin, turns = 2.4, phase = 0.3, seed = 1 } = {}) {
  const on = curve(points, 240);
  const surface = (u, v) => {
    const i = Math.min(239, Math.floor(v * 240));
    const f = v * 240 - i;
    const c = [0, 1].map((q) => lerp(on[i][q], on[i + 1][q], f));
    const a = on[Math.max(0, i - 3)];
    const b = on[Math.min(240, i + 4)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const angle = phase + v * turns * Math.PI + noise(v * 3, 0.5, seed) * 0.8;
    const s = (u - 0.5) * width * (1 - 0.12 * v);
    const bow = Math.cos((u - 0.5) * Math.PI) * width * 0.1;
    const across = s * Math.cos(angle) - bow * Math.sin(angle);
    return [c[0] - ((b[1] - a[1]) / l) * across, c[1] + ((b[0] - a[0]) / l) * across, s * Math.sin(angle) + bow * Math.cos(angle) + Math.sin(v * 7 + seed) * 5];
  };
  return model()
    .add(surface, {
      grid: [10, 260],
      material: skin,
      paint: (u, v, o) => {
        const edge = Math.abs(u - 0.5);
        o.tone = 0.05 * noise(u * 30, v * 3, seed) - 0.1 * smooth(0.42, 0.5, edge);
        o.hole = v > 0.955 + 0.09 * edge;
      },
    })
    .render({ ss: 2, reach: width * 0.5, inPlace: true });
}
