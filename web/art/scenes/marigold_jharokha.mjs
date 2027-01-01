// Inside a sandstone balcony at sunrise: a bay of pierced screens, star-shaped sunlight on the stone, marigold ropes, a pink city in haze.

import {
  W,
  archPath,
  booti,
  border,
  catenary,
  cloud,
  floret,
  garland,
  garlandFlowers,
  glow,
  godRays,
  gold,
  haze,
  hills,
  lathe,
  lattice,
  leaf,
  loosePetal,
  marigold,
  mirrored,
  model,
  moulding,
  noise,
  paste,
  petalSkin,
  plumb,
  pose,
  rectPath,
  relief,
  rng,
  sandstone,
  sheet,
  silk,
  sky,
  skyline,
  tassel,
  variants,
  vines,
  zariBorder,
} from '../kit/index.js';
import { camera, lay } from '../kit/palace-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'yeseva', ink: '#7a1f1c', nameBox: { x: 50, y: 44, w: 45 }, card: 'ivory' };

const see = camera({ y: 300, f: 400 });
// The bay has three faces: the sides run in from the edges of the page to the narrower window at the back.
const NEAR = { half: 202, z: 400 };
const FAR = { half: 141, z: 480 };
const LENGTH = 100;
const FLOOR = 180;
const SPRING = -222;
const CROWN = -294;
const SHRINK = NEAR.z / FAR.z;
const opening = archPath({ kind: 'multifoil', x: W / 2, top: 104, bottom: 428, w: 196, rise: 84, foils: 11 });
/** A point of the left (side -1) or right wall: t from 0 near to 1 far, h above its face. */
const onWall = (side, t, y, h = 0) => see(side * (NEAR.half + (FAR.half - NEAR.half) * t - h * 0.8), y, NEAR.z + (FAR.z - NEAR.z) * t - h * 0.6);
const ROSE = '#d88a66';

function city({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#f3b79c', '#fbd3b4', '#fee7c9', '#fff1d8', '#ffdca8'],
      clouds: 0.3,
      cloudLight: '#fff6e6',
      cloudShade: '#efb49c',
      horizon: 372,
      sun: { x: 128, y: 296, r: 170, color: '#ffc877', power: 0.75 },
    }),
  );
  cloud(ctx, { x: 236, y: 150, w: 130, h: 22, color: '#fff6e6', shade: '#f3c3a6', alpha: 0.55, seed: 3 });
  glow(ctx, 128, 316, 30, '#fff3cf', 1);
  hills(ctx, { y: 372, height: 54, color: '#d99c86', air: '#fbdcb9', mist: 0.8, seed: 6, depth: 20 });
  skyline(ctx, { kind: 'palace', x: 176, y: 352, w: 118, h: 44, color: '#e0a18a', light: '#fbd9bb', dark: '#c98678', windows: null, alpha: 0.75, seed: 3 });
  haze(ctx, { y: 316, h: 44, color: '#ffe6c2', alpha: 0.8, peak: 0.95 });
  skyline(ctx, { kind: 'town', x: 80, y: 384, w: 230, h: 52, color: '#dc937b', light: '#fcd2b0', dark: '#b5695c', windows: null, seed: 11 });
  haze(ctx, { y: 344, h: 44, color: '#ffdfb8', alpha: 0.72, peak: 0.9 });
  skyline(ctx, { kind: 'town', x: 70, y: 432, w: 250, h: 74, color: '#cf7d68', light: '#f9c29d', dark: '#94483f', windows: '#ffd58a', seed: 23 });
  haze(ctx, { y: 380, h: 60, color: '#ffd9ad', alpha: 0.5, peak: 0.9 });
  glow(ctx, 128, 316, 120, '#ffe3a6', 0.5);
}

