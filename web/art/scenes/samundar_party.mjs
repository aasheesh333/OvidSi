// A party under the sea: sunlight falling through turquoise water, a coral garden, a turtle in a party hat, small bright fish.

import {
  H,
  TAU,
  W,
  clamp,
  fbm,
  glow,
  lathe,
  mix,
  model,
  noise,
  paste,
  pearl,
  pixels,
  pose,
  ramp,
  rng,
  smooth,
  vignette,
  godRays,
  walk,
  catenary,
  rgba,
} from '../kit/index.js';
import { clay, disc, limb, puff, starShape, thread, thumbed } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'fredoka', ink: '#0b4a63', scale: 1.7, nameBox: { x: 50, y: 43, w: 50 } };

const CORAL = '#ff7a62';
const PINK = '#f48fb0';
const YELLOW = '#ffc940';
const ORANGE = '#ff9440';
const VIOLET = '#9b7bd6';
const MINT = '#7fd6b4';
const CREAM = '#fff3da';
/** Things in water: their shadows turn teal, and the further they are the more of the water they take on. */
const wet = (color, o) => clay(color, { shade: mix(color, '#0c5f86', 0.5), ...o });
const drop = { dx: 5, dy: 8, blur: 6, alpha: 0.3, color: '#06506e' };

function water({ ctx }) {
  const table = ramp(['#b4f7ea', '#86e8e0', '#5fd5d9', '#45bfd0', '#31a5c0', '#2489ab']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = clamp(Math.hypot((x - 70) * 0.62, y + 30) / 560 + 0.03 * fbm(x * 0.01, y * 0.01, { seed: 3 }));
      const k = Math.round(d * 255) * 3;
      // The rippling light just under the surface.
      const depth = smooth(120, 0, y);
      const net = Math.max(0, 1 - Math.abs(noise(x * 0.03 + noise(x * 0.02, y * 0.05, 2) * 1.5, y * 0.11, 5)) * 6) ** 2 * depth * 44;
      return [table[k] + net, table[k + 1] + net, table[k + 2] + net];
    }),
  );
  glow(ctx, W / 2, 232, 290, '#f2fff4', 0.66, { flat: 0.86 });
  godRays(ctx, { x: 30, y: -90, angle: 1.16, spread: 0.95, count: 9, length: 640, color: '#eafff2', alpha: 0.42, blur: 6 });
  // Far reef, almost the colour of the water.
  const far = (y, height, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-5, H);
    for (let x = -5; x <= W + 5; x += 2) {
      const side = Math.abs(x - W / 2) / (W / 2);
      ctx.lineTo(
        x,
        y - height * (0.25 + side ** 1.5) * (0.75 + 0.5 * fbm(x * 0.03, seed, { octaves: 4, seed })) - 5 * Math.abs(Math.sin(x * 0.12 + seed)),
      );
    }
    ctx.lineTo(W + 5, H);
    ctx.fill();
  };
  ctx.filter = 'blur(3px)';
  far(404, 130, rgba('#3fb3c6', 0.5), 2);
  ctx.filter = 'blur(1.6px)';
  far(420, 84, rgba('#2c9cb6', 0.62), 7);
  ctx.filter = 'none';
  // A distant shoal.
  const r = rng(5);
  ctx.fillStyle = rgba('#1f86a6', 0.42);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [258 + r.around(0, 46), 330 + r.around(0, 20)];
    ctx.beginPath();
    ctx.ellipse(x, y, 4, 1.5, 0.1, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 3.2, y);
    ctx.lineTo(x + 6, y - 1.8);
    ctx.lineTo(x + 6, y + 2);
    ctx.fill();
  }
}

// ---- corals: each stands on the origin ----

