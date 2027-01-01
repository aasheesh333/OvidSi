// The threshold of a Tamil house at first light: a kolam drawn to the steps, carved doors standing open, mango leaves and brass.

import {
  H,
  W,
  bell,
  border,
  brass,
  clamp,
  contactShadow,
  diya,
  fbm,
  flame,
  floret,
  garland,
  garlandFlowers,
  glow,
  godRays,
  leaf,
  mirrored,
  mogra,
  paste,
  pillar,
  pixels,
  placed,
  plumb,
  ramp,
  rectPath,
  relief,
  rng,
  sandstone,
  toran,
  variants,
  vignette,
  vines,
  wood,
} from '../kit/index.js';
import { closedCurve, disc, dotDiamond, floorPlane, kolamLoops, sprigLines, riceDot, riceLines, tiledEave, welcomePot } from '../kit/regional-kit.js';

export const look = { names: ['Nila', '&', 'Karthik'], font: 'playfair', ink: '#6b2413', nameBox: { x: 50, y: 32, w: 36 } };

const DOOR = { x0: 97, x1: 293, top: 82, sill: 314 };
const GROUND = 342;
const dusk = '#33203f';
const floor = floorPlane({ horizon: 196, near: 560 });
const shade = { dx: 4, dy: 6, blur: 5, alpha: 0.5, color: '#2a1324' };

/** What is seen through the door: a passage and the bright inner court. */
function inside({ ctx }) {
  const light = ramp(['#c9803f', '#eab368', '#fbdda0', '#fff1cf', '#fffaea']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = Math.hypot((x - W / 2) / 120, (y - 196) / 150);
      const k = Math.round(clamp(1.08 - d * 0.62 + fbm(x * 0.012, y * 0.012, { seed: 3 }) * 0.05) * 255) * 3;
      return [light[k], light[k + 1], light[k + 2]];
    }),
  );
  // Walls of the passage and the frame of a second door beyond it.
  const far = { x0: 117, x1: 273, top: 100, sill: 293 };
  ctx.save();
  const side = (points, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.fill();
  };
  side([[84, 66], [far.x0, far.top], [far.x0, far.sill], [84, 326]], 'rgba(190,110,58,.34)');
  side([[306, 66], [far.x1, far.top], [far.x1, far.sill], [306, 326]], 'rgba(214,136,76,.26)');
  side([[84, 66], [306, 66], [far.x1, far.top], [far.x0, far.top]], 'rgba(150,84,50,.34)');
  side([[84, 326], [306, 326], [far.x1, far.sill], [far.x0, far.sill]], 'rgba(176,84,44,.5)');
  ctx.restore();
  const frame = relief({ x: 110, y: 90, w: 170, h: 220 }).mould(rectPath(far.x0 + 6, far.top + 6, far.x1 - far.x0 - 12, 300), [
    { w: 1.4, h: 1.6, shape: 'bead' },
    { w: 4, h: 1.8, shape: 'ogee' },
    { w: 1.2, h: 2.4, shape: 'bead' },
  ]);
  frame.cut(rectPath(100, far.sill, 200, 60));
  frame.render(wood('#b47a4a')).draw(ctx, 0, 0, { alpha: 0.6 });
  placed(ctx, { x: W / 2, y: far.sill, sx: 0.74 }, (g) => court(g));
  glow(ctx, W / 2, 178, 110, '#fffbea', 0.75);
  godRays(ctx, { x: 96, y: 60, angle: 1.05, spread: 0.5, count: 6, length: 300, alpha: 0.3, color: '#fff6d8', blur: 6 });
}

/** The inner court, pale with light: a planter of holy basil between two slim pillars. */
function court(ctx) {
  const pale = sandstone('#e9b583', { lift: 0.1 });
  const planter = relief({ x: -24, y: -46, w: 48, h: 47, ss: 3 })
    .raise(rectPath(-19, -8, 38, 8), { height: 2, bevel: 1 })
    .raise(rectPath(-14, -27, 28, 20), { height: 2, bevel: 1 })
    .raise(rectPath(-18, -31, 36, 5), { height: 2.6, bevel: 1.4 })
    .raise((g) => floret(g, { y: -17, r: 7, petals: 8 }), { height: 1, bevel: 0.9, inside: true });
  const sprigs = variants(5, (i) => leaf({ kind: 'plain', size: 9, color: '#8fa35c', seed: i, bend: 0.2 * (i - 2) }));
  const r = rng(3);
  for (let i = 0; i < 90; i++) {
    const a = r.range(-1.5, 1.5);
    const d = 15 * Math.sqrt(1 - i / 90) + 1;
    sprigs[i % 5].draw(ctx, Math.sin(a) * d, -31 - Math.cos(a) * d, { rot: a * 0.8, alpha: 0.85 });
  }
  planter.render(pale).draw(ctx, 0, 0);
  glow(ctx, 0, -24, 52, '#ffe6b8', 0.5);
}

