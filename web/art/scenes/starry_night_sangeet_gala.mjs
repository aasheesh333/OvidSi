// Sangeet night: a lit courtyard under the stars, violet and amber stage drapes, canopies of fairy lights, dhols and cold sparks.

import {
  H,
  W,
  archPath,
  border,
  catenary,
  curtain,
  fairyLights,
  flame,
  garland,
  garlandFlowers,
  glint,
  glow,
  gold,
  haze,
  jali,
  mandala,
  mandalaRings,
  material,
  mirrored,
  nightfall,
  paste,
  rectPath,
  relief,
  sandstone,
  sky,
  sparks,
  stars,
  swag,
  silk,
  tassel,
  velvet,
  vignette,
  zariBorder,
} from '../kit/index.js';
import { dhol, drumstick, sparkFountain } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'limelight', ink: '#ffe6b0', nameBox: { x: 50, y: 36, w: 50 }, scale: 1, card: 'night' };

const FLOOR = 398;
const DARK = { dx: 3, dy: 5, blur: 5, alpha: 0.55, color: '#0a0418' };

/** The far side of the courtyard: an arcade with lamplight in it and a gallery of pierced windows above. */
function haveli(ctx) {
  const bays = Array.from({ length: 8 }, (_, i) => 39 + (i - 1) * 62.4);
  const arches = bays.map((x) => archPath({ kind: 'multifoil', x, top: 322, bottom: FLOOR, w: 44, rise: 26, foils: 7 }));
  const lit = ctx.createLinearGradient(0, 318, 0, FLOOR);
  lit.addColorStop(0, '#b2481c');
  lit.addColorStop(0.5, '#f29a3c');
  lit.addColorStop(1, '#ffd58a');
  ctx.fillStyle = lit;
  ctx.fillRect(0, 318, W, FLOOR - 318);
  for (const x of bays) {
    // A doorway at the back of each bay and a lamp hanging in front of it.
    ctx.fillStyle = 'rgba(122,40,24,.6)';
    ctx.fill(new Path2D(archPath({ kind: 'ogee', x, top: 346, bottom: FLOOR, w: 15, rise: 12 })));
    glow(ctx, x, 344, 26, '#fff0b8', 0.9);
  }
  const face = relief({ x: 0, y: 262, w: W, h: FLOOR - 262 });
  const windows = [];
  for (const x of bays) for (const d of [-15, 15]) windows.push(archPath({ kind: 'ogee', x: x + d, top: 291, bottom: 309, w: 15, rise: 10 }));
  face
    .raise(`${rectPath(-4, 284, W + 8, 140)}${arches.join('')}${windows.join('')}`, { height: 2, bevel: 1 })
    .raise(rectPath(-4, 312, W + 8, 4.6), { height: 2.2, bevel: 1.8, inside: true })
    .raise(rectPath(-4, 281, W + 8, 4), { height: 2.4, bevel: 1.8 })
    .raise((g) => border(g, { x: -2, y: 316.5, w: W + 4, h: 5, kind: 'petals' }), { height: 1, bevel: 1.2, inside: true })
    .raise((g) => border(g, { x: -2, y: 273, w: W + 4, h: 8, kind: 'petals' }), { height: 1.4, bevel: 1.2 });
  for (const x of bays) face.raise(rectPath(x + 26.2, 340, 10, 60), { height: 2, bevel: 3, inside: true });
  ctx.fillStyle = '#f0a04a';
  ctx.fillRect(0, 286, W, 26);
  jali({ x: 0, y: 286, w: W, h: 26, kind: 'hexagon', cell: 6, bar: 1.2, depth: 1, border: 0, material: sandstone('#7a4a5c') }).draw(ctx);
  face.render(sandstone('#d9916c'), { reach: 6 }).draw(ctx);
}

function courtyard({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#0b0726', '#1a0f45', '#33195f', '#552873', '#8a4078'],
      clouds: 0.2,
      cloudLight: '#7a559c',
      cloudShade: '#150b38',
      horizon: 300,
      sun: { x: W / 2, y: 300, r: 190, color: '#c8607a', power: 0.35 },
    }),
  );
  stars(ctx, { count: 210, box: [0, 20, W, 250] });
  haveli(ctx);
  const veil = ctx.createLinearGradient(0, 272, 0, FLOOR);
  veil.addColorStop(0, 'rgba(46,20,92,.5)');
  veil.addColorStop(1, 'rgba(80,24,60,.06)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 274, W, FLOOR - 274);
  const floor = ctx.createLinearGradient(0, FLOOR, 0, H);
  floor.addColorStop(0, '#a8553f');
  floor.addColorStop(0.18, '#63305a');
  floor.addColorStop(1, '#170b34');
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  for (let x = 39; x < W; x += 62.4) {
    glow(ctx, x, FLOOR - 30, 50, '#ffb65c', 0.6);
    glow(ctx, x, FLOOR + 14, 46, '#ff9d4c', 0.5, { flat: 1.3 });
  }
  // Oil lamps along the roof.
  for (let x = 8; x < W; x += 15.6) flame(ctx, x, 274, 6.4, { halo: 0.8 });
  // A rangoli of coloured light on the floor of the stage.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.62;
  mandala(ctx, { x: W / 2, y: 490, r: 118, flat: 0.42, rings: mandalaRings(2, { fold: 12, colors: ['#ffb84a', '#c04a9a', '#8a5ae0', '#ff8a4a'] }) });
  ctx.restore();
  glow(ctx, W / 2, 486, 150, '#ff9a5a', 0.3, { flat: 0.4 });
  haze(ctx, { y: 330, h: 90, color: '#ffb070', alpha: 0.2, peak: 0.7 });
  vignette(ctx, { color: '#07031a', alpha: 0.6, clear: 0.4 });
}

