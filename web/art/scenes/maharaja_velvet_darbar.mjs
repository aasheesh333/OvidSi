// A throne hall at night: crimson velvet, turned gold columns, a round tasselled canopy with a chandelier, a gilded seat on its dais.

import {
  TAU,
  W,
  archPath,
  booti,
  border,
  chandelier,
  cloth,
  curtain,
  damask,
  dome,
  finial,
  floret,
  gem,
  glow,
  gold,
  lathe,
  mirrored,
  model,
  moulding,
  noise,
  palmette,
  paste,
  pillar,
  pose,
  rectPath,
  relief,
  rope,
  sheet,
  silk,
  solid,
  sparks,
  tassel,
  velvet,
  vignette,
  vines,
  water,
  zariBorder,
  hangFringe,
} from '../kit/index.js';
import { lay } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'cinzel', upper: true, ink: '#ffe9bf', nameBox: { x: 50, y: 41.4, w: 46 }, card: 'night' };

const BASE = 404;
const arch = archPath({ kind: 'multifoil', x: W / 2, top: 96, bottom: BASE, w: 206, rise: 96, foils: 11 });
const warmShadow = { dx: 4, dy: 6, blur: 6, alpha: 0.55, color: '#140205' };

/** Cloth hanging straight, in soft regular folds. */
function folds(x, y, w, h, count, depth, material, seed) {
  return model()
    .add(
      (u, v) => {
        const p = u * count + noise(u * 5, v * 1.4, seed) * 0.35;
        return [x + u * w, y + v * h, depth * Math.sin(p * TAU) + depth * 0.4 * Math.sin(p * TAU * 2 + 1)];
      },
      { grid: [260, 60], material, paint: (u, v, o) => (o.tone = noise(u * 30, v * 4, seed) * 0.05) },
    )
    .render({ reach: depth * 2, inPlace: true });
}

