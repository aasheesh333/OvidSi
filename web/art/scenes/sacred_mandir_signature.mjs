// Four white marble torana arches, one inside the other, leading to a sunlit sanctum with a single brass lamp; temple bells on chains.

import {
  H,
  W,
  along,
  archPath,
  bell,
  border,
  brass,
  contactShadow,
  fbm,
  flame,
  garland,
  garlandFlowers,
  glow,
  godRays,
  gold,
  loosePetal,
  mandala,
  material,
  mirrored,
  model,
  moulding,
  lathe,
  petalRing,
  petalSkin,
  pillar,
  plumb,
  pose,
  rectPath,
  relief,
  rng,
  solid,
  standingLamp,
  variants,
  vignette,
  vines,
} from '../kit/index.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'marcellus', upper: true, ink: '#7a1c14', nameBox: { x: 50, y: 47, w: 42 } };

// Every arch is the nearest one seen further away: all of them shrink towards this point.
const EYE = { x: W / 2, y: 330 };
const near = (v, s, axis) => EYE[axis] + (v - EYE[axis]) * s;
const X = (x, s) => near(x, s, 'x');
const Y = (y, s) => near(y, s, 'y');
const DEPTH = [1, 0.815, 0.675, 0.57];
const ARCH = { top: 62, w: 306, rise: 138 };
const FLOOR = 498;

/** Warm marble white: cream in the light, rose brown in the folds. */
const ivory = (options) =>
  material(['#5a2f22', '#a5765c', '#d9b898', '#f2dfc6', '#fff6e6', '#fffdf8'], {
    wrap: 0.3,
    shine: 0.16,
    gloss: 32,
    occlude: 0.74,
    shadow: 0.58,
    ...options,
  });

const opening = (s, grow = 0) =>
  archPath({
    kind: 'multifoil',
    x: EYE.x,
    top: Y(ARCH.top, s) - grow * 1.2,
    bottom: 640,
    w: ARCH.w * s + grow * 2,
    rise: ARCH.rise * s + grow * 0.4,
    foils: 9,
  });

const vein = (x, y) => {
  const wander = fbm(x * 0.012, y * 0.01, { seed: 4 }) * 0.7;
  const line = Math.max(0, 1 - Math.abs(fbm(x * 0.011 + wander, y * 0.008 + wander, { octaves: 5, seed: 12 })) * 9);
  return -0.3 * line ** 2 * (0.4 + 0.6 * Math.max(0, fbm(x * 0.008, y * 0.008, { seed: 21 }) + 0.4)) + fbm(x * 0.012, y * 0.012, { seed: 3 }) * 0.08;
};

/** A carved lotus standing on a line, as a flat shape. */
function lotusCrest(g, size) {
  for (const [a, k] of [
    [-1.15, 0.72],
    [1.15, 0.72],
    [-0.62, 0.88],
    [0.62, 0.88],
    [0, 1],
  ]) {
    g.save();
    g.rotate(a);
    g.scale(size * k, size * k);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-0.34, -0.3, -0.2, -0.72, 0, -1);
    g.bezierCurveTo(0.2, -0.72, 0.34, -0.3, 0, 0);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 0.05;
    g.stroke();
    g.restore();
  }
}

