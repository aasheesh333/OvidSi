// Autumn in the valley: snow peaks and flame-coloured chinars mirrored in a lake, seen through an arch of carved walnut.

import {
  archPath,
  border,
  curve,
  fbm,
  glow,
  godRays,
  gold,
  H,
  haze,
  hills,
  jali,
  material,
  mirrored,
  moulding,
  mix,
  noise,
  paste,
  pillar,
  rectPath,
  relief,
  ribbon,
  rng,
  sheet,
  sky,
  treeline,
  variants,
  vignette,
  W,
  water,
} from '../kit/index.js';
import { chinarLeaf, chinarShape, snowRange } from '../kit/nikah-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'yeseva', ink: '#4a1a12', nameBox: { x: 50, y: 36, w: 50 } };

const SHORE = 384;
const arch = { kind: 'multifoil', x: W / 2, top: 50, bottom: 620, w: 270, rise: 122, foils: 9 };
const opening = archPath(arch);

/** A chinar standing on the bank: a broad crown of several leafy masses, built from small dabs of autumn colour. */
function tree(ctx, x, y, h, seed, [deep, body, light]) {
  const r = rng(seed);
  const bark = mix(deep, '#3a2018', 0.55);
  ctx.fillStyle = bark;
  ribbon(
    ctx,
    [
      [x, y],
      [x + h * 0.01, y - h * 0.2],
      [x - h * 0.02, y - h * 0.5],
    ],
    (t) => h * 0.085 * (1 - t * 0.6),
  );
  for (const s of [-1, 1])
    ribbon(
      ctx,
      [
        [x, y - h * 0.2],
        [x + s * h * 0.1, y - h * 0.36],
        [x + s * h * 0.2, y - h * 0.48],
      ],
      (t) => h * 0.045 * (1 - t * 0.7),
    );
  const masses = [
    [0, -0.5, 0.25],
    [-0.27, -0.47, 0.18],
    [0.27, -0.45, 0.19],
    [-0.2, -0.7, 0.19],
    [0.17, -0.72, 0.2],
    [-0.02, -0.86, 0.16],
    [-0.36, -0.58, 0.12],
    [0.37, -0.6, 0.12],
  ];
  masses.forEach(([mx, my, mr]) => {
    mx += r.range(-0.03, 0.03);
    for (let i = 0; i < 210; i++) {
      const a = r() * 6.283;
      const d = Math.sqrt(r()) * (1 + 0.16 * Math.sin(a * 5 + seed));
      const dx = Math.cos(a) * d;
      const dy = Math.sin(a) * d * 0.82;
      const lit = -dx * 0.4 - dy * 0.75 - mx * 0.5 + r.range(-0.3, 0.3);
      const q = h * r.range(0.008, 0.02);
      ctx.fillStyle = lit < 0 ? mix(body, deep, Math.min(1, 0.15 - lit)) : mix(body, light, Math.min(1, lit * 1.1));
      ctx.beginPath();
      ctx.ellipse(x + (mx + dx * mr) * h, y + (my + dy * mr) * h, q * 1.3, q, a, 0, 7);
      ctx.fill();
    }
  });
}

/** A covered wooden boat, far out and empty. */
function boat(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const hull = ctx.createLinearGradient(0, -5, 0, 1);
  hull.addColorStop(0, '#a8683a');
  hull.addColorStop(1, '#4a2416');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-34, -7);
  ctx.quadraticCurveTo(-22, 1, 0, 1);
  ctx.quadraticCurveTo(22, 1, 34, -7);
  ctx.quadraticCurveTo(20, -3, 0, -3);
  ctx.quadraticCurveTo(-20, -3, -34, -7);
  ctx.fill();
  ctx.fillStyle = '#5a2e1c';
  for (const px of [-13, -4, 5, 13]) ctx.fillRect(px - 0.5, -15, 1, 13);
  ctx.fillStyle = '#b8322a';
  ctx.fillRect(-13, -5.4, 26, 2.6);
  const roof = ctx.createLinearGradient(-16, 0, 16, 0);
  roof.addColorStop(0, '#f3c56a');
  roof.addColorStop(1, '#b9651f');
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(-17, -14);
  ctx.quadraticCurveTo(0, -23, 17, -14);
  for (let i = 0; i < 8; i++) ctx.quadraticCurveTo(17 - (i + 0.5) * 4.25, -11, 17 - (i + 1) * 4.25, -14);
  ctx.fill();
  ctx.restore();
}

