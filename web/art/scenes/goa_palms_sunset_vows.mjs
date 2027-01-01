// The sea at sunset: a bamboo mandap in flowing silk, fan palms and frangipani, shells on wet sand.

import {
  H,
  W,
  bloom,
  cloud,
  contactShadow,
  curtain,
  fbm,
  glow,
  haze,
  lightPath,
  mirrored,
  noise,
  paste,
  pixels,
  ramp,
  rng,
  material,
  sky,
  swag,
  variants,
  water,
  smooth,
} from '../kit/index.js';
import { bamboo, duskPalm, fanLeaf, frangipani, lashing, scallop, starfish, turret } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'great_vibes', ink: '#5a1634', nameBox: { x: 50, y: 41, w: 46 }, scale: 1.45 };

const SEA = 366;
const SUN = { x: 142, y: 340 };
const shore = (x) => 424 + 9 * Math.sin(x * 0.014 + 0.6) + 3 * Math.sin(x * 0.05);

function beach(ctx) {
  const sand = ramp(['#b9705c', '#e2a07c', '#f4c79c', '#ffe6bd']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = y - shore(x);
      if (d < -1) return [0, 0, 0, 0];
      const wet = smooth(34, 4, d);
      const ripple = Math.sin(y * 0.55 + fbm(x * 0.02, y * 0.03, { seed: 4 }) * 9) * 0.045 * smooth(20, 70, d);
      const grain = noise(x * 1.9, y * 1.9, 2) * 0.05;
      const k =
        Math.round(
          Math.min(1, Math.max(0, 0.66 + ripple + grain + fbm(x * 0.012, y * 0.02, { seed: 7 }) * 0.2 - wet * 0.22 - (x / W - 0.3) * 0.22)) * 255,
        ) * 3;
      return [sand[k], sand[k + 1], sand[k + 2], Math.min(1, d + 1)];
    }),
  );
  // The last of a wave: a lip of foam and the film of water behind it.
  const rand = rng(5);
  for (const [lift, width, alpha] of [
    [0, 2.6, 0.9],
    [-7, 1.4, 0.55],
    [-15, 1, 0.4],
  ]) {
    ctx.lineCap = 'round';
    for (let x = -4; x < W + 4; x += 2) {
      ctx.strokeStyle = `rgba(255,246,230,${alpha * rand.range(0.5, 1)})`;
      ctx.lineWidth = width * rand.range(0.5, 1.3);
      ctx.beginPath();
      ctx.moveTo(x, shore(x) + lift + rand.range(-0.6, 0.6));
      ctx.lineTo(x + 2.4, shore(x + 2.4) + lift + rand.range(-0.6, 0.6));
      ctx.stroke();
    }
  }
}

/** A far point of land with its palms, running from the picture's edge to x1. */
function headland(ctx, x0, x1, top) {
  const r = rng(Math.abs(x1));
  const color = '#a95f80';
  const rise = (t) => top * (1 - t) ** 0.7 * (0.72 + 0.28 * Math.cos(t * 9));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, SEA);
  for (let i = 0; i <= 40; i++) ctx.lineTo(x0 + ((x1 - x0) * i) / 40, SEA - rise(i / 40) - r.range(0, 1.4));
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const t = r.range(0.06, 0.82);
    duskPalm(ctx, {
      x: x0 + (x1 - x0) * t,
      y: SEA - rise(t) + 2,
      h: r.range(12, 22),
      lean: r.range(-0.2, 0.2),
      crown: 0.42,
      fronds: 9,
      color,
      rim: '#ffb58a',
      seed: i,
    });
  }
}
/** A small boat under a slanted sail. */
function sail(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const cloth = ctx.createLinearGradient(-12, 0, 12, 0);
  cloth.addColorStop(0, '#fff0cc');
  cloth.addColorStop(1, '#c9748a');
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.quadraticCurveTo(-4, -22, 12, -34);
  ctx.quadraticCurveTo(13, -18, 9, -5);
  ctx.fill();
  ctx.fillStyle = '#7a3f63';
  ctx.beginPath();
  ctx.moveTo(-17, -4.5);
  ctx.quadraticCurveTo(0, -1.5, 18, -6);
  ctx.quadraticCurveTo(13, 1.4, 0, 1.4);
  ctx.quadraticCurveTo(-11, 1.4, -17, -4.5);
  ctx.fill();
  ctx.fillRect(-1, -24, 0.9, 21);
  ctx.restore();
}

