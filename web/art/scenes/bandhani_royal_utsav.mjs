// A tie-dyed turban wrapped across the top with its jewel, its tail falling on the right, over sun-yellow silk with a band of mirror work.

import {
  TAU,
  W,
  beads,
  border,
  curve,
  gold,
  lerp,
  material,
  model,
  noise,
  pearl,
  plumb,
  rectPath,
  relief,
  rng,
  silver,
  smooth,
  solid,
  tassel,
  vignette,
} from '../kit/index.js';
import { sewnMirror, tiedDots, tiedTile, turbanJewel, wovenCloth } from '../kit/regional-kit.js';

export const look = { names: ['Ishita', '&', 'Dhruv'], font: 'rozha', ink: '#5e0b18', nameBox: { x: 50, y: 53, w: 50 } };

const dyed = (stops) => material(stops, { metal: 0.42, contrast: 1.25, wrap: 0.22, gloss: 14, shine: 0.05, occlude: 0.86, shadow: 0.6, sweep: 0.08 });
const RED = dyed(['#22020a', '#5f0714', '#a90f20', '#cf2a24', '#ef6b3d', '#ffc795']);
const GREEN = dyed(['#021712', '#06382a', '#0c6a48', '#27935f', '#7cc387', '#e0f0c0']);
const SUN = dyed(['#4a1a02', '#99480a', '#e08f14', '#f8b92c', '#ffdb76', '#fff4cc']);
const SAFFRON = dyed(['#3a0d02', '#8a2c06', '#dd5f0e', '#f5862a', '#ffb765', '#ffe9c0']);
const knot = solid('#ffe9a8', { shade: '#c0812c', light: '#fffbe6', wrap: 0.5 });
const gota = gold.k22({ metal: 0.75, shine: 0.2, gloss: 24 });

// ---- the ground ----

const ground = (() => {
  const places = [];
  for (let row = 0, y = 150; y < 560; row++, y += 24)
    for (let x = (row % 2) * 14 + 46; x < W + 10; x += 28) {
      const calm = Math.hypot((x - W / 2) / 118, (y - 296) / 92);
      if (calm < 1) continue;
      for (let i = 0; i < 4; i++) places.push([x + Math.cos((i / 4) * TAU) * 3.5, y + Math.sin((i / 4) * TAU) * 3.5, 1.5]);
    }
  return places;
})();
const swell = (x, y) => {
  const flow = noise(x * 0.005, y * 0.004, 4) * 70;
  const edge = smooth(90, 190, Math.abs(x - W / 2));
  return Math.sin((x * 0.9 + y * 0.35 + flow) * 0.05) * (1.1 + 3.4 * edge + 3 * smooth(390, 520, y));
};

function silkGround({ ctx }) {
  wovenCloth({
    material: SUN,
    height: swell,
    coarse: 0.25,
    threads: [
      { material: solid('#c2251f', { shine: 0.05 }), draw: (g) => tiedDots(g, ground, 'ring') },
      { material: knot, draw: (g) => tiedDots(g, ground.map(([x, y, r]) => [x, y, r * 1.5]), 'heart') },
    ],
  }).draw(ctx, 0, 0);
  // The mirror-work band down the left edge.
  const band = relief({ x: 0, y: 130, w: 46, h: 430 });
  band
    .raise(rectPath(-4, 120, 44, 450), { height: 1, bevel: 0.8, material: 0 })
    .raise(rectPath(36.5, 120, 3.4, 450), { height: 0.8, bevel: 0.7, material: 1, inside: true })
    .raise(
      (g) => {
        g.translate(33, 130);
        g.rotate(Math.PI / 2);
        border(g, { x: 0, y: 0, w: 430, h: 4.4, kind: 'rope' });
      },
      { height: 0.7, bevel: 0.7, material: 1, inside: true },
    );
  const r = rng(8);
  for (let y = 160; y < 570; y += 31) {
    sewnMirror(band, 15, y, 8, { a: 2, b: 1, glass: 3, tone: r.range(-0.25, 0.25) });
    for (const side of [-1, 1]) band.raise((g) => { g.beginPath(); g.arc(15 + side * 11, y + 15.5, 1.5, 0, TAU); g.fill(); }, { height: 0.9, bevel: 1.2, material: 1 });
    band.raise((g) => { g.beginPath(); g.arc(15, y + 15.5, 2.2, 0, TAU); g.fill(); }, { height: 1, bevel: 1.6, material: 4 });
  }
  band
    .render([RED, gota, solid('#1b8a5a', { shine: 0.1 }), silver({ sweep: 0.5 }), solid('#f6b32a')], { reach: 5 })
    .draw(ctx, 0, 0, { shadow: { dx: 3, dy: 3, blur: 3, alpha: 0.45, color: '#5a1c04' } });
  vignette(ctx, { color: '#6a1a08', alpha: 0.5, clear: 0.5, y: 290 });
}

