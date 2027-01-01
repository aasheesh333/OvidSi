// Two silk cords, sage and terracotta, on handwoven cotton: they meet in a knot above the names, frame them and cross once more.

import { TAU, W, curve, gold, model, noise, paste, rectPath, relief, smooth, tassel, vignette, walk } from '../kit/index.js';
import { addCord, cotton, spunSilk, windowLight } from '../kit/floral-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cormorant', ink: '#54301f', nameBox: { x: 50, y: 46, w: 46 } };

const SAGE = '#8d8f68';
const TERRACOTTA = '#b24f2b';
const mirror = (points) => points.map(([x, y, z]) => [W - x, y, z]);

// One cord of the knot. z says where it passes under (-) or over (+) the other; the second cord is its mirror image with z reversed.
const K = { x: W / 2, y: 110 };
const at = (dx, dy, z = 0) => [K.x + dx * 1.14, K.y + dy * 1.14, z];
const leftCord = [
  [-30, 22, 0],
  [30, 44, 0],
  [84, 82, 0],
  at(-62, -10.5, 0),
  at(-44, -9, -5),
  at(-26, -9, 0),
  at(0, -15, 5),
  at(24, -22, 0),
  at(40, -17, -5),
  at(47, 0, -6),
  at(40, 17, -5),
  at(24, 22, 0),
  at(0, 15, 5),
  at(-26, 9, 0),
  at(-44, 9, -5),
  at(-62, 11.5, 0),
  [92, 146, 0],
  [54, 190, 0],
  [37, 250, 0],
  [48, 312, 0],
  [96, 360, 0],
  [160, 386, 1],
  [W / 2, 400, 5],
  [232, 420, 3],
  [252, 446, 0],
];
const rightCord = mirror(leftCord).map(([x, y, z]) => [x, y, -z]);

// Running stitches follow the cords on their outer side. Each is [x, y, x, y], a short stroke between two needle holes.
const stitches = (points, side) => {
  const line = curve(points.slice(15, 24), 200);
  const beside = line.slice(1).map(([x, y], i) => {
    const a = Math.atan2(y - line[i][1], x - line[i][0]);
    return [x + Math.sin(a) * 15 * side, y - Math.cos(a) * 15 * side];
  });
  const list = [];
  walk(beside, 9.6, (x, y, a) => list.push([x - Math.cos(a) * 2.8, y - Math.sin(a) * 2.8, x + Math.cos(a) * 2.8, y + Math.sin(a) * 2.8]));
  return list;
};
const sageStitches = stitches(leftCord, -1);
const terracottaStitches = stitches(rightCord, 1);

function back({ ctx }) {
  // Long soft folds run across the corners and die away behind the names.
  const folds = (x, y) => {
    const d = x * 0.82 + y * 0.57 + noise(x * 0.006, y * 0.006, 4) * 30;
    const away = smooth(0.62, 1.5, Math.hypot((x - 195) / 175, (y - 250) / 215));
    const ridge = 1 - Math.abs(noise(d * 0.016, (y - x) * 0.0016, 14)) * 2.2;
    return ridge * (0.5 + 12.5 * away);
  };
  const weave = (x, y) => {
    const u = x + noise(x * 0.03, y * 0.03, 2) * 1.4;
    const v = y + noise(x * 0.03, y * 0.03, 5) * 1.4;
    const slub = Math.max(0, noise(Math.floor(v / 2.5) * 3.7, x * 0.018, 9));
    return (0.075 + 0.1 * slub) * Math.sin((u * TAU) / 2.5) * Math.sin((v * TAU) / 2.5) + 0.08 * slub;
  };
  const cloth = relief().raise(rectPath(-9, -9, 408, 578), { height: 1, bevel: 0.5 });
  cloth.ripple((x, y) => folds(x, y) + weave(x, y));
  const holes = [...sageStitches, ...terracottaStitches].flatMap(([a, b, c, d]) => [[a, b], [c, d]]);
  cloth.engrave(
    (g) =>
      holes.forEach(([x, y]) => {
        g.beginPath();
        g.arc(x, y, 2.3, 0, TAU);
        g.fill();
      }),
    { depth: 0.9, bevel: 2.3 },
  );
  cloth.render(cotton('#f2e7d5', { shade: '#9a7a5a' })).draw(ctx, 0, 0);
  for (const [list, color] of [
    [sageStitches, SAGE],
    [terracottaStitches, TERRACOTTA],
  ]) {
    const sewn = model();
    const silk = spunSilk(color);
    for (const [a, b, c, d] of list) addCord(sewn, [[a, b, -0.6], [(a + c) / 2, (b + d) / 2, 0.7], [c, d, -0.6]], { r: 0.95, plies: 2, pitch: 8, material: silk, steps: 12 });
    sewn.render({ inPlace: true, reach: 2 }).draw(ctx, 0, 0, { shadow: { dx: 0.8, dy: 1.1, blur: 0.8, alpha: 0.4, color: '#4a2716' } });
  }
  // One broad slant of afternoon light.
  paste(ctx, windowLight({ at: [-60, -160], w: 330, h: 800, panes: [1, 1], lean: [0.34, 0], color: '#eadccf', blur: 26 }), { blend: 'multiply' });
  vignette(ctx, { color: '#6b3f2a', alpha: 0.2, clear: 0.55 });
}

function threads({ ctx }) {
  const sage = spunSilk(SAGE);
  const terracotta = spunSilk(TERRACOTTA);
  const shadow = { dx: 4, dy: 6, blur: 3.4, alpha: 0.42, color: '#4a2716' };
  const caps = { h: 46, r: 6.4, cord: 0, head: gold.k18() };
  tassel({ ...caps, material: sage, seed: 2 }).draw(ctx, 252, 444, { shadow });
  tassel({ ...caps, material: terracotta, seed: 5 }).draw(ctx, W - 252, 444, { shadow });
  const silk = { r: 4.1, plies: 4, pitch: 14 };
  const pair = model();
  addCord(pair, leftCord, { ...silk, material: sage });
  addCord(pair, rightCord, { ...silk, material: terracotta });
  pair.render({ ss: 2, reach: 9, inPlace: true }).draw(ctx, 0, 0, { shadow });
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'threads', draw: threads, shadowOn: 'back' },
];