function sunset({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#7a4f8e', '#c56a92', '#f59a7a', '#ffc08a', '#ffc985', '#ffb869'],
      clouds: 0.34,
      cloudLight: '#ffd9b0',
      cloudShade: '#c0688a',
      horizon: SEA,
      sun: { ...SUN, r: 230, color: '#ffd58a', power: 0.7 },
    }),
  );
  for (const [x, y, w, h, alpha, seed] of [
    [300, 300, 190, 22, 0.6, 3],
    [70, 282, 170, 18, 0.5, 5],
    [330, 262, 150, 16, 0.4, 8],
  ])
    cloud(ctx, { x, y, w, h, color: '#fff0cf', shade: '#e88a7c', alpha, seed });
  glow(ctx, SUN.x, SUN.y, 130, '#fff0b8', 0.85);
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, 17, 0, 7);
  ctx.fill();
  for (const [x0, x1, top] of [
    [-10, 104, 24],
    [404, 268, 32],
  ])
    headland(ctx, x0, x1, top);
  haze(ctx, { y: SEA - 24, h: 28, color: '#ffdb9c', alpha: 0.55, peak: 0.95 });
  sail(ctx, 244, SEA + 1, 0.8);
  water(ctx, { y: SEA, h: 76, color: '#ffc088', deep: '#b76a8c', alpha: 0.3, ripple: 1.2, glints: 260, shine: '#fff0c0' });
  for (const [w, alpha, seed] of [
    [46, 0.5, 2],
    [20, 1, 6],
  ])
    lightPath(ctx, { x: SUN.x, y: SEA, h: 74, w, color: '#fff2c0', alpha, seed });
  beach(ctx);
  for (const p of [
    { x: 30, y: 420, h: 196, lean: -0.1, seed: 5 },
    { x: 372, y: 420, h: 176, lean: 0.07, seed: 6 },
    { x: 8, y: 436, h: 292, lean: 0.06, seed: 3, crown: 0.28 },
    { x: 392, y: 436, h: 262, lean: -0.1, seed: 8, crown: 0.28 },
  ])
    duskPalm(ctx, p);
  glow(ctx, W / 2, 230, 150, '#ffeecb', 0.35);
}

function mandap({ ctx }) {
  const shadow = { dx: 2, dy: 3, blur: 3, alpha: 0.35, color: '#5a2440' };
  const pole = (h, seed, r) => bamboo({ h, r, seed, color: '#c9924f' });
  const back = pole(330, 2, 3.4);
  const front = pole(420, 1, 5);
  for (const x of [108, 282]) back.draw(ctx, x, 436);
  const cross = bamboo({ h: 196, r: 3, seed: 6, color: '#c9924f', rot: Math.PI / 2 });
  cross.draw(ctx, 97, 116);
  // Thin silk: the evening shines through it, so its folds stay warm.
  const thin = (stops) => material(stops, { metal: 0.2, wrap: 0.55, shadow: 0.34, occlude: 0.62, shine: 0.03, sweep: 0.06 });
  const ivory = thin(['#a8525a', '#e39a80', '#ffd7b4', '#fff0da', '#fffaf0']);
  const sheer = thin(['#8f3a5c', '#d9747c', '#ffae96', '#ffd6bd', '#fff0e2']);
  // The roof cloth sags between the back and the front beam.
  swag(ctx, { x: 92, y: 96, w: 206, drop: 34, folds: 4, depth: 5, material: sheer, seed: 4, shadow });
  mirrored(ctx, (g, side) => {
    curtain(g, {
      x: 68,
      y: 82,
      w: 50,
      h: 412,
      folds: 6,
      depth: 6,
      tie: { at: 0.44, w: 13 },
      foot: 50,
      material: side > 0 ? ivory : sheer,
      seed: side + 3,
      shadow,
    });
  });
  for (const x of [70, 320]) {
    contactShadow(ctx, x, 486, 30, 8, { color: '#6a3040', alpha: 0.5 });
    front.draw(ctx, x, 486, { shadow });
  }
  const beam = bamboo({ h: 330, r: 4.6, seed: 9, color: '#c9924f', rot: Math.PI / 2 });
  swag(ctx, { x: 62, y: 84, w: 150, drop: 54, folds: 5, depth: 7, material: ivory, seed: 2, shadow });
  swag(ctx, { x: 180, y: 84, w: 150, drop: 48, folds: 5, depth: 7, material: sheer, seed: 7, shadow });
  beam.draw(ctx, 30, 80, { shadow });
  const knot = lashing();
  for (const x of [70, 320]) knot.draw(ctx, x, 80, { shadow });
}

