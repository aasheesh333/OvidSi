// The roka tray from above: a red and gold shagun envelope closed with a lotus coin, sweets in an open box, roses on champagne silk.

import {
  TAU,
  W,
  curve,
  fbm,
  garland,
  garlandFlowers,
  glint,
  gold,
  leaf,
  loosePetal,
  mandala,
  material,
  mirrored,
  palmette,
  paste,
  petalSkin,
  rectPath,
  relief,
  rng,
  rope,
  rose,
  solid,
  tassel,
  variants,
  vines,
} from '../kit/index.js';
import { laddoo, layingSilk, lotusCoin, slab } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'rozha', ink: '#ffeccb', nameBox: { x: 50, y: 46, w: 48 }, scale: 1.1 };

const SHADOW = { dx: 4, dy: 6, blur: 5, alpha: 0.42, color: '#5a2a1a' };
const METAL = gold.k22({ lift: 0.02, sweep: 0.3 });
const CARD = { x: 75, y: 58, w: 240, h: 346 };

function silkCloth({ ctx }) {
  paste(
    ctx,
    layingSilk({
      stops: ['#ab7a50', '#e0b888', '#f8e0bb', '#fff3dd', '#fffdf8'],
      swell: 2.4,
      folds: [
        [10, 60, 1.05, 26, 13, 320],
        [66, 20, 1.0, 17, 9, 260],
        [30, 300, 1.15, 20, 12, 240],
        [390, 130, 1.12, 26, 14, 330],
        [338, 60, 1.05, 16, 9, 260],
        [352, 330, 1.2, 18, 12, 220],
        [180, 470, 0.5, 24, 14, 260],
        [250, 530, 0.55, 18, 12, 260],
        [60, 540, 0.6, 22, 12, 200],
        [330, 480, 0.8, 18, 10, 200],
      ],
      seed: 4,
    }),
  );
}

