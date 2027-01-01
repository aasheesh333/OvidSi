// A street of painted havelis: two rose-pink walls of scalloped windows and white domes run towards a city gate under a turquoise sky.

import {
  W,
  archPath,
  border,
  bouquet,
  catenary,
  cloud,
  dome,
  finial,
  fiveflower,
  floret,
  garland,
  garlandFlowers,
  glow,
  gold,
  haze,
  jasmine,
  lattice,
  leaf,
  loosePetal,
  marbleStone,
  mirrored,
  moulding,
  paste,
  petalSkin,
  plumb,
  rectPath,
  relief,
  rng,
  rose,
  sheet,
  sky,
  skyline,
  solid,
  spray,
  tassel,
  silk,
  variants,
  vines,
} from '../kit/index.js';
import { camera, lay } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'rozha', ink: '#7a1238', nameBox: { x: 50, y: 32.5, w: 44 }, card: 'ivory' };

const see = camera({ y: 392, f: 400 });
const STREET = 197;
const FLOOR = 70;
const ROOF = -292;
const NEAR = 372;
const END = 1040;
const STOREYS = [-28, -116, -204, ROOF];
const PINK = '#e58a90';
const TOWERS = [860, 740, 620, 500, 380];
const TOWER = { depth: 62, out: 30 };

const pinkStone = (lift = 0) =>
  solid(PINK, { shade: '#9c3f58', light: '#ffc9c4', wrap: 0.4, occlude: 0.62, shadow: 0.45, shine: 0.03, lift });
const paint = [pinkStone(0.02), solid('#fff3ea', { shade: '#c58a92', wrap: 0.5, lift: 0.04 }), solid('#3b9ea2', { shine: 0.1 }), solid('#6d2440', { shade: '#3a0f26' }), gold.k18()];

/** A window with a scalloped head and a pierced screen, w x h units, painted in white. */
function windowFace(w, h, { foils = 7, cell = 15 } = {}) {
  const inset = w * 0.17;
  const opening = archPath({ kind: 'multifoil', x: w / 2, top: h * 0.2, bottom: h * 0.68, w: w - inset * 2, rise: w * 0.3, foils });
  const face = relief({ x: 0, y: 0, w, h, ss: 2 })
    .raise(rectPath(-4, -4, w + 8, h + 8), { height: 0.5, bevel: 0.1, material: 3 })
    .raise(
      (g) => {
        g.clip(new Path2D(opening));
        g.lineWidth = 1.5;
        lattice(g, { x: 0, y: 0, w, h, kind: 'star8', cell });
      },
      { height: 1.2, bevel: 0.7, material: 0 },
    )
    .raise(`${rectPath(-4, -4, w + 8, h + 8)}${opening}`, { height: 3.4, bevel: 0.9, edge: 'soft', material: 0 })
    .mould(opening, [{ w: 1.8, h: 4.8, shape: 'bead', material: 1 }, { w: 1, h: 3.9 }, { w: 1.3, h: 4.6, shape: 'bead', material: 1 }], { material: 0 })
    .raise(rectPath(-4, h * 0.71, w + 8, 2.4), { height: 1.8, bevel: 1.2, material: 1, inside: true })
    .raise(rectPath(-4, h - 3.4, w + 8, 4), { height: 2, bevel: 1.6, material: 1, inside: true })
    .raise(rectPath(-4, -1, w + 8, 5), { height: 2, bevel: 1.6, material: 1, inside: true })
    .inlay((g) => border(g, { x: 0, y: 5, w, h: 5, kind: 'petals' }), 1);
  for (const x of w > 40 ? [w * 0.2, w * 0.5, w * 0.8] : [w / 2]) {
    face.inlay((g) => floret(g, { x, y: h * 0.84, r: h * 0.07, petals: 8 }), 1).inlay((g) => floret(g, { x, y: h * 0.84, r: h * 0.03, petals: 5 }), 2);
  }
  if (w > 40)
    for (const x of [w * 0.14, w * 0.86]) face.inlay((g) => floret(g, { x, y: h * 0.19, r: 4, petals: 6 }), 1);
  return face.render(paint, { reach: 5 }).canvas;
}

