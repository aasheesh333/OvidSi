// Pieces for the journey family: mountain trees and rhododendron, bamboo and shells, turmeric and brass, henna, drums, coins.

import { TAU, W, clamp, fbm, lerp, makeCanvas, mix, noise, pixels, ramp, rgb, rng, smooth } from './core.js';
import { ball, blossom, leaf, widePetal } from './flora.js';
import { glow } from './fx.js';
import { walk } from './hanging.js';
import { brass, petalSkin, solid } from './materials.js';
import { chain, lathe, model, pose, tube } from './mesh.js';
import { relief } from './relief.js';

// ---- hills ----

/** A deodar cedar standing on (x, y): whorls of flat, drooping boughs, lit from the left. */
export function deodar(ctx, { x = 0, y = 0, h = 120, w = h * 0.25, color = '#2f4f4a', light = '#8fa98a', seed = 1, lean = 0 } = {}) {
  const r = rng(seed);
  const whorls = Math.round(10 + h / 13);
  const axis = (t) => x + lean * h * t;
  const shade = mix(color, '#081a1c', 0.4);
  // The dark heart of the tree, so that no sky shows between the boughs.
  ctx.fillStyle = mix(color, shade, 0.55);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.36, y - h * 0.08);
  ctx.lineTo(axis(1), y - h);
  ctx.lineTo(x + w * 0.36, y - h * 0.08);
  ctx.lineTo(x + h * 0.013, y);
  ctx.lineTo(x - h * 0.013, y);
  ctx.fill();
  const bough = (t, side, size) => {
    const reach = (w * (1 - t) ** 0.82 * size + h * 0.012) * side;
    const thick = (h / whorls) * r.range(0.8, 1.35);
    const fall = Math.abs(reach) * r.range(0.16, 0.4) + (1 - Math.abs(side)) * thick * 0.9;
    const root = y - h * (0.05 + 0.92 * t) + r.range(-0.3, 0.3) * thick;
    const top = (u) => [axis(t) + reach * u, root - thick * 0.45 * Math.sin(u * 2.3) + fall * u * u];
    const g = ctx.createLinearGradient(0, root - thick * 0.4, 0, root + fall + thick * 0.5);
    g.addColorStop(0, mix(color, light, clamp(0.34 - side * 0.36) * r.range(0.6, 1.1)));
    g.addColorStop(0.42, color);
    g.addColorStop(1, shade);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(...top(0));
    for (let k = 1; k <= 8; k++) ctx.lineTo(...top(k / 8));
    const tufts = Math.max(3, Math.round(Math.abs(reach) / (h * 0.02)));
    for (let k = tufts; k >= 0; k--) {
      const u = k / tufts;
      const [px, py] = top(u);
      const hang = thick * (0.25 + 0.75 * Math.sin(Math.PI * (1 - u * 0.84))) * r.range(0.45, 1.25);
      ctx.lineTo(px + r.range(-0.3, 0.3) * h * 0.01, py + hang);
      ctx.lineTo(px - (reach * 0.5) / tufts, py + hang * r.range(0.3, 0.6));
    }
    ctx.fill();
  };
  for (let i = 0; i < whorls; i++) {
    const t = (i + 0.5) / whorls;
    for (const side of [-0.62, 0.66, -1, 1, 0.3, -0.34, 0.06]) if (r.chance(0.94)) bough(t, side + r.range(-0.12, 0.12), r.range(0.68, 1.16));
  }
}
/**
 * A real range seen from afar: a field of heights is walked from front to back and lit from the left.
 * summits: [[x, distance 0..1, height], ...] in design units; y is the foot line. snow line and air colour the far ones.
 */
