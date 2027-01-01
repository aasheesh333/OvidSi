// A carved stone mandapam on a golden morning: temple pillars, banana plants, strings of jasmine, brass lamps and a kolam on the floor.

import {
  H,
  W,
  border,
  contactShadow,
  flame,
  garland,
  garlandFlowers,
  glow,
  godRays,
  haze,
  hills,
  lightPath,
  lotus,
  lotusBud,
  mirrored,
  mogra,
  paste,
  plumb,
  rectPath,
  relief,
  sandstone,
  sky,
  standingLamp,
  stone,
  treeline,
  variants,
  vignette,
  vines,
  water,
} from '../kit/index.js';
import {
  bananaBunch,
  bananaLeaf,
  bananaStem,
  bracket,
  closedCurve,
  dotDiamond,
  floorPlane,
  gopuram,
  kolamLoops,
  riceDot,
  riceLines,
  templePillar,
} from '../kit/regional-kit.js';

export const look = { names: ['Nila', '&', 'Karthik'], font: 'cinzel', ink: '#6a2a12', upper: true, scale: 0.86, nameBox: { x: 50, y: 37, w: 42 } };

const SHORE = 384;
const honey = '#cf9c66';
const deep = '#5a2a1c';
const soft = { dx: 4, dy: 5, blur: 5, alpha: 0.42, color: deep };
const floor = floorPlane({ horizon: 262, near: 560 });
const line = (y) => floor.depth(y);

function morning({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#f0b25e', '#f8cf86', '#fee6b4', '#fff3d6', '#fbd596'],
      clouds: 0.2,
      cloudLight: '#fffdf2',
      cloudShade: '#f0c491',
      horizon: SHORE,
      sun: { x: 140, y: 250, r: 210, color: '#ffe0a0', power: 0.6 },
    }),
  );
  hills(ctx, { y: SHORE, height: 34, color: '#d9b183', air: '#fbe3b6', mist: 0.8, seed: 5, depth: 10 });
  const far = sandstone('#e3b988', { lift: 0.06 });
  gopuram({ w: 42, h: 62, tiers: 5, material: far }).draw(ctx, 126, SHORE, { alpha: 0.7 }).draw(ctx, 268, SHORE, { alpha: 0.7 });
  haze(ctx, { y: 312, h: 76, color: '#ffeccb', alpha: 0.6, peak: 0.8 });
  gopuram({ w: 74, h: 106, tiers: 7, material: sandstone('#dfae78', { lift: 0.04 }) }).draw(ctx, W / 2, SHORE);
  treeline(ctx, { y: SHORE + 1, height: 15, color: '#8d9a5c', light: '#e6dc98', x0: 60, x1: 160, seed: 3 });
  treeline(ctx, { y: SHORE + 1, height: 15, color: '#8d9a5c', light: '#e6dc98', x0: 230, x1: 330, seed: 8 });
  haze(ctx, { y: 330, h: 58, color: '#fff0d0', alpha: 0.5, peak: 0.9 });
  water(ctx, { y: SHORE, h: 40, color: '#e7c08c', deep: '#b8834f', alpha: 0.28, ripple: 0.7, glints: 60, shine: '#fff8e0' });
  lightPath(ctx, { x: 160, y: SHORE + 1, h: 30, w: 30, color: '#fff6d8', alpha: 0.6 });
  glow(ctx, W / 2, 210, 140, '#fff8e6', 0.5);
}

/** A beam across the hall with its carved underside row; y is its lower edge. */
function beam(ctx, { y, h, x0, x1, material, scale = 1 }) {
  const w = x1 - x0;
  const r = relief({ x: x0, y: y - h, w, h: h + 8 * scale })
    .raise(rectPath(x0, y - h, w, h), { height: 3 * scale, bevel: 1 })
    .raise((g) => border(g, { x: x0, y: y - 9 * scale, w, h: 9 * scale, kind: 'petals' }), { height: 1.6 * scale, bevel: 1.8 * scale, inside: true })
    .raise(rectPath(x0, y - 12 * scale, w, 2 * scale), { height: 1.4 * scale, bevel: scale, inside: true });
  r.render(material, { reach: 7 }).draw(ctx, 0, 0, { shadow: soft });
}