/** The long flat wall behind the towers: arcade below, painted flowers above. Runs from the near end (x = 0) to the gate. */
function longWall() {
  const w = END - NEAR;
  const h = FLOOR - ROOF;
  const y = (v) => v - ROOF;
  const wall = relief({ x: 0, y: 0, w, h, ss: 1 }).raise(rectPath(-4, -4, w + 8, h + 8), { height: 3, bevel: 0.4, material: 0 });
  const white = { height: 1.8, bevel: 1.4, material: 1, inside: true };
  for (const level of STOREYS.slice(0, 3)) wall.raise(rectPath(-4, y(level), w + 8, 4), white).raise(rectPath(-4, y(level) + 7, w + 8, 1.6), white);
  wall.raise(rectPath(-4, 0, w + 8, 5), white).raise((g) => border(g, { x: 0, y: 6, w, h: 9, kind: 'petals' }), white);
  for (const at of TOWERS) {
    const x = at - NEAR - 29; // the middle of the strip of wall before each tower
    for (const [i, level] of STOREYS.slice(1).entries()) {
      const top = y(level) + 15;
      const panel = archPath({ kind: 'multifoil', x, top: top + 4, bottom: top + 66, w: 36, rise: 16, foils: 5 });
      wall.engrave(panel, { depth: 1.2, bevel: 0.8 }).mould(panel, [{ w: 1.2, h: 4, shape: 'bead', material: 1 }], { material: 1 });
      // a painted flowering plant
      const stem = (g) => {
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(x, top + 62);
        g.lineTo(x, top + 26);
        for (const [s, t] of [[1, 46], [-1, 40]]) {
          g.moveTo(x, top + t + 8);
          g.quadraticCurveTo(x + s * 10, top + t + 4, x + s * 11, top + t - 6);
        }
        g.stroke();
      };
      wall.inlay(stem, 2);
      for (const [dx, dy, r] of [[0, 22, 6.4], [11, 38, 4.6], [-11, 32, 4.6]]) wall.inlay((g) => floret(g, { x: x + dx, y: top + dy, r, petals: 7, rot: i }), 1);
    }
    const door = archPath({ kind: 'multifoil', x: x + 46, top: y(-10), bottom: h + 4, w: 66, rise: 28, foils: 7 });
    wall.engrave(door, { depth: 2.4, bevel: 1 }).inlay(door, 3).mould(door, moulding('slim', 6, 5).map((s) => ({ ...s, material: 1 })));
  }
  return wall.render(paint, { reach: 6 }).canvas;
}