// ---- the turban ----

const tile = tiedTile();
/** What is dyed on a fold: dots, slanting waves, or nothing; always a thin gold edge. a runs along the fold, b across it (0..1). */
const dye = (kind, width) => (a, b, o) => {
  const edge = Math.min(b, 1 - b) * width;
  if (edge < 2.1 && edge > 0.6) {
    o.material = 1;
    o.bump = 0.25;
    return;
  }
  if (kind === 'dots') {
    const [u, v] = [a / 15, (b * width) / 15];
    if (tile.heart(u, v) > 0.5) return;
    if (tile.ring(u, v) > 0.5) {
      o.material = 2;
      o.bump = 0.35;
    }
  }
  if (kind === 'waves') {
    const s = (a * 0.8 + b * width * 0.9 + Math.sin(b * 9) * 2.4) / 15;
    const f = s - Math.floor(s);
    if (f < 0.4) o.material = 2;
    else if (f > 0.5 && f < 0.58) o.material = 2;
  }
};

// From the back of the wrap to the front; each one crosses from one temple to the other side.
const WRAPS = [
  { side: 1, y: -34, cloth: GREEN, kind: 'dots' },
  { side: -1, y: -18, cloth: SAFFRON, kind: 'plain' },
  { side: 1, y: 0, cloth: RED, kind: 'dots' },
  { side: -1, y: 17, cloth: SUN, kind: 'waves', other: RED },
  { side: 1, y: 35, cloth: GREEN, kind: 'plain' },
  { side: -1, y: 52, cloth: RED, kind: 'dots' },
  { side: 1, y: 70, cloth: SAFFRON, kind: 'waves', other: SUN },
  { side: -1, y: 86, cloth: GREEN, kind: 'dots' },
  { side: 1, y: 103, cloth: SUN, kind: 'plain' },
  { side: -1, y: 120, cloth: RED, kind: 'dots' },
];