function hall({ ctx }) {
  paste(ctx, damask(cloth({ color: '#6d0d20' }), (g, c) => palmette(g, { size: c * 0.52, y: c * 0.2 }), { cell: 40, alpha: 0.2, color: '#d99a4a' }));
  folds(84, 90, 222, BASE - 88, 11, 5, velvet('#7c0f24', { lift: -0.1, sheen: 0.22 }), 3).draw(ctx);
  glow(ctx, W / 2, 236, 190, '#c8323c', 0.3);

  const gild = gold.k22({ lift: -0.04 });
  const red = solid('#7a0f22', { shade: '#2c0410', light: '#c43a48', wrap: 0.3 });
  const wall = relief({ x: 0, y: -4, w: W, h: 414 })
    .raise(`${rectPath(64, -10, 262, 430)}${arch}`, { height: 3, bevel: 1, material: 1 })
    .mould(arch, moulding('royal', 13, 7).map((s) => ({ ...s, material: 0 })));
  const spandrel = 'M76 84H195V86C150 92 112 120 86 168V206H76Z';
  wall.raise((g) => mirrored(g, (q) => vines(q, spandrel, { box: { x: 74, y: 82, w: 122, h: 126 }, start: [80, 200], radius: [3.4, 15], groove: 0.5, stem: 1.5, seed: 5 })), {
    height: 2.2,
    bevel: 1.5,
    material: 0,
    inside: true,
  });
  wall
    .raise(rectPath(-4, 384, W + 8, 24), { height: 2.4, bevel: 1.2, material: 1 })
    .raise((g) => border(g, { x: -2, y: 389, w: W + 4, h: 10, kind: 'petals' }), { height: 1.6, bevel: 1.6, material: 0, inside: true })
    .raise(rectPath(-4, 383, W + 8, 2.6), { height: 1.6, bevel: 1.3, material: 0, inside: true })
    .cut(arch);
  wall.render([gild, red], { reach: 11 }).draw(ctx, 0, 0, { shadow: warmShadow });

  const shaft = pillar({ style: 'mughal', h: 330, r: 10.5, material: gold.k22() });
  const far = pillar({ style: 'mughal', h: 330, r: 9.4, material: gold.k22({ lift: -0.1 }) });
  for (const x of [86, W - 86]) far.draw(ctx, x, BASE + 2, { scale: 0.9, shadow: { ...warmShadow, dx: 7 } });
  // Warm air, and the dark of the hall away from the lamps.
  glow(ctx, W / 2, 150, 210, '#ff9a3c', 0.3);
  glow(ctx, W / 2, 350, 150, '#ff8a3a', 0.24);
  water(ctx, { y: BASE, color: '#4b0d18', deep: '#14030a', alpha: 0.42, ripple: 0.06, glints: 0, from: 80 });
  carpet(ctx);
  dais(ctx);
  throne().draw(ctx, W / 2, 398, { scale: 0.86, shadow: { dx: 5, dy: 5, blur: 6, alpha: 0.6, color: '#140205' } });
  for (const x of [58, W - 58]) shaft.draw(ctx, x, 446, { scale: 1.16, shadow: { ...warmShadow, dx: 10, blur: 8 } });
  const rim = ctx.createLinearGradient(0, 0, W, 0);
  rim.addColorStop(0, 'rgba(18,2,10,.5)');
  rim.addColorStop(0.26, 'rgba(18,2,10,0)');
  rim.addColorStop(0.72, 'rgba(18,2,10,.05)');
  rim.addColorStop(1, 'rgba(18,2,10,.62)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, W, 560);
  const floor = ctx.createLinearGradient(0, 410, 0, 560);
  floor.addColorStop(0, 'rgba(16,2,8,0)');
  floor.addColorStop(1, 'rgba(16,2,8,.72)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 410, W, 150);
}

function carpet(ctx) {
  const s = sheet(200, 300);
  s.fillStyle = '#9c1530';
  s.fillRect(0, 0, 200, 300);
  s.fillStyle = s.strokeStyle = '#d9a244';
  for (const x of [5, 30, 168, 193]) s.fillRect(x, 0, x === 5 || x === 193 ? 2.6 : 1.4, 300);
  for (const x of [18, 182]) for (let y = 10; y < 300; y += 21) floret(s, { x, y, r: 7.5, petals: 8 });
  s.globalAlpha = 0.5;
  for (let j = 0; j < 8; j++) for (const x of j % 2 ? [66, 134] : [100]) palmette(s, { x, y: 24 + j * 38, size: 24 });
  lay(ctx, s, [
    [138, 418],
    [252, 418],
    [356, 560],
    [34, 560],
  ]);
}

function dais(ctx) {
  const stone = solid('#3c0a16', { shade: '#16030a', light: '#8c2a34', shine: 0.25, gloss: 30 });
  const steps = relief({ x: 84, y: 388, w: 222, h: 34 });
  for (const [x, y, h] of [
    [98, 394, 12],
    [88, 405, 14],
  ])
    steps
      .raise(rectPath(x, y, W - 2 * x, h), { height: 2, bevel: 0.8, material: 0 })
      .raise(rectPath(x, y, W - 2 * x, 2), { height: 1.4, bevel: 1, material: 1, inside: true })
      .raise((g) => border(g, { x: x + 2, y: y + 4, w: W - 2 * x - 4, h: 5, kind: 'diamonds' }), { height: 0.9, bevel: 0.9, material: 1, inside: true });
  steps.render([stone, gold.k22()]).draw(ctx, 0, 0, { shadow: { dx: 2, dy: 5, blur: 5, alpha: 0.6, color: '#0c0106' } });
}

/** A seat for two, its foot at the origin: carved gilt frame, buttoned velvet, rolled arms. */
function throne() {
  const back = 'M-58 -34V-62C-58 -76 -46 -80 -36 -76C-32 -90 -16 -94 0 -104C16 -94 32 -90 36 -76C46 -80 58 -76 58 -62V-34Z';
  const pad = 'M-51 -34V-60C-51 -70 -42 -73 -32 -68C-28 -82 -14 -86 0 -93C14 -86 28 -82 32 -68C42 -73 51 -70 51 -60V-34Z';
  const buttons = [];
  for (let j = 0; j < 5; j++) for (let i = -4; i <= 4; i++) buttons.push([i * 13 + (j % 2) * 6.5, -40 - j * 10.5]);
  const r = relief({ x: -72, y: -122, w: 144, h: 124, ss: 3 });
  r.raise(back, { height: 5, bevel: 3, material: 0 })
    .engrave(pad, { depth: 2, bevel: 1 })
    .raise(pad, { height: 5, bevel: 9, edge: 'cushion', material: 1, inside: true });
  for (const [x, y] of buttons)
    r.engrave(
      (g) => {
        g.clip(new Path2D(pad));
        g.beginPath();
        g.arc(x, y, 5.4, 0, TAU);
        g.fill();
      },
      { depth: 2, bevel: 5.4 },
    ).raise(
      (g) => {
        g.clip(new Path2D(pad));
        g.beginPath();
        g.arc(x, y, 1, 0, TAU);
        g.fill();
      },
      { height: 1, bevel: 1, material: 0, inside: true },
    );
  r.raise((g) => palmette(g, { x: 0, y: -101, size: 19, leaves: 7, groove: 0.5 }), { height: 4, bevel: 1.4, material: 0 });
  for (const x of [-50, 50])
    r.raise((g) => floret(g, { x, y: -73, r: 8, petals: 8 }), { height: 3, bevel: 1.6, material: 0, inside: true });
  // seat cushion, front rail, feet
  r.raise(rectPath(-58, -40, 116, 15, 6), { height: 11, bevel: 6, edge: 'cushion', material: 1, flatten: 4 })
    .raise(rectPath(-62, -26, 124, 13, 2), { height: 10, bevel: 2, material: 0, flatten: 3 })
    .raise((g) => border(g, { x: -58, y: -24, w: 116, h: 9, kind: 'wave' }), { height: 1.6, bevel: 1, material: 0, inside: true });
  for (const x of [-56, -19, 19, 56])
    r.raise(`M${x - 5} -14H${x + 5}C${x + 6} -8 ${x + 2} -6 ${x + 3} -2L${x + 4} 0H${x - 4}L${x - 3} -2C${x - 2} -6 ${x - 6} -8 ${x - 5} -14Z`, { height: 7, bevel: 2.4, material: 0 });
  // rolled arms seen from the front
  for (const s of [-1, 1]) {
    r.raise(rectPath(s * 62 - 6, -48, 12, 38, 3), { height: 13, bevel: 4, material: 1, flatten: 3 });
    r.raise((g) => {
      g.beginPath();
      g.arc(s * 62, -50, 8.6, 0, TAU);
      g.fill();
    }, { height: 15, bevel: 3, material: 0, flatten: 3 }).raise((g) => floret(g, { x: s * 62, y: -50, r: 6, petals: 8 }), { height: 1.6, bevel: 1.2, material: 0, inside: true });
  }
  return r.render([gold.k22(), velvet('#b21a34', { lift: 0.02 })], { reach: 10 });
}

/** The round canopy: a pleated cone under a gold crown, a scalloped pelmet with woven border, fringe and tassels. */
function canopy(ctx) {
  const R = 150;
  const lip = 72;
  const turn = pose({ x: W / 2, rx: 0.16 });
  const skin = velvet('#a3142d', { sheen: 0.4, lift: -0.01 });
  const scallops = 14;
  const hem = (u) => 0.72 + 0.28 * Math.abs(Math.sin(u * scallops * Math.PI));
  const band = zariBorder('zari');
  model()
    .add(
      lathe(
        [
          [22, 12],
          [40, 24],
          [78, 42],
          [118, 58],
          [R, lip],
        ],
        { from: 0, sweep: 0.5, wave: (a, v) => (1.2 + 3.6 * v) * Math.sin(a * 44) },
      ),
      { grid: [900, 40], material: skin, move: turn },
    )
    .add(
      (u, v) => {
        const a = u * Math.PI;
        const r = R + 1 + 2.4 * Math.sin(a * 44) * (0.3 + v);
        return [r * Math.cos(a), lip + v * 36, r * Math.sin(a)];
      },
      {
        grid: [900, 40],
        material: skin,
        extra: [gold.k22()],
        move: turn,
        paint: (u, v, o) => {
          const edge = hem(u);
          o.hole = v > edge;
          const t = (v - edge + 0.42) / 0.3;
          if ((t > 0 && t < 1 && band(u * 20, t) > 0.4) || v > edge - 0.06) {
            o.material = 1;
            o.bump = 0.35;
          }
        },
      },
    )
    .render({ ss: 2, reach: 9, inPlace: true })
    .draw(ctx, 0, 0, { shadow: { dx: 4, dy: 11, blur: 9, alpha: 0.62, color: '#120104' } });
  const point = (u, v) => turn([(R + 2) * Math.cos(u * Math.PI), lip + v * 36, (R + 2) * Math.sin(u * Math.PI)]).slice(0, 2);
  const rim = [];
  for (let i = 0; i <= 60; i++) rim.push(point(i / 60, 0.02));
  rope(ctx, rim, { r: 2.3, twist: 1.2 });
  const line = [];
  for (let i = 560; i >= 0; i--) line.push(point(i / 560, hem(i / 560)));
  hangFringe(ctx, line, { length: 8, step: 4.6, material: gold.k22() });
  const drop = tassel({ h: 24, cord: 2, material: gold.k22(), head: gem('#a3142d') });
  for (let i = 1; i < scallops; i++) drop.draw(ctx, ...point(i / scallops, 0.72), { shadow: { dx: 2, dy: 3, blur: 2, alpha: 0.5, color: '#120104' }, scale: 0.72 + 0.28 * Math.sin((i / scallops) * Math.PI) });
  dome({ r: 27, onion: 0.35, ribs: 18, material: gold.k22() }).draw(ctx, W / 2, 24, { sy: 0.8, shadow: { dx: 3, dy: 4, blur: 4, alpha: 0.5, color: '#120104' } });
  finial({ h: 20, material: gold.k22() }).draw(ctx, W / 2, 0);
}

function front({ ctx }) {
  chandelier(ctx, { x: W / 2, y: 88, w: 132, chain: 14, arms: 10, strings: 3 });
  canopy(ctx);
  const cloth = silk('#98112a', { lift: -0.03, metal: 0.25 });
  const drape = { y: -16, w: 92, h: 590, folds: 6, depth: 6, foot: 62, ss: 3, material: cloth, trim: { weave: zariBorder('zari'), size: 0.17 }, body: { weave: booti(1.1), repeat: 3, rows: 15 } };
  curtain(ctx, { ...drape, x: -24, tie: { at: 0.56, w: 40 }, inner: 1, seed: 2, shadow: { dx: 7, dy: 6, blur: 8, alpha: 0.55, color: '#120104' } });
  curtain(ctx, { ...drape, x: W + 24 - 92, tie: { at: 0.56, w: 40 }, inner: -1, seed: 5, shadow: { dx: 5, dy: 6, blur: 8, alpha: 0.45, color: '#120104' } });
  const big = tassel({ h: 46, cord: 10, material: gold.k22() });
  for (const [x, y] of [[17, 312], [W - 17, 312]]) big.draw(ctx, x, y, { shadow: { dx: 3, dy: 4, blur: 3, alpha: 0.5, color: '#120104' } });
  vignette(ctx, { color: '#0c0107', alpha: 0.4, clear: 0.5 });
  sparks(ctx, { count: 34, box: [70, 110, 250, 290], color: '#ffd58a', size: [0.3, 0.8], avoid: [W / 2, 245, 105, 72] });
}

export const layers = [
  { name: 'back', draw: hall },
  { name: 'front', draw: front, shadowOn: 'back', lightOn: 'back' },
];