/** One side of the street, drawn from the gate towards us. */
function side(ctx, sign, wall, faces) {
  const at = (X, Y, Z) => see(sign * X, Y, Z).slice(0, 2);
  const fill = (points, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    ctx.closePath();
    ctx.fill();
  };
  // A face standing along the street (fixed X) or across it (fixed Z); the texture is turned so that its light stays on the left.
  const alongStreet = (picture, X, y0, y1, z0, z1) => {
    const [a, b] = sign < 0 ? [z0, z1] : [z1, z0];
    lay(ctx, picture, [at(X, y0, a), at(X, y0, b), at(X, y1, b), at(X, y1, a)]);
  };
  const across = (picture, Z, y0, y1, x0, x1) => {
    const [a, b] = sign < 0 ? [x1, x0] : [x0, x1];
    lay(ctx, picture, [at(a, y0, Z), at(b, y0, Z), at(b, y1, Z), at(a, y1, Z)]);
  };
  const shade = sign < 0 ? 'rgba(96,30,104,.5)' : 'rgba(255,222,160,.2)';
  const facing = sign < 0 ? 'rgba(255,214,190,.05)' : 'rgba(118,34,92,.3)';
  alongStreet(sign < 0 ? wall : flipped(wall), STREET, ROOF, FLOOR, NEAR, END);
  fill([at(STREET, ROOF, NEAR), at(STREET, ROOF, END), at(STREET, FLOOR, END), at(STREET, FLOOR, NEAR)], shade);
  const ball = dome({ r: 27, onion: 0.9, ribs: 16, material: marbleStone({ lift: sign < 0 ? -0.05 : 0.02 }) });
  const spike = finial({ h: 24, material: gold.k22() });
  const inner = STREET - TOWER.out;
  for (const z of TOWERS) {
    const far = z + TOWER.depth;
    const lip = 6;
    const k = 400 / (z + TOWER.depth / 2);
    // soft shade where the tower meets the wall, on the near side
    for (let i = 0; i < 6; i++) fill([at(STREET, ROOF, z - i * 3), at(STREET, ROOF, z), at(STREET, STOREYS[0], z), at(STREET, STOREYS[0], z - i * 3)], 'rgba(96,24,62,.07)');
    // the bracket below
    fill([at(inner, STOREYS[0], z), at(inner, STOREYS[0], far), at(STREET, STOREYS[0] + 30, far), at(STREET, STOREYS[0] + 30, z)], sign < 0 ? '#9a4a68' : '#c76f7c');
    fill([at(inner, STOREYS[0], z), at(STREET, STOREYS[0], z), at(STREET, STOREYS[0] + 30, z)], sign < 0 ? '#c4707f' : '#a8526c');
    for (let i = 0; i < 3; i++) {
      const y1 = STOREYS[i];
      const y0 = STOREYS[i + 1];
      alongStreet(faces.wide, inner, y0, y1, z, far);
      fill([at(inner, y0, z), at(inner, y0, far), at(inner, y1, far), at(inner, y1, z)], shade);
      across(faces.narrow, z, y0, y1, inner, STREET);
      fill([at(inner, y0, z), at(STREET, y0, z), at(STREET, y1, z), at(inner, y1, z)], facing);
      // the eave: its shadow, its underside, its edge
      fill([at(inner, y0, z), at(inner, y0, far), at(inner, y0 + 15, far), at(inner, y0 + 15, z)], 'rgba(92,20,60,.28)');
      fill([at(inner, y0, z), at(STREET, y0, z), at(STREET, y0 + 12, z), at(inner, y0 + 12, z)], 'rgba(92,20,60,.24)');
      fill([at(inner - lip, y0, z - lip), at(inner - lip, y0, far), at(STREET, y0, far), at(STREET, y0, z - lip)], '#a04a62');
      fill([at(inner - lip, y0 - 5, z - lip), at(inner - lip, y0 - 5, far), at(inner - lip, y0, far), at(inner - lip, y0, z - lip)], sign < 0 ? '#d9a6b4' : '#fff6ea');
      fill([at(inner - lip, y0 - 5, z - lip), at(STREET, y0 - 5, z - lip), at(STREET, y0, z - lip), at(inner - lip, y0, z - lip)], sign < 0 ? '#fbe6de' : '#ecc3c2');
    }
    const [dx, dy] = at(inner + TOWER.out * 0.42, ROOF - 5, z + TOWER.depth * 0.4);
    ball.draw(ctx, dx, dy, { scale: k, shadow: { dx: 2, dy: 1, blur: 2, alpha: 0.2, color: '#7a2a50' } });
    spike.draw(ctx, dx, dy - 46 * k, { scale: k });
    // air: the far towers sink into the haze
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    fill([[0, 0], [W, 0], [W, 560], [0, 560]], `rgba(255,222,216,${0.13 * (z / 860) ** 2})`);
    ctx.restore();
  }
}
const flipped = (canvas) => {
  const s = sheet(canvas.width / 2, canvas.height / 2);
  s.translate(canvas.width / 2, 0);
  s.scale(-1, 1);
  s.drawImage(canvas, 0, 0, canvas.width / 2, canvas.height / 2);
  return s.canvas;
};