/** Branching coral from tubes with round tips. */
function branching({ h, color, tip, seed, spread = 0.55 }) {
  const r = rng(seed);
  const toy = puff({ x: -h * 0.8, y: -h * 1.3, w: h * 1.6, h: h * 1.4 });
  const skin = wet(color);
  const ends = [];
  const grow = (x, y, a, length, width, level) => {
    const [ex, ey] = [x + Math.sin(a) * length, y - Math.cos(a) * length];
    const bend = r.range(-0.16, 0.16) * length;
    toy.add(
      limb(
        [
          [x, y],
          [(x + ex) / 2 + bend, (y + ey) / 2],
          [ex, ey],
        ],
        width,
      ),
      { base: r.range(0, 3) - level, material: skin, puff: 0.95, bump: (px, py) => 0.35 * noise(px * 0.8, py * 0.8, 4) },
    );
    if (level === 0) return ends.push([ex, ey, width]);
    const n = level > 1 ? 2 : r.int(2, 3);
    for (let i = 0; i < n; i++)
      grow(ex, ey, a + ((i - (n - 1) / 2) * spread * 2) / (n - 0.6) + r.range(-0.12, 0.12), length * r.range(0.62, 0.84), width * 0.76, level - 1);
  };
  for (const a of [-0.42, 0.06, 0.5]) grow(a * h * 0.16, 2, a, h * 0.36, h * 0.12, 2);
  for (const [x, y, w] of ends) toy.stick(disc(x, y, w * 0.42), { material: wet(tip), puff: 0.5 });
  return toy.render({ reach: 9 });
}
/** Tall pipes with open mouths. */
function pipes({ h, color, inside, seed }) {
  const r = rng(seed);
  const m = model();
  for (const [x, k, lean] of [
    [-h * 0.24, 0.66, -0.16],
    [h * 0.22, 0.78, 0.14],
    [0, 1, 0.02],
    [h * 0.06, 0.48, 0.05],
    [-h * 0.12, 0.4, -0.05],
  ]) {
    const len = h * k;
    const q = h * 0.085 * r.range(0.9, 1.15);
    m.add(
      lathe([
        [0, -len * 0.9],
        [q * 0.72, -len * 0.92],
        [q * 0.8, -len * 0.985],
        [q * 1.05, -len],
        [q * 1.14, -len * 0.97],
        [q * 0.94, -len * 0.84],
        [q * 0.9, -len * 0.4],
        [q * 1.02, 0],
      ]),
      {
        grid: [40, 60],
        material: wet(color),
        extra: [wet(inside, { lift: -0.2 })],
        move: pose({ x, rz: lean, rx: -0.34, z: k < 0.6 ? 10 : -k * 6 }),
        paint: (u, v, out) => {
          if (v < 0.17) out.material = 1;
          out.bump = 0.4 * Math.sin(v * 70 + Math.sin(u * 9));
        },
      },
    );
  }
  return m.render({ reach: 9 });
}
/** A round head with winding grooves. */
const brain = (r, color) =>
  puff({ x: -r - 3, y: -r * 1.1, w: r * 2 + 6, h: r * 1.5 })
    .add(
      (g) => {
        g.beginPath();
        g.ellipse(0, 0, r, r * 0.86, 0, Math.PI, TAU);
        g.roundRect(-r, -2, r * 2, r * 0.3, r * 0.14);
        g.fill();
      },
      {
        material: wet(color),
        puff: 0.9,
        bump: (x, y) => 0.9 * Math.sin(9 * fbm((x * 1.5) / r, (y * 1.8) / r, { octaves: 2, seed: 8 }) * 2.4),
      },
    )
    .render({ reach: 8 });