/** One envelope lying at the origin of its own relief; foil ornament follows its edge. */
function envelope({ paperColor, plain = false }) {
  const { x, y, w, h } = CARD;
  const r = relief({ x: x - 4, y: y - 4, w: w + 8, h: h + 8 });
  r.raise(rectPath(x, y, w, h, 3), { height: 1.4, bevel: 0.9 });
  const line = (inset, width) => (g) => {
    g.lineWidth = width;
    g.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  };
  const foil = { height: 0.5, bevel: 0.5, material: 1, inside: true };
  r.raise(line(6, 1.3), foil).raise(line(21, 0.9), foil);
  if (!plain) {
    const band = `${rectPath(x + 7.6, y + 7.6, w - 15.2, h - 15.2)}${rectPath(x + 20, y + 20, w - 40, h - 40)}`;
    r.raise(
      (g) =>
        vines(g, band, {
          box: { x: x + 6, y: y + 6, w: w - 12, h: h - 12 },
          start: [x + 14, y + h - 14],
          radius: [3, 6],
          stem: 1.1,
          seed: 2,
          flowers: 1,
          petals: 6,
          gap: 0.3,
        }),
      foil,
    );
    // Foil half rosette rising from the lower edge, small ones in the lower corners.
    r.raise((g) => {
      g.beginPath();
      g.rect(x + 21.5, y + 21.5, w - 43, h - 43);
      g.clip();
      const rings = [
        { kind: 'petal', n: 16, r0: 0.12, r1: 0.4, width: 0.8 },
        { kind: 'ring', r0: 0.45, r1: 0.475 },
        { kind: 'lotus', n: 20, r0: 0.5, r1: 0.82, width: 0.82, double: true },
        { kind: 'dot', n: 20, r0: 0.84, r1: 0.9, turn: 0.5 },
        { kind: 'dot', n: 20, r0: 0.92, r1: 0.96 },
      ];
      g.strokeStyle = '#fff';
      mandala(g, { x: W / 2, y: y + h - 21, r: 56, rings });
      for (const cx of [x + 21, x + w - 21]) mandala(g, { x: cx, y: y + h - 21, r: 38, rings });
    }, foil);
  }
  r.age((px, py) => fbm(px * 0.6, py * 0.6, { octaves: 2, seed: 3 }) * 0.05 + 0.1 - ((px - x) / w + (py - y) / h) * 0.14);
  const paper = material(
    [
      [0, '#2c0208'],
      [0.25, '#6e0717'],
      [0.52, paperColor],
      [0.8, '#d8354a'],
      [1, '#ff9a94'],
    ],
    { shine: 0.1, gloss: 12, metal: 0.1, sweep: 0.05, wrap: 0.3, lift: -0.11 },
  );
  return r.render([paper, METAL], { reach: 5 });
}
/** The flap folded over the front, its edge an ogee. */
function flap() {
  const { x, y, w } = CARD;
  const [R, cx] = [x + w, W / 2];
  const edge = `M${x} ${y + 42}C${x + 30} ${y + 66} ${cx - 54} ${y + 56} ${cx} ${y + 96}C${cx + 54} ${y + 56} ${R - 30} ${y + 66} ${R} ${y + 42}`;
  const shape = `${edge}V${y}H${x}Z`;
  const r = relief({ x: x - 4, y: y - 4, w: w + 8, h: 112 });
  r.raise(shape, { height: 1.5, bevel: 1 });
  r.raise(
    (g) => {
      g.clip(new Path2D(shape));
      g.lineWidth = 7;
      g.stroke(new Path2D(edge));
    },
    { height: 1.1, bevel: 1.5, material: 1, inside: true },
  );
  r.engrave(
    (g) => {
      g.setLineDash([0.1, 4.2]);
      g.lineWidth = 1.6;
      g.translate(0, -1.9);
      g.stroke(new Path2D(edge));
    },
    { depth: 0.7, bevel: 0.6 },
  );
  const inner = `M${x + 7} ${y + 7}H${R - 7}V${y + 36}C${R - 32} ${y + 54} ${cx + 52} ${y + 44} ${cx} ${y + 82}C${cx - 52} ${y + 44} ${x + 32} ${y + 54} ${x + 7} ${y + 36}Z`;
  const foil = { height: 0.5, bevel: 0.5, material: 1, inside: true };
  r.raise(
    (g) =>
      mirrored(g, (h) =>
        vines(h, `${inner}M${cx + 16} ${y}H${R + 9}V${y + 100}H${cx + 16}Z`, {
          box: { x: x + 4, y: y + 4, w: w / 2, h: 84 },
          start: [x + 12, y + 12],
          radius: [3, 12],
          stem: 1.3,
          seed: 5,
          flowers: 0.9,
          petals: 7,
          gap: 0.6,
        }),
      ),
    foil,
  );
  r.raise((g) => palmette(g, { x: cx, y: y + 48, size: 32, leaves: 7 }), foil);
  const paper = material(['#300309', '#7c081a', '#b3152b', '#e04a58', '#ffa79e'], {
    shine: 0.1,
    gloss: 12,
    metal: 0.1,
    sweep: 0.05,
    wrap: 0.3,
    lift: -0.07,
  });
  return r.render([paper, METAL], { reach: 5 });
}

/** Petals, leaves and roses: what was strewn before the envelope was laid down comes first. */
const rosePetals = () =>
  variants(8, (i) =>
    loosePetal({
      size: 15 + (i % 3) * 3,
      seed: i + 2,
      material: petalSkin(
        ...[
          ['#8f0c24', '#e2485a'],
          ['#b3203c', '#f2808a'],
          ['#c8566c', '#ffd0cf'],
        ][i % 3],
      ),
    }),
  );

