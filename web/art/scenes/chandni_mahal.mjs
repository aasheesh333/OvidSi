// A white marble palace by full moon: the moon itself holds the names, a still water channel runs to the domes, white flowers all around.

import {
  W,
  archPath,
  border,
  bouquet,
  cloud,
  dome,
  finial,
  floret,
  glow,
  haze,
  jasmine,
  jasmineBud,
  lattice,
  leaf,
  lightPath,
  lotus,
  marble,
  mirrored,
  moon,
  moulding,
  nightfall,
  paste,
  peony,
  pillar,
  rectPath,
  relief,
  rng,
  rose,
  sheet,
  silk,
  curtain,
  silver,
  sky,
  solid,
  sparks,
  spray,
  stars,
  treeline,
  variants,
  vignette,
  vines,
  water,
} from '../kit/index.js';
import { camera, lay } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'pinyon', ink: '#15234f', nameBox: { x: 50, y: 29, w: 50 }, card: 'night' };

const HORIZON = 352;
const MOON = { x: W / 2, y: 180, r: 124 };
const see = camera({ y: HORIZON, f: 400 });
/** Marble in moonlight: blue in the shade, silver white in the light. */
const white = (lift = 0) => solid('#eff3fc', { shade: '#5567a2', light: '#ffffff', wrap: 0.3, shine: 0.2, gloss: 30, occlude: 0.66, shadow: 0.5, lift });
// Built with the first layer: inside a layer that hands its shadows on, pieces drawn on a sheet of their own would throw them in the wrong place.
let house;

function night({ ctx }) {
  house = kiosk();
  paste(
    ctx,
    sky({
      stops: ['#050a26', '#0c1841', '#182c66', '#2c4a8c', '#5f7fb6', '#a9bedd'],
      clouds: 0.34,
      cloudLight: '#9db6e6',
      cloudShade: '#14265a',
      horizon: HORIZON + 6,
      sun: { x: MOON.x, y: MOON.y, r: 250, color: '#7f9be0', power: 0.5 },
    }),
  );
  stars(ctx, { count: 200, box: [0, 0, W, 300], color: '#f2f6ff' });
  moon(ctx, { ...MOON, color: '#fbfcff', shade: '#aebfe2', halo: 0.55, seed: 11 });
  glow(ctx, MOON.x - 30, MOON.y - 20, 120, '#ffffff', 0.35);
  cloud(ctx, { x: 92, y: 272, w: 190, h: 30, color: '#dfe8fb', shade: '#4a66a6', alpha: 0.72, seed: 4 });
  cloud(ctx, { x: 312, y: 120, w: 150, h: 22, color: '#cfdcf7', shade: '#3a5596', alpha: 0.55, seed: 7 });
  cloud(ctx, { x: 306, y: 262, w: 180, h: 28, color: '#dfe8fb', shade: '#4a66a6', alpha: 0.66, seed: 9 });
  treeline(ctx, { y: HORIZON + 4, height: 40, kind: 'cypress', color: '#1d3466', light: '#7f9dd0', x0: -8, x1: 92, seed: 3 });
  treeline(ctx, { y: HORIZON + 4, height: 40, kind: 'cypress', color: '#1d3466', light: '#7f9dd0', x0: 298, x1: W + 8, seed: 8 });
  palace(ctx);
  haze(ctx, { y: HORIZON - 40, h: 46, color: '#b9cbea', alpha: 0.42, peak: 0.95 });
  water(ctx, { y: HORIZON + 6, color: '#6d8cc0', deep: '#101f4c', alpha: 0.16, ripple: 0.7, glints: 90, shine: '#f4f8ff', from: 40 });
  lightPath(ctx, { x: W / 2, y: HORIZON + 8, h: 170, w: 30, color: '#f3f7ff', alpha: 0.5 });
  vignette(ctx, { color: '#030720', alpha: 0.5, clear: 0.46 });
}