export function range(
  ctx,
  { y = 330, summits, rock = '#8292ae', shade = '#5f6c93', snow = '#fff4ea', air = '#f7dcc6', mist = 0.5, foot = 46, rough = 1, seed = 1 } = {},
) {
  const tall = Math.max(...summits.map((s) => s[2])) + 12;
  const depth = 150;
  const field = (x, z) => {
    const wx = x + fbm(x * 0.02, z * 0.02, { octaves: 2, seed }) * 22;
    const wz = z + fbm(x * 0.02, z * 0.02, { octaves: 2, seed: seed + 3 }) * 22;
    let body = 0;
    for (const [sx, sz, sh] of summits) {
      const d = Math.hypot((wx - sx) / 1.15, wz - sz * depth) / (sh * 0.95);
      body = Math.max(body, sh * Math.max(0, 1 - d) ** 1.18);
    }
    const crag = 1 - Math.abs(fbm(wx * 0.034, wz * 0.034, { octaves: 5, gain: 0.46, seed: seed + 7 })) * 2;
    return body + (crag - 0.45) * rough * (7 + body * 0.17);
  };
  const scale = 4;
  const wide = W * scale;
  const high = (tall + foot) * scale;
  const s = makeCanvas(wide, high);
  const g = s.getContext('2d');
  const img = g.createImageData(wide, high);
  const colour = [rock, shade, snow, air].map(rgb);
  for (let px = 0; px < wide; px++) {
    const x = px / scale;
    let free = high;
    for (let z = 0; z < depth && free > 0; z += 0.35) {
      const a = field(x, z);
      const top = Math.round((tall - a - z * 0.1) * scale);
      if (top >= free) continue;
      const dx = field(x + 2, z) - a;
      const dz = field(x, z + 2) - a;
      const light = clamp(0.5 + (0.55 * (dx * 0.62 + dz * 0.1)) / Math.sqrt(1 + (dx * dx + dz * dz) / 4));
      const white = smooth(0.1, 0.5, a / tall + 0.14 * noise(x * 0.14, z * 0.14, seed) - Math.hypot(dx, dz) * 0.02);
      const q = clamp(mist * (0.35 + 0.75 * smooth(0.75, 0, a / tall)));
      for (let py = Math.max(0, top); py < free; py++) {
        const low = smooth(foot * 1.9, foot * 0.7, tall + foot - py / scale);
        const i = (py * wide + px) * 4;
        for (let c = 0; c < 3; c++) {
          const stone = lerp(colour[1][c], colour[0][c], light);
          const ice = lerp(lerp(colour[1][c], colour[2][c], 0.42), colour[2][c], smooth(0.2, 0.75, light));
          img.data[i + c] = lerp(lerp(stone, ice, white), colour[3][c], clamp(q + low));
        }
        img.data[i + 3] = 255;
      }
      free = top;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(s, 0, y - tall, W, tall + foot);
}
/** One ruffled rhododendron bell turned towards (dx, dy) from the heart of its truss. */
const rhodoBell = (size, dx, dy, { base, tip }, seed) =>
  blossom(
    [
      {
        count: 5,
        length: size,
        width: size * 0.98,
        open: 54,
        curl: 42,
        cup: 0.55,
        ruffle: size * 0.07,
        waves: 2.6,
        notch: 0.14,
        shape: widePetal,
        loose: 0.06,
      },
    ],
    {
      material: petalSkin(base, tip, { occlude: 0.7 }),
      rand: rng(seed),
      tilt: 0.15 - dy * 0.95,
      turn: dx * 0.95,
      grid: [14, 14],
      paint: (u, v, o) => {
        const freckle = noise(u * 26, v * 20, seed) > 0.52 && v < 0.55 && v > 0.2;
        o.tone = -0.42 * (1 - v) ** 1.5 + 0.2 * smooth(0.6, 1, v) - (freckle ? 0.3 : 0);
      },
      extra: (m, whole) => {
        const thread = solid(mix(tip, '#ffffff', 0.6));
        const dust = solid('#6a2030');
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4;
          const q = size * 0.16;
          const at = (v) => [Math.cos(a) * q * v, Math.sin(a) * q * v + size * 0.1 * v * v, size * 0.78 * v];
          m.add((u, v) => at(v).map((c, k) => c + [Math.cos(u * TAU), Math.sin(u * TAU), 0][k] * size * 0.014), {
            grid: [5, 6],
            material: thread,
            move: whole,
          });
          const [x, y, z] = at(1);
          m.add(ball(size * 0.035), { grid: [6, 5], material: dust, move: chain(pose({ x, y, z }), whole) });
        }
      },
    },
  ).render({ reach: size * 0.35 });
/**
 * A rhododendron truss: a dome of bells on a collar of blunt, leathery leaves. bells 0 gives a resting shoot with one fat bud.
 * Returns an object with draw(ctx, x, y, { scale, shadow }).
 */
export function rhododendron({ size = 34, base = '#a3122e', tip = '#f0607a', green = '#48705a', seed = 1, leaves = 9, bells = 1 } = {}) {
  const r = rng(seed);
  const collar = Array.from({ length: leaves }, (_, i) => ({
    a: (i / leaves) * TAU + r.range(-0.24, 0.24),
    k: r.range(0.8, 1.14),
    sprite: leaf({
      size: size * 1.72,
      kind: 'plain',
      color: mix(green, '#93a873', r() * 0.35),
      bend: r.range(-0.35, 0.35),
      fold: 0.34,
      turn: r.range(-0.3, 0.3),
      seed: i + seed,
    }),
  }));
  const heads = [];
  if (bells)
    for (const [count, far, k] of [
      [7, 0.68, 1],
      [4, 0.36, 1.02],
      [1, 0.04, 0.98],
    ])
      for (let i = 0; i < count; i++) {
        const a = ((i + r.range(-0.2, 0.2)) / count) * TAU + count * 0.7;
        const q = far * r.range(0.9, 1.1);
        const [dx, dy] = [Math.cos(a) * q, Math.sin(a) * q];
        heads.push({
          x: dx * size,
          y: dy * size * 0.9,
          k: k * r.range(0.9, 1.08),
          sprite: rhodoBell(size * 0.56, dx, dy, { base, tip }, seed * 31 + heads.length),
        });
      }
  const bud = bells
    ? null
    : model()
        .add(
          lathe(
            [
              [0, -size * 0.34],
              [size * 0.1, -size * 0.28],
              [size * 0.19, -size * 0.1],
              [size * 0.16, size * 0.06],
              [0, size * 0.12],
            ],
            { wave: (a, v) => size * 0.012 * Math.sin(a * 5 + v * 8) },
          ),
          { grid: [40, 30], material: petalSkin(base, tip), move: pose({ rx: -0.5 }) },
        )
        .render({ reach: size * 0.1 });
  return {
    draw(ctx, x, y, { scale = 1, shadow = { dx: 2, dy: 3.4, blur: 3, alpha: 0.4 } } = {}) {
      for (const { a, k, sprite } of collar) sprite.draw(ctx, x, y, { rot: a, sx: k * scale * 0.78, sy: k * scale, shadow });
      for (const b of heads)
        b.sprite.draw(ctx, x + b.x * scale, y + b.y * scale, {
          scale: b.k * scale,
          shadow: { dx: 1, dy: 1.6, blur: 1.5, alpha: 0.42, color: '#3a0512' },
        });
      bud?.draw(ctx, x, y, { scale, shadow });
      return this;
    },
  };
}
/** Festoon lights: little glass bulbs in dark sockets along a cable. */
export function festoon(ctx, points, { step = 12, r = 2.2, glass = '#ffc766', cable = '#3c2a20', halo = 5 } = {}) {
  ctx.save();
  ctx.strokeStyle = cable;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.stroke();
  ctx.restore();
  walk(points, step, (x, y) => {
    glow(ctx, x, y + r * 2, r * halo, glass, 0.75);
    ctx.fillStyle = cable;
    ctx.fillRect(x - r * 0.36, y - 0.2, r * 0.72, r * 0.95);
    const g = ctx.createRadialGradient(x - r * 0.15, y + r * 2, 0, x, y + r * 1.9, r * 1.15);
    g.addColorStop(0, '#fffbe6');
    g.addColorStop(0.45, '#ffe9ae');
    g.addColorStop(1, glass);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.34, y + r * 0.7);
    ctx.bezierCurveTo(x - r * 1.2, y + r * 1.6, x - r * 0.9, y + r * 3, x, y + r * 3);
    ctx.bezierCurveTo(x + r * 0.9, y + r * 3, x + r * 1.2, y + r * 1.6, x + r * 0.34, y + r * 0.7);
    ctx.fill();
  });
}
/** A fern frond growing up from (x, y). */
export function fern(ctx, { x = 0, y = 0, length = 80, rot = 0, bend = 0.7, color = '#4b7250', light = '#b6c98a', pairs = 24, seed = 1 } = {}) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = 'round';
  let [px, py, a] = [0, 0, -Math.PI / 2];
  for (let i = 0; i < pairs; i++) {
    const t = i / pairs;
    a += bend / pairs;
    const [qx, qy] = [px + (Math.cos(a) * length) / pairs, py + (Math.sin(a) * length) / pairs];
    ctx.strokeStyle = mix(color, light, 0.35);
    ctx.lineWidth = lerp(1.5, 0.4, t);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(qx, qy);
    ctx.stroke();
    const l = length * 0.3 * Math.sin(Math.PI * clamp(0.14 + t * 0.84)) ** 0.9 * r.range(0.9, 1.1);
    for (const s of [1, -1]) {
      const b = a + s * 1.15;
      const g = ctx.createLinearGradient(qx, qy, qx + Math.cos(b) * l, qy + Math.sin(b) * l);
      g.addColorStop(0, mix(color, '#10241c', 0.3));
      g.addColorStop(1, mix(color, light, s < 0 ? 0.75 : 0.35));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(qx, qy);
      const [ex, ey] = [qx + Math.cos(b) * l, qy + Math.sin(b) * l + l * 0.12];
      const [nx, ny] = [-Math.sin(b) * length * 0.022, Math.cos(b) * length * 0.022];
      ctx.quadraticCurveTo((qx + ex) / 2 + nx, (qy + ey) / 2 + ny, ex, ey);
      ctx.quadraticCurveTo((qx + ex) / 2 - nx, (qy + ey) / 2 - ny, qx, qy);
      ctx.fill();
    }
    [px, py] = [qx, qy];
  }
  ctx.restore();
}