/** One arch of the row: slab, mouldings, petals along the scallops, pillars. s is its size against the nearest. */
function torana(ctx, s, { lift = 0, enamel = false, shadow }) {
  const path = opening(s);
  const stone = ivory({ lift });
  const gild = gold.k22({ lift: lift * 0.5 });
  const red = solid('#c2321c', { shine: 0.18, gloss: 40 });
  const slab = relief({ x: 0, y: 0, w: W, h: H }).raise(`${rectPath(-6, -6, W + 12, 580)}${path}`, { height: 3 * s, bevel: 1, edge: 'soft' });
  slab.age(vein);

  // The corner panels above the arch.
  const panel = [X(36, s), Y(25, s)];
  const corner = `M${panel[0]} ${panel[1]}H${EYE.x}V${Y(ARCH.top - 34, s)}C${X(150, s)} ${Y(50, s)} ${X(72, s)} ${Y(78, s)} ${X(44, s)} ${Y(150, s)}L${panel[0]} ${Y(182, s)}Z`;
  const scrolls = {
    box: { x: panel[0], y: panel[1], w: EYE.x - panel[0], h: 170 * s },
    start: [panel[0] + 3, panel[1] + 3],
    radius: [3.4 * s, 17 * s],
    stem: 1.5 * s,
    seed: 11,
    gap: 1,
    flowers: 0.8,
    petals: 8,
    groove: enamel ? 0.3 : 0.4,
  };
  const both = (draw) => (g) => mirrored(g, draw, EYE.x);
  if (enamel)
    slab.engrave(
      both((g) => g.fill(new Path2D(corner))),
      { depth: 1.3, bevel: 0.8, material: 2 },
    );
  for (const only of ['stems', 'flowers'])
    slab.raise(
      both((g) => vines(g, corner, { ...scrolls, only })),
      { height: enamel ? 1.9 : 1.5, bevel: 1.3, inside: true, material: enamel ? 1 : only === 'flowers' ? 2 : 0 },
    );

  slab.mould(
    path,
    [
      { w: 1.5 * s, h: 2 * s, shape: 'bead', material: 1 },
      ...moulding('stone', 11 * s, 5 * s),
      { w: 7.5 * s, h: 3.4 * s, shape: 'flat' },
      { w: 1.6 * s, h: 4.4 * s, shape: 'bead', material: 1 },
      { w: 1.4 * s, h: 3 * s, shape: 'slope' },
    ],
    { material: 0 },
  );
  // A row of small lotus petals follows the scallops.
  slab.raise(
    (g) =>
      along(opening(s, 15.2 * s), 6.4 * s, (x, y, a) => {
        if (y > Y(FLOOR, s)) return;
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.beginPath();
        g.moveTo(-2.8 * s, 3 * s);
        g.bezierCurveTo(-3 * s, -1 * s, -1.2 * s, -2.4 * s, 0, -3.4 * s);
        g.bezierCurveTo(1.2 * s, -2.4 * s, 3 * s, -1 * s, 2.8 * s, 3 * s);
        g.fill();
        g.restore();
      }),
    { height: 1.3 * s, bevel: 1.5 * s, inside: true },
  );

  // Cornice over the panels.
  slab
    .raise(rectPath(-4, Y(19, s), W + 8, 4 * s), { height: 2.2 * s, bevel: 1.8 * s, inside: true })
    .raise((g) => border(g, { x: -4, y: Y(7, s), w: W + 8, h: 11 * s, kind: 'petals' }), { height: 2 * s, bevel: 2.2 * s, inside: true })
    .raise(rectPath(-4, Y(2.6, s), W + 8, 2.6 * s), { height: 1.6 * s, bevel: 1.3 * s, material: 1, inside: true });
  // The crest over the crown of the arch.
  slab.raise(
    (g) => {
      g.translate(EYE.x, Y(ARCH.top - 25, s));
      lotusCrest(g, 17 * s);
    },
    { height: 2.4 * s, bevel: 2 * s, inside: true, material: 1 },
  );
  slab.render([stone, gild, red], { reach: 10 }).draw(ctx, 0, 0, { shadow });

  const jamb = ARCH.w / 2 + 11;
  const spring = ARCH.top + ARCH.rise;
  const column = pillar({ style: 'temple', h: (FLOOR - spring + 6) * s, r: 7.6 * s, material: ivory({ lift: lift + 0.01, shine: 0.22 }) });
  for (const side of [-1, 1]) {
    const x = EYE.x + side * jamb * s;
    column.draw(ctx, x, Y(FLOOR, s), { shadow: { dx: 4 * s, dy: 3 * s, blur: 4, alpha: 0.36, color: '#7a3f34' } });
  }
}

