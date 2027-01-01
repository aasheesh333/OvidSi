// A street of painted wooden blocks on a sunny table: round-topped doors, a toy car, glossy balloons tied to the roofs.

import { H, W, balloon, bunting, catenary, fbm, glow, model, paste, sky, solid, vignette } from '../kit/index.js';
import { archOutline, clay, cloudShape, eye, lacquer, latex, puff, rounded, thread, toybox } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'fredoka', ink: '#1f3f73', scale: 1.7, nameBox: { x: 50, y: 39, w: 46 } };

const RED = '#e2483d';
const YELLOW = '#f7bd33';
const BLUE = '#3f8fd0';
const MINT = '#55b795';
const ORANGE = '#f2853a';
const PINK = '#ef86a2';
const CREAM = '#fbeed6';
const WOOD = '#dcae78';

const camera = eye({ y: 352, height: 78, f: 400 });
const paints = Object.fromEntries([RED, YELLOW, BLUE, MINT, ORANGE, PINK, CREAM].map((c) => [c, lacquer(c)]));
const beech = lacquer(WOOD, { shine: 0.2 });
const triangle = (w, h, r = 5) =>
  rounded(
    [
      [-w / 2, 0],
      [0, -h],
      [w / 2, 0],
    ],
    r,
  );
const half = (w, h) => Array.from({ length: 25 }, (_, i) => [(-w / 2) * Math.cos((i / 24) * Math.PI), -h * Math.sin((i / 24) * Math.PI)]);

function daylight({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#5fb7ea', '#93d2f2', '#c9ebf6', '#f7f4df'],
      clouds: 0,
      horizon: 370,
      sun: { x: 60, y: 40, r: 240, color: '#fff1b8', power: 0.55 },
    }),
  );
  const wool = clay('#ffffff', { shade: '#b9cfe2', shine: 0.02, wrap: 0.8 });
  const fluffy = (w, lumps) => {
    const ball = (x, y) => 1.5 * fbm(x * 0.13, y * 0.13, { octaves: 3, seed: 6 });
    return puff({ x: -w / 2 - 6, y: -w / 2, w: w + 12, h: w * 0.8 })
      .add(cloudShape({ w, lumps }), { material: wool, puff: 0.7, bump: ball })
      .render({ reach: 6 });
  };
  const big = fluffy(96, [
    [-0.27, 0.2],
    [0, 0.28],
    [0.27, 0.19],
  ]);
  const small = fluffy(66, [
    [-0.2, 0.24],
    [0.14, 0.3],
  ]);
  const drop = { dx: 5, dy: 9, blur: 7, alpha: 0.22, color: '#2f78ad' };
  for (const [cloud, x, y, scale] of [
    [small, 128, 128, 0.9],
    [big, 262, 122, 0.84],
    [small, 158, 318, 0.56],
    [small, 240, 306, 0.44],
  ])
    cloud.draw(ctx, x, y, { scale, shadow: drop });
  glow(ctx, 30, 20, 220, '#fff3c4', 0.5);
}