// ---- shore ----

/** A pole of bamboo from (0, 0) up to -h, with its joints. */
export function bamboo({ h = 300, r = 4.5, color = '#cfa25c', seed = 1, joint = 38, rot = 0 } = {}) {
  const rand = rng(seed);
  const joints = [];
  for (let y = joint * rand.range(0.4, 0.9); y < h; y += joint * rand.range(0.85, 1.15)) joints.push(y);
  const near = (y) => joints.reduce((best, j) => (Math.abs(j - y) < Math.abs(best - y) ? j : best), joints[0]) - y;
  return model()
    .add(
      (u, v) => {
        const y = v * h;
        const d = near(y);
        const q = r * (1 - 0.1 * v) * (1 + 0.16 * Math.exp(-((d / (r * 0.34)) ** 2)) - 0.05 * Math.exp(-(((d + r * 0.7) / (r * 0.3)) ** 2)));
        const a = (u - 0.5) * Math.PI;
        return [q * Math.sin(a), -y, q * Math.cos(a)];
      },
      {
        grid: [20, Math.round(h * 2)],
        material: solid(color, { shade: '#5a3016', light: '#ffe2a8', shine: 0.3, gloss: 22 }),
        move: pose({ rz: rot }),
        paint: (u, v, o) => {
          const d = near(v * h);
          o.tone = noise(u * 9, v * h * 0.03, seed) * 0.22 + (Math.abs(d) < r * 0.16 ? -0.5 : 0) - 0.16 * Math.exp(-((d / (r * 2.4)) ** 2));
        },
      },
    )
    .render({ reach: r, ss: 2 });
}
/** Where two poles cross: turns of cord. */
export function lashing({ w = 12, h = 11, color = '#e6cfa0', turns = 6 } = {}) {
  const m = model();
  const cord = solid(color, { shade: '#6b4526', shine: 0.05 });
  for (const s of [1, -1])
    for (let i = 0; i < turns; i++) {
      const k = ((i + 0.5) / turns - 0.5) * h;
      const line = Array.from({ length: 9 }, (_, j) => {
        const t = j / 8 - 0.5;
        return [t * w, k * 0.7 + s * t * h * 0.55, 3.4 * Math.cos(t * 2.8) + (s > 0 ? 1 : 0)];
      });
      m.add(tube(line, h / turns / 2.1), { grid: [8, 20], material: cord });
    }
  return m.render({ reach: 3 });
}
/** A leaf of the fan palm: pleated, its fingers parting towards the edge. The stalk ends at the origin. */
export function fanLeaf({
  r = 90,
  spread = 2.1,
  pleats = 22,
  color = '#4d7f5a',
  tip = '#d8cf86',
  stalk = 40,
  turn = 0,
  tilt = 0,
  seed = 1,
  droop = 0.2,
} = {}) {
  const rand = rng(seed);
  const reach = Array.from({ length: pleats }, () => rand.range(0.9, 1.06));
  const nod = Array.from({ length: pleats }, () => rand.range(0.5, 1.5));
  const skin = solid(color, { shade: mix(color, '#0d1f28', 0.62), light: mix(color, tip, 0.8), shine: 0.14, gloss: 18, wrap: 0.5, occlude: 0.72 });
  const move = pose({ rx: tilt, ry: turn });
  return model()
    .add(
      tube(
        [
          [0, stalk, -2],
          [0, stalk * 0.5, -1],
          [0, 0, 1],
        ],
        (t) => lerp(2, 1.3, t),
      ),
      { grid: [10, 30], material: skin, move },
    )
    .add(
      (u, v) => {
        const a = (u - 0.5) * 2 * spread;
        const i = Math.min(pleats - 1, Math.floor(u * pleats));
        const q = (u * pleats - i) * 2 - 1;
        const far = r * reach[i] * (0.8 + 0.2 * Math.cos(a * 0.7)) * v;
        const fall = droop * nod[i] * r * smooth(0.55, 1, v) ** 1.6 * 0.5;
        return [Math.sin(a) * far, -Math.cos(a) * far + fall, (1 - Math.abs(q)) * r * 0.06 * v - fall * 0.7];
      },
      {
        grid: [pleats * 8, 44],
        material: skin,
        move,
        paint: (u, v, o) => {
          const f = u * pleats;
          const q = Math.abs((f - Math.floor(f)) * 2 - 1);
          const split = smooth(0.52, 1, v);
          o.hole = q > 1 - split ** 1.5 * 1.02;
          o.tone = (f % 1 < 0.5 ? 0.1 : -0.12) + 0.42 * split - 0.3 * (1 - v) ** 3 + (q < 0.07 ? 0.18 : 0);
        },
      },
    )
    .render({ reach: r * 0.07, ss: 2 });
}
/** Frangipani: five waxy petals, overlapping like a pinwheel, golden at the throat. */
export function frangipani({ size = 14, rim = '#fffaf2', throat = '#ffb521', tilt = 0.3, turn = 0, roll = 0, seed = 1 } = {}) {
  const skin = petalSkin(throat, rim, { wrap: 0.62, shine: 0.16, gloss: 20 });
  return blossom(
    [
      {
        count: 5,
        length: size,
        width: size * 0.84,
        open: 72,
        curl: 22,
        cup: 0.5,
        twist: size * 0.16,
        base: size * 0.03,
        shape: widePetal,
        loose: 0.05,
      },
    ],
    {
      material: skin,
      rand: rng(seed),
      tilt,
      turn,
      roll,
      grid: [18, 20],
      paint: (u, v, o) => {
        o.tone = -0.62 * (1 - v) ** 1.7 + 0.16 * smooth(0.3, 0.8, v) + (Math.abs(u - 0.5) < 0.03 ? -0.05 : 0);
      },
    },
  ).render({ reach: size * 0.3 });
}
/** A scallop shell, hinge at the origin. */
export function scallop({ r = 16, color = '#f0b59c', light = '#fff3e6', ribs = 15, roll = 0, tilt = 0.25 } = {}) {
  const skin = solid(color, { shade: mix(color, '#6a2c33', 0.5), light, shine: 0.14, gloss: 24, wrap: 0.5 });
  const move = pose({ rz: roll, rx: -tilt });
  return model()
    .add(
      (u, v) => {
        const a = (u - 0.5) * 2.5;
        const rib = Math.abs(Math.cos(u * ribs * Math.PI));
        const edge = r * v * (1 - 0.1 * (a / 1.25) ** 2) * (1 + 0.03 * rib * v);
        return [
          Math.sin(a) * edge,
          -Math.cos(a) * edge,
          r * 0.42 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.02)) * Math.cos(a * 0.9) + rib * r * 0.035 * v,
        ];
      },
      {
        grid: [ribs * 8, 40],
        material: skin,
        move,
        paint: (u, v, o) => {
          o.tone = 0.3 * Math.sin(v * 19) * smooth(0.25, 0.7, v) * 0.5 + 0.28 * v - 0.16;
        },
      },
    )
    .add((u, v) => [(u - 0.5) * r * 0.72 * (1 - v * 0.35), -v * r * 0.24 + r * 0.06, r * 0.08 * Math.sin(u * Math.PI)], {
      grid: [20, 8],
      material: skin,
      move,
    })
    .render({ reach: r * 0.25 });
}
/** A turret shell lying on its side: a wound cone with soft whorls. */
export function turret({ size = 34, color = '#e7c39c', band = '#b8704e', roll = 0 } = {}) {
  const whorls = 6.5;
  return model()
    .add(
      (u, v) => {
        const t = v;
        const a = u * TAU;
        const f = t * whorls + u;
        const swell = Math.abs(Math.sin(Math.PI * (f - Math.floor(f))));
        const q = size * 0.24 * t ** 1.05 * (0.72 + 0.34 * swell ** 0.6);
        return [q * Math.cos(a), t * size - size / 2, q * Math.sin(a)];
      },
      {
        grid: [70, 150],
        material: solid(color, { light: '#fff6e8', shine: 0.24, gloss: 26 }),
        extra: [solid(band, { shine: 0.2 })],
        move: pose({ rz: roll }),
        paint: (u, v, o) => {
          const f = (v * whorls + u) % 1;
          if (f > 0.58 && f < 0.72 && noise(u * 14, v * 50, 3) > -0.15) o.material = 1;
        },
      },
    )
    .render({ reach: size * 0.1 });
}
/** A starfish with a beaded skin. */
export function starfish({ r = 18, color = '#e08a5c', roll = 0, seed = 1 } = {}) {
  const arm = (a) => {
    const q = Math.abs((((((a / TAU) * 5) % 1) + 1) % 1) - 0.5) * 2;
    return 0.27 + 0.73 * q ** 2.6;
  };
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const q = r * arm(a) * v ** 0.9;
        return [q * Math.cos(a), q * Math.sin(a), r * 0.26 * Math.sqrt(Math.max(0, 1 - v ** 2.2)) * (0.6 + 0.4 * (1 - v))];
      },
      {
        grid: [200, 40],
        material: solid(color, { shade: mix(color, '#5a1e1e', 0.55), light: '#ffe6c8', shine: 0.06 }),
        move: pose({ rz: roll }),
        paint: (u, v, o) => {
          const d = noise(Math.cos(u * TAU) * v * 20, Math.sin(u * TAU) * v * 20, seed);
          o.bump = Math.max(0, d) * 0.5;
          o.tone = d * 0.3;
        },
      },
    )
    .render({ reach: r * 0.25 });
}
/** A slender palm against the evening sky, its fronds rimmed with light. (x, y) is its foot, lean how far the crown drifts, in units of h. */
export function duskPalm(
  ctx,
  { x = 60, y = 420, h = 240, lean = 0.1, crown = 0.34, fronds = 13, color = '#4a2f5a', rim = '#ff9f6e', seed = 1 } = {},
) {
  const r = rng(seed);
  const at = (t) => [x + lean * h * (0.25 * t + 0.75 * t * t), y - h * t];
  const left = [];
  const right = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const [px, py] = at(t);
    const w = lerp(h * 0.019, h * 0.0095, t ** 0.5) + h * 0.014 * Math.exp(-t * 26) + (i % 2 ? h * 0.0012 : 0);
    left.push([px - w, py]);
    right.unshift([px + w, py]);
  }
  const [cx, cy] = at(1);
  const bark = ctx.createLinearGradient(x - h * 0.02, 0, x + h * 0.02, 0);
  bark.addColorStop(0, mix(color, rim, 0.7));
  bark.addColorStop(0.4, mix(color, rim, 0.16));
  bark.addColorStop(1, color);
  ctx.fillStyle = bark;
  ctx.beginPath();
  [...left, ...right].forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
  ctx.fill();
  ctx.lineCap = 'round';
  const order = Array.from({ length: fronds }, (_, i) => -Math.PI / 2 + ((i / (fronds - 1)) * 2 - 1) * 2 + r.range(-0.12, 0.12)).sort(
    (a, b) => Math.sin(b) - Math.sin(a),
  );
  for (const a of order) {
    const long = h * crown * r.range(0.84, 1.1);
    const fall = long * (0.36 + 0.2 * Math.abs(Math.cos(a))) * r.range(0.8, 1.15);
    const on = (t) => [cx + Math.cos(a) * long * t, cy + Math.sin(a) * long * 0.8 * t + fall * t * t];
    const lit = clamp(0.5 - Math.sin(a) * 0.3 - Math.cos(a) * 0.3);
    for (let i = 2; i < 44; i++) {
      const t = i / 44;
      const [px, py] = on(t);
      const [qx, qy] = on(t + 0.02);
      const d = Math.atan2(qy - py, qx - px);
      const l = long * 0.24 * Math.sin(Math.PI * (0.12 + t * 0.84)) * r.range(0.8, 1.1);
      for (const s of [1, -1]) {
        const b = d + s * (0.86 - t * 0.4);
        const up = s * Math.cos(d) < 0;
        ctx.strokeStyle = mix(color, rim, clamp((up ? 0.55 : 0.12) * lit + r.range(-0.08, 0.1)));
        ctx.lineWidth = h * 0.0052 * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          px + Math.cos(b) * l * 0.55,
          py + Math.sin(b) * l * 0.55,
          px + Math.cos(b) * l,
          py + Math.sin(b) * l + l * (up ? 0.3 : 0.18),
        );
        ctx.stroke();
      }
    }
    ctx.strokeStyle = mix(color, rim, 0.5 * lit + 0.1);
    ctx.lineWidth = h * 0.005;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) ctx[i ? 'lineTo' : 'moveTo'](...on(i / 20));
    ctx.stroke();
  }
}