function valley({ ctx }) {
  paste(
    ctx,
    sky({
      stops: ['#8fbfd4', '#bcd9df', '#e3ebe2', '#fbeed6', '#ffe3b8'],
      clouds: 0.3,
      cloudLight: '#fffdf4',
      cloudShade: '#dcc6c0',
      horizon: SHORE - 40,
      sun: { x: 90, y: 250, r: 200, color: '#ffe2ae', power: 0.5 },
      seed: 9,
    }),
  );
  snowRange(ctx, { x: -60, w: 510, y: SHORE - 10, h: 166, seed: 1 });
  haze(ctx, { y: SHORE - 82, h: 74, color: '#f6ead4', alpha: 0.6, peak: 0.9 });
  hills(ctx, { y: SHORE, height: 40, color: '#9c9a6c', air: '#f3dfbe', mist: 0.75, seed: 4, depth: 10 });
  const wood = sheet();
  treeline(wood, { y: SHORE + 1, height: 24, color: '#b0622c', light: '#f3b455', seed: 3, density: 1.4 });
  treeline(wood, { y: SHORE + 2, height: 13, color: '#8a3c1e', light: '#e68a3a', seed: 8, density: 1.6 });
  paste(ctx, wood, { blur: 0.5, alpha: 0.9 });
  haze(ctx, { y: SHORE - 30, h: 34, color: '#ffe8c6', alpha: 0.5, peak: 0.9 });
  const fire = ['#7a1f10', '#d9601c', '#ffc458'];
  const gilt = ['#8a4a10', '#e69a22', '#ffe08a'];
  tree(ctx, 124, SHORE - 1, 60, 7, gilt);
  tree(ctx, 268, SHORE - 1, 54, 9, fire);
  tree(ctx, 88, SHORE, 104, 3, fire);
  tree(ctx, 306, SHORE, 96, 5, gilt);
  // The low banks they stand on, with fallen leaves.
  for (const [from, to] of [
    [-10, 166],
    [232, 400],
  ]) {
    const bank = ctx.createLinearGradient(0, SHORE - 6, 0, SHORE + 1);
    bank.addColorStop(0, '#dd9a48');
    bank.addColorStop(1, '#7a4a28');
    ctx.fillStyle = bank;
    ctx.beginPath();
    ctx.moveTo(from, SHORE + 1);
    ctx.quadraticCurveTo(from + 8, SHORE - 6, (from + to) / 2, SHORE - 5);
    ctx.quadraticCurveTo(to - 20, SHORE - 4, to, SHORE + 1);
    ctx.fill();
  }
  water(ctx, { y: SHORE, color: '#a5cad2', deep: '#3f7488', alpha: 0.3, ripple: 0.7, glints: 80, shine: '#fff6de', seed: 4 });
  const k = ctx.canvas.width / W;
  const lake = document.createElement('canvas');
  lake.width = ctx.canvas.width;
  lake.height = (H - SHORE) * k;
  lake.getContext('2d').drawImage(ctx.canvas, 0, -SHORE * k);
  ctx.drawImage(lake, -7, SHORE, W + 14, H - SHORE);
  ctx.save();
  ctx.translate(0, 808);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.34;
  boat(ctx, 216, 404, 0.9);
  ctx.restore();
  boat(ctx, 216, 404, 0.9);
  glow(ctx, W / 2, 200, 150, '#fff8e6', 0.5);
}

const walnut = (o) =>
  material(['#180805', '#3a180c', '#673318', '#8f5227', '#c08450', '#f6d3a2'], {
    shine: 0.24,
    gloss: 30,
    metal: 0.16,
    wrap: 0.3,
    occlude: 0.72,
    shadow: 0.55,
    ...o,
  });

