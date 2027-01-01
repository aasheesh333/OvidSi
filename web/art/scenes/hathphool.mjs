// A page of fine henna with a clear heart for the names; a jewelled hand ornament rests across the top, green glass and mirrors below.

import {
  TAU,
  W,
  acanthus,
  ball,
  curve,
  fbm,
  floret,
  gem,
  glint,
  glow,
  gold,
  mandala,
  mirrored,
  model,
  paisley,
  paper,
  paste,
  pearl,
  relief,
  rng,
  solid,
  vines,
  weave,
} from '../kit/index.js';
import { cuff, fineChain, hoop, mirrorDisc, setStone } from '../kit/journey-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'amita', ink: '#6a2410', nameBox: { x: 50, y: 49.5, w: 44 }, scale: 1.2 };

const HEART = { x: W / 2, y: 276, rx: 112, ry: 124 };
const SHADOW = { dx: 2.6, dy: 4, blur: 3, alpha: 0.42, color: '#6b3a16' };

/** The pointed oval around the names, d units outside its edge. Returns [x, y, direction outwards]. */
function rim(t, d = 0) {
  const at = (q) => {
    const a = q * TAU - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [HEART.x + HEART.rx * Math.sign(c) * Math.abs(c) ** 1.02, HEART.y + HEART.ry * (s + 0.13 * Math.sign(s) * Math.abs(s) ** 14)];
  };
  const [x, y] = at(t);
  const [ax, ay] = at(t - 0.002);
  const [bx, by] = at(t + 0.002);
  const out = Math.atan2(-(bx - ax), by - ay);
  return [x + Math.cos(out) * d, y + Math.sin(out) * d, out];
}
const ring = (g, d, width) => {
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i <= 240; i++) g[i ? 'lineTo' : 'moveTo'](...rim(i / 240, d).slice(0, 2));
  g.closePath();
  g.stroke();
};
const around = (g, n, d, draw, shift = 0) => {
  for (let i = 0; i < n; i++) {
    const [x, y, out] = rim((i + shift) / n, d);
    g.save();
    g.translate(x, y);
    g.rotate(out);
    draw(g, i);
    g.restore();
  }
};
const dot = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};