/** A sea fan: a ruffled leaf with forking ribs, its foot at the origin. */
function fan(h, color, { seed = 1, lean = 0 } = {}) {
  const r = rng(seed);
  const lobes = Array.from({ length: 9 }, (_, i) => [
    lean - 1.12 + (i / 8) * 2.24,
    h * (0.86 - 0.2 * Math.abs(i / 4 - 1) ** 2) * r.range(0.86, 1.06),
  ]);
  const rim = (a) => {
    const f = clamp((a - lean + 1.12) / 2.24) * 8;
    const i = Math.min(7, Math.floor(f));
    return lobes[i][1] + (lobes[i + 1][1] - lobes[i][1]) * smooth(0, 1, f - i) + h * 0.035 * Math.abs(Math.sin(a * 21));
  };
  const leaf = (g) => {
    g.beginPath();
    g.moveTo(-h * 0.05, 4);
    for (let i = 0; i <= 90; i++) {
      const a = lean - 1.2 + (i / 90) * 2.4;
      const q = rim(a) * smooth(-0.1, 0.22, Math.min(i, 90 - i) / 90 + 0.02);
      g.lineTo(Math.sin(a) * q, -h * 0.1 - Math.cos(a) * q);
    }
    g.lineTo(h * 0.05, 4);
    g.fill();
  };
  const ribs = (x, y) => {
    const q = Math.hypot(x, y + h * 0.1) / h;
    const a = Math.atan2(x, -y - h * 0.1) + 0.05 * noise(x * 0.06, y * 0.06, seed);
    const fork = 10 * 2 ** Math.floor(1 + q * 2.6);
    return 0.9 * (Math.abs(Math.sin(a * fork * 0.5)) ** 0.6 - 0.5) + 0.3 * Math.sin(q * h * 0.9);
  };
  return puff({ x: -h * 1.1, y: -h * 1.2, w: h * 2.2, h: h * 1.3 })
    .add(leaf, { material: wet(color, { shine: 0.06, wrap: 0.7 }), puff: 0.16, bump: ribs, tone: (x, y) => 0.34 * clamp(-y / h) - 0.24 })
    .render({ reach: 5 });
}
/** A reef stone with soft growth on it. */
const rock = (w, h, color, seed) =>
  puff({ x: -w / 2 - 3, y: -h - 3, w: w + 6, h: h + 12 })
    .add(
      (g) => {
        const r = rng(seed);
        for (let i = 0; i < 7; i++) {
          const t = i / 6 - 0.5;
          const q = h * (0.5 - 0.3 * Math.abs(t)) * r.range(0.8, 1.15);
          disc(t * (w - q * 1.6), -h * 0.9 * (0.62 - 1.4 * t * t) + q * 0.4, q * 1.25, q)(g);
        }
        g.fillRect(-w * 0.44, -h * 0.3, w * 0.88, h * 0.32);
      },
      { material: wet(color), puff: 0.7, bump: (x, y) => 2.4 * fbm(x * 0.07, y * 0.07, { octaves: 3, seed }) + 0.4 * noise(x * 0.7, y * 0.7, seed) },
    )
    .render({ reach: 10 });
/** A ribbon of kelp swaying upwards, drawn in place. */
function kelp(ctx, { x, y, h, color, lean = 0.1, phase = 0, w = 10 }) {
  const skin = wet(color, { wrap: 0.7 });
  const at = (v) => [x + lean * h * v + 9 * Math.sin(v * 7 + phase) * (0.25 + v), y - h * v];
  model()
    .add(
      (u, v) => {
        const [cx, cy] = at(v);
        const half = (w / 2) * Math.sin(Math.PI * clamp(0.16 + v * 0.84)) ** 0.7 * (1 + 0.16 * Math.sin(v * 44 + (u > 0.5 ? 1.5 : 0)));
        return [cx + (u - 0.5) * 2 * half, cy, 4 * Math.sin(v * 9 + phase) * (u - 0.5) * 2 - 3 * Math.abs(u - 0.5)];
      },
      {
        grid: [10, 110],
        material: skin,
        paint: (u, v, out) => {
          out.tone = Math.abs(u - 0.5) < 0.07 ? 0.3 : 0;
        },
      },
    )
    .render({ reach: 5, inPlace: true })
    .draw(ctx, 0, 0, { shadow: drop });
}

// ---- swimmers ----

const eyeOn = (toy, x, y, r) =>
  toy
    .stick(disc(x, y, r), { material: clay('#ffffff', { shine: 0.5 }), puff: 0.5 })
    .stick(disc(x - r * 0.12, y + r * 0.05, r * 0.62), { material: clay('#15303f', { shine: 0.9, gloss: 40 }), puff: 0.4 })
    .stick(disc(x - r * 0.34, y - r * 0.26, r * 0.2), { material: clay('#ffffff', { glow: 1 }), puff: 0.2 });

