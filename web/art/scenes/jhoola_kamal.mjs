// A lotus hammock on leafy ropes under a blossoming tree, by a quiet lake at first light. Nobody in it yet.

import {
  W,
  bell,
  bouquet,
  clamp,
  cloud,
  curve,
  fiveflower,
  godRays,
  gold,
  haze,
  hills,
  jasmineBud,
  leaf,
  lightPath,
  lotus,
  lotusBud,
  model,
  noise,
  paste,
  petalSkin,
  ribbon,
  rng,
  rope,
  sheet,
  sky,
  smooth,
  solid,
  sparks,
  spray,
  tassel,
  treeline,
  variants,
  walk,
  water,
} from '../kit/index.js';
import { lilyPad } from '../kit/moments-kit.js';

export const look = { names: ['Tara', '&', 'Kabir'], font: 'pinyon', ink: '#6b3b34', scale: 1.5, nameBox: { x: 50, y: 36, w: 48 }, card: 'ivory' };

const CX = W / 2;
const SHORE = 366;
const PEACH = { base: '#f2a283', tip: '#fff1e4' };
const SAGE = ['#8ba888', '#a4bb98', '#749476'];
const hang = { l: 92, r: 298, top: 62, y: 292 };

function lake({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#f7cdb4', '#fbdcc6', '#fdeada', '#fff5e6', '#fdebd2'],
      clouds: 0.36,
      cloudLight: '#fffaf1',
      cloudShade: '#f1bfa8',
      horizon: SHORE,
      seed: 5,
      sun: { x: 92, y: 290, r: 210, color: '#ffe3ae', power: 0.5 },
    }),
  );
  cloud(ctx, { x: 318, y: 286, w: 170, h: 38, color: '#fffaf2', shade: '#f2c8b4', alpha: 0.7, seed: 4 });
  hills(ctx, { y: SHORE, height: 70, color: '#cfd3bd', air: '#fce8d6', mist: 0.85, seed: 4, depth: 10 });
  hills(ctx, { y: SHORE, height: 40, color: '#b3c2a4', air: '#f8e6d2', mist: 0.78, seed: 11, depth: 10 });
  haze(ctx, { y: SHORE - 46, h: 52, color: '#fff2e0', alpha: 0.7, peak: 0.85 });
  const trees = sheet();
  treeline(trees, { y: SHORE + 1, height: 17, color: '#8fa887', light: '#dfe0b2', x0: -6, x1: 120 });
  treeline(trees, { y: SHORE + 1, height: 14, color: '#98b08e', light: '#dfe0b2', x0: 286, x1: W + 6, seed: 7 });
  paste(ctx, trees, { blur: 1.1 });
  haze(ctx, { y: SHORE - 26, h: 28, color: '#fff2e0', alpha: 0.4, peak: 0.9 });
  water(ctx, { y: SHORE, color: '#f9dfca', deep: '#c6ccb0', alpha: 0.44, ripple: 0.7, glints: 70, shine: '#fffaf0', from: 120 });
  lightPath(ctx, { x: 96, y: SHORE + 3, h: 100, w: 26, color: '#fff3cf', alpha: 0.4 });
  godRays(ctx, { x: -10, y: -40, angle: 0.95, spread: 0.7, color: '#fff3d8', alpha: 0.3, blur: 8 });
  for (const [x, y, r, t] of [
    [36, 418, 30, 1],
    [84, 434, 22, 3],
    [8, 446, 26, 5],
    [344, 420, 27, 4],
    [384, 438, 30, 2],
    [300, 436, 20, 0.5],
    [196, 470, 24, 2.5],
    [130, 486, 30, 4.4],
    [268, 492, 32, 1.2],
  ])
    lilyPad(ctx, x, y, r, { turn: t, color: '#8fae86', light: '#c8d8ae', deep: '#64886a' });
  const bloom = { base: '#ffeade', tip: '#ee9a80' };
  lotus({ size: 24, view: 0.8, seed: 5, ...bloom }).draw(ctx, 42, 412);
  lotus({ size: 27, view: 0.78, seed: 8, ...bloom }).draw(ctx, 352, 414);
  lotusBud({ size: 20, ...bloom }).draw(ctx, 82, 426, { rot: -0.12 });
  lotusBud({ size: 18, ...bloom }).draw(ctx, 312, 428, { rot: 0.14 });
}

// ---- the hammock ----