// ---- morning of the haldi ----

/**
 * A wide brass bowl seen from a little above, its foot on the origin. fill: { material, heap, swirl, level }
 *   heap is how high the filling rises in the middle, swirl the depth of the furrow a finger left in a paste.
 */
export function brassBowl({ r = 60, h = r * 0.72, metal = brass(), fill, tilt = 0.5, beaded = true, foot = 0.5 } = {}) {
  const move = pose({ rx: -tilt });
  const m = model();
  m.add(
    lathe([
      [0, 0],
      [r * foot, 0],
      [r * foot * 1.04, -h * 0.06],
      [r * foot * 0.86, -h * 0.13],
      [r * 0.72, -h * 0.3],
      [r * 0.93, -h * 0.58],
      [r * 0.9, -h * 0.84],
      [r * 0.98, -h * 0.94],
      [r * 1.06, -h],
      [r * 1.05, -h * 1.05],
      [r * 0.94, -h * 1.02],
      [r * 0.86, -h * 0.86],
      [r * 0.8, -h * 0.6],
      [r * 0.5, -h * 0.34],
      [0, -h * 0.3],
    ]),
    {
      grid: [150, 130],
      material: metal,
      move,
      paint: (u, v, o) => {
        if (v > 0.24 && v < 0.33) o.bump = 0.5 * Math.abs(Math.sin(u * TAU * 22));
        else if (v > 0.12 && v < 0.24) o.bump = 0.25 * Math.max(0, Math.sin(u * TAU * 22));
        o.tone = noise(u * 24, v * 18, 4) * 0.12;
      },
    },
  );
  if (beaded)
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU;
      m.add(ball(r * 0.032), {
        grid: [10, 8],
        material: metal,
        move: chain(pose({ x: Math.cos(a) * r * 1.02, y: -h * 1.055, z: Math.sin(a) * r * 1.02 }), move),
      });
    }
  if (fill) {
    const { material: skin, heap = 0, swirl = 0, level = 0.8, seed = 1 } = fill;
    m.add(
      (u, v) => {
        const a = u * TAU;
        const q = v * r * lerp(0.7, 0.9, level);
        const lump = fbm(Math.cos(a) * v * 3 + seed, Math.sin(a) * v * 3, { octaves: 3, seed }) * h * 0.05 * (1 + heap);
        const groove = swirl * h * 0.07 * Math.sin(v * 15 + a) * smooth(1, 0.8, v) * smooth(0, 0.12, v);
        return [q * Math.cos(a), -h * level - heap * h * (1 - v) ** 1.25 - lump - groove, q * Math.sin(a)];
      },
      {
        grid: [120, 60],
        material: skin,
        move,
        paint: (u, v, o) => {
          o.tone = -0.2 * smooth(0.8, 1, v) + noise(u * 60, v * 40, 3) * (heap ? 0.12 : 0.03);
        },
      },
    );
  }
  return m.render({ reach: r * 0.2, ss: 2 });
}
/** A finger of fresh turmeric root. */
export function turmericRoot({ size = 30, seed = 1, roll = 0 } = {}) {
  const r = rng(seed);
  const skin = solid('#c98a3a', { shade: '#5e3112', light: '#f3cd84', shine: 0.04 });
  const flesh = solid('#f29a12', { light: '#ffd35a', shine: 0.1 });
  const m = model();
  const stub = (points, q) =>
    m.add((u, v) => tube(points, (t) => q * (0.85 + 0.2 * Math.sin(t * 5 + seed)) * Math.min(1, 7 * t + 0.35) * (t > 0.985 ? 0.02 : 1))(u, v), {
      grid: [26, 60],
      material: skin,
      extra: [flesh],
      move: pose({ rz: roll }),
      paint: (u, v, o) => {
        o.bump = 0.5 * Math.exp(-((((v * 8) % 1) - 0.5) ** 2) * 60);
        o.tone = noise(u * 8, v * 14, seed) * 0.3 - o.bump * 0.3;
        if (v > 0.965) o.material = 1;
      },
    });
  stub(
    [
      [-size * 0.5, size * 0.06, 0],
      [-size * 0.1, -size * 0.04, 2],
      [size * 0.5, size * 0.05, 0],
    ],
    size * 0.13,
  );
  stub(
    [
      [-size * 0.08, 0, 3],
      [size * 0.06, -size * r.range(0.22, 0.34), 4],
      [size * 0.16, -size * 0.42, 3],
    ],
    size * 0.095,
  );
  stub(
    [
      [size * 0.14, 0, 3],
      [size * 0.24, size * 0.2, 5],
      [size * 0.3, size * 0.32, 4],
    ],
    size * 0.08,
  );
  return m.render({ reach: size * 0.1 });
}