function carving({ ctx }) {
  const cast = { dx: 5, dy: 8, blur: 7, alpha: 0.5, color: '#2a140c' };
  relief()
    .mould(archPath({ ...arch, top: 64, w: 248, rise: 114 }), [
      { w: 2, h: 1.6, shape: 'bead' },
      { w: 4, h: 2.6, shape: 'ogee' },
      { w: 36, h: 3.4, shape: 'slope' },
    ])
    .render([walnut({ lift: -0.14 })], { reach: 8 })
    .draw(ctx, 0, 0, { shadow: cast });

  const face = relief().raise(`${rectPath(-4, -4, W + 8, H + 8)}${opening}`, { height: 3, bevel: 1.2, edge: 'soft' });
  face.age((x, y) => 0.16 * Math.sin(x * 0.5 + fbm(x * 0.02, y * 0.006, { seed: 4 }) * 16) * 0.6 + 0.16 * noise(x * 1.3, y * 0.05, 7));
  const both = (draw) => (g) => mirrored(g, draw);
  const stem = (g, points, w) => ribbon(g, curve(points), (t) => w * (1 - 0.6 * t));
  // A carved chinar bough in each spandrel.
  face
    .raise(
      both((g) => {
        stem(
          g,
          [
            [30, 196],
            [34, 140],
            [52, 90],
            [88, 54],
            [140, 34],
            [186, 24],
          ],
          3.6,
        );
        stem(
          g,
          [
            [40, 116],
            [62, 112],
            [80, 96],
          ],
          2.2,
        );
        stem(
          g,
          [
            [64, 74],
            [58, 50],
            [40, 34],
          ],
          2.2,
        );
        stem(
          g,
          [
            [104, 46],
            [112, 62],
            [108, 76],
          ],
          2,
        );
      }),
      { height: 1.6, bevel: 1.5, inside: true },
    )
    .raise(
      both((g) => {
        for (const [x, y, size, rot] of [
          [36, 166, 22, 0.5],
          [134, 38, 20, 2.7],
          [160, 24, 20, 1.2],
          [112, 52, 18, -2.4],
          [78, 100, 20, 2.1],
        ])
          chinarShape(g, { x, y, size, rot, groove: 0.9 });
      }),
      { height: 2.2, bevel: 2, inside: true, flatten: 3 },
    );
  face.mould(
    opening,
    [
      { w: 1.6, h: 2.6, shape: 'bead', material: 1 },
      ...moulding('stone', 11, 5.6),
      { w: 1.4, h: 4.6, shape: 'bead' },
      { w: 1, h: 3, shape: 'slope' },
    ],
    { material: 0 },
  );
  face
    .raise(
      both((g) => {
        g.lineWidth = 1.8;
        g.stroke(new Path2D('M4 424V184C5 174 10 170 14 163C18 170 23 174 24 184V424Z'));
      }),
      { height: 1.4, bevel: 0.9, inside: true },
    )
    .raise(
      both((g) => {
        stem(
          g,
          [
            [14, 420],
            [11, 380],
            [17, 340],
            [11, 300],
            [17, 260],
            [11, 220],
            [14, 190],
          ],
          2,
        );
        for (let i = 0; i < 6; i++) chinarShape(g, { x: i % 2 ? 12 : 16, y: 404 - i * 40, size: 15, rot: i % 2 ? 0.4 : -0.4, groove: 0.7 });
      }),
      { height: 1.6, bevel: 1.3, inside: true },
    )
    .raise(rectPath(-4, 8, W + 8, 4), { height: 1.8, bevel: 1.8, inside: true })
    .raise((g) => border(g, { x: -3, y: -1, w: W + 6, h: 7.5, kind: 'petals' }), { height: 1.6, bevel: 1.8, inside: true });
  face.render([walnut(), gold.leaf({ lift: -0.05 })], { reach: 11 }).draw(ctx, 0, 0, { shadow: cast });

  const post = pillar({ style: 'temple', h: 300, r: 9, material: walnut({ lift: 0.03 }) });
  for (const x of [44, W - 44]) post.draw(ctx, x, 474, { shadow: cast });
  // The balcony: a pierced screen under a broad rail.
  jali({ x: 60, y: 446, w: 270, h: 108, kind: 'star8', cell: 36, bar: 3, depth: 2.2, border: 4, material: walnut() }).draw(ctx, 0, 0, {
    shadow: cast,
  });
  relief({ y: 424, h: 136 })
    .raise(rectPath(-4, 430, W + 8, 18), { height: 5, bevel: 4 })
    .raise((g) => border(g, { x: -3, y: 437, w: W + 6, h: 7, kind: 'petals' }), { height: 1.2, bevel: 1.4, inside: true })
    .raise(rectPath(-4, 546, W + 8, 20), { height: 5, bevel: 3 })
    .age((x, y) => 0.14 * noise(x * 0.05, y * 1.3, 5))
    .render([walnut({ lift: 0.02 })])
    .draw(ctx, 0, 0, { shadow: cast });

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const light = ctx.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, 'rgba(255,206,136,.26)');
  light.addColorStop(0.45, 'rgba(255,206,136,.02)');
  light.addColorStop(1, 'rgba(38,10,20,.42)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  godRays(ctx, { x: -30, y: -10, angle: 0.9, spread: 0.7, count: 7, alpha: 0.2, color: '#ffd9a0', blur: 7 });
  vignette(ctx, { color: '#22090a', alpha: 0.42, clear: 0.5 });
  ctx.restore();
}