function turban({ ctx }) {
  const shadow = { dx: 5, dy: 9, blur: 8, alpha: 0.55, color: '#4a1402' };
  tail(ctx, shadow);
  const m = model();
  WRAPS.forEach(({ side, y, cloth, kind, other }, k) => {
    const width = 44;
    const paint = dye(kind, width);
    m.add(
      (u, v) => {
        const d = lerp(-210, 210, u);
        const mid = y + side * 0.3 * d + 0.00125 * d * d;
        const slope = side * 0.3 + 0.0025 * d;
        const n = Math.hypot(1, slope);
        const b = (v - 0.5) * width * (1 + 0.1 * noise(u * 3, k, 2));
        const crease = Math.sin(v * 11 + noise(u * 4 + k, v * 1.4, 7) * 5) * 1.5 * Math.sin(Math.PI * v);
        const roll = 9.5 * Math.sin(Math.PI * clamp01(v)) ** 0.55;
        return [W / 2 + d - (b * slope) / n, mid + b / n, k * 4.4 + roll + crease];
      },
      {
        grid: [170, 46],
        material: cloth,
        extra: [gota, other ?? knot],
        paint: (u, v, o) => paint(u * 440, v, o),
      },
    );
  });
  m.render({ ss: 2, reach: 13, inPlace: true, clip: { x: -10, y: -10, w: W + 20, h: 260 } }).draw(ctx, 0, 0, { shadow });
  jewel(ctx);
  coil(ctx, shadow);
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** The loose end of the turban, falling in pleats with a gold hem. */
function tail(ctx, shadow) {
  const top = 150;
  const long = 330;
  const wide = (v) => lerp(50, 74, v ** 0.7);
  const paint = dye('dots', 90);
  model()
    .add(
      (u, v) => {
        const p = u * 4.3 + noise(u * 2, v * 2.4, 5) * 0.4;
        const f = p - Math.floor(p);
        const ridge = Math.sin(Math.PI * f ** 0.7);
        return [
          332 - 10 * Math.sin(v * 3) + u * wide(v) + (f - 0.5) * 4 + 8 * v,
          top + v * long + Math.sin(u * 5) * 5 * v - u * 12 * v,
          9 * ridge,
        ];
      },
      {
        grid: [130, 130],
        material: RED,
        extra: [gota, knot, GREEN],
        paint: (u, v, o) => {
          const hem = (1 - v) * long;
          if (hem < 34) {
            o.material = hem < 3 || (hem > 9 && hem < 12) || hem > 31 ? 1 : 3;
            if (hem > 12 && hem < 31 && Math.abs(((u * 9) % 1) - 0.5) * 20 + Math.abs(hem - 21.5) < 8) o.material = 1;
            if (o.material === 1) o.bump = 0.3;
            return;
          }
          paint(v * long, u, o);
        },
      },
    )
    .render({ ss: 2, reach: 14, inPlace: true })
    .draw(ctx, 0, 0, { shadow });
  const t = tassel({ h: 20, r: 2.6, material: gota, cord: 1 });
  for (let i = 0; i < 12; i++) t.draw(ctx, 338 + i * 6.4, 480 + Math.sin(i * 0.45) * 4 - i * 0.9, { shadow: { dx: 1, dy: 2, blur: 1.4, alpha: 0.4 } });
}

function jewel(ctx) {
  const shadow = { dx: 4, dy: 7, blur: 5, alpha: 0.6, color: '#2a0605' };
  const soft = { dx: 1.4, dy: 2.4, blur: 1.6, alpha: 0.5, color: '#2a0605' };
  for (const s of [-1, 1])
    for (const drop of [0, 9]) {
      const line = curve([
        [W / 2, 122 + drop * 0.4],
        [W / 2 + s * 46, 136 + drop * 1.2],
        [W / 2 + s * 108, 142 + drop],
        [W / 2 + s * 164, 158 + drop],
        [W / 2 + s * 206, 178 + drop * 1.4],
      ]);
      beads(ctx, line, { r: 1.9, material: pearl(), every: 8, shadow: soft });
    }
  turbanJewel({ h: 104 }).draw(ctx, W / 2, 136, { shadow });
  for (const [dx, length] of [
    [-8, 8],
    [0, 13],
    [8, 8],
  ]) {
    beads(ctx, plumb(W / 2 + dx, 136, length, 0), { r: 1.6, material: pearl(), shadow: soft });
  }
}

/** A second turban cloth, twisted into a rope and coiled flat: red tied dots with a thin strand of green and gold. */
function coil(ctx, shadow) {
  const turns = 2.7;
  const twist = 30;
  const [cx, cy] = [22, 436];
  const paint = dye('dots', 30);
  model()
    .add(
      (u, v) => {
        const a = v * turns * TAU - 1.1;
        const thick = lerp(8.5, 13.5, v) * smooth(1, 0.94, v) ** 0.5;
        const b = u * TAU;
        const crease = 0.05 * noise(u * 9 + v * twist, v * 26, 3);
        const q = thick * (0.78 + 0.26 * Math.abs(Math.sin(b + v * twist)) ** 0.7 + crease);
        const r = 9 + v * 56 + Math.cos(b) * q;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.sin(b) * q + (1 - v) * 9];
      },
      {
        grid: [48, 640],
        material: RED,
        extra: [gota, knot, GREEN],
        paint: (u, v, o) => {
          const s = (u * 2 + (v * twist) / Math.PI) % 2;
          if (s < 1) paint(v * 560, s, o);
          else {
            const edge = Math.min(s - 1, 2 - s);
            o.material = edge < 0.09 ? 1 : 3;
          }
        },
      },
    )
    .render({ ss: 2, reach: 12, inPlace: true })
    .draw(ctx, 0, 0, { shadow });
}

export const layers = [
  { name: 'back', draw: silkGround },
  { name: 'front', draw: turban, shadowOn: 'back' },
];