/** The cloth sling, hung by its two ends; front is the side near us. */
function sling(front) {
  const { l, r, y } = hang;
  return model()
    .add(
      (u, v) => {
        const t = 2 * u - 1;
        const open = 1 - t * t;
        const top = y + (front ? 62 : 40) * open ** 0.9;
        const low = y + 4 + 106 * open ** 0.72;
        const fold = Math.sin(v * 15 + 2.4 * noise(u * 3, v * 2, 4)) * (0.35 + 0.65 * Math.abs(t)) * 1.7;
        return [l + (r - l) * u, top + (low - top) * v, (front ? 1 : -1) * 22 * Math.sin(Math.PI * (0.12 + v * 0.86)) * open ** 0.5 + fold];
      },
      {
        grid: [140, 60],
        material: solid('#f7ecd9', { shade: '#b98f78', light: '#fffaf0', wrap: 0.55, shine: 0.03, occlude: 0.5 }),
        extra: [solid(SAGE[0], { wrap: 0.5 }), solid('#e79a7c', { wrap: 0.5 })],
        paint: (u, v, o) => {
          // a stitched leaf border along the rim
          const q = ((u * 34) % 1) - 0.5;
          if (v < 0.035) o.material = 1;
          else if (v > 0.07 && v < 0.2) {
            const e = (v - 0.135) / 0.06;
            if (Math.abs(q * 2.1 + e * 0.6) < 0.62 * (1 - e * e)) {
              o.material = Math.round(u * 34) % 3 ? 1 : 2;
              o.bump = 0.3;
            }
          } else if (v > 0.235 && v < 0.255) o.material = 1;
          if (!front) o.tone = -0.16;
        },
      },
    )
    .render({ inPlace: true, reach: 14 });
}
/** A plump cushion with piping. */
function cushion() {
  const pow = (c, e) => Math.sign(c) * Math.abs(c) ** e;
  return model()
    .add(
      (u, v) => {
        const a = u * Math.PI * 2;
        const b = (v - 0.5) * Math.PI;
        return [
          64 * pow(Math.cos(b), 0.55) * pow(Math.cos(a), 0.7),
          25 * pow(Math.sin(b), 0.9) - 3 * Math.cos(a * 2),
          24 * pow(Math.cos(b), 0.6) * pow(Math.sin(a), 0.7),
        ];
      },
      {
        grid: [120, 70],
        material: solid('#f6e6d2', { shade: '#c4937c', light: '#fff8ec', wrap: 0.45, shine: 0.03 }),
        extra: [solid(SAGE[1], { wrap: 0.5 })],
        paint: (u, v, o) => {
          if (Math.abs(v - 0.5) < 0.022) {
            o.material = 1;
            o.bump = 0.8;
          }
          o.bump += 0.4 * noise(u * 14, v * 5, 2);
        },
      },
    )
    .render({ reach: 12 });
}
/** Lotus petals sewn to the sling: each runs from the foot of the flower to its tip, hollow towards the middle. tips: [[dx, dy, width], ...]. */
function petals(foot, tips, { hollow = 1, dim = 0 } = {}) {
  const m = model();
  tips.forEach(([dx, dy, w], i) => {
    m.add(
      (u, v) => {
        const e = (u - 0.5) * 2;
        const shape = (0.3 + 0.7 * smooth(0, 0.5, v)) * (1 - clamp((v - 0.42) / 0.58) ** 2.4) + 0.01;
        const bow = Math.sin(v * Math.PI * 0.5);
        const len = Math.hypot(dx, dy);
        const x = dx * (bow * 0.8 + v * 0.2) + (-dy / len) * e * w * 0.5 * shape;
        const y = dy * (v * 0.75 + v * v * 0.25) + (dx / len) * e * w * 0.5 * shape;
        return [foot[0] + x, foot[1] + y, i * 1.5 + hollow * (10 * Math.sin(v * 2.6) - w * 0.24 * e * e * shape) + (1 - hollow) * 4 * e * e];
      },
      {
        grid: [26, 50],
        material: petalSkin('#fff0e2', '#ef9c7e', { wrap: 0.7, shine: 0.05 }),
        extra: [petalSkin('#f3b79c', '#fff6ec')],
        paint: (u, v, o) => {
          const e = Math.abs(u - 0.5) * 2;
          const fan = Math.abs(Math.sin((u - 0.5) * 11 * (1.25 - v * 0.35) * Math.PI));
          o.tone = 0.05 * (fan - 0.5) + 0.86 * smooth(0.2, 1, v) - 0.56 + 0.06 * e - dim;
          if (e > 0.93 && v > 0.1) o.material = 1;
        },
      },
    );
  });
  return m.render({ inPlace: true, reach: 9 });
}
function swing({ ctx }) {
  const shadow = { dx: 3, dy: 5, blur: 5, alpha: 0.28, color: '#7a4434' };
  sling(false).draw(ctx);
  petals(
    [CX, 388],
    [
      [-104, -62, 50],
      [104, -62, 50],
      [-76, -88, 52],
      [76, -88, 52],
      [-40, -106, 54],
      [40, -106, 54],
      [0, -112, 56],
    ],
    { hollow: -0.7, dim: 0.05 },
  ).draw(ctx, 0, 0, { shadow });
  cushion().draw(ctx, CX, 352, { shadow: { dx: 2, dy: 3, blur: 5, alpha: 0.3, color: '#7a4434' } });
  const wild = variants(3, (i) => fiveflower({ size: 11, ...PEACH, seed: i + 20, tilt: 0.7, heart: '#d99a3e' }));
  const sprig = variants(3, (i) => leaf({ size: 24, kind: 'olive', color: SAGE[i], seed: i, bend: 0.2 }));
  bouquet(
    ctx,
    [
      { sprite: sprig[0], x: 180, y: 336, rot: -1.9 },
      { sprite: sprig[1], x: 190, y: 334, rot: 1.3 },
      { sprite: sprig[2], x: 184, y: 336, rot: 2 },
      { sprite: wild[0], x: 178, y: 334 },
      { sprite: wild[1], x: 193, y: 337, scale: 0.85 },
    ],
    { shadow: { dx: 2, dy: 3, blur: 2.4, alpha: 0.35, color: '#7a4434' } },
  );
  sling(true).draw(ctx, 0, 0, { shadow });
  petals(
    [CX, 408],
    [
      [-103, -84, 40],
      [103, -84, 40],
      [-84, -68, 48],
      [84, -68, 48],
      [-47, -58, 52],
      [47, -58, 52],
      [0, -52, 58],
    ],
  ).draw(ctx, 0, 0, { shadow });
  tassel({ h: 30, r: 4, material: solid(SAGE[0], { wrap: 0.5 }), head: gold.k14(), cord: 0 }).draw(ctx, CX, 403, { shadow });
  const leaves = variants(6, (i) =>
    leaf({ size: 19, kind: i % 2 ? 'olive' : 'plain', color: SAGE[i % 3], seed: i, bend: 0.14 * (i - 2.5), turn: 0.2 * (i - 2.5) }),
  );
  const bloom = variants(3, (i) => fiveflower({ size: 7.5, ...PEACH, seed: i + 3, tilt: 0.2 + 0.1 * i, heart: '#d99a3e' }));
  const rand = rng(5);
  for (const [x, s] of [
    [hang.l, 1],
    [hang.r, -1],
  ]) {
    const line = curve([
      [x - s * 2, -12],
      [x + s * 1.5, hang.top + 60],
      [x - s * 1, 200],
      [x, hang.y + 4],
    ]);
    rope(
      ctx,
      [
        [x - s * 2, -12],
        [x + s * 1.5, hang.top + 60],
        [x - s * 1, 200],
        [x, hang.y + 4],
      ],
      { r: 1.9, material: solid('#c9b48c', { wrap: 0.4 }), twist: 0.5 },
    );
    walk(line, 9.5, (px, py, a, i) => {
      const side = i % 2 ? 1 : -1;
      rand
        .pick(leaves)
        .draw(ctx, px, py, {
          rot: Math.PI + side * rand.range(0.5, 0.95),
          scale: rand.range(0.8, 1.1),
          shadow: { dx: 1.6, dy: 2.4, blur: 2, alpha: 0.26, color: '#7a4434' },
        });
      if (i % 5 === 2)
        bloom[i % 3].draw(ctx, px + side * 2, py, { rot: 0.1 * side, shadow: { dx: 1.6, dy: 2.4, blur: 2, alpha: 0.26, color: '#7a4434' } });
    });
    // the knot where rope and cloth meet
    const big = variants(3, (i) => fiveflower({ size: 15, ...PEACH, seed: i + 9, tilt: 0.3, turn: -0.2 * s }));
    bouquet(
      ctx,
      [
        { sprite: leaves[1], x: x - 4, y: hang.y, rot: -2.1, scale: 1.7 },
        { sprite: leaves[3], x: x + 4, y: hang.y, rot: 2.1, scale: 1.7 },
        { sprite: leaves[2], x, y: hang.y + 2, rot: 3.1, scale: 1.8 },
        { sprite: leaves[5], x: x - 3, y: hang.y - 2, rot: -0.9, scale: 1.5 },
        { sprite: leaves[0], x: x + 3, y: hang.y - 2, rot: 0.9, scale: 1.5 },
        { sprite: big[0], x: x - s * 7, y: hang.y + 5, scale: 0.8 },
        { sprite: big[1], x: x + s * 7, y: hang.y - 6, scale: 0.72 },
        { sprite: big[2], x, y: hang.y + 1 },
      ],
      { shadow: { dx: 2, dy: 3.4, blur: 3, alpha: 0.3, color: '#7a4434' } },
    );
  }
}