function hall({ ctx }) {
  // The floor runs from the back step to the near edge.
  const back = 398;
  paste(ctx, stone({ h: H - back, color: '#c58f62', rows: 0 }), { y: back });
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, back, W, H - back);
  ctx.clip();
  ctx.strokeStyle = 'rgba(96,44,26,.34)';
  ctx.lineWidth = 0.8;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(...floor(i * 52, line(back)).slice(0, 2));
    ctx.lineTo(...floor(i * 52, 1).slice(0, 2));
    ctx.stroke();
  }
  for (let z = 1; z < line(back); z *= 1.14) {
    ctx.beginPath();
    ctx.moveTo(0, floor(0, z)[1]);
    ctx.lineTo(W, floor(0, z)[1]);
    ctx.stroke();
  }
  const shine = ctx.createLinearGradient(0, back, 0, H);
  shine.addColorStop(0, 'rgba(255,236,190,.85)');
  shine.addColorStop(0.3, 'rgba(255,214,150,.2)');
  shine.addColorStop(1, 'rgba(92,38,24,.5)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, back, W, H - back);
  ctx.restore();
  relief({ x: 0, y: back - 7, w: W, h: 9 }).raise(rectPath(-4, back - 6, W + 8, 7), { height: 2, bevel: 1.4 }).render(sandstone('#dba874')).draw(ctx, 0, 0);

  // Kolam with red-earth bands, laid in perspective.
  const mid = line(446);
  const unit = 25;
  const at = (x, y) => floor(x * unit, mid * (1 - (y * unit) / 520));
  const dots = dotDiamond(4);
  const shut = (i, j, s) => (Math.abs(i) === Math.abs(j) && Math.abs(i) === 1 && (i > 0 ? s === 1 : s === 3)) || (i === 0 && Math.abs(j) === 2 && (j > 0 ? s === 2 : s === 0));
  riceLines(ctx, kolamLoops(dots, shut).map((l) => closedCurve(l)), at, { width: 2.6 });
  for (const [i, j] of dots) riceDot(ctx, at, i, j, 2.2);

  const stones = [
    sandstone('#d9a56a', { lift: 0.06, wrap: 0.2 }),
    sandstone(honey, { lift: 0.02, wrap: 0.1, shine: 0.05 }),
    sandstone('#c98f55', { wrap: 0.04, shine: 0.08, gloss: 12 }),
  ];
  const rows = [
    { k: 0.66, y: 404, x: 110, top: 128 },
    { k: 0.8, y: 424, x: 134, top: 100 },
    { k: 1, y: 470, x: 163, top: 56 },
  ];
  for (const x of [-4, W - 20]) relief({ x, y: 50, w: 24, h: 440 }).raise(rectPath(x, 50, 24, 440), { height: 2, bevel: 2 }).render(sandstone('#9c6238')).draw(ctx, 0, 0);
  rows.forEach(({ k, y, x, top }, i) => {
    const material = stones[i];
    const r = 17 * k;
    const column = templePillar({ h: y - top, r, material });
    const arm = bracket({ w: 84 * k, h: 24 * k, material });
    beam(ctx, { y: top, h: i === 2 ? 60 : 34 * k, x0: i === 2 ? -4 : W / 2 - x - 40, x1: i === 2 ? W + 4 : W / 2 + x + 40, material, scale: k });
    for (const s of [-1, 1]) {
      contactShadow(ctx, W / 2 + s * x + 8, y, r * 4.4, r * 0.9, { alpha: 0.5, color: deep });
      column.draw(ctx, W / 2 + s * x, y, { shadow: { ...soft, dx: 6 * k, blur: 6 * k } });
      arm.draw(ctx, W / 2 + s * x, top - 1, { shadow: soft });
    }
    if (i < 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(255,228,176,${0.34 - i * 0.16})`;
      ctx.fillRect(0, 0, W, 404);
      ctx.restore();
    }
  });
  // The frieze of the front beam: a lotus vine between rope bands.
  const frieze = rectPath(-4, 14, W + 8, 22);
  relief({ x: 0, y: 0, w: W, h: 50 })
    .raise(rectPath(-4, 8, W + 8, 2.4), { height: 1.4, bevel: 1.2 })
    .raise((g) => mirrored(g, (q) => vines(q, rectPath(-4, 13, 199, 24), { box: { x: -4, y: 13, w: 200, h: 24 }, start: [195, 25], radius: [4, 11], stem: 1.5, seed: 4, flowers: 1, petals: 8, groove: 0.4 })), {
      height: 1.8,
      bevel: 1.4,
    })
    .render(stones[1])
    .draw(ctx, 0, 0, { shadow: { dx: 1, dy: 1.4, blur: 1, alpha: 0.5, color: deep } });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  godRays(ctx, { x: -40, y: 20, angle: 0.8, spread: 0.5, count: 7, alpha: 0.4, color: '#ffe7ae', blur: 7 });
  const fall = ctx.createLinearGradient(0, 0, W, 300);
  fall.addColorStop(0, 'rgba(255,220,150,.2)');
  fall.addColorStop(0.5, 'rgba(255,220,150,0)');
  fall.addColorStop(1, 'rgba(90,34,40,.26)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, W, H);
  vignette(ctx, { color: '#4c1f1c', alpha: 0.34, clear: 0.55 });
  ctx.restore();
}

const shadow = { dx: 3, dy: 5, blur: 4, alpha: 0.4, color: '#3a1a10' };
/** Jasmine strings with a lotus at the end of each. */
function strings({ ctx }) {
  const bloom = { ...garlandFlowers({ size: 5.4, seed: 2, red: '#d23a5c' }), w: variants(6, (i) => mogra({ size: 5, base: '#ecead0', color: '#ffffff', seed: i + 1, tilt: 0.2 * (i % 3), roll: i })) };
  const pink = { base: '#fff0ee', tip: '#e0527f' };
  const bud = lotusBud({ size: 15, ...pink });
  const open = lotus({ size: 13, view: 0.62, ...pink });
  for (const [x, length, big] of [
    [72, 92, 1],
    [96, 62, 0],
    [121, 42, 0],
    [146, 28, 0],
    [170, 20, 0],
    [195, 30, 1],
    [220, 20, 0],
    [244, 28, 0],
    [269, 42, 0],
    [294, 62, 0],
    [318, 92, 1],
  ]) {
    garland(ctx, plumb(x, 52, length, 0.6), bloom, { pattern: 'wwwwwwr', step: 4.8, rows: 2, scale: 1.02, shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.3, color: '#3a1a10' } });
    (big ? open : bud).draw(ctx, x, 52 + length + (big ? 7 : 5), { rot: big ? 0 : Math.PI, shadow });
  }
}

const LAMPS = [100, W - 100];
const lamp = standingLamp({ h: 138, tiers: 2 });
/** Banana plants tied to the front pillars, and two tall brass lamps. */
function plants({ ctx }) {
  const greens = ['#7a9f45', '#5f8f3c', '#4f8038', '#86a94c'];
  // Loose pieces are turned back inside mirrored(), so the second plant leans by its own numbers.
  const plant = (g, side) => {
    const stem = bananaStem({ h: 432, r: 9.6 });
    const fan = [
      [6, 172, 172, 2, 1.3, 0.1],
      [6, 168, 150, 5, -1.5, 0.35],
      [8, 166, 166, 7, 0.72, 0.3],
      [4, 168, 158, 9, -0.62, 0.2],
      [7, 164, 114, 4, 1.95, 0.45],
      [5, 166, 172, 11, 0.12, 0.4],
    ];
    stem.draw(g, 6, 578, { shadow });
    
    fan.forEach(([x, y, size, seed, bend, turn], i) =>
      bananaLeaf({ size: size * (side > 0 ? 1 : 0.94), seed: seed + (side > 0 ? 0 : 20), bend: bend * (side > 0 ? 1 : -0.88), turn, color: greens[i % 4] }).draw(g, x, y, { shadow }),
    );
    bananaBunch({ h: side > 0 ? 96 : 84, out: 26 * side }).draw(g, 10, 158, { shadow });
  };
  mirrored(ctx, plant);
  for (const x of LAMPS) {
    contactShadow(ctx, x + 6, 447, 52, 9, { color: deep });
    lamp.sprite.draw(ctx, x, 448, { shadow });
  }
  light(ctx, 0);
}
const light = (ctx, halo) => {
  for (const x of LAMPS) for (const [wx, wy] of lamp.wicks) flame(ctx, x + wx, 448 + wy, 10.5, { halo });
};
// The same flames once more with their glow, so that the page can let them flicker without ever going out.
const flames = ({ ctx }) => light(ctx, 0.62);

export const layers = [
  { name: 'back', draw: morning },
  { name: 'hall', draw: hall, shadowOn: 'back' },
  { name: 'strings', draw: strings, shadowOn: 'hall' },
  { name: 'front', draw: plants, shadowOn: ['strings', 'hall'] },
  { name: 'flames', draw: flames, lightOn: ['front', 'hall'] },
];