// ---- jewels ----

/** A round of metal or glass, centred on the origin: bangles, finger rings. studs are dots of another material around it. */
export function hoop({ r = 30, thick = 2.4, material, rx = 1.1, ry = 0, rz = 0, studs = 0, stud, twist = 0, flat = 1 } = {}) {
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const b = v * TAU;
        const q = thick * (1 + twist * 0.3 * Math.sin(b * 3 + a * 34));
        const d = r + q * Math.cos(b) * flat;
        return [d * Math.cos(a), q * Math.sin(b), d * Math.sin(a)];
      },
      {
        grid: [Math.max(60, Math.round(r * 5)), 20],
        material,
        extra: stud ? [stud] : [],
        move: pose({ rx, ry, rz }),
        paint: studs
          ? (u, v, o) => {
              const q = ((u * studs) % 1) - 0.5;
              const w = ((v + 0.5) % 1) - 0.5;
              if (Math.hypot((q * TAU * r) / studs, w * TAU * thick) < thick * 0.62) {
                o.material = 1;
                o.bump = 0.4;
              }
            }
          : undefined,
      },
    )
    .render({ reach: thick * 2 });
}
/** A polished stone in a collar of metal. cut: 'round', 'drop' or 'almond'. */
export function setStone({ r = 6, color = '#0c7a4c', metal, cut = 'round', roll = 0 } = {}) {
  const outline = (a) => {
    if (cut === 'almond') return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 1.1 * 0.6, Math.sin(a) * 1.15];
    if (cut === 'drop') return [Math.cos(a) * 0.78 * (1 - 0.42 * Math.max(0, -Math.sin(a))), Math.sin(a) * 1.1];
    return [Math.cos(a), Math.sin(a)];
  };
  const dome =
    (k, height, sink = 0) =>
    (u, v) => {
      const [x, y] = outline(u * TAU);
      return [x * r * k * v, y * r * k * v, sink + height * r * Math.sqrt(Math.max(0, 1 - v ** 2.4))];
    };
  const glass = solid(color, {
    shade: mix(color, '#02110c', 0.66),
    light: mix(color, '#e9ffe9', 0.62),
    metal: 0.5,
    contrast: 1.5,
    gloss: 70,
    shine: 0.95,
    occlude: 0.35,
  });
  const move = pose({ rz: roll });
  return model()
    .add(dome(1.26, 0.42), { grid: [60, 16], material: metal, move })
    .add(dome(1, 0.5, r * 0.14), {
      grid: [60, 18],
      material: glass,
      move,
      paint: (u, v, o) => {
        const facet = Math.cos(u * TAU * 8);
        o.tone = (v > 0.52 ? 0.24 * facet : 0.1) + 0.3 * (1 - v) * Math.sin(u * TAU + 0.8);
      },
    })
    .render({ reach: r * 0.5 });
}
/** A fine chain along points, every few links a pearl or bead from extras. */
export function fineChain(ctx, points, { link = 2.5, metal, extras = [], every = 7, shadow } = {}) {
  const open = hoop({ r: link * 0.62, thick: link * 0.19, material: metal, rx: Math.PI / 2 });
  const side = hoop({ r: link * 0.62, thick: link * 0.19, material: metal, rx: 1.0, ry: 0.3 });
  walk(points, link, (x, y, a, i) => (i % 2 ? open : side).draw(ctx, x, y, { rot: i % 2 ? 0 : a, shadow }));
  if (extras.length) walk(points, link * every, (x, y, a, i) => extras[i % extras.length].draw(ctx, x, y, { shadow }));
}
/** The front half of a broad bracelet seen from slightly above; the middle of its upper edge is at the origin. pattern: a weave() sampler. */
export function cuff({ r = 80, h = 24, dip = 18, material, inlay, pattern, repeat = 9 } = {}) {
  const at = (u, v, out = 0) => {
    const a = (u - 0.5) * 2.7;
    return [Math.sin(a) * (r + out), dip * (Math.cos(a) - 1) + v * h, Math.cos(a) * (r + out)];
  };
  const edge = (v) => [
    (u, w) => {
      const p = at(u, v);
      const b = w * TAU;
      return [p[0], p[1] + 1.5 * Math.sin(b), p[2] + 1.5 * Math.cos(b) + 0.6];
    },
    { grid: [160, 12], material },
  ];
  const sprite = model()
    .add((u, v) => at(u, v), {
      grid: [180, 50],
      material,
      extra: [inlay],
      paint: (u, v, o) => {
        const k = pattern(u * repeat, v);
        o.bump = k * 0.7;
        if (k < 0.3) o.material = 1;
      },
    })
    .add(...edge(0.02))
    .add(...edge(0.98))
    .render({ reach: 6 });
  return { sprite, at: (t, v) => at(t, v).slice(0, 2) };
}
/** A round looking glass: silvered, with a soft picture of the room in it. tint colours what it reflects. */
export function mirrorDisc({ r = 20, tint = '#9fd0b6', light = '#fbf6e8', seed = 1 } = {}) {
  const glass = solid(tint, { shade: mix(tint, '#1f4a3a', 0.6), light, metal: 0, shine: 0, wrap: 1, occlude: 0.3 });
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        return [Math.cos(a) * r * v, Math.sin(a) * r * v, r * 0.06 * Math.sqrt(Math.max(0, 1 - v * v))];
      },
      {
        grid: [70, 40],
        material: glass,
        paint: (u, v, o) => {
          const x = Math.cos(u * TAU) * v;
          const y = Math.sin(u * TAU) * v;
          const band = (x + y * 0.55) * 1.7;
          o.tone =
            0.75 * Math.exp(-((band + 0.55) ** 2) * 7) +
            0.5 * Math.exp(-((band - 0.35) ** 2) * 40) -
            0.5 * smooth(0.1, 1, band) +
            0.25 * noise(x * 2, y * 2, seed) -
            0.12;
        },
      },
    )
    .render({ reach: r * 0.12 });
}