function flowers({ ctx }) {
  const shadow = { dx: 2, dy: 3.2, blur: 3, alpha: 0.36, color: '#4a1a3a' };
  const green = variants(4, (i) =>
    fanLeaf({
      r: 84,
      seed: i + 1,
      turn: 0.3 * (i - 1.5),
      tilt: 0.16,
      pleats: 20,
      color: ['#4f7f66', '#5f8c66', '#3f6f62', '#76955f'][i],
      tip: '#ffd98c',
    }),
  );
  const dried = fanLeaf({ r: 74, seed: 9, pleats: 24, spread: 1.7, color: '#dca468', tip: '#fff0c4', droop: 0.08 });
  const white = variants(5, (i) => frangipani({ size: 15, seed: i, roll: i * 1.1, tilt: 0.2 + 0.1 * (i % 3), turn: 0.26 * (i - 2) }));
  const pink = variants(3, (i) => frangipani({ size: 14, seed: i + 7, roll: i * 0.8, rim: '#ffc9cf', throat: '#f5843a', turn: 0.3 * (i - 1) }));
  const put = (list, g = ctx) => list.forEach(([s, x, y, rot = 0, scale = 1]) => s.draw(g, x, y, { rot, scale, shadow }));
  put([
    [green[2], 26, 62, -0.75, 0.96],
    [green[0], 52, 66, 2.3, 0.72],
    [dried, 44, 60, 1.05, 0.92],
    [green[1], 30, 70, -2.3, 0.9],
    [green[3], 360, 60, 0.7, 0.86],
    [dried, 352, 66, -2.2, 0.74],
    [green[1], 366, 68, 2.35, 0.86],
  ]);
  put([
    [white[0], 22, 84],
    [pink[0], 48, 92, 0, 0.9],
    [white[1], 66, 62, 0, 1.05],
    [white[2], 42, 60, 0, 1.25],
    [pink[1], 90, 74, 0, 0.84],
    [white[3], 16, 54, 0, 1],
    [white[4], 108, 84, 0, 0.72],
    [white[2], 340, 72, 0, 1.15],
    [pink[2], 364, 88, 0, 0.94],
    [white[0], 366, 58, 0, 1.05],
    [white[4], 316, 82, 0, 0.82],
    [pink[0], 344, 98, 0, 0.72],
  ]);
  put([
    [dried, 92, 512, 0.5, 0.62],
    [green[3], 84, 520, -0.3, 0.6],
    [dried, 298, 514, -0.5, 0.62],
    [green[1], 312, 522, 0.25, 0.6],
    [green[0], 14, 486, -0.35, 1.02],
    [dried, 34, 492, 0.42, 0.94],
    [green[1], 384, 486, 0.3, 1.02],
    [green[2], 352, 494, -0.5, 0.86],
  ]);
  put([
    [white[1], 20, 428, 0, 1.1],
    [pink[1], 46, 440, 0, 1],
    [white[3], 30, 458, 0, 1.3],
    [white[4], 62, 466, 0, 1],
    [white[0], 372, 432, 0, 1.15],
    [pink[0], 348, 448, 0, 1],
    [white[2], 370, 464, 0, 1.3],
    [white[3], 88, 490, 0, 1.05],
    [pink[2], 112, 502, 0, 0.86],
    [white[1], 66, 504, 0, 0.9],
    [white[4], 304, 492, 0, 1.05],
    [pink[1], 282, 504, 0, 0.84],
    [white[0], 328, 506, 0, 0.92],
  ]);
  const lying = { dx: 3, dy: 3, blur: 2.4, alpha: 0.42, color: '#7a3a3c' };
  for (const [s, x, y, rot = 0] of [
    [scallop({ r: 21, roll: 0.5 }), 150, 524],
    [turret({ size: 40, roll: 1.2 }), 190, 500],
    [starfish({ r: 21, roll: 0.3 }), 236, 522],
    [scallop({ r: 14, color: '#f7dcc0', roll: -0.7 }), 196, 540],
  ])
    s.draw(ctx, x, y, { rot, shadow: lying });
  bloom(ctx, { threshold: 0.86, radius: 5, amount: 0.2 });
}

export const layers = [
  { name: 'back', draw: sunset },
  { name: 'mandap', draw: mandap },
  { name: 'front', draw: flowers, shadowOn: ['mandap', 'back'] },
];