// ---- the tree ----

function canopy({ ctx }) {
  const shadow = { dx: 2.4, dy: 3.8, blur: 3, alpha: 0.26, color: '#8a4f3c' };
  const branch = (points, width) => {
    const bark = ctx.createLinearGradient(0, 0, 0, 80);
    bark.addColorStop(0, '#c0a189');
    bark.addColorStop(0.5, '#937059');
    bark.addColorStop(1, '#6b4a3c');
    ctx.fillStyle = bark;
    ribbon(ctx, curve(points), (t) => width * (1 - t * 0.76));
  };
  branch(
    [
      [-12, 50],
      [40, 34],
      [98, 32],
      [156, 18],
      [226, 26],
    ],
    10,
  );
  branch(
    [
      [402, 26],
      [350, 34],
      [296, 26],
      [240, 12],
    ],
    8.5,
  );
  const green = variants(7, (i) =>
    leaf({ size: 29, kind: i % 2 ? 'plain' : 'olive', color: SAGE[i % 3], seed: i, bend: 0.12 * (i - 3), turn: 0.22 * (i - 3), fold: 0.4 }),
  );
  const buds = variants(3, (i) => jasmineBud({ size: 9, roll: 0.2 * (i - 1), color: '#ffd9c6' }));
  const rand = rng(8);
  const twig = (x, y, rot, length, bend, scale = 1, pairs = 6) =>
    spray(ctx, green, { x, y, rot, length, bend, pairs, scale, rand, stem: '#9a8a68', buds: { sprites: buds, chance: 0.2 }, shadow });
  for (const a of [
    [150, 20, 1.5, 78, 0.5, 0.78, 5],
    [214, 24, 1.8, 62, 0.5, 0.62, 4],
    [110, 32, 2.5, 62, -0.3, 0.8, 5],
    [44, 36, 2.9, 88, -0.25, 1],
    [2, 54, 2.65, 120, 0.3, 1.05, 7],
    [4, 96, 3, 120, 0.1, 0.95, 7],
    [70, 34, 0.9, 70, 0.5, 0.9, 5],
    [18, 36, 0.35, 60, 0.5, 1, 4],
    [300, 26, -1.5, 66, -0.45, 0.72, 5],
    [252, 16, -1.9, 50, -0.5, 0.6, 4],
    [338, 32, -2.6, 70, 0.3, 0.84, 5],
    [388, 36, -2.75, 124, -0.25, 1.05, 7],
    [390, 88, -3, 122, -0.1, 0.95, 7],
    [360, 34, -0.8, 64, -0.5, 0.9, 5],
    [390, 34, -0.2, 56, -0.4, 0.95, 4],
  ])
    twig(...a);
  const tones = [PEACH, { base: '#f6b79a', tip: '#fff8ee' }, { base: '#ea8f73', tip: '#ffe3d2' }];
  const bloom = variants(9, (i) =>
    fiveflower({ size: 17, ...tones[i % 3], seed: i + 1, turn: 0.3 * ((i % 3) - 1), tilt: 0.24 + 0.08 * (i % 4), roll: i * 0.7, heart: '#d99a3e' }),
  );
  const at = [
    [12, 34, 1.3],
    [44, 18, 1.15],
    [34, 52, 1.05],
    [70, 40, 0.95],
    [6, 72, 1.1],
    [92, 20, 1.05],
    [118, 38, 0.9],
    [26, 92, 0.85],
    [140, 14, 0.85],
    [162, 28, 0.7],
    [8, 122, 0.9],
    [20, 150, 0.66],
    [380, 30, 1.3],
    [348, 18, 1.1],
    [358, 50, 1.05],
    [322, 34, 0.95],
    [386, 74, 1.1],
    [298, 16, 0.9],
    [276, 30, 0.7],
    [368, 92, 0.85],
    [384, 120, 0.9],
    [374, 150, 0.66],
    [252, 12, 0.66],
    [206, 18, 0.66],
    [228, 26, 0.6],
  ];
  bouquet(
    ctx,
    at.map(([x, y, scale], i) => ({ sprite: bloom[(i * 4) % 9], x, y, scale, rot: (i % 5) * 0.14 - 0.28 })),
    { shadow },
  );
  const chime = bell({ h: 15, material: gold.k14(), chain: 34 });
  chime.draw(ctx, 140, 22, { shadow });
  chime.draw(ctx, 250, 18, { scale: 1.1, shadow });
  sparks(ctx, { count: 20, box: [20, 150, 350, 220], color: '#fff6d8', size: [0.4, 0.9], avoid: [CX, 205, 110, 74] });
}

export const layers = [
  { name: 'back', draw: lake },
  { name: 'swing', draw: swing, shadowOn: 'back' },
  { name: 'front', draw: canopy, shadowOn: ['swing', 'back'], lightOn: ['swing', 'back'] },
];