function underneath({ ctx }) {
  const petals = rosePetals();
  const r = rng(6);
  for (const [x, y] of [
    [338, 58],
    [372, 92],
    [346, 132],
    [380, 176],
    [330, 372],
    [52, 236],
    [22, 274],
    [60, 286],
    [14, 206],
    [366, 404],
    [334, 436],
    [150, 424],
    [212, 440],
    [286, 428],
    [120, 470],
    [250, 486],
    [184, 510],
    [330, 510],
    [70, 520],
    [374, 476],
  ])
    r.pick(petals).draw(ctx, x, y, {
      rot: r.range(0, TAU),
      scale: r.range(0.75, 1.1),
      shadow: { dx: 2, dy: 2.6, blur: 2, alpha: 0.4, color: '#5a2a1a' },
    });
  const below = envelope({ paperColor: '#8c1040', plain: true });
  ctx.save();
  ctx.translate(W / 2, 230);
  ctx.rotate(0.11);
  ctx.translate(-W / 2, -230);
  below.draw(ctx, 6, 4, { shadow: SHADOW });
  ctx.restore();
  envelope({ paperColor: '#a61026' }).draw(ctx, 0, 0, { shadow: { ...SHADOW, dx: 5, dy: 8, blur: 7 } });
  flap().draw(ctx, 0, 0, { shadow: { dx: 2, dy: 4, blur: 4, alpha: 0.55, color: '#2c0208' } });
}