/** The ground in front of the house, washed and swept, with its kolam. */
function yard(ctx) {
  const earth = ramp(['#3a1626', '#6b2b2a', '#9c4a34', '#c27149', '#e6a873']);
  paste(
    ctx,
    pixels(W, H - GROUND, (x, py) => {
      const y = py + GROUND;
      const [, , k] = floor(0, floor.depth(y));
      const [u, v] = [(x - W / 2) / k, 300 / k];
      const spill = Math.exp(-(((x - W / 2) / (64 + py * 0.9)) ** 2)) * Math.exp(-py / 150);
      const tone = 0.4 + 0.42 * spill + fbm(u * 0.02, v * 0.05, { seed: 5 }) * 0.1 + fbm(u * 0.16, v * 0.4, { octaves: 3, seed: 2 }) * 0.05 - 0.1 * (py / 218);
      const i = Math.round(clamp(tone) * 255) * 3;
      return [earth[i], earth[i + 1], earth[i + 2]];
    }),
    { y: GROUND },
  );
  const unit = 38;
  const at = (x, y) => floor(x * unit, 1.72 - (y * unit) / 400);
  const dots = dotDiamond(5);
  // Sides shut by rule, the same way in all four quarters, open the plain net into larger petals.
  const shut = (i, j, s) => {
    const [a, b] = [Math.abs(i), Math.abs(j)];
    const out = s === 1 ? i > 0 : s === 3 ? i < 0 : s === 2 ? j > 0 : j < 0;
    const sideways = s % 2 === 1;
    if (a + b === 2 && a && b) return out;
    if (a === 0 && b === 3) return !sideways && out;
    if (b === 0 && a === 3) return sideways && out;
    return false;
  };
  const net = kolamLoops(dots, shut).map((l) => closedCurve(l, 9));
  riceLines(ctx, net.map((l) => l.map(([x, y]) => [x + 0.03, y + 0.05])), at, { width: 5.4, color: 'rgba(50,16,30,.3)' });
  riceLines(ctx, net, at, { width: 4.4, color: '#fff6e8' });
  for (const [i, j] of dots) riceDot(ctx, at, i, j, 3.6, '#fff6e8');
  // Petals of red earth and a lamp-shaped loop at the four points of the diamond.
  for (const [x, y, turn] of [
    [0, -5, 0],
    [5, 0, 1],
    [0, 5, 2],
    [-5, 0, 3],
  ]) {
    const a = (turn * Math.PI) / 2;
    const put = (p, q) => [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)];
    for (const s of [-1, 0, 1]) {
      const tip = [s * 0.62, -1.42 + Math.abs(s) * 0.34];
      riceLines(ctx, [closedCurve([put(s * 0.2, -0.6), put(tip[0] - 0.24, tip[1] * 0.78), put(...tip), put(tip[0] + 0.24, tip[1] * 0.78)], 9)], at, { width: 3.6, color: '#fff6e8' });
      riceDot(ctx, at, ...put(tip[0] * 0.8, tip[1] * 0.8), 2.6, '#e9683c');
    }
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      for (const k of [0.3, 0.7]) {
        const [x, y] = [s * (5.9 - k * 5.4 + 0.1), t * (0.5 + k * 5.4)];
        riceLines(ctx, [sprigLines(x, y, Math.atan2(t, s))].flat(), at, { width: 3.2, color: '#fff6e8' });
      }
}