/** One house: blocks from the ground up, then its roof. Windows look at the viewer and at the street. */
function house(toys, { x, z, w, d, street, floors, roof }) {
  let y = 0;
  const side = x + (street * w) / 2;
  for (const { h, color, window, door, frame = CREAM, lintel } of floors) {
    toys.box({ x, y, z, w, h, d, r: 4, material: paints[color] ?? beech });
    const front = z - d / 2;
    const opening = (cx, foot, ow, oh, pane, sill) => {
      toys.board({ outline: archOutline(ow + 7, oh + 4), depth: 4, r: 1.4, x: cx, y: foot, z: front - 1, material: paints[frame] });
      toys.board({ outline: archOutline(ow, oh), depth: 4, r: 1, x: cx, y: foot - 1.5, z: front - 2.6, material: paints[pane] });
      if (sill) toys.box({ x: cx, y: foot + 3, z: front - 4, w: ow + 13, h: 4, d: 8, r: 1.5, material: beech });
    };
    const across = (along, foot, ow, oh, pane) => {
      toys.board({
        outline: archOutline(ow + 7, oh + 4),
        depth: 4,
        r: 1.4,
        x: side + street,
        y: foot,
        z: along,
        turn: (-street * Math.PI) / 2,
        material: paints[frame],
      });
      toys.board({
        outline: archOutline(ow, oh),
        depth: 4,
        r: 1,
        x: side + street * 2.6,
        y: foot - 1.5,
        z: along,
        turn: (-street * Math.PI) / 2,
        material: paints[pane],
      });
    };
    if (door) {
      opening(x + street * w * 0.2, y - 1, 26, 46, door);
      toys.turned({
        profile: [
          [0, -2.4],
          [2, -1.6],
          [2.6, 0],
          [2, 1.6],
          [0, 2.4],
        ],
        x: x + street * w * 0.2 + 8,
        y: y - 22,
        z: front - 6,
        grid: [14, 14],
        material: paints[YELLOW],
      });
      across(z, y - 1, 24, 42, window);
    } else {
      for (const k of [-0.25, 0.25]) {
        opening(x + k * w, y - h * 0.24, w * 0.2, h * 0.48, window, true);
        across(z + k * d, y - h * 0.24, d * 0.2, h * 0.48, window);
      }
    }
    y -= h;
    if (lintel) {
      toys.box({ x, y, z, w: w + 10, h: 8, d: d + 10, r: 3, material: paints[lintel] ?? beech });
      y -= 8;
    }
  }
  const top = { x, y, z };
  if (roof.kind === 'gable') {
    toys.board({ ...top, outline: triangle(w + 14, roof.h), depth: d + 12, r: 3, material: paints[roof.color] });
    toys.turned({
      ...top,
      y: y - roof.h * 0.3,
      z: z - d / 2 - 6,
      profile: [
        [0, -8],
        [6, -6],
        [8, 0],
        [6, 6],
        [0, 8],
      ],
      grid: [30, 30],
      material: paints[roof.dot],
    });
    toys.box({ ...top, x: x + w * 0.24, y: y - roof.h * 0.3, w: 15, h: roof.h * 0.75, d: 15, r: 2.4, material: paints[roof.dot] });
  } else if (roof.kind === 'round') {
    toys.board({ ...top, outline: half(w + 8, roof.h), depth: d + 8, r: 3, material: paints[roof.color] });
    toys.board({ ...top, outline: half(w * 0.5, roof.h * 0.55), depth: 4, r: 1.4, z: z - d / 2 - 5, material: paints[roof.dot] });
  } else {
    toys.turned({
      ...top,
      profile: [
        [w * 0.5, 0],
        [w * 0.52, -3],
        [w * 0.4, -roof.h * 0.35],
        [w * 0.18, -roof.h * 0.78],
        [2, -roof.h],
        [0, -roof.h - 1],
      ],
      material: paints[roof.color],
      grid: [60, 50],
    });
    toys.turned({
      ...top,
      y: y - roof.h - 5,
      profile: [
        [0, -7],
        [5, -5],
        [7, 0],
        [5, 5],
        [0, 7],
      ],
      grid: [30, 30],
      material: paints[roof.dot],
    });
  }
}

/** Lollipop and cone trees from the toy box. */
function tree(toys, { x, z, h = 60, color = MINT, cone = false }) {
  toys.turned({
    x,
    z,
    profile: [
      [0, -h * 0.5],
      [3.4, -h * 0.5],
      [3.8, 0],
      [0, 0],
    ],
    grid: [20, 12],
    material: beech,
  });
  const r = h * 0.3;
  const shape = cone
    ? [
        [0, -h * 1.25],
        [3, -h * 1.22],
        [r * 0.9, -h * 0.36],
        [r * 0.84, -h * 0.3],
        [0, -h * 0.3],
      ]
    : Array.from({ length: 17 }, (_, i) => [r * Math.sin((i / 16) * Math.PI), -h * 0.72 - r * Math.cos((i / 16) * Math.PI)]);
  toys.turned({ x, z, profile: shape, material: lacquer(color), grid: [44, 40] });
}

/** A chunky wooden car driving towards us. */
function car(toys, { x, z }) {
  toys.box({ x, y: -9, z, w: 50, h: 20, d: 76, r: 7, material: paints[RED] });
  toys.box({ x, y: -28, z: z + 6, w: 40, h: 20, d: 40, r: 8, material: paints[CREAM] });
  toys.box({ x, y: -32, z: z - 14, w: 30, h: 12, d: 3, r: 1.4, material: lacquer('#8fd0ea', { shine: 0.7 }) });
  const lamp = [
    [0, -4],
    [3.4, -2.8],
    [4.6, 0],
    [3.4, 2.8],
    [0, 4],
  ];
  for (const s of [-1, 1]) {
    toys.turned({ x: x + s * 15, y: -20, z: z - 39, profile: lamp, grid: [20, 20], material: paints[YELLOW] });
    for (const along of [-24, 24]) {
      toys.turned({
        x: x + s * 26,
        y: -11,
        z: z + along,
        tip: Math.PI / 2,
        profile: [
          [0, -5],
          [9, -5],
          [11, -3],
          [11, 3],
          [9, 5],
          [0, 5],
        ],
        grid: [36, 20],
        material: beech,
      });
    }
  }
}

