// Late sun on a black marble wall: a double gold hoop, a garland of champagne, pearl, bronze and black balloons, satin ribbon.

import {
  H,
  TAU,
  W,
  bokeh,
  clamp,
  confetti,
  curve,
  fbm,
  glint,
  glow,
  godRays,
  gold,
  lathe,
  leaf,
  lerp,
  model,
  paste,
  pixels,
  pose,
  rgb,
  rng,
  silk,
  smooth,
  sparks,
  spray,
  variants,
  vignette,
} from '../kit/index.js';
import { chrome, latex } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'bodoni', ink: '#f8e7c2', scale: 1.5, nameBox: { x: 50, y: 41, w: 54 }, card: 'night' };

const HOOP = { x: W / 2, y: 226, r: 150 };
const onHoop = (deg, r = HOOP.r) => [HOOP.x + r * Math.cos((deg * Math.PI) / 180), HOOP.y + r * Math.sin((deg * Math.PI) / 180)];
const deep = { dx: 9, dy: 12, blur: 9, alpha: 0.7, color: '#050302' };

function wall({ ctx }) {
  const black = rgb('#0e0b0c');
  const smoke = rgb('#2c2322');
  const vein = rgb('#e0b162');
  const pale = rgb('#8a7763');
  const line = (x, y, f, seed, sharp) => Math.max(0, 1 - Math.abs(fbm(x * f, y * f * 0.7, { octaves: 5, seed })) * sharp);
  paste(
    ctx,
    pixels(W, H, (px, py) => {
      const x = px + fbm(px * 0.008, py * 0.008, { seed: 3 }) * 70;
      const y = py + fbm(px * 0.008, py * 0.008, { seed: 11 }) * 70 - px * 0.5;
      const cloudy = smooth(-0.2, 0.7, fbm(x * 0.007, y * 0.009, { seed: 5 }));
      const where = smooth(-0.1, 0.45, fbm(px * 0.006, py * 0.006, { seed: 17 }));
      const calm = 1 - 0.75 * smooth(1.25, 0.6, Math.hypot((px - W / 2) / 130, (py - 226) / 84));
      const rich = line(x, y, 0.0075, 21, 24) ** 1.6 * where * calm;
      const fine = line(x, y, 0.017, 27, 22) ** 2 * 0.3 * calm;
      const sun = 0.9 * Math.exp(-(((px - 60) / 250) ** 2 + ((py - 70) / 260) ** 2));
      return [0, 1, 2].map((i) => {
        let c = lerp(black[i], smoke[i], cloudy * 0.55);
        c = lerp(c, pale[i], fine);
        c = lerp(c, vein[i], clamp(rich));
        return c * (0.82 + sun * 0.7) + [30, 17, 7][i] * sun;
      });
    }),
  );
  godRays(ctx, { x: -40, y: -50, angle: 0.86, spread: 0.7, count: 7, length: 640, color: '#ffce85', alpha: 0.2, blur: 9 });
  // A polished floor takes the light of the hoop.
  const floor = ctx.createLinearGradient(0, 452, 0, H);
  floor.addColorStop(0, 'rgba(6,4,3,.0)');
  floor.addColorStop(0.12, 'rgba(8,5,4,.9)');
  floor.addColorStop(1, 'rgba(14,10,8,.94)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 452, W, H - 452);
  glow(ctx, W / 2, 486, 190, '#d49a45', 0.34, { flat: 0.22 });
  bokeh(ctx, { count: 30, box: [0, 20, W, 420], r: [2, 8], colors: ['#ffce85', '#ffe7bd', '#e0913f'], alpha: [0.05, 0.2], seed: 8 });
  glow(ctx, W / 2, 226, 120, '#000000', 0.2, { blend: 'source-over' });
  vignette(ctx, { color: '#050302', alpha: 0.6, clear: 0.5 });
}

function hoop(ctx) {
  for (const [r, q, dx, dy] of [
    [HOOP.r - 7, 1.1, 2, 3],
    [HOOP.r, 2.6, 0, 0],
  ])
    model()
      .add(
        (u, v) => {
          const a = v * TAU;
          const w = r + q * Math.cos(u * TAU);
          return [HOOP.x + dx + w * Math.cos(a), HOOP.y + dy + w * Math.sin(a), q * Math.sin(u * TAU)];
        },
        {
          grid: [16, 360],
          material: gold.k18({ shine: 0.4 }),
          paint: (u, v, out) => {
            out.tone = 0.3 * Math.sin(v * TAU * 2 + 2.2);
          },
        },
      )
      .render({ reach: 4, inPlace: true })
      .draw(ctx, 0, 0, { shadow: deep });
}

const skins = {
  gold: chrome(['#2c1503', '#7a470e', '#c98a2c', '#f0c266', '#ffe9ae', '#fffdf0'], { metal: 0.84 }),
  bronze: chrome(['#2a0f06', '#6e3318', '#a9603a', '#d99a70', '#f9d6b6', '#fff6ec'], { metal: 0.8 }),
  champagne: latex('#ead2a6', { shade: '#a57a48', light: '#fff3d6', metal: 0.22, shine: 0.7 }),
  pearl: latex('#efe2d0', { shade: '#a88c74', light: '#fffaf2', metal: 0.22, shine: 0.6, lift: -0.04 }),
  black: latex('#2a2422', { shade: '#0c0908', light: '#8d7a6a', metal: 0.3, shine: 1, sheen: 0.3 }),
};

/** A round party balloon, its knot pointing to roll; r is its radius. */
function ballOf(material, roll) {
  const r = 40;
  const profile = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    return [r * 0.97 * Math.sin(t * Math.PI) * (1 - 0.12 * t ** 2.6), -r * Math.cos(t * Math.PI) * (t > 0.5 ? 1.08 : 1)];
  });
  const move = pose({ rz: roll, rx: 0.3 });
  return model()
    .add(lathe(profile), { grid: [90, 90], material, move })
    .add(
      lathe([
        [1, r * 1.05],
        [1.6, r * 1.1],
        [4, r * 1.17],
        [0, r * 1.15],
      ]),
      { grid: [20, 10], material, move },
    )
    .render({ reach: r * 0.3 });
}