/** Two boughs across the upper corners, and leaves that have come to rest on the rail. */
function boughs({ ctx }) {
  const shadow = { dx: 3, dy: 5, blur: 4, alpha: 0.42, color: '#2a0f0a' };
  const kinds = ['orange', 'crimson', 'gold', 'orange', 'rust', 'crimson', 'gold'];
  const set = variants(7, (i) =>
    chinarLeaf({ size: 44, kind: kinds[i], seed: i + 2, curl: 0.3 + 0.12 * (i % 4), turn: 0.26 * ((i % 5) - 2), tilt: 0.2 * ((i % 3) - 1) }),
  );
  const bark = ctx.createLinearGradient(0, 0, 0, 120);
  bark.addColorStop(0, '#7a5138');
  bark.addColorStop(1, '#3a1e14');
  ctx.fillStyle = bark;
  for (const [points, w] of [
    [
      [
        [-10, 30],
        [30, 34],
        [76, 22],
        [128, 26],
      ],
      6,
    ],
    [
      [
        [-10, 74],
        [14, 88],
        [26, 122],
      ],
      4.4,
    ],
    [
      [
        [402, 20],
        [360, 30],
        [318, 20],
        [276, 28],
      ],
      5.4,
    ],
    [
      [
        [400, 66],
        [378, 84],
        [368, 116],
      ],
      4,
    ],
  ])
    ribbon(ctx, curve(points), (t) => w * (1 - t * 0.75));
  const put = (list) => list.forEach(([i, x, y, rot, scale]) => set[i].draw(ctx, x, y, { rot, scale, shadow }));
  put([
    [4, 120, 26, 1.9, 0.72],
    [2, 98, 24, 2.7, 0.9],
    [0, 74, 24, 2.3, 1.02],
    [1, 52, 30, 3, 1.1],
    [3, 20, 92, 2.5, 0.95],
    [6, 26, 118, 3.2, 0.86],
    [5, 10, 78, 3.5, 1.05],
    [2, 20, 34, 2.6, 1.2],
    [0, 4, 40, 3.3, 1.2],
    [4, 284, 26, -2, 0.7],
    [1, 300, 24, -2.6, 0.9],
    [6, 326, 22, -2.9, 1],
    [3, 350, 28, -2.4, 1.12],
    [2, 372, 88, -2.7, 0.9],
    [0, 368, 112, -3.1, 0.84],
    [1, 382, 72, 2.9, 1.02],
    [5, 374, 32, -3.3, 1.24],
    // Fallen on the rail.
    [1, 30, 440, 1.2, 0.9],
    [2, 64, 446, -1.5, 0.84],
    [0, 20, 452, 0.4, 1.05],
    [6, 356, 446, 1.4, 0.9],
    [5, 332, 442, -1.3, 0.72],
    [3, 378, 452, -0.5, 1.06],
  ]);
}

/** Three leaves still in the air. */
function falling({ ctx }) {
  for (const [kind, seed, x, y, rot, size] of [
    ['orange', 2, 118, 110, 2.3, 18],
    ['gold', 4, 304, 274, -2, 17],
    ['crimson', 3, 168, 326, 1.2, 14],
  ])
    chinarLeaf({ size, kind, seed, curl: 0.6, turn: 0.4, tilt: 0.3 }).draw(ctx, x, y, { rot });
}

export const layers = [
  { name: 'valley', draw: valley },
  { name: 'arch', draw: carving, shadowOn: 'valley' },
  { name: 'leaves', draw: boughs, shadowOn: 'arch' },
  { name: 'falling', draw: falling },
];