/** One side of the bay: a cusped window filled with star lattice above a carved panel. */
function sideWall() {
  const shape = archPath({ kind: 'multifoil', x: 50, top: -128, bottom: 62, w: 70, rise: 42, foils: 7 });
  const box = { x: 0, y: SPRING, w: LENGTH, h: FLOOR - SPRING };
  const panel = rectPath(18, 102, 64, 46);
  const wall = relief(box)
    .raise(`${rectPath(-10, SPRING - 10, LENGTH + 20, 430)}${shape}`, { height: 5, bevel: 1, edge: 'soft' })
    .mould(shape, [{ w: 1.3, h: 5, shape: 'bead', material: 1 }, ...moulding('stone', 9, 8)], { material: 0 })
    .raise(rectPath(-10, 80, LENGTH + 20, 6), { height: 3, bevel: 3, inside: true })
    .raise(rectPath(-10, -198, LENGTH + 20, 4), { height: 2.4, bevel: 2, inside: true })
    .raise((g) => border(g, { x: -6, y: -194, w: LENGTH + 10, h: 11, kind: 'petals' }), { height: 2, bevel: 2, inside: true })
    .engrave(rectPath(14, 98, 72, 54, 3), { depth: 2, bevel: 1.4 })
    .raise((g) => vines(g, panel, { box: { x: 18, y: 102, w: 64, h: 46 }, start: [50, 146], radius: [5, 20], groove: 0.5, seed: 7 }), {
      height: 2,
      bevel: 1.5,
      inside: true,
    });
  for (const x of [21, 79])
    wall.raise((g) => floret(g, { x, y: -122, r: 8, petals: 8 }), { height: 2, bevel: 1.6, inside: true });
  const screen = relief(box).raise(
    (g) => {
      g.clip(new Path2D(shape));
      g.lineWidth = 3;
      g.lineJoin = 'miter';
      lattice(g, { x: 10, y: -139, w: 80, h: 210, kind: 'star8', cell: 35 });
    },
    { height: 2, bevel: 1.5, edge: 'soft' },
  );
  return { wall, screen };
}

/** Sunlight that has come through a star lattice. */
function starLight(w, h, cell, arch) {
  const s = sheet(w, h);
  s.fillStyle = '#ffdf9c';
  s.fillRect(0, 0, w, h);
  s.globalCompositeOperation = 'destination-out';
  s.lineWidth = cell * 0.1;
  lattice(s, { x: 0, y: 0, w, h, kind: 'star8', cell });
  if (arch) {
    s.globalCompositeOperation = 'destination-in';
    s.fill(new Path2D(arch));
  }
  return s;
}