// ---- the evening of music ----

/**
 * A dhol lying on its side, centred on the origin: a lacquered barrel, two skins, rope laced from rim to rim.
 * turn shows more of the right-hand skin (negative: of the left one), roll tips the whole drum.
 */
export function dhol({ length = 120, r = 42, color = '#8d1240', rope = '#f0d49a', metal, turn = 0.6, roll = -0.12, points = 11 } = {}) {
  const m = model();
  const move = chain(pose({ rz: Math.PI / 2 }), pose({ ry: turn, rx: -0.16 }), pose({ rz: roll }));
  const half = length / 2;
  const belly = (v) => r * (0.8 + 0.2 * Math.sin(Math.PI * v) ** 0.9);
  const lacquer = solid(color, { shade: mix(color, '#14041a', 0.72), light: mix(color, '#ffb0a0', 0.5), shine: 0.5, gloss: 34, metal: 0.16 });
  const cord = solid(rope, { shade: '#7a4a22', light: '#fff6dc', shine: 0.08 });
  m.add(
    (u, v) => {
      const a = u * TAU;
      return [belly(v) * Math.cos(a), lerp(-half, half, v), belly(v) * Math.sin(a)];
    },
    {
      grid: [150, 90],
      material: lacquer,
      extra: [cord, metal],
      move,
      paint: (u, v, o) => {
        const k = (((u * points) % 1) + 1) % 1;
        const zig = Math.abs(k - 0.5) * 2;
        const w = (v - 0.06) / 0.88;
        const slope = (TAU * r) / points / 2;
        const off = ((w - zig) * length * 0.88) / Math.hypot(1, (length * 0.88) / slope);
        if (w > 0 && w < 1 && Math.abs(off) < r * 0.032) {
          o.material = 1;
          o.bump = 0.9 * Math.cos((off / (r * 0.032)) * 1.4) + 0.2 * Math.sin(w * 90);
        } else {
          const d = Math.abs(v - 0.5) * length;
          const flower = Math.cos(u * TAU * 16) * 0.5 + 0.5;
          if (d < r * 0.05 || Math.abs(d - r * 0.3) < r * 0.035 || (d < r * 0.24 && d > r * 0.08 && flower > 0.52 + (d / r) * 1.5)) {
            o.material = 2;
            o.bump = 0.3;
          }
          o.tone =
            -0.5 * Math.exp(-(((Math.abs(off) - r * 0.05) / (r * 0.05)) ** 2)) * (w > 0 && w < 1 ? 0.6 : 0) -
            0.3 * smooth(0.42, 0.5, Math.abs(v - 0.5));
        }
      },
    },
  );
  const skin = solid('#f2dfc0', { shade: '#94663f', light: '#fffaf0', shine: 0.12, wrap: 0.5 });
  const ink = solid('#2a1a1c', { light: '#7a5a50', shine: 0.3 });
  for (const s of [-1, 1]) {
    m.add((u, v) => [r * 0.8 * v * Math.cos(u * TAU), s * (half + r * 0.03 * (1 - v)), r * 0.8 * v * Math.sin(u * TAU)], {
      grid: [80, 40],
      material: skin,
      extra: [ink],
      move,
      paint: (u, v, o) => {
        if (v < 0.34) o.material = 1;
        o.tone = v < 0.34 ? 0.1 * Math.sin(v * 60) : 0.06 * Math.sin(v * 46) - 0.3 * smooth(0.86, 1, v);
      },
    });
    // The hoop that holds the skin, bound with cord.
    m.add(
      (u, v) => {
        const a = u * TAU;
        const b = v * TAU;
        const q = r * 0.07 * (1 + 0.14 * Math.sin(a * 44 + b * 2));
        const d = r * 0.83 + q * Math.cos(b);
        return [d * Math.cos(a), s * (half - r * 0.03) + q * 1.25 * Math.sin(b), d * Math.sin(a)];
      },
      { grid: [200, 14], material: cord, move },
    );
  }
  return m.render({ reach: r * 0.2, ss: 2 });
}
/** A curved beating stick with a silk-bound grip. */
export function drumstick({ length = 90, color = '#b9793f', grip = '#f2a51e', hook = 0.3 } = {}) {
  const points = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [length * (t - 0.5), -hook * length * smooth(0.62, 1, t) ** 1.4, 0];
  });
  return model()
    .add(
      tube(points, (t) => length * (0.022 + 0.012 * smooth(0.8, 1, t))),
      {
        grid: [20, 70],
        material: solid(color, { light: '#ffe0b0', shine: 0.3 }),
        extra: [solid(grip, { shine: 0.2 })],
        paint: (u, v, o) => {
          if (v < 0.26) {
            o.material = 1;
            o.bump = 0.5 * Math.abs(Math.sin(v * 90));
          }
        },
      },
    )
    .render({ reach: 4 });
}
/** A fountain of cold sparks standing on (x, y). */
export function sparkFountain(ctx, x, y, { h = 120, w = 34, count = 260, color = '#ffc35a', seed = 1 } = {}) {
  const r = rng(seed);
  glow(ctx, x, y - h * 0.35, h * 0.75, color, 0.42);
  glow(ctx, x, y - h * 0.12, h * 0.32, '#fff0c0', 0.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const side = r.around(0, 1);
    const reach = h * r.range(0.3, 1) * (1 - 0.35 * Math.abs(side));
    const at = (t) => [x + side * w * t, y - reach * (1.9 * t - 0.9 * t * t) * (1 - 0.1 * t)];
    const t = r() ** 0.7;
    const [ax, ay] = at(t);
    const [bx, by] = at(Math.min(1, t + r.range(0.03, 0.12)));
    ctx.globalAlpha = (1 - t * 0.7) * r.range(0.4, 1);
    ctx.strokeStyle = mix(color, '#fffbe8', clamp(1 - t * 1.1));
    ctx.lineWidth = r.range(0.35, 1) * (1 - t * 0.4);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- a tray of good wishes, seen from above ----

/** Silk lying in soft folds under the light. folds: [[x, y, angle, width, height, length], ...] ridges across an otherwise gentle swell. */
export function layingSilk({ w = W, h = 560, stops, folds = [], swell = 9, seed = 1 } = {}) {
  const table = ramp(stops);
  const high = (x, y) => {
    let z = fbm(x * 0.008 + seed, y * 0.006, { octaves: 3, seed }) * swell * 3;
    for (const [fx, fy, angle, width, height, length] of folds) {
      const dx = x - fx;
      const dy = y - fy;
      const along = dx * Math.cos(angle) + dy * Math.sin(angle);
      const bend = noise(along * 0.012, fx * 0.1, seed + 2) * width * 1.6;
      const across = (-dx * Math.sin(angle) + dy * Math.cos(angle) + bend) / width;
      z += height * Math.exp(-across * across * (across > 0 ? 2.4 : 0.9)) * Math.exp(-((along / length) ** 2));
    }
    return z;
  };
  return pixels(w, h, (x, y) => {
    const z = high(x, y);
    const gx = (high(x + 1.5, y) - z) / 1.5;
    const gy = (high(x, y + 1.5) - z) / 1.5;
    const n = 1 / Math.hypot(gx, gy, 1);
    const light = (gx * 0.52 + gy * 0.62 + 0.72) * n;
    const gleam = Math.max(0, (gx * 0.3 + gy * 0.36 + 0.93) * n) ** 30;
    const thread = (Math.sin(x * 5.4) + Math.sin(y * 5.4)) * 0.006;
    const k = Math.round(clamp(0.5 + (light - 0.72) * 0.92 + (gleam - 0.6) * 0.16 + thread) * 255) * 3;
    return [table[k], table[k + 1], table[k + 2]];
  });
}
/** A besan laddoo: a grainy golden ball with slivers of pistachio. */
export function laddoo({ r = 14, color = '#eda023', seed = 1 } = {}) {
  const rand = rng(seed);
  const m = model().add(
    (u, v) => {
      const a = u * TAU;
      const b = v * Math.PI;
      const q = r * (1 + 0.03 * noise(Math.cos(a) * 3, b * 3, seed));
      return [q * Math.sin(b) * Math.cos(a), -q * Math.cos(b), q * Math.sin(b) * Math.sin(a)];
    },
    {
      grid: [70, 50],
      material: solid(color, { shade: '#8a4208', light: '#ffdf86', shine: 0.12, gloss: 16, wrap: 0.5 }),
      paint: (u, v, o) => {
        const d = noise(u * 44, v * 24, seed) + 0.6 * noise(u * 90, v * 46, seed + 2);
        o.bump = d * 0.5;
        o.tone = d * 0.22;
      },
    },
  );
  const nut = solid('#7fa348', { light: '#d8e8a0' });
  for (let i = 0; i < 5; i++) {
    const a = rand() * TAU;
    const q = r * 0.34 * rand();
    m.add(ball(r * 0.13), {
      grid: [10, 8],
      material: nut,
      move: chain(
        pose({ s: 1 }),
        ([x, y, z]) => [x * 1.9, y * 0.7, z],
        pose({ rz: rand() * 3, x: Math.cos(a) * q - r * 0.1, y: Math.sin(a) * q - r * 0.12, z: r * 0.97 }),
      ),
    });
  }
  return m.render({ reach: r * 0.3 });
}
/** A flat sweet cut to a shape and lying on the page at (x, y). leaf: silver or gold laid on top; nuts scattered over it. */
export function slab(ctx, { x, y, size = 16, rot = 0, cut = 'diamond', color = '#f3e2bd', leafing, nuts, seed = 1, shadow }) {
  const r = rng(seed);
  const corners =
    cut === 'diamond'
      ? [
          [0, -1.05],
          [0.7, 0],
          [0, 1.05],
          [-0.7, 0],
        ]
      : [
          [-0.8, -0.8],
          [0.8, -0.8],
          [0.8, 0.8],
          [-0.8, 0.8],
        ];
  const at = ([a, b], k = 1) => [x + (a * Math.cos(rot) - b * Math.sin(rot)) * size * k, y + (a * Math.sin(rot) + b * Math.cos(rot)) * size * k];
  const trace = (g, k) => {
    g.beginPath();
    corners.forEach((c, i) => g[i ? 'lineTo' : 'moveTo'](...at(c, k)));
    g.closePath();
  };
  const piece = relief({ x: x - size * 1.3, y: y - size * 1.3, w: size * 2.6, h: size * 2.6, ss: 3 }).raise(
    (g) => {
      trace(g, 0.92);
      g.lineWidth = size * 0.14;
      g.fill();
      g.stroke();
    },
    { height: size * 0.26, bevel: size * 0.14, edge: 'soft' },
  );
  if (leafing)
    piece.inlay((g) => {
      g.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        const q = (0.34 + 0.22 * r()) * (cut === 'diamond' ? 1 : 1.2);
        g[i ? 'lineTo' : 'moveTo'](...at([Math.cos(a) * q * (cut === 'diamond' ? 0.8 : 1), Math.sin(a) * q * 1.1]));
      }
      g.fill();
    }, 1);
  if (nuts)
    for (let i = 0; i < 7; i++) {
      const [nx, ny] = at([r.range(-0.42, 0.42), r.range(-0.42, 0.42)]);
      const a = r() * 3;
      piece.raise(
        (g) => {
          g.beginPath();
          g.ellipse(nx, ny, size * 0.15, size * 0.06, a, 0, TAU);
          g.fill();
        },
        { height: size * 0.06, bevel: size * 0.05, material: 2 },
      );
    }
  piece.age((px, py) => noise(px * 1.3, py * 1.3, seed) * 0.1);
  piece
    .render([solid(color, { shine: 0.08, wrap: 0.5 }), leafing ?? solid(color), solid(nuts ?? color, { light: '#f2f0b8' })], { reach: size * 0.3 })
    .draw(ctx, 0, 0, { shadow });
}
/** A struck gold coin with a lotus on it, r its radius. */
export function lotusCoin({ r = 20, metal } = {}) {
  const c = r + 2;
  const disc = (q) => (g) => {
    g.beginPath();
    g.arc(0, 0, q, 0, TAU);
    g.fill();
  };
  const coin = relief({ x: -c, y: -c, w: c * 2, h: c * 2, ss: 3 })
    .raise(disc(r), { height: 1.6, bevel: 1 })
    .engrave(disc(r * 0.88), { depth: 0.7, bevel: 0.5 })
    .raise(
      (g) => {
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * TAU;
          g.beginPath();
          g.arc(Math.cos(a) * r * 0.79, Math.sin(a) * r * 0.79, r * 0.036, 0, TAU);
          g.fill();
        }
      },
      { height: 0.5, bevel: 0.5 },
    );
  const petalPath = (g, a, long, wide) => {
    g.save();
    g.translate(0, r * 0.3);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(wide, -long * 0.35, wide * 0.8, -long * 0.75, 0, -long);
    g.bezierCurveTo(-wide * 0.8, -long * 0.75, -wide, -long * 0.35, 0, 0);
    g.fill();
    g.restore();
  };
  for (const [a, long, wide] of [
    [1.45, 0.66, 0.2],
    [-1.45, 0.66, 0.2],
    [0.98, 0.74, 0.22],
    [-0.98, 0.74, 0.22],
    [0.5, 0.82, 0.23],
    [-0.5, 0.82, 0.23],
    [0, 0.88, 0.24],
  ])
    coin.raise((g) => petalPath(g, a, long * r, wide * r), { height: 0.75, bevel: 1.3, inside: true });
  return coin.render(metal, { reach: 4 });
}