/** A plump fish looking left, w long. */
function fish({ w, color, belly, stripe, fins = color, kind = 'bands' }) {
  const toy = puff({ x: -w * 0.6, y: -w * 0.5, w: w * 1.3, h: w });
  const thin = wet(fins, { wrap: 0.7 });
  const ribs = (x, y) => 0.24 * Math.sin(Math.atan2(y, x - w * 0.16) * 30);
  toy.add(
    `M${w * 0.26} 0C${w * 0.4} ${-w * 0.06} ${w * 0.5} ${-w * 0.28} ${w * 0.62} ${-w * 0.25}C${w * 0.56} ${-w * 0.08} ${w * 0.56} ${w * 0.08} ${w * 0.62} ${w * 0.25}C${w * 0.5} ${w * 0.28} ${w * 0.4} ${w * 0.06} ${w * 0.26} 0Z`,
    { material: thin, puff: 0.3, bump: ribs },
  );
  toy.add(`M${-w * 0.16} ${-w * 0.2}C${-w * 0.1} ${-w * 0.46} ${w * 0.16} ${-w * 0.44} ${w * 0.27} ${-w * 0.13}Z`, {
    material: thin,
    puff: 0.3,
    bump: ribs,
  });
  toy.add(`M${-w * 0.04} ${w * 0.2}C${0} ${w * 0.4} ${w * 0.16} ${w * 0.38} ${w * 0.2} ${w * 0.14}Z`, { material: thin, puff: 0.3, bump: ribs });
  const body = `M${-w * 0.5} ${w * 0.02}C${-w * 0.44} ${-w * 0.22} ${-w * 0.14} ${-w * 0.34} ${w * 0.1} ${-w * 0.22}C${w * 0.22} ${-w * 0.16} ${w * 0.3} ${-w * 0.07} ${w * 0.38} ${-w * 0.04}V${w * 0.05}C${w * 0.3} ${w * 0.08} ${w * 0.22} ${w * 0.18} ${w * 0.08} ${w * 0.24}C${-w * 0.16} ${w * 0.34} ${-w * 0.44} ${w * 0.22} ${-w * 0.5} ${w * 0.02}Z`;
  toy.add(body, { base: 2, material: wet(color, { shine: 0.32, gloss: 26 }), puff: 0.8 });
  const inside = (draw) => (g) => {
    g.clip(new Path2D(body));
    draw(g);
  };
  toy.dye(
    inside((g) => disc(-w * 0.1, w * 0.3, w * 0.42, w * 0.2)(g)),
    wet(belly),
  );
  if (kind === 'bands')
    for (const at of [-0.16, 0.1])
      toy.dye(
        inside((g) =>
          limb(
            [
              [w * at, -w * 0.4],
              [w * (at + 0.07), 0],
              [w * at, w * 0.4],
            ],
            w * 0.085,
          )(g),
        ),
        wet(stripe),
      );
  else
    for (const [x, y, q] of [
      [-0.02, -0.13, 0.05],
      [0.1, -0.05, 0.04],
      [0.02, 0.02, 0.035],
      [0.17, -0.12, 0.03],
      [-0.1, -0.02, 0.03],
    ])
      toy.dye(disc(x * w, y * w, q * w), wet(stripe));
  toy.stick(
    `M${-w * 0.06} ${w * 0.05}C${w * 0.06} ${-w * 0.02} ${w * 0.18} ${w * 0.04} ${w * 0.16} ${w * 0.15}C${w * 0.06} ${w * 0.17} ${-w * 0.02} ${w * 0.13} ${-w * 0.06} ${w * 0.05}Z`,
    { material: thin, puff: 0.5 },
  );
  toy.stick(
    limb(
      [
        [-w * 0.47, w * 0.07],
        [-w * 0.42, w * 0.11],
        [-w * 0.36, w * 0.1],
      ],
      w * 0.018,
    ),
    { material: wet('#8c3a3a'), puff: 0.2 },
  );
  eyeOn(toy, -w * 0.3, -w * 0.05, w * 0.075);
  return toy.render({ reach: 6 });
}