function street({ ctx }) {
  const town = model();
  const toys = toybox(town, camera);
  const grass = solid('#8fca6e', { wrap: 0.7, shine: 0, grain: 0.03, shade: '#3f8a58' });
  const road = solid('#f3dfbd', { wrap: 0.6, shine: 0.05, shade: '#a88763' });
  const edge = solid('#fff8ea', { wrap: 0.6, shine: 0.05 });
  const away = (v) => 130 * (2400 / 130) ** v;
  town.add((u, v) => [(u - 0.5) * 1100, 0, away(v)], {
    grid: [60, 70],
    move: camera,
    material: grass,
    extra: [road, edge],
    paint: (u, v, out) => {
      const x = Math.abs((u - 0.5) * 1100);
      if (x < 66) out.material = 1;
      if (x >= 62 && x < 68) out.material = 2;
      if (x < 3 && away(v) % 62 < 32) out.material = 2;
    },
  });
  const left = { street: 1 };
  const right = { street: -1 };
  const list = [
    {
      ...left,
      x: -190,
      z: 430,
      w: 112,
      d: 96,
      floors: [
        { h: 76, color: YELLOW, door: RED, window: BLUE, lintel: CREAM },
        { h: 72, color: BLUE, window: CREAM, frame: YELLOW },
      ],
      roof: { kind: 'gable', h: 66, color: RED, dot: CREAM },
    },
    {
      ...right,
      x: 192,
      z: 440,
      w: 112,
      d: 96,
      floors: [
        { h: 74, color: PINK, door: BLUE, window: YELLOW, lintel: CREAM },
        { h: 62, color: CREAM, window: MINT, frame: ORANGE, lintel: ORANGE },
      ],
      roof: { kind: 'round', h: 54, color: MINT, dot: YELLOW },
    },
    {
      ...left,
      x: -176,
      z: 580,
      w: 92,
      d: 96,
      floors: [
        { h: 72, color: MINT, door: ORANGE, window: CREAM, lintel: WOOD },
        { h: 62, color: CREAM, window: RED, frame: MINT },
        { h: 50, color: ORANGE, window: CREAM },
      ],
      roof: { kind: 'cone', h: 74, color: BLUE, dot: YELLOW },
    },
    {
      ...right,
      x: 178,
      z: 590,
      w: 92,
      d: 96,
      floors: [
        { h: 70, color: BLUE, door: YELLOW, window: CREAM, lintel: WOOD },
        { h: 62, color: RED, window: CREAM, lintel: CREAM },
        { h: 54, color: YELLOW, window: BLUE },
      ],
      roof: { kind: 'gable', h: 60, color: BLUE, dot: RED },
    },
    {
      ...left,
      x: -168,
      z: 745,
      w: 90,
      d: 96,
      floors: [
        { h: 76, color: PINK, door: BLUE, window: CREAM, lintel: CREAM },
        { h: 66, color: YELLOW, window: BLUE },
      ],
      roof: { kind: 'round', h: 46, color: RED, dot: CREAM },
    },
    {
      ...right,
      x: 170,
      z: 755,
      w: 90,
      d: 96,
      floors: [
        { h: 76, color: ORANGE, door: MINT, window: CREAM, lintel: CREAM },
        { h: 72, color: MINT, window: YELLOW },
      ],
      roof: { kind: 'cone', h: 76, color: PINK, dot: CREAM },
    },
  ];
  for (const one of list) house(toys, one);
  // The gate at the end of the street.
  for (const s of [-1, 1]) toys.box({ x: s * 62, z: 1050, w: 46, h: 104, d: 60, r: 5, material: paints[s < 0 ? BLUE : YELLOW] });
  toys.box({ x: 0, y: -104, z: 1050, w: 190, h: 30, d: 66, r: 5, material: paints[RED] });
  toys.board({ x: 0, y: -134, z: 1050, outline: half(130, 62), depth: 60, r: 4, material: paints[CREAM] });
  toys.board({ x: 0, y: -134, z: 1016, outline: half(64, 32), depth: 6, r: 2, material: paints[YELLOW] });
  for (const t of [
    { x: -98, z: 350, h: 62 },
    { x: 100, z: 352, h: 66, cone: true, color: '#3fa37c' },
    { x: -100, z: 508, h: 64, cone: true, color: '#3fa37c' },
    { x: 102, z: 516, h: 62, color: '#8cc152' },
    { x: -102, z: 664, h: 64, color: '#8cc152' },
    { x: 104, z: 672, h: 64, cone: true, color: MINT },
  ])
    tree(toys, t);
  car(toys, { x: -26, z: 480 });
  // Spare blocks left on the grass.
  for (const [x, y, z, size, color, turn] of [
    [-112, 0, 262, 30, ORANGE, 0.3],
    [-92, 0, 296, 26, BLUE, -0.2],
    [110, 0, 268, 32, YELLOW, -0.3],
    [104, 0, 228, 24, RED, 0.45],
  ])
    toys.box({ x, y, z, w: size, h: size, d: size, r: 3, turn, material: paints[color] });
  toys.board({ x: 74, z: 252, outline: triangle(30, 22, 4), depth: 22, r: 2.4, turn: 0.25, material: paints[MINT] });
  toys.turned({
    x: -72,
    z: 224,
    profile: Array.from({ length: 17 }, (_, i) => [13 * Math.sin((i / 16) * Math.PI), -13 - 13 * Math.cos((i / 16) * Math.PI)]),
    material: paints[PINK],
  });
  town.render({ ss: 2, reach: 26, clip: { x: -10, y: -10, w: W + 20, h: H + 20 }, inPlace: true }).draw(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const air = ctx.createLinearGradient(0, 250, 0, 372);
  air.addColorStop(0, 'rgba(206,236,246,0)');
  air.addColorStop(1, 'rgba(214,239,244,.62)');
  ctx.fillStyle = air;
  ctx.beginPath();
  ctx.rect(128, 250, 134, 122);
  ctx.filter = 'blur(14px)';
  ctx.fill();
  ctx.filter = 'none';
  glow(ctx, 20, 30, 330, '#fff0bd', 0.34);
  vignette(ctx, { color: '#1d3a6b', alpha: 0.22, clear: 0.6 });
  ctx.restore();
}

const drop = { dx: 7, dy: 11, blur: 7, alpha: 0.28, color: '#1c3b66' };
/** Balloons tied to one place: [colour, x, y, scale], the positions are those of the knots. */
function bunch(ctx, tie, list) {
  for (const [, x, y] of list) {
    const points = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      return [x + (tie[0] - x) * (t + 0.12 * Math.sin(t * Math.PI)), y + (tie[1] - y) * t];
    });
    thread(ctx, points, { color: '#fff8ea', width: 0.8, offset: [4, 6], shadow: 'rgba(30,60,100,.16)' });
  }
  for (const [color, x, y, scale, roll = 0] of list) balloon({ h: 74, material: latex(color), roll }).draw(ctx, x, y, { scale, shadow: drop });
}
const [LEFT, RIGHT] = [
  [44, 262],
  [348, 262],
];