/** Balloons along a stretch of the hoop: big ones first, small ones filling the gaps. */
function garland(ctx, sprites, { from, to, width, seed, big = 27 }) {
  const r = rng(seed);
  const placed = [];
  const kinds = ['champagne', 'gold', 'pearl', 'black', 'champagne', 'bronze', 'pearl', 'gold'];
  const swell = (t) => Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.8;
  for (const [size, tries, room] of [
    [big, 90, 0.82],
    [big * 0.7, 200, 0.74],
    [big * 0.46, 420, 0.7],
    [big * 0.28, 600, 0.74],
  ])
    for (let i = 0; i < tries; i++) {
      const t = r();
      const q = size * r.range(0.86, 1.14) * (0.66 + 0.34 * swell(t));
      const [x, y] = onHoop(lerp(from, to, t), HOOP.r + (5 + r.around(0, width) * (size < big * 0.6 ? 1.35 : 1)) * swell(t));
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < (p.q + q) * room)) continue;
      placed.push({ x, y, q, kind: kinds[placed.length % kinds.length] });
    }
  // Small ones sit in front, in the gaps.
  placed.sort((a, b) => b.q - a.q);
  for (const p of placed)
    r.pick(sprites[p.kind]).draw(ctx, p.x, p.y, {
      scale: p.q / 40,
      shadow: { dx: p.q * 0.16, dy: p.q * 0.24, blur: p.q * 0.16, alpha: 0.55, color: '#0c0603' },
    });
}