/** The palace at the end of the water: a domed centre, galleries, small pavilions; silver light and a few lit windows. */
function palace(ctx) {
  const base = HORIZON + 6;
  const s = sheet();
  const body = 'M62 358V320H116V308H150V290H240V308H274V320H328V358Z';
  const portal = archPath({ kind: 'multifoil', x: W / 2, top: 306, bottom: base, w: 32, rise: 20, foils: 9 });
  const wall = relief({ x: 56, y: 280, w: 278, h: 82, ss: 3 }).raise(body, { height: 3, bevel: 0.6, edge: 'soft', material: 0 });
  wall.raise(rectPath(168, 291, 54, 70), { height: 2, bevel: 0.8, inside: true }).raise(`${rectPath(171, 294, 48, 70)}${rectPath(172.2, 295.2, 45.6, 70)}`, { height: 0.8, bevel: 0.4, material: 1, inside: true });
  wall.engrave(portal, { depth: 3, bevel: 1 }).inlay(portal, 2).mould(portal, [{ w: 1.2, h: 5, shape: 'bead', material: 1 }, { w: 1, h: 4 }]);
  const lit = [];
  const arcade = (x0, x1, y, h, n) => {
    for (let i = 0; i < n; i++) {
      const d = (x1 - x0) / n;
      const hole = archPath({ kind: 'multifoil', x: x0 + (i + 0.5) * d, top: y + d * 0.2, bottom: y + h, w: d * 0.66, rise: d * 0.36, foils: 5 });
      const dark = (i * 7 + Math.round(x0)) % 3;
      wall.engrave(hole, { depth: 1.6, bevel: 0.5 }).inlay(hole, dark ? 2 : 3);
      if (!dark) lit.push([x0 + (i + 0.5) * d, y + h * 0.6]);
    }
  };
  arcade(65, 115, 330, 26, 5);
  arcade(275, 325, 330, 26, 5);
  arcade(118, 166, 314, 15, 5);
  arcade(224, 272, 314, 15, 5);
  arcade(118, 166, 336, 20, 5);
  arcade(224, 272, 336, 20, 5);
  for (const [x, y, w] of [[62, 320, 54], [274, 320, 54], [116, 308, 34], [240, 308, 34], [150, 290, 90], [116, 331, 52], [222, 331, 52]])
    wall.raise(rectPath(x - 1, y, w + 2, 2), { height: 1.6, bevel: 0.9, inside: true });
  wall.keep(body);
  wall.render([white(0.02), silver(), solid('#33497f'), solid('#ffa75a', { light: '#ffdcae', shade: '#e07f34', wrap: 1 })], { reach: 4 }).draw(s);
  const cap = (x, y, r) => {
    dome({ r, onion: 0.95, ribs: 14, material: white() }).draw(s, x, y);
    finial({ h: r * 0.95, material: silver() }).draw(s, x, y - r * 1.68);
  };
  const drum = (x, y, w, h) => relief({ x: x - w / 2, y: y - h, w, h, ss: 3 }).raise(rectPath(x - w / 2, y - h, w, h), { height: 2, bevel: w / 2, edge: 'round' }).render(white(-0.03)).draw(s);
  drum(W / 2, 291, 40, 4);
  cap(W / 2, 288, 21);
  for (const d of [-1, 1]) {
    for (const [x, y, r] of [[38, 291, 7.5], [66, 309, 7], [95, 321, 7], [129, 321, 8]]) {
      for (const q of [-0.7, -0.25, 0.25, 0.7]) relief({ x: 0, y: y - r - 1, w: W, h: r + 2, ss: 3 }).raise(rectPath(W / 2 + d * x + q * r - 0.6, y - r, 1.2, r), { height: 0.8, bevel: 0.6 }).render(white()).draw(s);
      cap(W / 2 + d * x, y - r, r);
    }
  }
  nightfall(s, { color: '#6c89c8', alpha: 0.4, lamps: [{ x: 150, y: 300, r: 130, color: '#dfe9ff', power: 0.75 }, { x: W / 2, y: 345, r: 30, color: '#ffe6bd', power: 0.7 }] });
  paste(ctx, s);
  for (const [x, y] of lit) glow(ctx, x, y, 11, '#ffb866', 0.62);
  glow(ctx, W / 2, 342, 36, '#ffcf92', 0.6);
}

