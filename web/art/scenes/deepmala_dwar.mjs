// Dusk at a temple gate: a tall stone lamp tower, every tier burning, before a great maroon door in a wall carved with eight-petal rosettes.

import {
  H,
  W,
  along,
  archPath,
  border,
  brass,
  cloud,
  diya,
  fbm,
  flame,
  garland,
  garlandFlowers,
  catenary,
  glow,
  gold,
  lathe,
  mandala,
  model,
  moulding,
  nightfall,
  palmette,
  paste,
  rectPath,
  relief,
  sandstone,
  sky,
  solid,
  sparks,
  stars,
  tube,
  vignette,
  vines,
} from '../kit/index.js';
import { lampTower, rosette } from '../kit/sacred-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'yeseva', ink: '#ffeccb', nameBox: { x: 62, y: 46, w: 45 } };

const DOOR = { x: 242, top: 104, w: 218, rise: 96 };
const LEFT = DOOR.x - DOOR.w / 2;
const RIGHT = DOOR.x + DOOR.w / 2;
const SPRING = DOOR.top + DOOR.rise;
const opening = (grow = 0) =>
  archPath({ kind: 'multifoil', foils: 7, x: DOOR.x, top: DOOR.top - grow * 1.15, bottom: 640, w: DOOR.w + grow * 2, rise: DOOR.rise + grow * 0.3 });
const TOWER = { x: 66, y: 548 };
const TOWER_LIGHT = [90, 190, 300, 420].map((y) => ({ x: TOWER.x, y, r: 210, color: '#ffd9a0', power: 0.6 }));

function dusk({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#2a1244', '#6a2658', '#c24d54', '#f58f4e', '#ffc67c'],
      clouds: 0.4,
      cloudLight: '#f0a48a',
      cloudShade: '#4a2256',
      horizon: 96,
    }),
  );
  stars(ctx, { count: 26, box: [0, 0, W, 34], seed: 6 });
  cloud(ctx, { x: 250, y: 34, w: 200, h: 24, color: '#f7b08a', shade: '#6a2c5a', alpha: 0.5, seed: 9 });

  // The two leaves of the door, hung inside the arch.
  const lacquer = solid('#7a1420', { shine: 0.16, gloss: 30, shade: '#3a0612', light: '#b04038' });
  const metal = brass({ lift: -0.02 });
  const door = relief({ x: LEFT - 12, y: DOOR.top - 30, w: DOOR.w + 24, h: H - DOOR.top + 30 }).raise(
    rectPath(LEFT - 12, DOOR.top - 30, DOOR.w + 24, 500),
    { height: 2 },
  );
  door.age((x, y) => 0.1 * fbm(x * 0.3, y * 0.012, { seed: 3 }) + 0.12 * fbm(x * 0.02, y * 0.02, { seed: 8 }));
  const bar = (x, y, w, h, height = 1.5) => door.raise(rectPath(x, y, w, h), { height, bevel: 1.2, material: 1, inside: true });
  door.engrave(rectPath(DOOR.x - 0.6, DOOR.top, 1.2, 480), { depth: 1.6, bevel: 0.5 });
  for (const y of [352, 384]) bar(LEFT, y, DOOR.w, 2.4);
  for (const x of [LEFT + 20, RIGHT - 22]) bar(x, SPRING - 18, 2.2, 400);
  for (const [from, to] of [
    [LEFT + 2, 1],
    [RIGHT - 20, 1],
  ])
    for (let y = SPRING + 2; y < H; y += 21)
      door.raise((g) => rosette(g, from + 9 * to, y, 7.6), { height: 2, bevel: 1.6, material: 1, inside: true });
  for (let i = 0; i < 8; i++) door.raise((g) => rosette(g, LEFT + 33 + i * 21.7, 369.5, 9), { height: 2.2, bevel: 1.8, material: 1, inside: true });
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 8; i++)
      door.raise((g) => rosette(g, LEFT + 33 + i * 21.7, 402 + j * 23, 9), { height: 2.2, bevel: 1.8, material: 1, inside: true });
  // A half lotus fills the head of the door.
  door.raise(
    (g) => {
      g.beginPath();
      g.rect(LEFT - 10, DOOR.top - 10, DOOR.w + 20, 70);
      g.clip();
      mandala(g, {
        x: DOOR.x,
        y: DOOR.top + 54,
        r: 46,
        rings: [
          { kind: 'dot', n: 1, r0: -0.1, r1: 0.1 },
          { kind: 'petal', n: 16, r0: 0.16, r1: 0.5 },
          { kind: 'ring', n: 1, r0: 0.54, r1: 0.57, line: 1 },
          { kind: 'lotus', n: 20, r0: 0.62, r1: 0.96 },
        ],
      });
    },
    { height: 1.9, bevel: 1.5, material: 1, inside: true },
  );
  bar(LEFT, DOOR.top + 54, DOOR.w, 2.4);
  door.render([lacquer, metal]).draw(ctx);

  const ring = model();
  ring.add(
    tube(
      Array.from({ length: 25 }, (_, i) => [9 * Math.sin((i / 24) * 6.283), 11 - 11 * Math.cos((i / 24) * 6.283), 3]),
      1.3,
    ),
    { grid: [12, 90], material: brass() },
  );
  ring.add(
    lathe([
      [0, -3],
      [5, -2],
      [5.4, 0],
      [3, 2],
      [0, 3],
    ]),
    { grid: [30, 20], material: brass() },
  );
  const knocker = ring.render();
  for (const x of [-14, 14]) knocker.draw(ctx, DOOR.x + x, 326, { shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.55, color: '#23030a' } });
  nightfall(ctx, { color: '#6a3358', alpha: 0.3, lamps: [{ x: LEFT - 10, y: 260, r: 250, color: '#ffc88c', power: 0.75 }] });
}