/** An eight-sided box without its lid, packed with sweets. */
function sweetsBox(ctx, x, y, r) {
  const eight = (q) =>
    `M${Array.from({ length: 8 }, (_, i) => [x + q * Math.cos(((i + 0.5) * TAU) / 8), y + q * Math.sin(((i + 0.5) * TAU) / 8)].map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
  const tray = relief({ x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 8 })
    .raise(eight(r), { height: 7, bevel: 1.4 })
    .engrave(eight(r * 0.88), { depth: 6.4, bevel: 1.6, material: 1 })
    .raise(
      (g) => {
        g.lineWidth = 1.2;
        g.stroke(new Path2D(eight(r * 0.94)));
      },
      { height: 0.6, bevel: 0.6, material: 1, inside: true },
    );
  tray
    .render([solid('#a61030', { shade: '#4c0414', shine: 0.2 }), solid('#f3dfb4', { shade: '#9a6a34', light: '#fffaea' })], { reach: 9 })
    .draw(ctx, 0, 0, { shadow: { ...SHADOW, dx: 6, dy: 9, blur: 7, alpha: 0.5 } });
  const close = { dx: 1.6, dy: 2.4, blur: 1.8, alpha: 0.55, color: '#4a2208' };
  const leafing = solid('#dcdad6', { shade: '#8f8a86', light: '#ffffff', shine: 0.5, gloss: 20 });
  const on = (a, q) => ({ x: x + Math.cos(a) * r * q, y: y + Math.sin(a) * r * q });
  const katli = ([a, q, rot]) => slab(ctx, { ...on(a, q), size: r * 0.31, rot, color: '#fbeecd', leafing, seed: rot * 10, shadow: close });
  const barfi = ([a, q, rot, color, nuts]) =>
    slab(ctx, { ...on(a, q), size: r * 0.27, rot, cut: 'square', color, nuts, seed: 7 + rot * 20, shadow: close });
  [
    [2.5, 0.5, 0.35, '#a9bf6c', '#5f8432'],
    [2.95, 0.72, 0.1, '#b6ca78', '#5f8432'],
    [0.5, 0.56, -0.2, '#f2b3ac', '#7fa044'],
    [0.12, 0.72, 0.12, '#f4bdb4', '#7fa044'],
  ].forEach(barfi);
  [
    [-2.45, 0.68, 0.5],
    [-2.0, 0.66, 0.75],
    [-1.57, 0.66, 1.05],
    [-1.12, 0.66, 1.4],
    [-0.66, 0.68, 1.75],
  ].forEach(katli);
  const round = variants(3, (i) => laddoo({ r: r * 0.25, seed: i + 1 }));
  for (const [i, dx, dy] of [
    [2, -0.16, 0.66],
    [1, 0.3, 0.62],
    [0, -0.28, -0.04],
    [1, 0.2, -0.06],
    [2, 0.02, 0.3],
  ])
    round[i].draw(ctx, x + dx * r, y + dy * r, { shadow: close });
}

function gifts({ ctx }) {
  sweetsBox(ctx, 46, 386, 72);
  const coinAt = [W / 2, CARD.y + 88];
  const cord = [coinAt, [262, 172], [318, 178], [344, 214], [346, 244]];
  rope(ctx, cord, { r: 1.9, material: METAL, shadow: { dx: 2, dy: 3.4, blur: 2.4, alpha: 0.5, color: '#2c0208' } });
  const thread = material(['#3c020c', '#8c0a20', '#cc1f38', '#f0707a', '#ffd0c8'], { metal: 0.3, shine: 0.12, gloss: 14 });
  tassel({ h: 78, r: 11.5, material: thread, head: METAL, cord: 2 }).draw(ctx, 346, 240, { rot: 0.03, shadow: SHADOW });
  lotusCoin({ r: 22, metal: gold.k18({ shine: 0.4 }) }).draw(ctx, ...coinAt, { shadow: { dx: 2, dy: 3.6, blur: 2.6, alpha: 0.6, color: '#2c0208' } });
  glint(ctx, coinAt[0] - 9, coinAt[1] - 11, 12, { alpha: 0.9 });
  const jasmine = garlandFlowers({ size: 5.4, seed: 4, red: '#c8203a' });
  garland(
    ctx,
    curve([
      [398, 18],
      [352, 34],
      [318, 20],
      [262, 30],
      [230, 8],
      [214, -12],
    ]),
    jasmine,
    { pattern: 'wwwwwwr', step: 5.4, rows: 2, shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.4, color: '#5a2a1a' } },
  );
  const green = variants(4, (i) =>
    leaf({ size: 40, kind: 'rose', color: ['#49694a', '#5b7d50'][i % 2], bend: 0.3 * (i - 1.5), seed: i, turn: 0.2 * (i - 1.5) }),
  );
  for (const [i, x, y, rot] of [
    [0, 62, 52, 2.2],
    [1, 40, 84, 2.9],
    [2, 74, 20, 1.5],
    [3, 16, 122, 3.3],
    [1, 362, 428, -0.5],
    [2, 340, 462, -1.5],
  ])
    green[i].draw(ctx, x, y, { rot, shadow: SHADOW });
  const red = { base: '#8e0a22', tip: '#e65062' };
  const pink = { base: '#c4506a', tip: '#ffdcd9' };
  for (const [s, x, y] of [
    [rose({ size: 27, ...pink, seed: 5, tilt: 0.3, turn: -0.2 }), 62, 24],
    [rose({ size: 25, ...red, seed: 7, tilt: 0.35, roll: 1 }), 14, 90],
    [rose({ size: 37, ...red, seed: 2, tilt: 0.25, turn: 0.15 }), 20, 36],
    [rose({ size: 33, ...red, seed: 3, tilt: 0.3, turn: -0.15, roll: 2 }), 376, 440],
    [rose({ size: 21, ...pink, seed: 9, tilt: 0.4, roll: 1 }), 344, 408],
  ])
    s.draw(ctx, x, y, { shadow: SHADOW });
  const petals = rosePetals();
  const r = rng(12);
  for (const [x, y] of [
    [96, 334],
    [132, 392],
    [286, 388],
    [300, 330],
    [262, 408],
  ])
    r.pick(petals).draw(ctx, x, y, { rot: r.range(0, TAU), scale: 0.72, shadow: { dx: 1.6, dy: 2.4, blur: 1.8, alpha: 0.5, color: '#2c0208' } });
}

export const layers = [
  { name: 'back', draw: silkCloth },
  { name: 'envelope', draw: underneath, shadowOn: 'back' },
  { name: 'front', draw: gifts, shadowOn: ['back', 'envelope'] },
];