/** The floor between two arches, white marble with a vermilion border, seen in perspective. */
function floor(ctx) {
  const top = Y(FLOOR, DEPTH[3]);
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#fff3d6');
  g.addColorStop(0.35, '#f3dcc4');
  g.addColorStop(1, '#d9b7a4');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, H - top);
  const edge = (x, width, color) => {
    const at = (s, k) => [X(x + k, s), Y(FLOOR, s)];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...at(0.5, 0));
    ctx.lineTo(...at(1.3, 0));
    ctx.lineTo(...at(1.3, width));
    ctx.lineTo(...at(0.5, width));
    ctx.fill();
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, W, H);
  ctx.clip();
  for (const side of [-1, 1]) {
    edge(EYE.x + side * 118, side * 9, '#c4452c');
    edge(EYE.x + side * 131, side * 3, '#c99a45');
    edge(EYE.x + side * 110, side * 2, '#c99a45');
  }
  ctx.strokeStyle = 'rgba(150,90,70,.25)';
  ctx.lineWidth = 0.7;
  for (const s of [0.63, 0.7, 0.785, 0.89, 1.02, 1.18]) {
    ctx.beginPath();
    ctx.moveTo(0, Y(FLOOR, s));
    ctx.lineTo(W, Y(FLOOR, s));
    ctx.stroke();
  }
  ctx.restore();
}

function sanctum({ ctx }) {
  const light = ctx.createRadialGradient(EYE.x, 300, 20, EYE.x, 300, 250);
  light.addColorStop(0, '#fffdf4');
  light.addColorStop(0.35, '#fff3d4');
  light.addColorStop(0.7, '#fbd79b');
  light.addColorStop(1, '#e9a25f');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  // The back wall: a great lotus carved in low relief, nearly lost in the light.
  const lotus = relief({ x: 70, y: 120, w: 250, h: 312 }).raise(rectPath(70, 120, 250, 312), { height: 1 });
  lotus.raise(
    (g) =>
      mandala(g, {
        x: EYE.x,
        y: 262,
        r: 112,
        rings: [
          { kind: 'ring', n: 1, r0: 0.66, r1: 0.68, line: 1.6 },
          { kind: 'lotus', n: 28, r0: 0.7, r1: 0.88, double: true },
          { kind: 'dot', n: 56, r0: 0.9, r1: 0.93 },
          { kind: 'scallop', n: 28, r0: 0.93, r1: 1, line: 1.4, turn: 0.5 },
        ],
      }),
    { height: 1.8, bevel: 1.5, inside: true },
  );
  lotus.render(ivory({ lift: 0.1 })).draw(ctx, 0, 0, { alpha: 0.62 });
  floor(ctx);
  glow(ctx, EYE.x, 262, 150, '#fff6df', 0.72);

  // The lamp on its lotus seat.
  const metal = brass();
  const seat = model()
    .add(
      lathe(
        [
          [0, 0],
          [27, 0],
          [27, -3],
          [22, -5],
          [25, -12],
          [20, -14],
          [0, -14],
        ],
        { smoothed: false, wave: (a, v, y) => petalRing(a, y, { y0: -5, y1: -12, count: 18, depth: 1.8 }) },
      ),
      { grid: [150, 60], material: ivory({ shine: 0.2 }), move: pose({ rx: -0.16 }) },
    )
    .render();
  contactShadow(ctx, EYE.x, 426, 74, 9, { alpha: 0.35, color: '#7a3a1c' });
  seat.draw(ctx, EYE.x, 425);
  const lamp = standingLamp({ h: 84, tiers: 2, material: metal });
  lamp.sprite.draw(ctx, EYE.x, 413, { shadow: { dx: 3, dy: 2, blur: 3, alpha: 0.3, color: '#8a4a20' } });
  for (const [x, y] of lamp.wicks) flame(ctx, EYE.x + x, 413 + y, 8, { halo: 0.55 });

  torana(ctx, DEPTH[3], { lift: 0.035, shadow: { dx: 0, dy: 3, blur: 5, alpha: 0.4, color: '#b5622c' } });
  glow(ctx, EYE.x, 290, 190, '#ffe3ae', 0.55);
  torana(ctx, DEPTH[2], { lift: 0.0, shadow: { dx: 2, dy: 4, blur: 6, alpha: 0.5, color: '#9a4f2c' } });
  glow(ctx, EYE.x, 300, 230, '#ffdca4', 0.36);
  godRays(ctx, { x: EYE.x, y: 250, angle: Math.PI / 2, spread: 2.4, count: 9, length: 330, alpha: 0.28, color: '#fff0c9', blur: 7 });
}