function heaven({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#3fa3c4', '#74c3d6', '#a6dde2', '#cdeeea', '#fdeee0', '#ffdcd0'],
      clouds: 0.5,
      cloudLight: '#ffffff',
      cloudShade: '#9fd0dc',
      horizon: 372,
      sun: { x: 60, y: 60, r: 260, color: '#fff2c8', power: 0.4 },
    }),
  );
  cloud(ctx, { x: 128, y: 276, w: 110, h: 24, color: '#ffffff', shade: '#cfe4e6', alpha: 0.7, seed: 6 });
  cloud(ctx, { x: 268, y: 262, w: 120, h: 22, color: '#ffffff', shade: '#cfe4e6', alpha: 0.6, seed: 9 });
  glow(ctx, W / 2, 180, 130, '#e9fbf7', 0.42);
  // pigeons, far off
  const rand = rng(5);
  for (let i = 0; i < 17; i++) {
    const x = rand.around(150 + (i % 2) * 96, 46);
    const y = rand.around(262, 20);
    const s = rand.range(1.5, 3);
    ctx.fillStyle = i % 3 ? '#ffffff' : '#5f7f92';
    ctx.beginPath();
    ctx.moveTo(x - s * 1.5, y - s * rand.range(0.3, 0.9));
    ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.5, x, y);
    ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.6, x + s * 1.5, y - s * rand.range(0.2, 0.8));
    ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.1, x + s * 0.2, y + s * 0.34);
    ctx.quadraticCurveTo(x - s * 0.5, y, x - s * 1.5, y - s * 0.6);
    ctx.fill();
  }
}