/** Marble paving with a star inlay, in perspective, leaving the channel open. */
function paving(ctx) {
  const floor = sheet(300, 600);
  paste(floor, marble({ w: 300, h: 600, color: '#eef1f8', vein: '#9fb0cf', warm: '#c5d0e6', strength: 0.7 }));
  floor.strokeStyle = '#8097c6';
  floor.lineWidth = 2;
  lattice(floor, { x: 62, y: 0, w: 238, h: 600, kind: 'star8', cell: 60 });
  floor.fillStyle = '#f6f8ff';
  floor.fillRect(0, 0, 44, 600);
  floor.fillStyle = '#7f95c4';
  for (const x of [40, 46, 58]) floor.fillRect(x, 0, 2, 600);
  for (let y = 10; y < 600; y += 20) floret(floor, { x: 52, y, r: 4.4, petals: 6 });
  const at = (X, Z, Y = 60) => see(X, Y, Z).slice(0, 2);
  for (const side of [-1, 1]) {
    const inner = side * 62;
    const outer = side * 362;
    lay(ctx, floor, [at(inner, 2200), at(outer, 2200), at(outer, 112), at(inner, 112)]);
    // the inner face of the kerb, down to the water
    const g = ctx.createLinearGradient(0, 360, 0, 560);
    g.addColorStop(0, side < 0 ? '#8ea4d0' : '#dfe8fb');
    g.addColorStop(1, side < 0 ? '#4c64a0' : '#a9bbe2');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (const [i, p] of [at(inner, 2200), at(inner, 112), at(inner, 112, 69), at(inner, 2200, 69)].entries()) ctx[i ? 'lineTo' : 'moveTo'](...p);
    ctx.fill();
  }
}

/** A domed kiosk on slim pillars; its floor line is the origin. */
function kiosk() {
  const s = sheet(150, 260);
  s.translate(75, 246);
  const soft = { dx: 2, dy: 3, blur: 3, alpha: 0.34, color: '#22305e' };
  const back = pillar({ style: 'mughal', h: 104, r: 3.6, material: white(-0.16) });
  for (const x of [-24, 24]) back.draw(s, x, -14);
  curtain(s, { x: -37, y: -120, w: 30, h: 108, folds: 4, depth: 3, foot: 15, tie: { at: 0.6, w: 9, material: silver() }, material: silk('#e9eefb', { lift: 0.05 }), shadow: soft, ss: 3 });
  curtain(s, { x: 7, y: -120, w: 30, h: 108, folds: 4, depth: 3, foot: 15, tie: { at: 0.6, w: 9, material: silver() }, inner: -1, material: silk('#e9eefb', { lift: 0.05 }), shadow: soft, ss: 3 });
  const front = pillar({ style: 'mughal', h: 112, r: 4.6, material: white(0.02) });
  for (const x of [-37, 37]) front.draw(s, x, -10, { shadow: soft });
  const gap = archPath({ kind: 'multifoil', x: 0, top: -116, bottom: -84, w: 62, rise: 30, foils: 9 });
  const head = relief({ x: -60, y: -148, w: 120, h: 62, ss: 3 })
    .raise(`${rectPath(-46, -138, 92, 52)}${gap}`, { height: 3, bevel: 0.8, edge: 'soft' })
    .mould(gap, [{ w: 1, h: 3.6, shape: 'bead', material: 1 }, ...moulding('stone', 6, 5)], { material: 0 })
    .raise((g) => mirrored(g, (q) => vines(q, 'M-44 -132H0V-128C-18 -124 -30 -112 -36 -96H-44Z', { box: { x: -45, y: -133, w: 46, h: 40 }, start: [-42, -98], radius: [2.4, 8], groove: 0.3, stem: 0.9, seed: 3 }), 0), {
      height: 1.3,
      bevel: 0.9,
      inside: true,
    })
    .keep(`${rectPath(-46, -138, 92, 52)}${gap}`)
    .raise('M-58 -138L-50 -148H50L58 -138Z', { height: 7, bevel: 7, edge: 'soft' })
    .raise(rectPath(-59, -139, 118, 2.4), { height: 2, bevel: 1.2, material: 1 })
    .raise((g) => border(g, { x: -50, y: -147, w: 100, h: 6, kind: 'petals' }), { height: 1, bevel: 1.2, inside: true });
  head.render([white(), silver()], { reach: 7 }).draw(s, 0, 0, { shadow: soft });
  dome({ r: 35, onion: 0.95, ribs: 18, material: white(0.02) }).draw(s, 0, -148, { shadow: soft });
  finial({ h: 30, material: silver() }).draw(s, 0, -206);
  relief({ x: -56, y: -12, w: 112, h: 16, ss: 3 })
    .raise(rectPath(-50, -11, 100, 8), { height: 2, bevel: 1.2 })
    .raise(rectPath(-55, -5, 110, 9), { height: 3, bevel: 1.2 })
    .raise((g) => border(g, { x: -54, y: -3, w: 108, h: 5, kind: 'petals' }), { height: 0.9, bevel: 1, inside: true })
    .render(white())
    .draw(s, 0, 0, { shadow: soft });
  return s;
}