function house({ ctx }) {
  yard(ctx);
  // Lime-washed walls, blue with the last of the night above, warm by the lamps.
  const lime = ramp(['#4a2440', '#8a4440', '#c9764a', '#e9a564', '#f8cf94']);
  const pool = (dx, dy) => Math.exp(-((dx / 74) ** 2) - (dy / 92) ** 2);
  const wall = pixels(W, GROUND, (x, y) => {
    const lamp = pool(x - 44, y - 150) + pool(x - W + 44, y - 150);
    const worn = fbm(x * 0.02, y * 0.016, { seed: 8 }) * 0.13 + fbm(x * 0.3, y * 0.3, { octaves: 2, seed: 4 }) * 0.03;
    const k = Math.round(clamp(0.46 + 0.28 * lamp + worn - 0.34 * clamp((110 - y) / 90) + 0.06 * (1 - x / W)) * 255) * 3;
    return [lime[k], lime[k + 1], lime[k + 2]];
  });
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, GROUND);
  ctx.rect(DOOR.x0, DOOR.top, DOOR.x1 - DOOR.x0, DOOR.sill - DOOR.top);
  ctx.clip('evenodd');
  paste(ctx, wall);
  ctx.restore();

  // Doors standing open into the passage.
  const teak = wood('#7c4020', { shine: 0.2 });
  const metal = brass();
  mirrored(ctx, (g) => {
    const leafPath = `M${DOOR.x0 - 1} ${DOOR.top - 2}L${DOOR.x0 + 17} ${DOOR.top + 15}V${DOOR.sill - 14}L${DOOR.x0 - 1} ${DOOR.sill + 2}Z`;
    const door = relief({ x: DOOR.x0 - 2, y: DOOR.top - 4, w: 26, h: 240, ss: 3 }).raise(leafPath, { height: 1.4, bevel: 0.7 });
    for (let i = 0; i < 5; i++) {
      const y = DOOR.top + 22 + i * 41;
      door.engrave(`M${DOOR.x0 + 3.6} ${y}L${DOOR.x0 + 13.6} ${y + 3 - i * 0.6}V${y + 31 - i * 1.4}L${DOOR.x0 + 4} ${y + 34}Z`, { depth: 0.8, bevel: 0.6 });
      door.raise((q) => disc(q, DOOR.x0 + 8.8, y + 17, 2.2), { height: 1.4, bevel: 2, material: 1 });
    }
    door.render([teak, metal], { reach: 5 }).draw(g, 0, 0, { shadow: { dx: 3, dy: 2, blur: 5, alpha: 0.35, color: '#5a2410' } });
  });

  // The carved frame and its crest.
  const opening = rectPath(DOOR.x0, DOOR.top, DOOR.x1 - DOOR.x0, 300);
  const frame = relief({ x: 60, y: 46, w: 270, h: DOOR.sill - 46 });
  frame.mould(
    opening,
    [
      { w: 1.6, h: 2, shape: 'bead', material: 1 },
      { w: 3, h: 2.2, shape: 'ogee' },
      { w: 11, h: 2.4, shape: 'flat' },
      { w: 1.4, h: 3.4, shape: 'bead', material: 1 },
      { w: 4, h: 3.6, shape: 'ogee' },
      { w: 1.6, h: 2, shape: 'slope' },
    ],
    { material: 0 },
  );
  const post = { x: DOOR.x0 - 16, y: DOOR.top - 12, w: 11.6, h: 244 };
  for (const x of [post.x, W - post.x - post.w])
    frame.raise((g) => vines(g, rectPath(x, post.y, post.w, post.h), { box: { ...post, x }, start: [x + 6, post.y + post.h], radius: [3, 5.6], stem: 1.1, seed: 6, flowers: 1, petals: 6, groove: 0.3 }), {
      height: 1.3,
      bevel: 1,
      inside: true,
    });
  for (let i = -5; i <= 5; i++) if (i) frame.raise((g) => floret(g, { x: W / 2 + i * 15.6, y: DOOR.top - 10.2, r: 4.6, petals: 8 }), { height: 1.3, bevel: 1, inside: true });
  frame.raise((g) => floret(g, { x: W / 2, y: DOOR.top - 10.2, r: 5.4, petals: 8 }), { height: 1.8, bevel: 1.4, inside: true, material: 1 });
  frame
    .render([teak, metal], { reach: 8 })
    .draw(ctx, 0, 0, { shadow: shade });

  // Niches with a small lamp, and the raised seats with their painted stripes.
  mirrored(ctx, (g) => {
    const niche = `M28 176V142Q28 122 44 114Q60 122 60 142V176Z`;
    const hollow = g.createRadialGradient(44, 160, 2, 44, 152, 40);
    hollow.addColorStop(0, '#ffd88a');
    hollow.addColorStop(0.5, '#d2763a');
    hollow.addColorStop(1, '#5a2230');
    g.fillStyle = hollow;
    g.fill(new Path2D(niche));
    relief({ x: 16, y: 100, w: 56, h: 84, ss: 3 })
      .mould(niche, [
        { w: 1.2, h: 1.2, shape: 'bead' },
        { w: 4, h: 2, shape: 'ogee' },
        { w: 1.2, h: 2.6, shape: 'bead' },
      ])
      .raise(rectPath(22, 176, 44, 5), { height: 3, bevel: 1.6 })
      .render(sandstone('#f0c08a'))
      .draw(g, 0, 0, { shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.4, color: '#4a1c24' } });
  });
  const seat = relief({ x: 0, y: 252, w: W, h: 94 });
  for (const x of [-6, W - 72]) {
    seat.raise(rectPath(x, 258, 78, 86), { height: 4, bevel: 1.6 }).raise(rectPath(x - 2, 254, 82, 7), { height: 3, bevel: 2.4, flatten: 3 });
    for (let i = 0; i < 9; i++) seat.inlay(rectPath(x, 266 + i * 8.6, 78, 4.3), i % 2 ? 2 : 1);
  }
  // Steps up to the threshold, with a white line drawn along each.
  seat
    .raise(rectPath(74, DOOR.sill - 2, W - 148, 14), { height: 3, bevel: 1.4 })
    .raise(rectPath(60, DOOR.sill + 11, W - 120, 18), { height: 5, bevel: 1.6, flatten: 3 })
    .render([sandstone('#d98e5c'), sandstone('#a63a24'), sandstone('#f3dcc0')], { reach: 9 })
    .draw(ctx, 0, 0, { shadow: shade });
  ctx.fillStyle = 'rgba(255,246,232,.9)';
  border(ctx, { x: 88, y: DOOR.sill + 2.4, w: W - 176, h: 6, kind: 'petals' });
  border(ctx, { x: 70, y: DOOR.sill + 15, w: W - 140, h: 8, kind: 'diamonds' });

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (const x of [44, W - 44]) glow(ctx, x, 156, 96, '#ffb35c', 0.42);
  const night = ctx.createLinearGradient(0, 0, 0, 170);
  night.addColorStop(0, 'rgba(44,26,66,.42)');
  night.addColorStop(1, 'rgba(38,26,66,0)');
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, 170);
  vignette(ctx, { color: '#1f1030', alpha: 0.6, clear: 0.5, y: 250 });
  ctx.restore();
  tiledEave({ y: 42, h: 50, color: '#cf6f3e' }).draw(ctx, 0, 0, { shadow: { dx: 5, dy: 15, blur: 11, alpha: 0.72, color: dusk } });
  const sky = ctx.createLinearGradient(0, 0, W, 40);
  sky.addColorStop(0, 'rgba(255,190,130,.16)');
  sky.addColorStop(1, 'rgba(50,26,72,.42)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 43);
  ctx.restore();
}