/** Warm light from inside on the edges of the opening, cool rose shade towards the outside. */
function innerLight(ctx, power) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createRadialGradient(EYE.x, 300, 90, EYE.x, 300, 380);
  shade.addColorStop(0, `rgba(255,214,150,${power})`);
  shade.addColorStop(0.42, 'rgba(255,226,186,.06)');
  shade.addColorStop(1, 'rgba(112,40,44,.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function middle({ ctx }) {
  torana(ctx, DEPTH[1], { lift: -0.02, shadow: { dx: 3, dy: 5, blur: 7, alpha: 0.5, color: '#8a4330' } });
  innerLight(ctx, 0.3);
  const small = bell({ h: 17, chain: 26, material: gold.k22() });
  const soft = { dx: 2, dy: 3, blur: 3, alpha: 0.36, color: '#7a3524' };
  for (const [x, y, k] of [
    [-78, 126, 1],
    [78, 126, 1],
    [-43, 106, 0.9],
    [43, 106, 0.9],
  ])
    small.draw(ctx, EYE.x + x, y, { scale: k, shadow: soft });
}

const shade = { dx: 4, dy: 6, blur: 5, alpha: 0.38, color: '#6a2c24' };

function front({ ctx }) {
  torana(ctx, DEPTH[0], { lift: -0.05, enamel: true, shadow: { dx: 5, dy: 8, blur: 9, alpha: 0.5, color: '#7a3a30' } });
  innerLight(ctx, 0.26);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  vignette(ctx, { color: '#5e1f2a', alpha: 0.3, clear: 0.58 });
  ctx.restore();
  const strings = garlandFlowers({ size: 5, seed: 3, orange: '#ee6a1c', red: '#c22a1a' });
  mirrored(ctx, (g) => {
    garland(g, plumb(12, -6, 320, 2), strings, { pattern: 'wwwwwwr', step: 4.8, rows: 2, shadow: shade });
  });
  const petals = variants(4, (i) => loosePetal({ size: 8, seed: i, material: petalSkin('#a81f14', '#f0744c') }));
  const r = rng(5);
  for (let i = 0; i < 26; i++)
    r.pick(petals).draw(ctx, r.range(14, W - 14), r.range(470, 556), {
      rot: r.range(-0.6, 0.6),
      scale: r.range(0.6, 1.1),
      shadow: { dx: 1, dy: 1.6, blur: 1.4, alpha: 0.3, color: '#6a2c24' },
    });
}

/** Four bells on chains, each hung from a gilded boss on the cornice. */
function bells({ ctx }) {
  const metal = gold.k22({ lift: -0.03 });
  const boss = model()
    .add(
      lathe([
        [0, -3],
        [4, -2.4],
        [5.4, 0],
        [4, 2.4],
        [0, 3],
      ]),
      { grid: [40, 20], material: metal },
    )
    .render();
  for (const [x, h, chain] of [
    [58, 44, 98],
    [92, 31, 70],
  ]) {
    const piece = bell({ h, chain, material: metal });
    for (const at of [x, W - x]) {
      piece.draw(ctx, at, 12, { shadow: shade });
      boss.draw(ctx, at, 12, { shadow: shade });
    }
  }
}

export const layers = [
  { name: 'back', draw: sanctum },
  { name: 'middle', draw: middle, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: front, shadowOn: ['middle', 'back'] },
  { name: 'bells', draw: bells, shadowOn: ['front', 'middle', 'back'] },
];