function terrace({ ctx }) {
  paving(ctx);
  for (const x of [46, W - 46]) paste(ctx, house, { x: x - 75, y: 398 - 246 });
  // Lotus on the near water, and low jets along the middle of the channel.
  const pale = { base: '#dfe6f8', tip: '#ffffff', heart: '#e9dca8' };
  lotus({ size: 17, view: 0.8, seed: 4, ...pale }).draw(ctx, 170, 404);
  lotus({ size: 12, view: 0.84, seed: 7, ...pale }).draw(ctx, 222, 392);
  nightfall(ctx, {
    color: '#5d7cc4',
    alpha: 0.42,
    lamps: [
      { x: W / 2, y: 250, r: 250, color: '#dce7ff', power: 0.5 },
      { x: 20, y: 240, r: 130, color: '#f2f6ff', power: 0.45 },
      { x: W - 76, y: 240, r: 110, color: '#f2f6ff', power: 0.5 },
      { x: W / 2, y: 400, r: 60, color: '#ffffff', power: 0.4 },
    ],
  });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const side = ctx.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(20,34,96,.06)');
  side.addColorStop(0.5, 'rgba(20,34,96,0)');
  side.addColorStop(1, 'rgba(20,34,96,.34)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, W, 560);
  ctx.restore();
  const dusk = ctx.createLinearGradient(0, 430, 0, 560);
  dusk.addColorStop(0, 'rgba(8,16,52,0)');
  dusk.addColorStop(1, 'rgba(8,16,52,.6)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 430, W, 130);
  ctx.restore();
}

function flowers({ ctx }) {
  const shadow = { dx: 2.4, dy: 3.6, blur: 3, alpha: 0.5, color: '#050a28' };
  const leafy = variants(7, (i) =>
    leaf({ size: 31, kind: i % 2 ? 'rose' : 'plain', color: ['#5f8b86', '#4b7674', '#7aa39a'][i % 3], seed: i, bend: 0.13 * (i - 3), turn: 0.24 * (i - 3), fold: 0.4 }),
  );
  const olive = variants(5, (i) => leaf({ size: 24, kind: 'olive', color: '#a9bfc0', seed: i, bend: 0.2 * (i - 2), turn: 0.3 * (i - 2) }));
  const pale = { base: '#b9c5e2', tip: '#ffffff' };
  const roses = variants(4, (i) => rose({ size: 27 - i * 2.4, ...pale, seed: i + 3, roll: i * 0.7, tilt: 0.3 + i * 0.1, turn: 0.28 * (i - 1.5) }));
  const peonies = variants(2, (i) => peony({ size: 34, ...pale, seed: i + 5, tilt: 0.35, turn: i ? -0.25 : 0.25 }));
  const stars8 = variants(5, (i) => jasmine({ size: 12, petals: i % 2 ? 6 : 5, seed: i + 1, roll: i * 0.8, turn: 0.3 * (i - 2), base: '#b4c0e0', color: '#ffffff' }));
  const buds = variants(3, (i) => jasmineBud({ size: 9, roll: 0.2 * (i - 1) }));
  mirrored(ctx, (g, side) => {
    const rand = rng(side > 0 ? 5 : 12);
    const twig = (sprites, x, y, rot, length, bend, pairs = 6, scale = 1) =>
      spray(g, sprites, { x, y, rot, length, bend, pairs, scale, rand, stem: '#4d5f78', shadow, buds: { sprites: buds, chance: 0.16 } });
    // a flowering creeper over the top corners
    twig(leafy, -6, 6, 2.0, 104, 0.3);
    twig(leafy, 30, -6, 1.75, 92, 0.42);
    twig(leafy, -4, 20, 2.75, 118, 0.14, 7);
    twig(olive, 14, 2, 2.35, 96, 0.3, 7);
    for (const [i, x, y, scale] of [[0, 18, 14, 1.2], [1, 46, 10, 1], [2, 8, 42, 1.05], [3, 72, 16, 0.86], [4, 34, 36, 0.86], [1, 16, 76, 0.82], [2, 96, 12, 0.7], [0, 9, 104, 0.66]])
      stars8[i].draw(g, x, y, { scale, rot: 0.2 * (i - 2), shadow });
    // the near beds
    twig(leafy, 16, 470, 0.2, 92, 0.2);
    twig(leafy, 44, 476, 0.7, 84, 0.3, 5);
    twig(leafy, -2, 462, -0.06, 96, 0.1);
    twig(olive, 30, 466, 0.42, 104, 0.24, 7);
    twig(olive, 64, 480, 1.05, 84, 0.3, 6);
    bouquet(
      g,
      [
        { sprite: stars8[0], x: 6, y: 396 },
        { sprite: stars8[1], x: 42, y: 398, scale: 0.9 },
        { sprite: stars8[3], x: 82, y: 430, scale: 0.9 },
        { sprite: roses[2], x: 14, y: 420 },
        { sprite: roses[1], x: 54, y: 428 },
        { sprite: stars8[2], x: 34, y: 412 },
        { sprite: peonies[side > 0 ? 0 : 1], x: 28, y: 456, scale: 1.05 },
        { sprite: roses[3], x: 78, y: 458 },
        { sprite: roses[0], x: 4, y: 486 },
        { sprite: roses[1], x: 62, y: 490, scale: 1.05 },
        { sprite: stars8[4], x: 98, y: 480 },
      ],
      { shadow },
    );
  });
  nightfall(ctx, {
    color: '#6684c8',
    alpha: 0.34,
    lamps: [
      { x: 20, y: 20, r: 120, color: '#ffffff', power: 0.5 },
      { x: 40, y: 420, r: 110, color: '#ffffff', power: 0.62 },
      { x: W - 56, y: 420, r: 110, color: '#f0f5ff', power: 0.5 },
    ],
  });
  sparks(ctx, { count: 40, box: [0, 60, W, 340], color: '#dfeaff', size: [0.35, 0.95], avoid: [W / 2, 180, 128, 124] });
}

export const layers = [
  { name: 'back', draw: night },
  { name: 'terrace', draw: terrace, shadowOn: 'back' },
  { name: 'front', draw: flowers, shadowOn: ['terrace', 'back'], lightOn: ['terrace', 'back'] },
];