/** The bands of lace that frame the names. */
function lace(g) {
  ring(g, 0, 1.8);
  around(g, 110, 3.4, () => dot(g, 0, 0, 1));
  ring(g, 6.8, 1.2);
  const scallops = 46;
  around(g, scallops, 7, () => {
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(0, 0, 9, 7.6, 0, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    dot(g, 2.4, 0, 1.5);
  });
  around(g, scallops, 17.2, () => dot(g, 0, 0, 1), 0);
  around(
    g,
    scallops / 2,
    15,
    () => {
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(1, -6.6);
      g.bezierCurveTo(8, -13, 17, -7, 25, 0);
      g.bezierCurveTo(17, 7, 8, 13, 1, 6.6);
      g.stroke();
      g.beginPath();
      g.moveTo(4, 0);
      g.bezierCurveTo(8, -6.4, 13, -4, 19, 0);
      g.bezierCurveTo(13, 4, 8, 6.4, 4, 0);
      g.fill();
      dot(g, 28.4, 0, 1.3);
      dot(g, 32, 0, 0.8);
    },
    0.5,
  );
}
/** A quarter of a large mandala tucked into a corner. */
function corner(g, x, y, r) {
  const line = (rings) => mandala(g, { x, y, r, rings: rings.map((q) => ({ stroke: '#fff', line: 1.5, ...q })) });
  line([
    { kind: 'petal', n: 16, r0: 0.05, r1: 0.26, fill: '#fff', stroke: undefined, width: 0.72 },
    { kind: 'ring', r0: 0.3, r1: 0.318 },
    { kind: 'dot', n: 40, r0: 0.335, r1: 0.365, fill: '#fff' },
    { kind: 'ring', r0: 0.385, r1: 0.394 },
    { kind: 'lotus', n: 20, r0: 0.4, r1: 0.6 },
    { kind: 'leaf', n: 20, r0: 0.42, r1: 0.53, fill: '#fff', stroke: undefined, width: 0.5 },
    { kind: 'dot', n: 20, r0: 0.57, r1: 0.6, turn: 0.5, fill: '#fff' },
    { kind: 'ring', r0: 0.635, r1: 0.65 },
    { kind: 'scallop', n: 36, r0: 0.655, r1: 0.73, line: 1.3 },
    { kind: 'dot', n: 36, r0: 0.67, r1: 0.69, fill: '#fff' },
    { kind: 'paisley', n: 20, r0: 0.75, r1: 0.95, line: 1.2 },
    { kind: 'dot', n: 40, r0: 0.97, r1: 0.995, turn: 0.5, fill: '#fff' },
  ]);
}
/** The ground between the corner mandalas and the lace. Left half only. */
function field() {
  const points = [];
  for (let a = 90; a > 6; a -= 4) points.push([138 * Math.cos((a * TAU) / 360), -8 + 138 * Math.sin((a * TAU) / 360)]);
  for (let t = 0.97; t > 0.55; t -= 0.01) points.push(rim(t, 47).slice(0, 2));
  for (let a = 40; a <= 90; a += 4) points.push([152 * Math.cos((a * TAU) / 360), 566 - 152 * Math.sin((a * TAU) / 360)]);
  return `M${points.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}L-6 420L-6 128Z`;
}
function henna(g) {
  // Everything outside the lace belongs to vines and paisleys; a clear margin keeps the two apart.
  g.save();
  g.beginPath();
  g.rect(-10, -10, W + 20, 600);
  for (let i = 0; i <= 120; i++) g[i ? 'lineTo' : 'moveTo'](...rim(1 - i / 120, 51).slice(0, 2));
  g.closePath();
  g.clip('evenodd');
  mirrored(g, (h) => {
    corner(h, 0, 566, 146);
    corner(h, 0, -8, 132);
    vines(h, field(), {
      box: { x: -6, y: 90, w: 150, h: 350 },
      start: [4, 270],
      radius: [3.6, 21],
      stem: 2,
      seed: 3,
      flowers: 0.9,
      petals: 8,
      gap: 1.2,
    });
  });
  mirrored(g, (h) => {
    for (const [x, y, size] of [
      [122, 104, 5],
      [112, 34, 5],
    ]) {
      floret(h, { x, y, r: size, petals: 8 });
      for (let i = 0; i < 8; i++) dot(h, x + Math.cos((i * TAU) / 8) * size * 1.5, y + Math.sin((i * TAU) / 8) * size * 1.5, 0.9);
    }
  });
  for (const [x, y, size, flip] of [
    [158, 470, 58, 1],
    [232, 470, 58, -1],
  ])
    paisley(g, { x, y, size, flip, rot: flip * 0.3, line: 1.3 });
  g.restore();
  lace(g);
}

function page({ ctx }) {
  paste(ctx, paper({ color: '#f9ead0', tooth: 0.12, seed: 6 }));
  glow(ctx, HEART.x - 20, HEART.y - 20, 190, '#fffaf0', 0.55);
  const stain = solid('#642009', { shade: '#320c04', light: '#a4532a', shine: 0.04, gloss: 20, occlude: 0.3, shadow: 0 });
  const line = relief({ x: 0, y: 0, w: W, h: 560 }).raise(henna, { height: 0.42, bevel: 0.7 });
  line.age((x, y) => fbm(x * 0.03, y * 0.03, { seed: 5 }) * 0.5 - 0.1);
  line.render(stain, { reach: 2 }).draw(ctx, 0, 0, { shadow: { dx: 0.5, dy: 0.8, blur: 0.7, alpha: 0.4, color: '#a5602c' } });
  const warm = ctx.createLinearGradient(0, 0, W, 560);
  warm.addColorStop(0, 'rgba(255,244,214,.22)');
  warm.addColorStop(0.5, 'rgba(255,240,210,0)');
  warm.addColorStop(1, 'rgba(150,84,40,.22)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, 560);
}

const METAL = gold.k22({ lift: 0.02 });
const EMERALD = '#0b8a55';

/** The medallion of the ornament: petals of gold around a little mirror. */
function medallion(ctx, x, y) {
  const r = relief({ x: x - 40, y: y - 40, w: 80, h: 80, ss: 3 });
  const disc = (radius) => (g) => dot(g, x, y, radius);
  r.raise((g) => mandala(g, { x, y, r: 35, rings: [{ kind: 'lotus', n: 12, r0: 0.5, r1: 1, width: 1.02 }] }), { height: 1.6, bevel: 1.6 })
    .raise((g) => mandala(g, { x, y, r: 30, rot: Math.PI / 12, rings: [{ kind: 'petal', n: 12, r0: 0.5, r1: 1, width: 0.9 }] }), {
      height: 1.6,
      bevel: 1.5,
    })
    .raise(disc(20), { height: 2, bevel: 1.6 })
    .engrave(disc(11.6), { depth: 1, bevel: 0.6 });
  r.render(METAL, { reach: 5 }).draw(ctx, 0, 0, { shadow: SHADOW });
  mirrorDisc({ r: 11.4 }).draw(ctx, x, y);
  const stone = setStone({ r: 2.5, color: EMERALD, metal: METAL });
  const seed = bead(1.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    stone.draw(ctx, x + Math.cos(a) * 15.9, y + Math.sin(a) * 15.9);
    seed.draw(ctx, x + Math.cos(a + TAU / 24) * 26.4, y + Math.sin(a + TAU / 24) * 26.4, { shadow: { dx: 0.6, dy: 1, blur: 0.8, alpha: 0.4 } });
  }
}
const bead = (r, material = pearl()) =>
  model()
    .add(ball(r), { grid: [18, 14], material })
    .render({ reach: r });

function ornament({ ctx }) {
  const band = cuff({
    r: 88,
    h: 25,
    dip: 17,
    material: METAL,
    inlay: solid('#8d5410', { shade: '#3a1a05', light: '#d99a3a', metal: 0.5 }),
    pattern: weave(30, 24, (g) => {
      floret(g, { x: 15, y: 12, r: 8.4, petals: 8 });
      for (const s of [1, -1]) {
        acanthus(g, { x: 15 + s * 15, y: 12, rot: -Math.PI / 2, size: 10, lobes: 2, flip: s });
        acanthus(g, { x: 15 + s * 15, y: 12, rot: Math.PI / 2, size: 10, lobes: 2, flip: -s });
      }
    }),
  });
  const top = [W / 2, 22];
  const small = bead(1.7);
  const large = bead(2.6);
  const green = bead(2, gem(EMERALD));
  const heart = [W / 2, 96];
  const from = (t) => band.at(t, 1).map((v, i) => v + top[i]);
  for (const [t, bend] of [
    [0.3, -6],
    [0.42, -2],
    [0.58, 2],
    [0.7, 6],
  ]) {
    const [x, y] = from(t);
    fineChain(
      ctx,
      curve([
        [x, y],
        [(x + heart[0]) / 2 + bend, (y + heart[1]) / 2 + 3],
        [heart[0] + (x - heart[0]) * 0.28, heart[1] - 22],
      ]),
      { metal: METAL, extras: [small, green], every: 5, shadow: SHADOW },
    );
  }
  const fingers = [
    [86, 146, 0.5],
    [134, 176, 0.25],
    [195, 186, 0],
    [256, 176, -0.25],
    [304, 146, -0.5],
  ];
  const loop = hoop({ r: 10.5, thick: 1.7, material: METAL, rx: 1.02, rz: 0.06 });
  const stone = setStone({ r: 5.2, color: EMERALD, metal: METAL, cut: 'almond' });
  for (const [x, y, lean] of fingers) {
    const a = Math.atan2(y - heart[1], x - heart[0]);
    const start = [heart[0] + Math.cos(a) * 33, heart[1] + Math.sin(a) * 33];
    const mid = [(start[0] + x) / 2 + Math.sin(a) * 5 * Math.sign(lean), (start[1] + y) / 2 - 2 + Math.abs(lean) * 12];
    fineChain(ctx, curve([start, mid, [x, y - 6]]), { metal: METAL, extras: [small, green, small], every: 6, shadow: SHADOW });
    loop.draw(ctx, x, y + 5, { shadow: SHADOW });
    stone.draw(ctx, x, y - 2, { rot: lean * 0.5, shadow: SHADOW });
    large.draw(ctx, x, y + 17.4, { shadow: SHADOW });
  }
  band.sprite.draw(ctx, ...top, { shadow: SHADOW });
  const round = setStone({ r: 4.6, color: EMERALD, metal: METAL });
  const ruby = setStone({ r: 3.4, color: '#b3132f', metal: METAL });
  for (let i = 0; i < 9; i++) {
    const [x, y] = band.at(0.1 + i * 0.1, 0.5);
    (i % 2 ? ruby : round).draw(ctx, x + top[0], y + top[1]);
  }
  for (let i = 0; i < 31; i++) {
    const [x, y] = band.at(0.05 + i * 0.03, 1);
    small.draw(ctx, x + top[0], y + top[1] + 3.2, { shadow: SHADOW });
  }
  medallion(ctx, ...heart);
  glint(ctx, heart[0] - 4, heart[1] - 5, 13, { alpha: 0.8 });
  glint(ctx, 134, 32, 8, { alpha: 0.7 });
}

function glass({ ctx }) {
  const cast = { dx: 4, dy: 6, blur: 3.4, alpha: 0.5, color: '#3c7a4a' };
  const clear = (color, lift = 0) =>
    solid(color, { shade: '#03402a', light: '#9ff0c4', metal: 0.62, contrast: 1.5, gloss: 60, shine: 0.9, occlude: 0.35, lift });
  const bangles = [
    hoop({ r: 46, thick: 2.5, material: clear('#0b8a55'), studs: 40, stud: METAL, rx: 0.98, rz: 0.1 }),
    hoop({ r: 46, thick: 2.2, material: METAL, twist: 1, rx: 0.98, rz: 0.1 }),
    hoop({ r: 46, thick: 2.7, material: clear('#12a468', 0.08), rx: 0.98, rz: 0.1 }),
  ];
  const pile = (x, y, order, lean) => order.forEach((k, i) => bangles[k].draw(ctx, x + i * lean, y - i * 5.2, { shadow: cast }));
  pile(40, 432, [2, 0, 1, 0, 2, 1, 0, 2, 1], 0.9);
  pile(356, 446, [0, 1, 2, 0, 1], -0.8);
  const r = rng(3);
  for (const [x, y, size] of [
    [330, 404, 25],
    [108, 462, 15],
    [286, 470, 12],
  ]) {
    const rimRing = relief({ x: x - size - 8, y: y - size - 8, w: size * 2 + 16, h: size * 2 + 16, ss: 3 })
      .raise((g) => mandala(g, { x, y, r: size + 6, rings: [{ kind: 'petal', n: Math.round(size * 0.9), r0: 0.66, r1: 1, width: 1.05 }] }), {
        height: 1.3,
        bevel: 1.4,
      })
      .raise((g) => dot(g, x, y, size + 1.6), { height: 1.6, bevel: 1.5 })
      .engrave((g) => dot(g, x, y, size - 1.4), { depth: 1, bevel: 0.5 });
    rimRing.render(METAL, { reach: 4 }).draw(ctx, 0, 0, { shadow: SHADOW });
    mirrorDisc({ r: size - 1.6, seed: r.int(1, 9) }).draw(ctx, x, y);
    glint(ctx, x - size * 0.45, y - size * 0.5, size * 0.6, { alpha: 0.7 });
  }
}

export const layers = [
  { name: 'back', draw: page },
  { name: 'glass', draw: glass, shadowOn: 'back', lightOn: 'back' },
  { name: 'jewel', draw: ornament, shadowOn: 'back', lightOn: 'back' },
];