/** The gate that closes the street, seen from the front. */
function gate(ctx) {
  const base = 421;
  const arch = archPath({ kind: 'multifoil', x: W / 2, top: 350, bottom: base + 2, w: 44, rise: 24, foils: 9 });
  skyline(ctx, { kind: 'town', x: 150, y: base, w: 90, h: 46, color: '#eeb0ac', light: '#ffe6da', dark: '#c98490', windows: null, seed: 3 });
  haze(ctx, { y: 350, h: 72, color: '#fff0e2', alpha: 0.8, peak: 0.6 });
  const steps = `M112 ${base}V300H130V292H148V282H166V272C178 272 186 266 195 260C204 266 212 272 224 272V282H242V292H260V300H278V${base}Z`;
  const white = { bevel: 0.7, material: 1, inside: true };
  const front = relief({ x: 108, y: 254, w: 174, h: 170, ss: 3 }).raise(`${steps}${arch}`, { height: 3, bevel: 0.8, material: 0 });
  // corner turrets, the framed portal, string courses
  for (const x of [114, 260]) front.raise(rectPath(x, 290, 16, 140), { height: 3, bevel: 5, inside: true });
  front.raise(`${rectPath(151, 338, 88, 90)}${arch}`, { height: 2.4, bevel: 0.8, inside: true });
  front.raise(`${rectPath(151, 338, 88, 90)}${rectPath(153, 340, 84, 90)}`, { height: 1, ...white });
  const spandrel = 'M155 342H194V346C186 354 176 356 172 372V384H155Z';
  front.inlay((g) => mirrored(g, (q) => vines(q, spandrel, { box: { x: 155, y: 342, w: 40, h: 42 }, start: [158, 380], radius: [2, 8], stem: 0.9, seed: 3, petals: 6 })), 1);
  front.mould(arch, [{ w: 1, h: 7, shape: 'bead', material: 1 }, { w: 2.4, h: 6.4, shape: 'cove' }, { w: 1.1, h: 7, shape: 'bead', material: 1 }], { material: 0 });
  const niches = [[284, 5, 15], [306, 9, 15], [322, 9, 15]].flatMap(([y, n, gap]) => Array.from({ length: n }, (_, i) => [W / 2 + (i - (n - 1) / 2) * gap, y, 8, 11]));
  for (const s of [-1, 1]) for (const y of [348, 384]) niches.push([W / 2 + s * 54, y, 11, 26]);
  for (const [x, y, w, h] of niches) {
    const hole = archPath({ kind: 'multifoil', x, top: y + w * 0.25, bottom: y + h, w, rise: w * 0.5, foils: 5 });
    front.engrave(hole, { depth: 2, bevel: 0.5 }).inlay(hole, 3).mould(hole, [{ w: 1.1, h: 4, shape: 'bead', material: 1 }]);
  }
  for (const y of [300, 319, 335]) front.raise(rectPath(108, y, 174, 1.5), { height: 1.3, ...white });
  front.keep(`${steps}${arch}`);
  front.render(paint, { reach: 5 }).draw(ctx, 0, 0);
  // Sun from the upper left: the houses on that side throw their shade up the gate.
  ctx.save();
  ctx.clip(new Path2D(`${steps}${arch}`), 'evenodd');
  const dusk = ctx.createLinearGradient(120, 420, 196, 330);
  dusk.addColorStop(0, 'rgba(126,40,100,.44)');
  dusk.addColorStop(0.72, 'rgba(126,40,100,.30)');
  dusk.addColorStop(0.8, 'rgba(126,40,100,0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(100, 250, 190, 180);
  ctx.restore();
  const small = dome({ r: 8, onion: 0.9, ribs: 12, material: marbleStone() });
  const spike = finial({ h: 9, material: gold.k22() });
  for (const [x, y, k] of [[123, 300, 0.9], [157, 282, 0.8], [W / 2, 262, 1.15], [233, 282, 0.8], [267, 300, 0.9]]) {
    small.draw(ctx, x, y, { scale: k });
    spike.draw(ctx, x, y - 13.5 * k, { scale: k });
  }
  haze(ctx, { y: 290, h: 134, color: '#ffe6de', alpha: 0.2, peak: 0.9 });
}

/** Rose petals blown along the street. */
function fallen(ctx) {
  const petals = variants(5, (i) => loosePetal({ size: 7, seed: i, material: petalSkin('#c93570', i % 2 ? '#ffc4d6' : '#f284aa') }));
  const rand = rng(2);
  for (let i = 0; i < 40; i++) {
    const y = rand.range(436, 556);
    petals[i % 5].draw(ctx, rand.range(4, 386), y, { scale: 0.5 + (y - 430) / 150, sy: 0.3 + (y - 430) / 260, rot: rand.range(-0.5, 0.5), shadow: { dx: 1, dy: 1.2, blur: 1, alpha: 0.3 } });
  }
}

/** Paving in perspective, with the shade of the left-hand houses across it. */
function street(ctx) {
  const paving = sheet(400, 660);
  const rand = rng(4);
  for (let j = 0; j < 22; j++)
    for (let i = 0; i < 11; i++) {
      paving.fillStyle = `hsl(${rand.range(8, 16)} ${rand.range(44, 56)}% ${rand.range(76, 82)}%)`;
      paving.fillRect(i * 40 - (j % 2) * 20 + 0.6, j * 30 + 0.6, 38.8, 28.8);
    }
  const p = (X, Z) => see(X, FLOOR, Z).slice(0, 2);
  ctx.fillStyle = '#c98f8c';
  ctx.fillRect(0, 418, W, 150);
  lay(ctx, paving, [p(-STREET, END), p(STREET, END), p(STREET, 160), p(-STREET, 160)]);
  const dusk = ctx.createLinearGradient(60, 0, 300, 0);
  dusk.addColorStop(0, 'rgba(120,44,104,.46)');
  dusk.addColorStop(0.62, 'rgba(120,44,104,.34)');
  dusk.addColorStop(0.7, 'rgba(120,44,104,0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 418, W, 150);
}

function houses({ ctx }) {
  gate(ctx);
  street(ctx);
  const wall = longWall();
  const faces = { wide: windowFace(62, 88), narrow: windowFace(30, 88, { foils: 5, cell: 12 }) };
  side(ctx, -1, wall, faces);
  side(ctx, 1, wall, faces);
  fallen(ctx);
}

function blossom({ ctx }) {
  const shadow = { dx: 2, dy: 3.4, blur: 2.6, alpha: 0.34, color: '#5c1638' };
  const strings = garlandFlowers({ size: 6, seed: 3, orange: '#e2447c', yellow: '#ffd3de', red: '#c41f5f', green: '#4d8058' });
  garland(ctx, catenary([-10, 20], [W + 10, 20], 46), strings, { pattern: 'wwwwwwoyo', step: 6.4, rows: 2, shadow });
  garland(ctx, catenary([-10, -8], [W + 10, -8], 34), strings, { pattern: 'wwwwwwwwo', step: 6, rows: 1, shadow });
  const bougain = variants(6, (i) =>
    fiveflower({ size: 10, seed: i + 2, base: ['#b0155a', '#d22c74', '#e55a92'][i % 3], tip: ['#f0629b', '#f78db5', '#ffc4d8'][i % 3], tilt: 0.2 + 0.08 * i, turn: 0.3 * ((i % 3) - 1), roll: i }),
  );
  const white = variants(3, (i) => jasmine({ size: 9, seed: i, roll: i * 0.7, turn: 0.3 * (i - 1) }));
  const big = variants(3, (i) => rose({ size: 21 - i * 2, base: ['#c02463', '#dd6f93', '#c02463'][i], tip: ['#f59ab9', '#ffe6ea', '#f59ab9'][i], seed: i + 2, roll: i, tilt: 0.35, turn: 0.3 * (i - 1) }));
  const green = variants(6, (i) => leaf({ size: 27, kind: 'plain', color: ['#4e8a5c', '#3d7553', '#6b9c62'][i % 3], seed: i, bend: 0.2 * (i - 2.5), turn: 0.24 * (i - 2.5) }));
  mirrored(ctx, (g, s) => {
    const rand = rng(s > 0 ? 4 : 9);
    for (const [x, y, rot, length, bend] of [
      [6, 10, 2.9, 150, 0.16],
      [22, 6, 2.5, 110, 0.5],
      [40, 2, 2.05, 92, 0.6],
      [70, -2, 1.8, 80, 0.5],
      [-2, 60, 2.95, 120, 0.12],
    ]) {
      spray(g, green, { x, y, rot, length, bend, pairs: 7, rand, stem: '#6e5a48', shadow, buds: { sprites: bougain, chance: 0.5 } });
    }
    bouquet(
      g,
      [
        { sprite: bougain[0], x: 74, y: 20, scale: 1 },
        { sprite: white[0], x: 92, y: 12 },
        { sprite: bougain[2], x: 10, y: 84 },
        { sprite: white[1], x: 22, y: 64 },
        { sprite: bougain[4], x: 38, y: 50 },
        { sprite: big[1], x: 50, y: 20 },
        { sprite: big[2], x: 10, y: 46 },
        { sprite: big[0], x: 22, y: 18, scale: 1.15 },
        { sprite: bougain[3], x: 8, y: 112, scale: 0.86 },
        { sprite: bougain[1], x: 58, y: 44, scale: 0.86 },
      ],
      { shadow },
    );
    for (const [x, y, l] of [[112, 48, 26], [150, 58, 20]]) {
      const drop = plumb(x, y, l, 0.5);
      garland(g, drop, strings, { pattern: 'w', step: 5, shadow });
      tassel({ h: 17, cord: 3, material: silk('#1f8e94'), head: gold.k22() }).draw(g, ...drop.at(-1), { shadow });
    }
  });
}

export const layers = [
  { name: 'back', draw: heaven },
  { name: 'street', draw: houses, shadowOn: 'back' },
  { name: 'front', draw: blossom, shadowOn: 'street' },
];