function bay({ ctx }) {
  const stone = sandstone(ROSE, { lift: -0.04 });
  const gild = gold.leaf({ lift: -0.06 });

  ctx.fillStyle = '#8d4a3d';
  ctx.fillRect(-2, -2, W + 4, 60);
  // The vault: a ribbed shell drawn in towards the window.
  const ribs = 34;
  model()
    .add(
      (u, v) => {
        const a = Math.PI * (1 - u);
        const flute = 6 * Math.abs(Math.sin(a * ribs * 0.5)) ** 0.7;
        const half = NEAR.half + (FAR.half - NEAR.half) * v;
        const bend = (n) => Math.sign(n) * Math.abs(n) ** 0.72;
        return see((half - flute) * bend(Math.cos(a)), SPRING + (CROWN - SPRING + flute) * bend(Math.sin(a)), NEAR.z + (FAR.z - NEAR.z) * v);
      },
      { grid: [620, 30], material: sandstone(ROSE, { lift: -0.06 }), paint: (u, v, o) => (o.tone = 0.14 - 0.3 * v) },
    )
    .render({ ss: 2, reach: 12, inPlace: true, clip: { x: -2, y: -2, w: W + 4, h: 220 } })
    .draw(ctx);

  for (const side of [-1, 1]) {
    const { wall, screen } = sideWall();
    const plane = (h) => {
      const [left, right] = side < 0 ? [0, 1] : [1, 0];
      return [
        [left, SPRING],
        [right, SPRING],
        [right, FLOOR],
        [left, FLOOR],
      ].map(([t, y]) => onWall(side, t, y, h).slice(0, 2));
    };
    const tone = side < 0 ? -0.14 : 0;
    const dark = sandstone(ROSE, { lift: tone - 0.2 });
    for (const h of [-5, -4, -3]) lay(ctx, screen.render(dark).canvas, plane(h));
    lay(ctx, screen.render(sandstone(ROSE, { lift: tone })).canvas, plane(-2));
    for (const h of [-2, -1]) lay(ctx, wall.render([dark, dark]).canvas, plane(h));
    lay(ctx, wall.render([sandstone(ROSE, { lift: tone }), gild]).canvas, plane(3));
  }

  // The far face with the great window.
  const half = FAR.half * SHRINK;
  const spring = 300 + SPRING * SHRINK;
  const crown = 300 + CROWN * SHRINK;
  const edge = [];
  for (let i = 0; i <= 80; i++) {
    const a = Math.PI * (1 - i / 80);
    edge.push(`${W / 2 + half * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.72} ${spring + (crown - spring) * Math.sin(a) ** 0.72}`);
  }
  const shell = `M${W / 2 - half} 440L${edge.join('L')}L${W / 2 + half} 440Z`;
  const spandrel = 'M84 190V122C86 84 118 66 192 62V76C176 98 138 94 116 124C100 146 96 166 94 190Z';
  const face = relief({ x: 60, y: 46, w: 270, h: 396 })
    .raise(`${shell}${opening}`, { height: 3, bevel: 1, edge: 'soft' })
    .raise(
      (g) => mirrored(g, (q) => vines(q, spandrel, { box: { x: 80, y: 60, w: 114, h: 132 }, start: [96, 92], radius: [3, 13], groove: 0.5, stem: 1.3, seed: 4 })),
      { height: 2, bevel: 1.4, inside: true },
    )
    .mould(opening, [{ w: 1.6, h: 2.6, shape: 'bead', material: 1 }, ...moulding('stone', 12, 6), { w: 1.2, h: 5, shape: 'bead', material: 1 }, { w: 1, h: 3, shape: 'slope' }], {
      material: 0,
    });
  face.render([stone, gild], { reach: 10 }).draw(ctx, 0, 0, { shadow: { dx: 3, dy: 5, blur: 4, alpha: 0.3, color: '#6b2a20' } });

  // The seat below the window.
  const seat = relief({ x: 0, y: 424, w: W, h: 140 });
  seat.raise(rectPath(-4, 476, W + 8, 90), { height: 3, bevel: 3 }).raise((g) => border(g, { x: -2, y: 481, w: W + 4, h: 15, kind: 'petals' }), {
    height: 2.4,
    bevel: 2.6,
    inside: true,
  });
  const top = ctx.createLinearGradient(0, 426, 0, 478);
  top.addColorStop(0, '#c67a5f');
  top.addColorStop(1, '#f0b592');
  ctx.fillStyle = top;
  ctx.fill(new Path2D(`M${W / 2 - half} 427H${W / 2 + half}L${W / 2 + NEAR.half} 478H${W / 2 - NEAR.half}Z`));
  seat.render(stone).draw(ctx, 0, 0, { shadow: { dx: 0, dy: -1, blur: 2, alpha: 0.25, color: '#6b2a20' } });

  light(ctx);
  cushions(ctx);
}