function stage({ ctx }) {
  const violet = velvet('#7430ac', { sheen: 0.66 });
  const amber = silk('#ffa928', { shine: 0.1 });
  const gild = { weave: zariBorder('zari'), size: 0.16 };
  mirrored(ctx, (g, side) => {
    curtain(g, {
      x: -6,
      y: -8,
      w: 92,
      h: 600,
      folds: 6,
      depth: 7,
      tie: { at: 0.49, w: 26 },
      foot: 64,
      material: amber,
      seed: side + 3,
      shadow: DARK,
    });
    curtain(g, {
      x: -14,
      y: -8,
      w: 84,
      h: 600,
      folds: 6,
      depth: 8,
      tie: { at: 0.465, w: 30 },
      foot: 50,
      material: violet,
      trim: gild,
      seed: side + 6,
      shadow: DARK,
    });
    tassel({ h: 46, material: gold.k22() }).draw(g, 18, 274, { shadow: DARK });
  });
  for (const [x, w, drop, seed, skin] of [
    [88, 214, 54, 3, amber],
    [-40, 216, 82, 1, violet],
    [214, 216, 82, 5, violet],
  ])
    swag(ctx, { x, y: -14, w, drop, folds: 5, depth: 8, material: skin, trim: gild, fringe: { length: 9 }, seed, shadow: DARK });
  nightfall(ctx, {
    color: '#4a3090',
    alpha: 0.32,
    lamps: [
      { x: 40, y: 400, r: 210, color: '#ffc890', power: 0.8 },
      { x: 350, y: 400, r: 210, color: '#ffc890', power: 0.8 },
      { x: W / 2, y: 30, r: 190, color: '#ffe0b0', power: 0.9 },
    ],
  });
}

function lights({ ctx }) {
  const bulbs = { colors: ['#ffd98a', '#ffc46a', '#fff0c8'], wire: '#1c1030', r: 1.35, halo: 7 };
  for (const [i, [x, y, sag]] of [
    [6, 172, 28],
    [6, 128, 22],
    [20, 88, 14],
  ].entries()) {
    fairyLights(ctx, catenary([W / 2, 24], [x, y], sag), { ...bulbs, step: 8.5, seed: i });
    fairyLights(ctx, catenary([W / 2, 24], [W - x, y], sag), { ...bulbs, step: 8.5, seed: i + 5 });
  }
  sparkFountain(ctx, 146, 408, { h: 122, w: 30, count: 340, seed: 2 });
  sparkFountain(ctx, W - 146, 408, { h: 122, w: 30, count: 340, seed: 3 });
  sparks(ctx, { count: 60, box: [60, 120, 270, 280], color: '#ffd27a', size: [0.4, 1.1], avoid: [W / 2, 202, 104, 76] });
}

function drums({ ctx }) {
  const metal = gold.k22();
  const left = dhol({ metal, color: '#9a1244', turn: 0.72, roll: -0.16, length: 122, r: 45 });
  const right = dhol({ metal, color: '#0f6a72', turn: -0.66, roll: 0.14, length: 104, r: 38 });
  const flowers = garlandFlowers({ size: 5, seed: 2 });
  const fringe = tassel({ h: 26, material: silkThread('#f2a51e'), head: metal });
  right.draw(ctx, 330, 404, { shadow: DARK });
  left.draw(ctx, 66, 410, { shadow: DARK });
  for (const [x, y, a] of [
    [30, 440, -0.1],
    [60, 452, 0],
    [90, 450, 0.06],
    [316, 436, 0],
    [346, 434, 0.06],
  ])
    fringe.draw(ctx, x, y, { rot: a, scale: 0.9, shadow: DARK });
  garland(ctx, catenary([6, 372], [110, 392], 34), flowers, {
    pattern: 'oyo',
    step: 6,
    rows: 2,
    shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.5, color: '#1c0612' },
  });
  const stick = drumstick({ length: 104 });
  stick.draw(ctx, 128, 486, { rot: -0.5, shadow: DARK });
  stick.draw(ctx, 262, 486, { rot: 3.5, sy: -1, shadow: DARK });
  nightfall(ctx, {
    color: '#3a2a86',
    alpha: 0.34,
    lamps: [
      { x: 146, y: 360, r: 120, color: '#ffe0a8', power: 1 },
      { x: 244, y: 360, r: 120, color: '#ffe0a8', power: 1 },
    ],
  });
  glint(ctx, 44, 372, 9, { alpha: 0.7 });
  glint(ctx, 322, 372, 8, { alpha: 0.6 });
}
const silkThread = (color) =>
  material(
    [
      [0, '#3c1404'],
      [0.3, '#a8560c'],
      [0.6, color],
      [1, '#fff0b8'],
    ],
    { metal: 0.3, shine: 0.1 },
  );

export const layers = [
  { name: 'back', draw: courtyard },
  { name: 'lights', draw: lights, lightOn: 'back' },
  { name: 'stage', draw: stage, shadowOn: 'back' },
  { name: 'front', draw: drums, shadowOn: ['back', 'stage'], lightOn: ['stage', 'back'] },
];