function wall({ ctx }) {
  const stone = sandstone('#ecd3ac', { lift: 0.04 });
  const gild = gold.leaf();
  const red = solid('#8a1c22', { shine: 0.1 });
  const top = 56;
  const face = relief({ x: 0, y: 0, w: W, h: H });
  face.raise(`${rectPath(-6, top, W + 12, 540)}${opening()}`, { height: 3, bevel: 1 });
  // Battlements shaped like lotus petals.
  face.raise(
    (g) => {
      for (let x = -8; x < W + 20; x += 24) {
        g.beginPath();
        g.moveTo(x - 10.6, top + 4);
        g.bezierCurveTo(x - 12, top - 12, x - 4, top - 16, x, top - 25);
        g.bezierCurveTo(x + 4, top - 16, x + 12, top - 12, x + 10.6, top + 4);
        g.fill();
      }
    },
    { height: 2.6, bevel: 2.4 },
  );
  face.age((x, y) => 0.14 * fbm(x * 0.03, y * 0.03, { seed: 5 }) + 0.08 * fbm(x * 0.2, y * 0.2, { seed: 7 }));
  // Cornice, then the field of carving between it and the arch.
  face
    .raise(rectPath(-6, top + 1, W + 12, 4), { height: 2.2, bevel: 2, inside: true })
    .raise((g) => border(g, { x: -4, y: top + 6.5, w: W + 8, h: 9, kind: 'petals' }), { height: 1.9, bevel: 2, inside: true })
    .raise(rectPath(-6, top + 17, W + 12, 1.8), { height: 1.2, bevel: 0.9, material: 1, inside: true });
  const field = (x, w) => rectPath(x, top + 23, w, H);
  for (const [x, w] of [
    [-20, LEFT + 2],
    [RIGHT + 18, 60],
  ])
    face.engrave(field(x, w), { depth: 1.2, bevel: 0.8 });
  const spandrel = `M${LEFT - 18} ${top + 23}H${RIGHT + 18}V${SPRING - 20}L${DOOR.x} ${DOOR.top - 44}L${LEFT - 18} ${SPRING - 20}Z`;
  const corner = `M${LEFT - 16} ${top + 25}H${DOOR.x - 22}C${DOOR.x - 60} ${DOOR.top - 10} ${LEFT - 2} ${DOOR.top + 14} ${LEFT - 16} ${SPRING - 26}Z`;
  face.engrave(spandrel, { depth: 1.1, bevel: 0.7, material: 2 });
  const both = (draw) => (g) => {
    draw(g);
    g.translate(2 * DOOR.x, 0);
    g.scale(-1, 1);
    draw(g);
  };
  face.raise(
    both((g) =>
      vines(g, corner, {
        box: { x: LEFT - 16, y: top + 25, w: 110, h: 110 },
        start: [LEFT - 12, top + 29],
        radius: [3.5, 16],
        seed: 6,
        petals: 8,
        groove: 0.4,
        flowers: 0.9,
      }),
    ),
    { height: 1.8, bevel: 1.4, inside: true, material: 1 },
  );
  face.mould(
    opening(),
    [
      { w: 1.6, h: 2.4, shape: 'bead', material: 1 },
      ...moulding('stone', 9, 4.4),
      { w: 15, h: 3, shape: 'flat' },
      { w: 1.7, h: 4.4, shape: 'bead', material: 1 },
      { w: 2.2, h: 4, shape: 'bead' },
      { w: 1.2, h: 3, shape: 'slope' },
    ],
    { material: 0 },
  );
  along(opening(18), 16.6, (x, y) => {
    if (y < 600) face.raise((g) => rosette(g, x, y, 6.5), { height: 2, bevel: 1.5, inside: true });
  });
  // Rosettes in rows on the wall itself.
  for (let j = 0; j < 18; j++)
    for (const x of [-4, 24, 52, 80, 383].map((v) => v + (j % 2 ? 14 : 0)))
      if (x < LEFT - 27 || x > RIGHT + 27) face.raise((g) => rosette(g, x, top + 42 + j * 27, 10.5), { height: 2.6, bevel: 2, inside: true });
  face.raise((g) => palmette(g, { x: DOOR.x, y: DOOR.top - 20, size: 17, groove: 0.4 }), { height: 2.2, bevel: 1.6, material: 1, inside: true });
  face.render([stone, gild, red], { reach: 11 }).draw(ctx, 0, 0, { shadow: { dx: 5, dy: 8, blur: 8, alpha: 0.6, color: '#1e0410' } });
  nightfall(ctx, { color: '#a5685c', alpha: 0.6, lamps: [...TOWER_LIGHT, { x: 300, y: 470, r: 160, color: '#ffb870', power: 0.5 }] });

  const strings = garlandFlowers({ size: 5.6 });
  const shade = { dx: 2, dy: 4, blur: 3, alpha: 0.5, color: '#2a0610' };
  garland(ctx, catenary([DOOR.x - 101, SPRING - 42], [DOOR.x + 101, SPRING - 42], 30), strings, { pattern: 'oy', shadow: shade });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  vignette(ctx, { color: '#22071c', alpha: 0.55, clear: 0.46, x: 150 });
  ctx.restore();
}