/** A turtle swimming up to the left, in a paper hat. */
function turtle(s) {
  const k = s / 100;
  const q = (list) => list.map(([x, y]) => [x * k, y * k]);
  const skin = wet('#8fcf7a', { shine: 0.18 });
  const spots = wet('#5fa866');
  const toy = puff({ x: -s * 0.85, y: -s * 0.85, w: s * 1.6, h: s * 1.5 });
  const flipper = (d, base = 0) =>
    toy.add(
      (g) => {
        g.scale(k, k);
        g.fill(new Path2D(d));
      },
      { base, material: skin, puff: 0.7, bump: thumbed },
    );
  flipper('M28 20C44 26 58 36 62 46C52 50 34 44 20 32Z');
  flipper('M-8 30C-4 44 4 56 14 60C20 52 14 36 8 26Z');
  flipper('M-14 -26C-10 -44 4 -62 22 -66C26 -54 14 -34 4 -22Z', -2);
  toy.add(
    (g) => {
      g.scale(k, k);
      g.beginPath();
      g.ellipse(4, 2, 46, 33, 0.22, 0, TAU);
      g.fill();
    },
    { base: 3, material: wet('#f3dca0'), puff: 0.5 },
  );
  const shell = (g) => {
    g.scale(k, k);
    g.beginPath();
    g.ellipse(6, -3, 43, 31, 0.22, 0, TAU);
    g.fill();
  };
  // Plates of the shell: a hexagon in the middle, others around it.
  const plates = [
    [6, -4],
    [-15, -10],
    [27, 3],
    [-4, -23],
    [18, -21],
    [-8, 12],
    [14, 16],
    [34, -12],
    [-28, 2],
    [34, 18],
  ];
  const groove = (x, y) => {
    const d = plates.map(([px, py]) => Math.hypot(x / k - px, (y / k - py) * 1.12)).sort((a, b) => a - b);
    return clamp((d[1] - d[0]) / 3.4);
  };
  toy.add(shell, {
    base: 5,
    material: wet('#3f9c86', { shine: 0.34, gloss: 24 }),
    puff: 0.86,
    bump: (x, y) => 1.5 * groove(x, y),
    tone: (x, y) => (groove(x, y) < 0.5 ? -0.5 : 0.06),
  });
  for (const [x, y] of plates.slice(0, 7)) toy.stick(disc(x * k, y * k, 3.4 * k), { material: wet('#a7e0b0'), puff: 0.3 });
  flipper('M-24 14C-34 30 -40 48 -36 62C-22 60 -8 42 -4 26Z', 14);
  toy.add(
    (g) => {
      g.scale(k, k);
      g.beginPath();
      g.ellipse(-52, -17, 21, 18, 0.25, 0, TAU);
      g.fill();
      limb(
        [
          [-44, -12],
          [-24, -6],
        ],
        20,
      )(g);
    },
    { base: 8, material: skin, puff: 0.9, bump: thumbed },
  );
  for (const [x, y, r] of [
    [-22, 34, 3.2],
    [-29, 46, 2.6],
    [-20, 46, 2],
    [10, -50, 3],
    [14, -40, 2.2],
    [-40, -28, 2.2],
    [44, 34, 2.4],
  ])
    toy.stick(disc(x * k, y * k, r * k), { material: spots, puff: 0.25 });
  toy.stick(disc(-58 * k, -5 * k, 4 * k, 2.6 * k), { material: wet('#f5a08c'), puff: 0.2 });
  toy.stick(
    limb(
      q([
        [-69, -11],
        [-64, -6],
        [-57, -6],
      ]),
      1.5 * k,
    ),
    { material: wet('#3c6b4c'), puff: 0.2 },
  );
  eyeOn(toy, -56 * k, -20 * k, 5.6 * k);
  // The hat.
  const cone = 'M-62 -32L-44 -70L-34 -26Q-48 -22 -62 -32Z';
  toy.add(
    (g) => {
      g.scale(k, k);
      g.fill(new Path2D(cone));
    },
    { base: 18, material: wet(YELLOW), puff: 0.7 },
  );
  const onHat = (draw) => (g) => {
    g.scale(k, k);
    g.clip(new Path2D(cone));
    draw(g);
  };
  for (const y of [-34, -46, -58])
    toy.dye(
      onHat((g) =>
        limb(
          [
            [-70, y - 4],
            [-48, y + 3],
            [-26, y],
          ],
          4.4,
        )(g),
      ),
      wet(CORAL),
    );
  toy.add(disc(-44 * k, -71 * k, 5.6 * k), { base: 20, material: wet(CREAM), bump: (x, y) => 0.8 * noise(x * 1.6, y * 1.6, 2) });
  return toy.render({ reach: 9 });
}