const shadow = { dx: 3, dy: 5, blur: 4, alpha: 0.5, color: '#2a1020' };

/** Flowers and mango leaves over the door. */
function flowers({ ctx }) {
  const blooms = {
    ...garlandFlowers({ size: 5.6, seed: 4 }),
    w: variants(6, (i) => mogra({ size: 4.8, base: '#ecead0', color: '#ffffff', seed: i + 1, tilt: 0.2 * (i % 3), roll: i })),
  };
  mirrored(ctx, (g) => garland(g, plumb(DOOR.x0 - 9, 76, 150, 1), blooms, { pattern: 'wwwwwwwo', step: 4.8, rows: 2, shadow }));
  toran(ctx, [DOOR.x0 - 16, 64], [DOOR.x1 + 16, 64], {
    sag: 9,
    flowers: blooms,
    step: 10.4,
    scale: 0.98,
    pattern: 'oooyyy',
    leaves: variants(5, (i) =>
      leaf({ size: 30, kind: 'mango', color: ['#4f8036', '#5f8f3e', '#43722f'][i % 3], seed: i, bend: 0.14 * (i - 2), turn: 0.25 * (i - 2) }),
    ),
  });
  const chime = bell({ h: 15, chain: 5 });
  for (const x of [W / 2 - 74, W / 2 + 74]) chime.draw(ctx, x, 70, { shadow });
}

// Lamps in the niches and on the lower step: [x, y, height of the flame].
const LAMPS = [
  [44, 175, 13],
  [W - 44, 175, 13],
  [84, 332, 13],
  [W - 84, 332, 13],
];
function welcome({ ctx }) {
  const post = pillar({ style: 'temple', h: 312, r: 9.5, material: wood('#6b3820', { shine: 0.3, gloss: 30 }) });
  for (const x of [7, W - 7]) {
    contactShadow(ctx, x + 6, 352, 52, 10, { color: '#24101c' });
    post.draw(ctx, x, 352, { shadow: { ...shadow, dx: 8, blur: 7 } });
  }
  for (const x of [46, W - 46]) {
    contactShadow(ctx, x + 4, 256, 54, 8, { color: '#3a1420' });
    welcomePot(ctx, x, 257, { h: 42, shadow });
  }
  const cup = diya({ size: 17, material: brass() });
  for (const [x, y] of LAMPS) cup.draw(ctx, x, y, { shadow });
  light(ctx, 0);
}
const light = (ctx, halo) => LAMPS.forEach(([x, y, h]) => flame(ctx, x, y - 2, h, { halo }));
// The same flames once more with their glow, so that the page can let them flicker without ever going out.
const flames = ({ ctx }) => light(ctx, 0.9);

export const layers = [
  { name: 'back', draw: inside },
  { name: 'house', draw: house, shadowOn: 'back' },
  { name: 'flowers', draw: flowers, shadowOn: ['house', 'back'] },
  { name: 'front', draw: welcome, shadowOn: 'house' },
  { name: 'flames', draw: flames, lightOn: ['front', 'house'] },
];
