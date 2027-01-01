// Flames, diyas, standing lamps, hanging lanterns, chandeliers, string lights. Metal is turned on the lathe; light is laid over it.

import { TAU, clamp, mix, noise, rgba, rng, smooth } from './core.js';
import { ball } from './flora.js';
import { glow } from './fx.js';
import { walk } from './hanging.js';
import { brass, gem, glowing, gold, solid } from './materials.js';
import { lathe, model, pose } from './mesh.js';
import { petalRing } from './pillars.js';

/** A living flame standing on (x, y). h is its height. lean tips it with the draught. */
export function flame(ctx, x, y, h = 14, { lean = 0.08, halo = 1, warm = '#ff9a2e' } = {}) {
  if (halo) {
    glow(ctx, x, y - h * 0.5, h * 3.4 * halo, warm, 0.42);
    glow(ctx, x, y - h * 0.5, h * 1.3 * halo, '#ffd37a', 0.6);
  }
  const tear = (k, w, color, a) => {
    const q = h * k;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= a;
    ctx.beginPath();
    ctx.moveTo(q * lean * 2, -q);
    ctx.bezierCurveTo(q * lean + q * w * 0.25, -q * 0.66, q * w, -q * 0.42, q * w * 0.72, -q * 0.14);
    ctx.bezierCurveTo(q * w * 0.5, q * 0.04, -q * w * 0.5, q * 0.04, -q * w * 0.72, -q * 0.14);
    ctx.bezierCurveTo(-q * w, -q * 0.42, q * lean - q * w * 0.25, -q * 0.66, q * lean * 2, -q);
    const g = ctx.createLinearGradient(0, 0, 0, -q);
    color.forEach((c, i) => g.addColorStop(i / (color.length - 1), c));
    ctx.fillStyle = g;
    ctx.filter = `blur(${h * 0.02 * ctx.getTransform().a}px)`;
    ctx.fill();
    ctx.restore();
  };
  tear(1, 0.3, ['rgba(226,92,18,.85)', '#ff9d24', '#ffb92f', 'rgba(255,214,110,.9)'], 0.95);
  tear(0.76, 0.21, ['#ffb63a', '#ffe27c', '#fff3b4'], 0.95);
  tear(0.48, 0.13, ['#fff0b8', '#ffffff', '#fffbe0'], 1);
  ctx.save();
  ctx.globalAlpha *= 0.35;
  ctx.fillStyle = '#5b6fd6';
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.03, h * 0.06, h * 0.05, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
/** A little oil lamp seen from just above; its foot rests on the origin. Light it with lightDiya(). */
export function diya({
  size = 26,
  material = solid('#a4552c', { shine: 0.1, gloss: 20 }),
  rim = gold.k22(),
  oil = glowing(['#7a3608', '#c9781c', '#ffd27a']),
} = {}) {
  const r = size / 2;
  const spout = (a) => {
    const d = Math.cos(a - Math.PI / 2);
    return 1 + 0.34 * Math.max(0, d) ** 6;
  };
  const k = (v) => v * r;
  const m = model();
  const move = pose({ rx: -0.52 });
  const shape = (profile) => {
    const f = lathe(profile);
    return (u, v) => {
      const [x, y, z] = f(u, v);
      const s = spout(Math.atan2(z, x));
      return [x * s, y - (s - 1) * k(0.3), z * s];
    };
  };
  m.add(
    shape([
      [k(0.4), 0],
      [k(0.46), -k(0.05)],
      [k(0.74), -k(0.24)],
      [k(0.95), -k(0.5)],
      [k(0.98), -k(0.56)],
    ]),
    {
      grid: [90, 30],
      material,
      move,
      paint: (u, v, o) => {
        o.bump = v > 0.35 && v < 0.75 ? 0.25 * Math.max(0, Math.sin(u * TAU * 12)) : 0;
      },
    },
  );
  m.add(
    shape([
      [k(0.94), -k(0.55)],
      [k(1), -k(0.58)],
      [k(1), -k(0.62)],
      [k(0.9), -k(0.61)],
    ]),
    { grid: [90, 10], material: rim, move },
  );
  m.add(
    shape([
      [k(0.9), -k(0.61)],
      [k(0.72), -k(0.4)],
      [k(0.5), -k(0.32)],
    ]),
    { grid: [70, 12], material, move },
  );
  m.add(
    shape([
      [k(0.8), -k(0.47)],
      [k(0.4), -k(0.46)],
      [0, -k(0.46)],
    ]),
    {
      grid: [60, 8],
      material: oil,
      move,
      paint: (u, v, o) => {
        o.tone = -0.3 + 0.3 * v;
      },
    },
  );
  return m.render({ reach: r * 0.5 });
}
/** Draw a diya and its flame, with light pooling around it. */
export function lightDiya(
  ctx,
  sprite,
  x,
  y,
  { scale = 1, flameH = sprite.w * 0.5, pool = 1, shadow = { dx: 1.5, dy: 2, blur: 3, alpha: 0.5 }, lean } = {},
) {
  if (pool) glow(ctx, x, y, sprite.w * scale * 1.5 * pool, '#ff9d3c', 0.5, { flat: 0.45 });
  sprite.draw(ctx, x, y, { scale, shadow });
  flame(ctx, x, y - sprite.h * scale * 0.06, flameH * scale, { lean });
}
/** A standing brass lamp: tiers of wick plates on a turned stem. Returns { sprite, wicks: [[x, y], ...] } relative to its foot. */
export function standingLamp({ h = 120, tiers = 1, material = brass(), wicks = 5 } = {}) {
  const k = h / 120;
  const P = [];
  const add = (...rows) => rows.forEach(([a, b]) => P.push([a * k, -b * k]));
  add([0, 0], [20, 0], [20.5, 2], [17, 4], [12, 7], [6, 10], [4.4, 13], [7, 16], [4, 19], [3, 24], [5, 27], [3, 30]);
  const plates = [];
  const top = 92;
  const step = tiers > 1 ? 24 : 0;
  const first = top - step * (tiers - 1);
  for (let y = 36; y < first - 10; y += 14) add([2.6, y], [4.6, y + 3], [5.4, y + 5], [4.2, y + 7], [2.6, y + 10]);
  for (let i = 0; i < tiers; i++) {
    const y = first + i * step;
    const r = 19 - i * 4;
    plates.push([r, y]);
    add([2.8, y - 7], [4, y - 4], [r * 0.7, y - 2], [r, y], [r + 0.6, y + 1.8], [r - 0.8, y + 1.6], [r * 0.6, y + 0.2], [4, y + 0.6], [2.8, y + 4]);
  }
  add([2.4, top + 9], [5.4, top + 13], [5.8, top + 16], [2.4, top + 20], [3, top + 21.6], [1.2, top + 24], [0, top + 30]);
  const tilt = 0.2;
  const sprite = model()
    .add(lathe(P, { smoothed: false, wave: (a, v, y) => petalRing(a, -y / k, { y0: 9, y1: 1.5, count: 14, depth: 0.9 * k }) }), {
      grid: [110, 420],
      material,
      move: pose({ rx: -tilt }),
    })
    .render({ reach: 9 * k, ss: 3 });
  const points = plates.flatMap(([r, y]) =>
    Array.from({ length: wicks }, (_, i) => {
      const a = Math.PI * (0.06 + (0.88 * i) / Math.max(1, wicks - 1));
      return [-Math.cos(a) * r * k * 0.97, (-y - 1.4) * k * Math.cos(tilt) + Math.sin(a) * r * k * Math.sin(tilt)];
    }),
  );
  return { sprite, wicks: points };
}

const PANES = {
  star: (u, v) => {
    const x = (u - 0.5) * 2;
    const y = (v - 0.5) * 3;
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    return r < 0.56 + 0.2 * Math.cos(a * 8) && r > 0.16;
  },
  arch: (u, v) => {
    const x = Math.abs(u - 0.5) * 2;
    return x < 0.62 && v > 0.1 + 0.28 * (x / 0.62) ** 2 && v < 0.9 && !(Math.abs(x) < 0.07) && !(Math.abs(v - 0.58) < 0.03);
  },
  lattice: (u, v) => {
    const a = (u * 3 + v * 4) % 1;
    const b = (((u * 3 - v * 4) % 1) + 1) % 1;
    return u > 0.1 && u < 0.9 && v > 0.06 && v < 0.94 && a > 0.16 && b > 0.16;
  },
};
/**
 * A pierced metal lantern with warm glass, hanging from the origin. pane: 'star' | 'arch' | 'lattice'. Draw with hangLantern() for its light.
 * glass: list of colours from edge to middle of the light.
 */
export function lantern({
  h = 80,
  sides = 8,
  pane = 'arch',
  material = gold.k18(),
  glass = ['#a8480c', '#f0902a', '#ffce74', '#fff4d2'],
  chain = 30,
  turn = 0.2,
} = {}) {
  const k = h / 80;
  const y = (v) => chain + v * k;
  const light = glowing(glass);
  const facet = (amount) => (a) => {
    const q = (((((a / TAU) * sides + turn) % 1) + 1) % 1) - 0.5;
    return amount * (Math.cos(Math.PI / sides) / Math.cos((q * TAU) / sides) - 1);
  };
  const m = model();
  const move = pose({ y: 0, rx: 0 });
  const body = 15 * k;
  if (chain)
    for (let i = 0; i < chain / (3.4 * k); i++)
      m.add(
        (u, v) => {
          const a = u * TAU;
          const b = v * TAU;
          const r = 1.1 * k + 0.32 * k * Math.cos(b);
          const flat = i % 2 ? 0.25 : 1;
          return [r * Math.cos(a) * flat, i * 3.4 * k + r * 1.7 * Math.sin(a), 0.32 * k * Math.sin(b) + r * Math.cos(a) * (1 - flat)];
        },
        { grid: [14, 6], material },
      );
  m.add(
    lathe(
      [
        [0, y(0)],
        [2, y(1)].map((v, i) => (i ? v : v * k)),
        [1.2 * k, y(4)],
        [3.4 * k, y(6)],
        [1.6 * k, y(8)],
        [4 * k, y(10)],
        [9 * k, y(14)],
        [13.4 * k, y(20)],
        [14.4 * k, y(25)],
        [12.6 * k, y(27)],
        [17 * k, y(29)],
        [17.4 * k, y(31)],
        [15 * k, y(32)],
      ],
      { wave: (a, v, yy) => (yy > y(10) && yy < y(25) ? 0.7 * k * Math.abs(Math.sin(a * sides)) : 0) },
    ),
    {
      grid: [150, 90],
      material,
      extra: [light],
      paint: (u, v, o) => {
        const q = ((((u - 0.25) * sides * 2) % 1) + 1) % 1;
        const t = (v - 0.5) / 0.16;
        if (Math.abs(t) < 1 && Math.hypot((q - 0.5) * 2.4, t) < 0.62) {
          o.material = 1;
          o.tone = -0.1;
        }
      },
    },
  );
  m.add(
    (u, v) => {
      const a = (u - 0.25) * TAU;
      const r = body + facet(body)(a) + 0.02;
      return [r * Math.cos(a), y(32 + v * 30), r * Math.sin(a)];
    },
    {
      grid: [160, 40],
      material,
      extra: [light],
      move,
      paint: (u, v, o) => {
        const q = ((((u - 0.25) * sides + turn) % 1) + 1) % 1;
        const rim = q < 0.07 || q > 0.93;
        if (!rim && PANES[pane](q, v)) {
          o.material = 1;
          o.tone = 0.3 * (1 - Math.hypot((q - 0.5) * 1.5, (v - 0.55) * 1.3)) - 0.16 + 0.06 * noise(u * 30, v * 9);
        } else {
          o.bump = rim ? 0.5 : 0;
          o.tone = rim ? 0 : -0.24;
        }
      },
    },
  );
  m.add(
    lathe([
      [15 * k, y(62)],
      [17.4 * k, y(63)],
      [17 * k, y(65)],
      [13 * k, y(67)],
      [10 * k, y(71)],
      [4 * k, y(75)],
      [2 * k, y(76.5)],
      [3 * k, y(78)],
      [0, y(82)],
    ]),
    { grid: [110, 60], material },
  );
  return m.render({ reach: 6 * k });
}
/** Draw a lantern with the light it throws. */
export function hangLantern(ctx, sprite, x, y, { scale = 1, light = 1, color = '#ffa63d', shadow, alpha = 1, blur = 0, rot = 0 } = {}) {
  const cy = y + sprite.h * scale * 0.68;
  const r = sprite.w * scale;
  if (light) glow(ctx, x, cy, r * 3.1, color, 0.42 * light);
  sprite.draw(ctx, x, y, { scale, shadow, alpha, blur, rot });
  if (light) {
    glow(ctx, x, cy, r * 1.15, '#ffd68c', 0.3 * light);
    glow(ctx, x, cy, r * 0.5, '#fff2cf', 0.16 * light);
  }
}
/** A round paper or silk lantern hanging from the origin; it glows softly all over. */
export function paperLantern({ r = 20, color = '#e8543a', ribs = 14, cord = 20, squash = 0.86 } = {}) {
  const skin = glowing([mix(color, '#3a0a12', 0.6), mix(color, '#5a1010', 0.2), color, mix(color, '#ffe0a0', 0.55), '#fff1cc']);
  const m = model();
  m.add((u, v) => [0.4 * Math.cos(u * TAU), v * (cord + 1), 0.4 * Math.sin(u * TAU)], { grid: [6, 4], material: gold.k22() });
  m.add(
    (u, v) => {
      const a = u * TAU;
      const b = 0.12 + v * (Math.PI - 0.24);
      const q = r * Math.sin(b) * (1 + 0.012 * Math.sin(v * ribs * TAU));
      return [q * Math.cos(a), cord + r * squash * (1 - Math.cos(b)), q * Math.sin(a)];
    },
    {
      grid: [60, 120],
      material: skin,
      paint: (u, v, o) => {
        const line = Math.abs(((v * ribs) % 1) - 0.5) * 2;
        o.tone = 0.5 * Math.sin(Math.PI * clamp(v * 1.05)) - 0.44 - 0.14 * smooth(0.8, 1, line);
      },
    },
  );
  for (const yy of [0.01, 1.98])
    m.add(
      lathe([
        [0, 0],
        [r * 0.3, 0],
        [r * 0.32, r * 0.06],
        [r * 0.28, r * 0.1],
        [0, r * 0.1],
      ]),
      { grid: [40, 16], material: gold.k22(), move: pose({ y: cord + r * squash * yy - r * 0.03 }) },
    );
  return m.render({ reach: r * 0.3 });
}
/** A crystal chandelier hanging from the origin: a turned stem, curved arms, candles and falling strings of crystal. */
export function chandelier(
  ctx,
  { x = 195, y = 0, w = 170, chain = 30, arms = 8, material = gold.k18(), crystal = gem('#e9dccb', { gloss: 90 }), light = 1, strings = 3 } = {},
) {
  const k = w / 170;
  const m = model();
  const yy = (v) => chain + v * k;
  m.add((u, v) => [0.9 * k * Math.cos(u * TAU), v * chain, 0.9 * k * Math.sin(u * TAU)], { grid: [8, 4], material });
  m.add(
    lathe([
      [0, yy(0)],
      [3 * k, yy(2)],
      [1.6 * k, yy(8)],
      [7 * k, yy(16)],
      [3 * k, yy(24)],
      [2.4 * k, yy(34)],
      [6 * k, yy(42)],
      [10 * k, yy(50)],
      [5 * k, yy(60)],
      [2 * k, yy(66)],
      [4 * k, yy(70)],
      [0, yy(78)],
    ]),
    { grid: [50, 110], material },
  );
  const cups = [];
  const drop = [];
  const pearlSprite = model()
    .add(ball(1.25 * k), { grid: [12, 10], material: crystal })
    .render({ reach: 1 });
  for (let i = 0; i < arms; i++) {
    const a = ((i + 0.5) / arms) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const R = w * 0.46;
    const lift = -s * 9 * k * -1;
    const at = (t) => {
      const r = R * t;
      const h = yy(46) + k * (20 * Math.sin(t * Math.PI * 0.9) - 22 * t * t) + lift * t;
      return [r * c, h, r * s];
    };
    m.add(
      (u, v) => {
        const p = at(v);
        const q = (1.9 - v * 0.7) * k;
        return [p[0] - s * q * Math.cos(u * TAU), p[1] + q * Math.sin(u * TAU), p[2] + c * q * Math.cos(u * TAU)];
      },
      { grid: [10, 30], material },
    );
    const e = at(1);
    cups.push(e);
    m.add(
      lathe([
        [0, 0],
        [6.4 * k, -1 * k],
        [6.6 * k, -2 * k],
        [2.4 * k, -2.4 * k],
        [2.2 * k, -11 * k],
        [0, -11 * k],
      ]),
      {
        grid: [28, 30],
        material: material,
        extra: [solid('#fff4df', { wrap: 0.8 })],
        paint: (u, v, o) => {
          if (v > 0.52) o.material = 1;
        },
        move: pose({ x: e[0], y: e[1], z: e[2] }),
      },
    );
  }
  const sprite = m.render({ reach: 8 * k });
  if (light) glow(ctx, x, y + yy(38), w * 0.95, '#ffc26a', 0.34 * light);
  sprite.draw(ctx, x, y);
  cups.sort((p, q) => p[0] - q[0]);
  for (let s = 0; s < strings; s++)
    for (let i = 0; i < cups.length - 1; i++) {
      const [ax, ay] = cups[i];
      const [bx, by] = cups[i + 1];
      const pts = [];
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        pts.push([x + ax + (bx - ax) * t, y + ay + (by - ay) * t + (10 + s * 11) * k * 4 * t * (1 - t)]);
      }
      walk(pts, 3 * k, (px, py) => pearlSprite.draw(ctx, px, py, { alpha: 0.92 }));
    }
  cups.forEach(([cx, cy]) => {
    drop.push([cx, cy]);
    for (let j = 1; j <= 4; j++) pearlSprite.draw(ctx, x + cx, y + cy + j * 3.1 * k, { scale: j === 4 ? 1.5 : 0.9 });
  });
  drop.forEach(([cx, cy]) => flame(ctx, x + cx, y + cy - 11 * k, 9 * k, { halo: light, lean: 0 }));
  return sprite;
}
/** Small bulbs along a wire. */
export function fairyLights(ctx, points, { step = 9, r = 1.3, colors = ['#ffd98a'], wire = '#3a2a22', halo = 6, seed = 1 } = {}) {
  const rand = rng(seed);
  ctx.save();
  ctx.strokeStyle = rgba(wire, 0.7);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.stroke();
  ctx.restore();
  walk(points, step, (x, y) => {
    const c = rand.pick(colors);
    const s = r * rand.range(0.8, 1.15);
    glow(ctx, x, y + s, s * halo, c, 0.6);
    ctx.save();
    ctx.fillStyle = mix(c, '#ffffff', 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y + s, s * 0.8, s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
}