/** Shade the room, then let the sun in through the lattice on the left. */
function light(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const dusk = ctx.createLinearGradient(0, 0, W, 0);
  dusk.addColorStop(0, 'rgba(112,36,44,.42)');
  dusk.addColorStop(0.3, 'rgba(140,60,50,.12)');
  dusk.addColorStop(1, 'rgba(255,205,150,.14)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, W, 560);
  const stars = starLight(160, 190, 53, archPath({ kind: 'multifoil', x: 80, top: 12, bottom: 190, w: 138, rise: 76, foils: 7 }));
  const wall = (t, y) => onWall(1, t, y, 5).slice(0, 2);
  const beam = [wall(1.05, 38), wall(-0.15, 54), wall(-0.15, 206), wall(1.05, 172)];
  lay(ctx, stars, beam, { alpha: 0.9, blend: 'soft-light', blur: 0.5 });
  lay(ctx, stars, beam, { alpha: 0.42, blend: 'source-atop', blur: 0.35 });
  const floor = [
    [110, 428],
    [290, 428],
    [W - 8, 480],
    [70, 480],
  ];
  lay(ctx, starLight(300, 120, 50), floor, { alpha: 0.75, blend: 'source-atop', blur: 0.35 });
  glow(ctx, W / 2, 250, 190, '#ffd9a0', 0.34);
  godRays(ctx, { x: 60, y: 150, angle: 0.9, spread: 0.5, count: 7, length: 460, alpha: 0.26, color: '#ffe2ae', blur: 6 });
  ctx.restore();
}

function flowers({ ctx }) {
  const bloom = garlandFlowers({ size: 7.4, orange: '#f0780c', yellow: '#ffb81f', green: '#47752f' });
  const shadow = { dx: 2.4, dy: 4, blur: 3, alpha: 0.42, color: '#5a1c12' };
  const rope = { step: 7.4, rows: 2, shadow };
  const cord = { step: 9.6, rows: 1, shadow };
  // Every string hangs clear of the page's edge, because this layer sways.
  mirrored(ctx, (g, side) => {
    for (const [x, length, pattern] of [
      [61, 92, 'yyyyyyyyg'],
      [47, 150, 'oooooooog'],
      [32, 240, 'yyyyyyyyg'],
      [14, 388, 'ooooooyyyyyy'],
    ]) {
      const end = plumb(x, -8, length, side * 1.5);
      garland(g, end, bloom, { ...(x < 20 ? rope : cord), pattern, seed: x });
      tassel({ h: 24, cord: 4, material: silk('#b5202c'), head: gold.k22() }).draw(g, ...end.at(-1), { shadow });
    }
  });
  for (const [from, to, sag, pattern] of [
    [[-10, 6], [200, -12], 62, 'yyyyyyy'],
    [[190, -12], [400, 6], 62, 'yyyyyyy'],
    [[-12, -14], [200, -16], 42, 'ooooooo'],
    [[190, -16], [402, -14], 42, 'ooooooo'],
  ])
    garland(ctx, catenary(from, to, sag), bloom, { ...rope, pattern, seed: sag });
  // Where the swags meet: mango leaves, a short string and a few full blooms.
  const mango = variants(5, (i) => leaf({ size: 34, kind: 'mango', color: '#4b7a35', seed: i, bend: 0.14 * (i - 2), turn: 0.25 * (i - 2) }));
  for (const [i, rot] of [2.2, 4.1, 2.62, 3.68, 3.14].entries()) mango[i].draw(ctx, W / 2, 4, { rot, shadow });
  const big = variants(3, (i) => marigold({ size: 13, color: ['#f0780c', '#ffb81f', '#f0780c'][i], seed: i + 3, tilt: 0.2, turn: 0.25 * (i - 1) }));
  for (const [i, x, y] of [
    [0, 183, 2],
    [2, 208, 3],
    [1, 195, 14],
  ])
    big[i].draw(ctx, x, y, { shadow });
}

function cushions(ctx) {
  const shadow = { dx: 5, dy: 6, blur: 7, alpha: 0.5, color: '#4a1512' };
  const bolster = (color, turn, seed) => {
    const band = zariBorder('zari');
    const motif = booti(1.2);
    return model()
      .add(
        lathe([
          [0, -70],
          [10, -71],
          [22, -66],
          [26, -58],
          [27, 0],
          [26, 58],
          [22, 66],
          [10, 71],
          [0, 70],
        ], { wave: (a, v) => 0.7 * noise(v * 14, a * 2, seed) }),
        {
          grid: [120, 160],
          material: silk(color, { lift: -0.03 }),
          extra: [gold.k22()],
          move: pose({ rz: Math.PI / 2 + turn, rx: -0.1 }),
          paint: (u, v, o) => {
            const end = Math.min(v, 1 - v);
            const thread = end > 0.16 && end < 0.235 ? band(u * 7, (end - 0.16) / 0.075) > 0.4 : end > 0.26 && motif(u * 4, v * 5) > 0.5;
            if (thread) {
              o.material = 1;
              o.bump = 0.3;
            }
          },
        },
      )
      .render({ reach: 9 });
  };
  bolster('#b3222e', -0.06, 2).draw(ctx, 62, 492, { shadow });
  bolster('#d9730f', 0.05, 5).draw(ctx, 334, 494, { shadow });
  const petals = variants(5, (i) => loosePetal({ size: 6, seed: i, material: petalSkin('#c24a06', i % 2 ? '#ffb325' : '#f7861a') }));
  const rand = rng(9);
  for (let i = 0; i < 46; i++)
    rand.pick(petals).draw(ctx, rand.range(60, 340), rand.range(434, 474), { rot: rand.range(-0.6, 0.6), sy: 0.6, scale: 1, shadow: { dx: 0.8, dy: 1, blur: 0.8, alpha: 0.35 } });
}

export const layers = [
  { name: 'back', draw: city },
  { name: 'bay', draw: bay, shadowOn: 'back' },
  { name: 'front', draw: flowers, shadowOn: 'bay' },
];