/** What touches the edge of the page stays still. */
function edges({ ctx }) {
  bunting(ctx, catenary([-14, 20], [W + 14, 26], 44), { colors: [RED, CREAM, YELLOW, BLUE, CREAM, PINK, MINT], w: 23, h: 28, gap: 4 });
  bunch(ctx, LEFT, [[MINT, 6, 148, 0.94, 0.06]]);
  bunch(ctx, RIGHT, [[ORANGE, 382, 144, 0.96, -0.08]]);
}

function balloons({ ctx }) {
  bunch(ctx, LEFT, [
    [BLUE, 64, 124, 0.86, 0.05],
    [PINK, 92, 158, 0.72, 0.16],
    [YELLOW, 38, 177, 1.04, -0.08],
    [RED, 75, 206, 0.9, 0.1],
    [ORANGE, 31, 216, 0.86, -0.12],
  ]);
  bunch(ctx, RIGHT, [
    [YELLOW, 322, 122, 0.84, -0.04],
    [RED, 302, 162, 0.74, -0.16],
    [BLUE, 350, 178, 1.06, 0.05],
    [PINK, 314, 209, 0.86, -0.1],
    [MINT, 358, 218, 0.86, 0.12],
  ]);
}

export const layers = [
  { name: 'back', draw: daylight },
  { name: 'street', draw: street, shadowOn: 'back' },
  { name: 'front', draw: edges, shadowOn: ['street', 'back'] },
  { name: 'balloons', draw: balloons, shadowOn: ['front', 'street', 'back'] },
];