const STEP_LAMPS = [158, 214, 270, 326, 372].map((x, i) => [x, 491 + (i % 2)]);
const { sprite: stonework, wicks } = lampTower({ h: 496, r: 31, tiers: 11, arms: 10 });

const CROWN = TOWER.y - 494;

/** Every flame of the picture. */
function fire(ctx, halo, size = 1) {
  for (const [x, y, s] of wicks) flame(ctx, TOWER.x + x, TOWER.y + y, (15 * s + 2) * size, { halo, lean: 0.05 });
  flame(ctx, TOWER.x, CROWN, 26 * size, { halo: halo * 1.6, lean: 0.05 });
  for (const [x, y] of STEP_LAMPS) flame(ctx, x, y - 1, 17 * size, { halo });
}

function tower({ ctx }) {
  const steps = relief({ x: 0, y: 484, w: W, h: 80 });
  for (let i = 0; i < 3; i++) steps.raise(rectPath(-6, 490 + i * 24, W + 12, 90), { height: 3, bevel: 2 });
  steps.raise((g) => border(g, { x: -4, y: 498, w: W + 8, h: 8, kind: 'petals' }), { height: 1.3, bevel: 1.5, inside: true });
  steps.render(sandstone('#c79a78')).draw(ctx, 0, 0, { shadow: { dx: 0, dy: -4, blur: 6, alpha: 0.5, color: '#1e0410' } });
  stonework.draw(ctx, TOWER.x, TOWER.y, { shadow: { dx: 12, dy: 6, blur: 9, alpha: 0.6, color: '#1e0410' } });
  nightfall(ctx, {
    color: '#70385a',
    alpha: 0.66,
    lamps: [
      ...wicks.filter((_, i) => i % 2).map(([x, y, s]) => ({ x: TOWER.x + x, y: TOWER.y + y + 6, r: 44 * s, color: '#ffc070', power: 0.5 })),
      ...STEP_LAMPS.map(([x, y]) => ({ x, y, r: 52, color: '#ffc070', power: 0.85 })),
    ],
  });
  for (const y of [90, 200, 310, 430]) glow(ctx, TOWER.x, y, 120, '#ff8f32', 0.15);
  const cup = diya({ size: 23, material: brass() });
  for (const [x, y] of STEP_LAMPS) cup.draw(ctx, x, y, { shadow: { dx: 1.5, dy: 2, blur: 3, alpha: 0.5 } });
  for (const [x, y] of STEP_LAMPS) glow(ctx, x, y, 34, '#ff9d3c', 0.5, { flat: 0.45 });
  fire(ctx, 0.62);
}

/** The brighter moment of every flame, on a layer of its own that breathes over the steady ones. */
function flicker({ ctx }) {
  fire(ctx, 0.3, 1.12);
  sparks(ctx, { count: 26, box: [0, 20, 170, 400], color: '#ffc66a', size: [0.35, 0.9] });
}

export const layers = [
  { name: 'back', draw: dusk },
  { name: 'wall', draw: wall, shadowOn: 'back' },
  { name: 'front', draw: tower, shadowOn: ['wall', 'back'], lightOn: ['wall', 'back'] },
  { name: 'flames', draw: flicker, lightOn: ['front', 'wall', 'back'] },
];
