// A crimson wall painted with rice-paste alpona: a great lotus above, ears of rice below, white pith plaques hanging, conches at the foot.

import { TAU, W, fbm, glow, leaf, lotus, lotusBud, mirrored, paste, pixels, ramp, clamp, relief, solid, variants, vignette } from '../kit/index.js';
import { brush, conch, disc, paintedPetal, pithChain, pithFlower, riceEar } from '../kit/regional-kit.js';

export const look = { names: ['Ishita', '&', 'Dhruv'], font: 'great_vibes', ink: '#fff3e0', nameBox: { x: 50, y: 46, w: 52 }, card: 'night' };

const CROWN = { x: W / 2, y: -6 };

function wall({ ctx }) {
  const tones = ramp(['#33030c', '#6b0a18', '#96121f', '#b52529', '#d8553f']);
  paste(
    ctx,
    pixels(W, 560, (x, y) => {
      const light = 0.36 * (1 - Math.hypot((x - 110) / 330, (y - 120) / 430));
      const plaster = fbm(x * 0.018, y * 0.014, { seed: 6 }) * 0.1 + fbm(x * 0.2, y * 0.2, { octaves: 2, seed: 2 }) * 0.018;
      const k = Math.round(clamp(0.34 + light + plaster) * 255) * 3;
      return [tones[k], tones[k + 1], tones[k + 2]];
    }),
  );
  const paint = (g) => {
    crown(g);
    mirrored(g, garland);
    openLotus(g, W / 2, 408);
    hem(g);
  };
  // The paste stands a hair above the wall, so its edges catch the light.
  relief({ x: 0, y: 0, w: W, h: 560 })
    .raise(paint, { height: 0.34, bevel: 0.5 })
    .render(solid('#f4e6d3', { shade: '#b98d7f', light: '#fffaf0', wrap: 0.6, occlude: 0.3 }), { reach: 3 })
    .draw(ctx, 0, 0, { shadow: { dx: 0.5, dy: 0.8, blur: 0.6, alpha: 0.45, color: '#2c030b' } });
  glow(ctx, 90, 110, 210, '#ffb07a', 0.16);
  vignette(ctx, { color: '#1f0108', alpha: 0.62, clear: 0.46 });
}

const around = (g, n, turn, draw) => {
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(CROWN.x, CROWN.y);
    g.rotate(((i + turn) / n) * TAU);
    draw(i);
    g.restore();
  }
};
const circle = (g, r, width) => {
  g.lineWidth = width;
  g.beginPath();
  g.arc(CROWN.x, CROWN.y, r, 0, TAU);
  g.stroke();
};
/** The lotus that fills the top of the wall, ring by ring. */
function crown(g) {
  circle(g, 28, 2);
  around(g, 24, 0, () => disc(g, 0, -33.6, 1.5));
  circle(g, 39, 1.2);
  around(g, 16, 0, (i) => {
    g.translate(0, -39);
    paintedPetal(g, { length: 32, width: 15.4, line: 1.5, seed: i });
  });
  around(g, 16, 0.5, () => disc(g, 0, -64, 2));
  circle(g, 75, 2.4);
  around(g, 28, 0, () => {
    brush(g, [[-8.6, -79], [-6, -88], [0, -91], [6, -88], [8.6, -79]], 1.5, { from: 0.7, to: 0.7 });
    disc(g, 0, -83.6, 2);
    disc(g, 8.7, -87, 1.1);
  });
  circle(g, 95, 1.3);
  around(g, 18, 0.5, (i) => riceEar(g, [[0, -112], [0, -136], [0, -160]], { grain: 7.4, width: 1.3, seed: i }));
  around(g, 18, 0, (i) => {
    g.translate(0, -96);
    paintedPetal(g, { length: 54, width: 32, line: 2.3, seed: i + 20 });
    for (const [y, r] of [[-60, 1.9], [-65.4, 1.4], [-69.8, 1]]) disc(g, 0, y, r);
  });
}
/** A lotus seen from the side, painted below the names. */
function openLotus(g, x, y) {
  for (const i of [4, 3, 2, 1, 0])
    for (const s of i ? [-1, 1] : [1]) {
      g.save();
      g.translate(x + s * i * 2.4, y);
      g.rotate(s * i * 0.36);
      paintedPetal(g, { length: 50 - i * 2.5, width: 21, line: 1.9, seed: i });
      g.restore();
    }
}
/** A row of petals along the foot of the wall. */
function hem(g) {
  for (let i = 0; i <= 13; i++) {
    g.save();
    g.translate(i * 30, 566);
    paintedPetal(g, { length: 44, width: 27, line: 2, seed: i });
    g.restore();
    if (i < 13) for (const [y, r] of [[534, 2.2], [526, 1.6], [519, 1.1]]) disc(g, i * 30 + 15, y, r);
  }
}
/** Ears of rice and curling tendrils growing out of the small lotus. Drawn for the left side. */
function garland(g) {
  brush(g, [[186, 404], [160, 396], [136, 400], [112, 412], [88, 416]], 2.8, { from: 0.8, to: 0.4 });
  brush(g, [[160, 396], [146, 380], [124, 374], [108, 382], [108, 394], [119, 397], [123, 389], [117, 387]], 2.2, { from: 0.7, to: 0.9 });
  riceEar(g, [[150, 384], [138, 366], [116, 356], [92, 357]], { grain: 8.6, width: 1.6, seed: 2 });
  riceEar(g, [[112, 380], [96, 374], [80, 376]], { grain: 7.4, width: 1.5, seed: 5 });
  for (const [x, y, r] of [
    [84, 363, 1.7],
    [77, 367, 1.2],
    [72, 381, 1.6],
    [66, 386, 1.1],
    [136, 410, 2],
    [128, 416, 1.5],
    [143, 416, 1.5],
  ])
    disc(g, x, y, r);
}

