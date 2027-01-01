// The picture of the scene starter: paper lanterns in a flowering garden at first light. Neutral, so it suits any occasion.
//   node web/art/bake.mjs ../../starters/art/lanterns --out web/starters/scene/art --look /tmp/look.png

import {
  H, W, bouquet, catenary, curve, fiveflower, glow, haze, hills, leaf, meadow, mirrored, paperLantern, paste, peony, ribbon, rng, rose, sky, sparks, spray, treeline, variants,
} from '../../art/kit/index.js';

export const look = { names: ['Meera', '&', 'Kabir'], font: 'yeseva', ink: '#4A2545', nameBox: { x: 50, y: 50, w: 58 } };

function back({ ctx }) {
  paste(ctx, sky({
    stops: ['#b9cfe0', '#d9dbe2', '#f6e0d2', '#fdeede', '#fbe3c6'], clouds: 0.2, cloudLight: '#fffaf3', cloudShade: '#dcbfc4', horizon: 400,
    sun: { x: W / 2, y: 268, r: 210, color: '#fff1d2', power: 0.55 },
  }));
  hills(ctx, { y: 404, height: 66, color: '#c9b6c6', air: '#f7ddcf', mist: 0.8, seed: 3, depth: 14 });
  hills(ctx, { y: 418, height: 34, color: '#a9a3b4', air: '#f3d6c8', mist: 0.62, seed: 11, depth: 14 });
  treeline(ctx, { y: 424, height: 20, color: '#7f9486', light: '#dfe0b6', x0: -6, x1: 400, seed: 4 });
  haze(ctx, { y: 360, h: 80, color: '#fff0e0', alpha: 0.75, peak: 0.85 });
  const lawn = ctx.createLinearGradient(0, 418, 0, H);
  lawn.addColorStop(0, '#b9c29a');
  lawn.addColorStop(1, '#7c9473');
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 420, W, H - 420);
  meadow(ctx, { y: 560, height: 90, seed: 3 });
  glow(ctx, W / 2, 280, 170, '#fffaf0', 0.6);
}

function lanterns({ ctx }) {
  const colors = ['#e8654a', '#f0a63a', '#d9567c', '#5a9a94', '#f3c9a8'];
  const made = colors.map((color, i) => paperLantern({ r: 21, color, cord: 8, squash: i % 2 ? 0.92 : 0.8 }));
  const wire = (points) => {
    ctx.fillStyle = '#6d5560';
    ribbon(ctx, points, () => 0.9);
  };
  const strings = [
    { points: catenary([-14, 50], [206, -22], 74), at: [[0.1, 0, 1], [0.27, 2, 1.2], [0.46, 1, 1], [0.64, 3, 0.86], [0.8, 4, 0.7]] },
    { points: catenary([184, -22], [404, 58], 78), at: [[0.2, 1, 0.7], [0.37, 2, 0.86], [0.54, 0, 1.02], [0.73, 1, 1.24], [0.9, 3, 1]] },
  ];
  for (const { points, at } of strings) {
    wire(points);
    for (const [place, color, scale] of at) {
      const [x, y] = points[Math.round(place * (points.length - 1))];
      glow(ctx, x, y + 26 * scale, 52 * scale, '#ffd9a0', 0.5);
      made[color].draw(ctx, x, y, { scale, shadow: { dx: 2, dy: 4, blur: 5, alpha: 0.22, color: '#5b3040' } });
    }
  }
}