/** A clear bubble: bright rim, window light, colours of a soap skin. */
function bubble(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const body = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.2, 0, 0, r);
  body.addColorStop(0, 'rgba(255,255,255,.04)');
  body.addColorStop(0.72, 'rgba(214,255,250,.12)');
  body.addColorStop(0.9, 'rgba(232,255,250,.42)');
  body.addColorStop(1, 'rgba(255,255,255,.75)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  for (const [color, a0, a1, q, w] of [
    ['rgba(255,255,255,.95)', 3.5, 4.4, 0.72, 0.13],
    ['rgba(255,196,214,.6)', 0.3, 1.1, 0.8, 0.09],
    ['rgba(255,240,180,.55)', 1.2, 1.8, 0.8, 0.08],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = r * w;
    ctx.beginPath();
    ctx.arc(0, 0, r * q, a0, a1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Rippled sand from the line floor(x) down to the foot of the page. */
function sand(ctx, floor) {
  model()
    .add(
      (u, v) => {
        const x = -14 + u * (W + 28);
        return [x, floor(x) + v * (H + 8 - floor(x)), v * 120];
      },
      {
        grid: [60, 40],
        material: wet('#fbe3b2', { shade: '#7fa8a8', shine: 0.02 }),
        paint: (u, v, out) => {
          const [x, y] = [u * W, v * 150];
          out.bump = 1.5 * Math.sin(y * (0.5 - v * 0.2) + 3 * fbm(x * 0.02, y * 0.03, { octaves: 3, seed: 2 })) * smooth(0, 0.14, v);
          out.tone = 0.1 - 0.22 * v;
        },
      },
    )
    .render({ ss: 2, reach: 10, inPlace: true })
    .draw(ctx, 0, 0);
}

function reef({ ctx }) {
  sand(ctx, (x) => 420 + 10 * Math.cos((x / W) * TAU) - 8 * Math.sin(x * 0.021 + 1));
  for (const a of [
    { x: 14, y: 420, h: 250, color: '#4fae8c', lean: 0.06, phase: 1, w: 15 },
    { x: 42, y: 424, h: 180, color: '#68c08a', lean: 0.02, phase: 3, w: 13 },
    { x: 376, y: 420, h: 262, color: '#4fae8c', lean: -0.05, phase: 2, w: 15 },
    { x: 350, y: 424, h: 170, color: '#68c08a', lean: -0.02, phase: 0, w: 13 },
  ])
    kelp(ctx, a);
  const put = (sprite, x, y, scale = 1, rot = 0) => sprite.draw(ctx, x, y, { scale, rot, shadow: drop });
  put(fan(132, VIOLET, { seed: 2, lean: -0.1 }), 62, 424);
  put(fan(128, '#f0718f', { seed: 6, lean: 0.12 }), 330, 424);
  put(rock(150, 66, '#6f8fc2', 3), 30, 444);
  put(rock(150, 62, '#5f9fc0', 8), 362, 446);
  put(pipes({ h: 104, color: '#f9b23f', inside: '#a8503a', seed: 3 }), 106, 436);
  put(pipes({ h: 90, color: PINK, inside: '#94397a', seed: 5 }), 288, 438);
  put(branching({ h: 104, color: CORAL, tip: '#ffe3cf', seed: 4 }), 26, 436);
  put(branching({ h: 108, color: '#ffb13d', tip: '#fff1c4', seed: 9 }), 364, 438);
  put(brain(30, MINT), 76, 450);
  put(brain(26, '#c99be6'), 320, 452);
  put(branching({ h: 50, color: '#4fc3c9', tip: '#e2fff4', seed: 12 }), 132, 450);
  put(branching({ h: 48, color: VIOLET, tip: '#eadcff', seed: 15 }), 260, 452);
  put(brain(16, CORAL), 236, 458);
  // Sand drifted against the foot of the reef.
  sand(ctx, (x) => 447 + 9 * Math.exp(-(((x - W / 2) / 70) ** 2)) + 2 * Math.sin(x * 0.07));
  const sea = (r, color) =>
    puff({ x: -r - 2, y: -r - 2, w: r * 2 + 4, h: r * 2 + 4 })
      .add(starShape({ r, inner: 0.46, round: 0.13 }), { material: wet(color), puff: 0.7, bump: (x, y) => 0.5 * noise(x * 1.3, y * 1.3, 6) })
      .render();
  put(sea(17, ORANGE), 166, 466, 1, 0.3);
  put(sea(12, '#f0718f'), 226, 484, 1, -0.3);
  const shell = puff({ x: -16, y: -14, w: 32, h: 28 })
    .add('M-12 6C-15 -6 -6 -12 0 -12C6 -12 15 -6 12 6C8 10 -8 10 -12 6Z', {
      material: wet(CREAM),
      puff: 0.8,
      bump: (x, y) => 0.7 * Math.sin(Math.atan2(x, 12 - y) * 26),
    })
    .render();
  put(shell, 200, 472, 0.9, -0.2);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const deep = ctx.createLinearGradient(0, 420, 0, H);
  deep.addColorStop(0, 'rgba(28,122,158,0)');
  deep.addColorStop(1, 'rgba(24,104,142,.5)');
  ctx.fillStyle = deep;
  ctx.fillRect(0, 420, W, 140);
  godRays(ctx, { x: 30, y: -90, angle: 1.16, spread: 0.95, count: 9, length: 680, color: '#eafff2', alpha: 0.26, blur: 6 });
  ctx.restore();
}

function swimmers({ ctx }) {
  // Pearls and paper flags strung between the kelp.
  const line = catenary([-12, 20], [W + 12, 26], 42);
  thread(ctx, line, { color: CREAM, width: 1, offset: [4, 7], shadow: 'rgba(6,80,110,.2)' });
  const bead = puff({ x: -5, y: -5, w: 10, h: 10 })
    .add(disc(0, 0, 3.2), { material: pearl() })
    .render();
  const flags = [CORAL, YELLOW, CREAM, VIOLET, MINT, PINK].map((color) =>
    puff({ x: -14, y: -4, w: 28, h: 34 })
      .add('M-10 0H10C11 12 6 22 0 27C-6 22 -11 12 -10 0Z', {
        material: wet(color, { wrap: 0.7 }),
        puff: 0.26,
        bump: (x, y) => 0.5 * Math.sin(Math.atan2(x, 30 - y) * 24),
      })
      .render(),
  );
  walk(line, 12.6, (x, y, a, i) => {
    if (i % 2) flags[((i - 1) / 2) % 6].draw(ctx, x, y + 1, { rot: a * 0.5, shadow: drop });
    else bead.draw(ctx, x, y + 1, { shadow: drop });
  });
  turtle(112).draw(ctx, 312, 136, { rot: 0.06, shadow: { ...drop, dx: 9, dy: 14, blur: 9 } });
  const mango = fish({ w: 54, color: ORANGE, belly: '#ffd08a', stripe: '#8a6bd1', fins: VIOLET, kind: 'dots' });
  const lemon = fish({ w: 44, color: YELLOW, belly: '#fff0b4', stripe: '#4aa7c9' });
  const plum = fish({ w: 40, color: '#f0718f', belly: '#ffd0d6', stripe: CREAM, kind: 'dots' });
  const blue = fish({ w: 36, color: '#4f86e0', belly: '#bfe0ff', stripe: YELLOW, fins: YELLOW, kind: 'dots' });
  const swim = (s, x, y, side, rot, scale = 1) => s.draw(ctx, x, y, { sx: scale * side, sy: scale, rot, shadow: drop });
  swim(mango, 62, 118, -1, -0.1, 1.12);
  swim(plum, 116, 152, -1, 0.1);
  swim(lemon, 42, 178, -1, 0.06);
  swim(blue, 74, 306, -1, -0.16);
  swim(lemon, 330, 268, 1, 0.1, 0.84);
  swim(blue, 352, 316, 1, -0.08, 1.05);
  swim(plum, 300, 340, 1, 0.1, 0.8);
  for (const [x, y, r] of [
    [22, 84, 9],
    [150, 104, 6],
    [172, 126, 3.5],
    [96, 84, 4.5],
    [206, 108, 8],
    [226, 92, 3.6],
    [368, 214, 8],
    [380, 192, 4],
    [20, 244, 11],
    [36, 222, 4.4],
    [60, 256, 5.4],
    [112, 342, 6],
    [126, 322, 3.2],
    [268, 356, 4.4],
    [200, 356, 7],
    [214, 338, 3.4],
  ])
    bubble(ctx, x, y, r);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  vignette(ctx, { color: '#0a4a6e', alpha: 0.24, clear: 0.6 });
  ctx.restore();
}

export const layers = [
  { name: 'back', draw: water },
  { name: 'reef', draw: reef, shadowOn: 'back' },
  { name: 'front', draw: swimmers, shadowOn: ['reef', 'back'] },
];