const shadow = { dx: 7, dy: 9, blur: 6, alpha: 0.5, color: '#26030a' };
const near = { dx: 3, dy: 5, blur: 4, alpha: 0.5, color: '#26030a' };

function pithwork({ ctx }) {
  mirrored(ctx, (g) => pithChain(g, 42, -4, { sizes: [31, 26, 21], cord: 62, gap: 15, shadow }));
}

/** Pith flowers in the upper corners. */
function corners(ctx) {
  const big = pithFlower({ size: 29, layers: 5, seed: 2 });
  const mid = variants(3, (i) => pithFlower({ size: 20, layers: 4, seed: 4 + i, turn: 0.3 * (i - 1) }));
  for (const [sprite, x, y] of [
    [mid[0], 74, 10],
    [mid[1], 10, 52],
    [mid[2], 68, 42],
    [big, 30, 22],
    [mid[2], W - 74, 10],
    [mid[0], W - 10, 52],
    [mid[1], W - 68, 42],
    [big, W - 30, 22],
  ])
    sprite.draw(ctx, x, y, { shadow: near });
}
/** Conches resting among lotus and betel leaves at the foot. */
function offering(ctx) {
  const pink = { base: '#fff4ee', tip: '#e78a98' };
  const flower = lotus({ size: 30, view: 0.74, seed: 3, ...pink });
  const bud = lotusBud({ size: 24, ...pink });
  const betel = variants(4, (i) => leaf({ kind: 'betel', size: 46, color: ['#4f7f3c', '#3f6d38', '#5d8a42', '#47763a'][i], seed: i, bend: 0.1 * (i - 1.5), turn: 0.2 * (i - 1.5) }));
  for (const s of [-1, 1]) {
    const x = (d) => W / 2 + s * (W / 2 - d);
    for (const [i, d, y, rot, scale] of [
      [0, 22, 396, -0.5, 1],
      [1, 30, 400, 0.35, 1.05],
      [2, 46, 412, 0.95, 0.95],
      [3, 8, 398, -0.95, 0.9],
      [1, 70, 424, 1.3, 0.8],
    ])
      betel[i].draw(ctx, x(d), y, { rot: -s * rot, scale, shadow: near });
    bud.draw(ctx, x(40), 384, { rot: -s * 0.42, shadow: near });
    flower.draw(ctx, x(22), 396, { shadow: near });
  }
  conch({ size: 92, roll: -0.34 }).draw(ctx, 50, 428, { shadow });
  conch({ size: 92, roll: 0.34 + Math.PI }).draw(ctx, W - 50, 428, { shadow });
  flower.draw(ctx, 6, 452, { scale: 1.1, shadow: near });
  flower.draw(ctx, W - 6, 452, { scale: 1.1, shadow: near });
}

export const layers = [
  { name: 'back', draw: wall },
  { name: 'pith', draw: pithwork, shadowOn: 'back' },
  {
    name: 'front',
    draw({ ctx }) {
      corners(ctx);
      offering(ctx);
    },
    shadowOn: ['pith', 'back'],
  },
];