function garden({ ctx }) {
  const green = variants(6, (i) => leaf({ size: 30, kind: i % 2 ? 'plain' : 'rose', color: ['#54785a', '#6c8f63', '#456a55'][i % 3], seed: i, bend: 0.15 * (i - 2.5), turn: 0.26 * (i - 2.5), fold: 0.4 }));
  const coral = variants(3, (i) => rose({ size: 25 - i * 3, base: '#d4573f', tip: '#ffd6bd', seed: i + 2, roll: i * 0.7, tilt: 0.3 + i * 0.15, turn: 0.32 * (i - 1) }));
  const cream = variants(2, (i) => peony({ size: 31 - i * 5, base: '#e2a24e', tip: '#fff4e0', seed: i + 5, tilt: 0.3, turn: i ? -0.3 : 0.25 }));
  const plum = variants(2, (i) => rose({ size: 18, base: '#8f2f5c', tip: '#e9a0b9', seed: i + 9, roll: i, tilt: 0.5, turn: i ? 0.4 : -0.4 }));
  const tiny = variants(3, (i) => fiveflower({ size: 8.5, seed: i, base: '#f0b0b4', tip: '#fff6f0' }));
  const shadow = { dx: 2, dy: 3, blur: 3, alpha: 0.3, color: '#3c2a3a' };
  mirrored(ctx, (g, side = 1) => {
    const r = rng(side > 0 ? 5 : 12);
    g.save();
    g.translate(0, side > 0 ? -58 : -78);
    for (const [x, y, rot, length] of [[16, 520, 0.1, 150], [40, 524, 0.5, 128], [0, 500, -0.12, 132], [66, 528, 0.95, 96], [92, 540, 1.2, 84]]) {
      spray(g, green, { x, y, rot, length, bend: 0.28, pairs: 6, scale: 0.94, rand: r, stem: '#5c6a4a', shadow });
    }
    bouquet(g, [
      { sprite: tiny[0], x: 20, y: 402 }, { sprite: tiny[1], x: 62, y: 420 }, { sprite: plum[0], x: 12, y: 432 }, { sprite: coral[1], x: 44, y: 446 }, { sprite: tiny[2], x: 92, y: 460 },
      { sprite: cream[0], x: 20, y: 476, scale: 1.05 }, { sprite: coral[0], x: 66, y: 490 }, { sprite: plum[1], x: 102, y: 502 }, { sprite: cream[1], x: 38, y: 524 }, { sprite: coral[2], x: 92, y: 536 }, { sprite: tiny[1], x: 128, y: 528 }, { sprite: cream[0], x: 8, y: 566, scale: 1.1 }, { sprite: coral[0], x: 60, y: 578 }, { sprite: plum[0], x: 112, y: 574, scale: 1.1 }, { sprite: coral[1], x: 24, y: 612 }, { sprite: cream[1], x: 84, y: 612 },
    ], { shadow });
    g.restore();
  });
  // A bough in each upper corner, so the lanterns hang from somewhere.
  for (const [points, width, sprays] of [
    [[[-12, 52], [28, 34], [74, 30], [118, 10]], 7, [[14, 40, 2.5, 84], [46, 32, 2.1, 72], [84, 24, 1.9, 60], [6, 46, 3.1, 96]]],
    [[[402, 66], [366, 44], [322, 34], [290, 8]], 7, [[380, 52, -2.6, 86], [346, 38, -2.1, 70], [310, 26, -1.9, 58], [390, 60, -3.1, 100]]],
  ]) {
    const bark = ctx.createLinearGradient(0, 0, 0, 80);
    bark.addColorStop(0, '#8d7270');
    bark.addColorStop(1, '#4d3a43');
    ctx.fillStyle = bark;
    ribbon(ctx, curve(points), (t) => width * (1 - t * 0.75));
    const r = rng(points[0][0] < 0 ? 3 : 8);
    for (const [x, y, rot, length] of sprays) spray(ctx, green, { x, y, rot, length, bend: 0.3, pairs: 5, scale: 0.72, rand: r, stem: '#5c6a4a', shadow });
  }
  bouquet(ctx, [[18, 38, 0], [48, 30, 1], [3, 52, 2], [80, 26, 0], [106, 14, 2], [34, 50, 2], [374, 50, 1], [344, 38, 2], [391, 66, 0], [318, 30, 1], [298, 14, 0], [360, 62, 2]].map(([x, y, i]) => ({ sprite: tiny[i], x, y, scale: 1.1 })), { shadow });
  sparks(ctx, { count: 26, box: [0, 120, W, 330], color: '#fff0b8', size: [0.5, 1.2], avoid: [W / 2, 280, 120, 84] });
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'lanterns', draw: lanterns, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: garden, shadowOn: ['lanterns', 'back'] },
];