/** Satin ribbon that turns as it falls. */
function ribbon(ctx, points, { width = 13, material, turns = 3, phase = 0 }) {
  const at = curve(points, 200);
  model()
    .add(
      (u, v) => {
        const i = Math.round(v * 200);
        const [x, y] = at[i];
        const [ax, ay] = at[Math.max(0, i - 2)];
        const [bx, by] = at[Math.min(200, i + 2)];
        const l = Math.hypot(bx - ax, by - ay) || 1;
        const a = phase + v * turns * Math.PI;
        const w = (u - 0.5) * width * (v > 0.94 ? 1 - (v - 0.94) * 4 * Math.abs(u - 0.5) : 1);
        const flat = 0.32 + 0.68 * Math.abs(Math.cos(a));
        return [x - ((by - ay) / l) * w * flat, y + ((bx - ax) / l) * w * flat, w * Math.sin(a) + 4 * Math.sin(v * 11 + phase)];
      },
      { grid: [10, 200], material },
    )
    .render({ reach: 6, inPlace: true })
    .draw(ctx, 0, 0, { shadow: deep });
}

function decor({ ctx }) {
  hoop(ctx);
  const sprites = Object.fromEntries(Object.entries(skins).map(([name, skin]) => [name, [-0.5, 0.3, 1.2].map((roll) => ballOf(skin, roll))]));
  const satin = silk('#f0cf96', { metal: 0.5 });
  const dark = silk('#b5764a', { metal: 0.5 });
  const gilt = variants(5, (i) =>
    leaf({ size: 34, kind: i % 2 ? 'olive' : 'plain', material: gold.k18({ shine: 0.3 }), bend: 0.2 * (i - 2), turn: 0.26 * (i - 2), seed: i }),
  );
  const r = rng(4);
  const twig = (x, y, rot, length, bend, pairs = 7, scale = 0.9) =>
    spray(ctx, gilt, { x, y, rot, length, bend, pairs, scale, rand: r, stem: '#b98a3c', shadow: deep });

  // Lower left.
  ribbon(
    ctx,
    [
      [64, 330],
      [40, 380],
      [72, 420],
      [50, 470],
      [70, 520],
    ],
    { material: satin, turns: 3.4 },
  );
  ribbon(
    ctx,
    [
      [104, 350],
      [128, 392],
      [104, 434],
      [126, 490],
    ],
    { material: dark, turns: 2.6, phase: 1, width: 10 },
  );
  twig(66, 226, -0.3, 96, 0.3);
  twig(44, 250, -0.62, 84, -0.2);
  twig(160, 376, 1.5, 96, -0.35);
  twig(150, 394, 1.9, 86, 0.3);
  garland(ctx, sprites, { from: 101, to: 196, width: 34, seed: 7, big: 32 });
  // Upper right.
  ribbon(
    ctx,
    [
      [344, 130],
      [366, 180],
      [346, 226],
      [368, 280],
      [352, 322],
    ],
    { material: satin, turns: 3.2, phase: 0.6, width: 11 },
  );
  twig(326, 128, 2.9, 104, 0.25);
  twig(350, 120, 2.6, 92, -0.25);
  twig(212, 72, -1.5, 96, 0.35);
  twig(226, 62, -1.1, 70, -0.3, 5);
  garland(ctx, sprites, { from: -74, to: 4, width: 30, seed: 12, big: 28 });

  confetti(ctx, {
    count: 60,
    box: [0, 0, W, 430],
    colors: ['#f3cf82', '#c8943c', '#fff0c8'],
    size: [1.4, 3.4],
    avoid: [HOOP.x, HOOP.y, 128, 96],
    curls: 0,
    seed: 5,
  });
  for (const [x, y, q] of [
    [...onHoop(232), 15],
    [...onHoop(52), 12],
    [84, 286, 10],
    [300, 92, 11],
  ])
    glint(ctx, x, y, q);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const warm = ctx.createLinearGradient(0, 0, W, H);
  warm.addColorStop(0, 'rgba(255,196,110,.16)');
  warm.addColorStop(0.5, 'rgba(255,190,120,0)');
  warm.addColorStop(1, 'rgba(10,4,2,.42)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  sparks(ctx, { count: 26, box: [0, 20, W, 400], color: '#ffd98e', size: [0.4, 1], avoid: [HOOP.x, HOOP.y, 130, 96], seed: 9 });
}

export const layers = [
  { name: 'back', draw: wall },
  { name: 'front', draw: decor, shadowOn: 'back', lightOn: 'back' },
];
