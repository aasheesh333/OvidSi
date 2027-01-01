// A prayer table in saffron light: a copper kalash with coconut and mango leaves, tall brass lamps, lotus, threads of incense around a gilded ring.

import {
  H,
  TAU,
  W,
  bell,
  border,
  bouquet,
  brass,
  catenary,
  cloth,
  contactShadow,
  copper,
  flame,
  garland,
  garlandFlowers,
  glint,
  glow,
  gold,
  lathe,
  leaf,
  loosePetal,
  lotus,
  mandala,
  mirrored,
  model,
  noise,
  paste,
  petalSkin,
  pixels,
  plumb,
  pose,
  rectPath,
  relief,
  rgba,
  rng,
  sheet,
  smooth,
  solid,
  sparks,
  standingLamp,
  variants,
  vignette,
} from '../kit/index.js';
import { smoke } from '../kit/moments-kit.js';

export const look = {
  names: ['The Trivedi', 'family'],
  font: 'marcellus',
  ink: '#ffefcf',
  scale: 1.06,
  nameBox: { x: 50, y: 30, w: 44 },
  card: 'night',
};

const CX = W / 2;
const RING = { x: CX, y: 170, r: 112 };
const TABLE = 412;
const DARK = '#2a0503';

function backdrop({ ctx }) {
  paste(ctx, cloth({ color: '#cc5410', kind: 'silk', seed: 5 }));
  const fall = ctx.createLinearGradient(0, 0, 0, H);
  fall.addColorStop(0, rgba(DARK, 0.42));
  fall.addColorStop(0.5, rgba(DARK, 0.12));
  fall.addColorStop(1, rgba(DARK, 0.6));
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, CX, 300, 260, '#ff9a2a', 0.6);
  // the field of the ring: deep maroon silk with a tone on tone mandala
  const { x, y, r } = RING;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 4, 0, TAU);
  ctx.clip();
  const field = ctx.createRadialGradient(x - 20, y + 60, 10, x, y, r + 6);
  field.addColorStop(0, '#9c2c0c');
  field.addColorStop(0.6, '#741606');
  field.addColorStop(1, '#430a06');
  ctx.fillStyle = field;
  ctx.fillRect(x - r - 6, y - r - 6, 2 * r + 12, 2 * r + 12);
  const tone = (kind, n, r0, r1, extra) => ({ kind, n, r0, r1, fill: '#ffb04a', stroke: '#ffb04a', line: 1, ...extra });
  const pattern = sheet();
  mandala(pattern, { x, y, r, rings: [tone('lotus', 24, 0.74, 0.96, { double: true }), tone('dot', 48, 0.69, 0.715), tone('ring', 1, 0.66, 0.668)] });
  paste(ctx, pattern, { alpha: 0.15 });
  ctx.restore();
  // gilded ring: petals, pearls, a round moulding
  const gilt = relief({ x: x - r - 26, y: y - r - 26, w: 2 * r + 52, h: 2 * r + 52 });
  const turned = (n, put) => (g) => {
    g.translate(x, y);
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      put(g, i);
      g.restore();
    }
  };
  gilt.raise(
    turned(40, (g) => {
      g.beginPath();
      g.moveTo(r + 6, -7.6);
      g.bezierCurveTo(r + 13, -8, r + 17, -3.6, r + 21, 0);
      g.bezierCurveTo(r + 17, 3.6, r + 13, 8, r + 6, 7.6);
      g.fill();
    }),
    { height: 2, bevel: 2.4 },
  );
  const hoop = (q, w) => (g) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, q, 0, TAU);
    g.stroke();
  };
  gilt.raise(hoop(r + 6.4, 6), { height: 3.6, bevel: 3, flatten: 0 });
  gilt.raise(hoop(r + 0.4, 2), { height: 2, bevel: 1, flatten: 0 });
  gilt.raise(
    turned(96, (g) => {
      g.beginPath();
      g.arc(r + 2.6, 0, 1.5, 0, TAU);
      g.fill();
    }),
    { height: 1.6, bevel: 1.5 },
  );
  gilt.render(gold.k22({ lift: -0.03 })).draw(ctx, 0, 0, { shadow: { dx: 5, dy: 8, blur: 6, alpha: 0.6, color: DARK } });

  // the table: silk cloth with a woven border
  paste(
    ctx,
    pixels(W, H - TABLE + 10, (px, py) => {
      const d = smooth(0, 12, py);
      const fold = 0.5 + 0.5 * Math.sin(px * 0.13 + 1.4 * noise(px * 0.02, py * 0.01, 3)) * d;
      const k = (0.5 + 0.44 * fold) * (1.1 - 0.5 * smooth(0, 150, py)) + (1 - d) * 0.36;
      return [206 * k, 66 * k * (0.8 + 0.3 * fold), 20 * k];
    }),
    { y: TABLE - 10 },
  );
  const hem = relief({ x: -4, y: TABLE - 2, w: W + 8, h: 150 });
  for (const [hy, hh, kind] of [
    [TABLE + 3, 9, 'petals'],
    [H - 34, 13, 'petals'],
    [H - 50, 12, 'diamonds'],
  ])
    hem.raise((g) => border(g, { x: -4, y: hy, w: W + 8, h: hh, kind }), { height: 0.8, bevel: 0.9 });
  for (const hy of [TABLE, TABLE + 13, H - 54, H - 36, H - 19]) hem.raise(rectPath(-4, hy, W + 8, 1.6), { height: 0.8, bevel: 0.7 });
  hem.ripple((px) => 1.2 * Math.sin(px * 0.13));
  hem.render(gold.k22({ lift: -0.1 })).draw(ctx, 0, 0, { shadow: { dx: 0.6, dy: 1, blur: 1, alpha: 0.5, color: DARK } });
  glow(ctx, CX, TABLE - 4, 190, '#ffb04a', 0.55, { flat: 0.2 });
  vignette(ctx, { color: '#1c0303', alpha: 0.72, clear: 0.42 });
}

function lamps({ ctx }) {
  const tall = standingLamp({ h: 262, tiers: 2, wicks: 5, material: gold.k18({ lift: -0.03 }) });
  const feet = [
    [46, 424],
    [344, 424],
  ];
  for (const [x, y] of feet) {
    for (const [, wy] of [tall.wicks[2], tall.wicks[7]]) glow(ctx, x, y + wy, 92, '#ffa63a', 0.5);
    contactShadow(ctx, x + 4, y, 92, 12, { alpha: 0.6, color: DARK });
    tall.sprite.draw(ctx, x, y, { shadow: { dx: 9, dy: 8, blur: 9, alpha: 0.5, color: DARK } });
    tall.wicks.forEach(([wx, wy], i) => flame(ctx, x + wx, y + wy, i % 5 === 2 ? 17 : 14, { lean: 0.05 * ((i % 3) - 1), halo: 0.7 }));
  }
}

/** Marigold swags and bells along the top. */
function overhead({ ctx }) {
  const flowers = garlandFlowers({ size: 6.6, orange: '#f4790c', yellow: '#ffbe1e' });
  const shade = { dx: 3, dy: 5, blur: 4, alpha: 0.5, color: DARK };
  const chime = bell({ h: 30, chain: 20, material: gold.k22() });
  mirrored(ctx, (g) => {
    garland(g, catenary([-8, 6], [102, 2], 42), flowers, { pattern: 'ooyy', step: 8.8, rows: 2, shadow: shade });
    garland(g, catenary([102, 2], [CX + 2, 2], 20), flowers, { pattern: 'oyy', step: 8.8, rows: 2, shadow: shade });
    garland(g, plumb(12, 30, 118, 1), flowers, { pattern: 'ooyyr', step: 8.8, shadow: shade });
    chime.draw(g, 12, 138, { shadow: shade, scale: 0.9 });
    garland(g, plumb(102, 4, 30, 0), flowers, { pattern: 'r', step: 8, shadow: shade });
  });
  const stop = ctx.createLinearGradient(0, 0, 0, 160);
  stop.addColorStop(0, rgba(DARK, 0.36));
  stop.addColorStop(1, rgba(DARK, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = stop;
  ctx.fillRect(0, 0, W, 160);
  ctx.restore();
}

// ---- the kalash ----

function pitcher() {
  const red = solid('#c31322', { shine: 0.06, wrap: 0.4 });
  const profile = [
    [0, 0],
    [17, 0],
    [18.5, -2],
    [13, -6],
    [18, -10],
    [34, -22],
    [40, -37],
    [36, -52],
    [24, -62],
    [20, -66],
    [20.5, -71],
    [29, -76],
    [31, -79],
    [28, -81],
    [22, -78],
  ];
  return model()
    .add(lathe(profile), {
      grid: [180, 260],
      material: copper({ shine: 0.42 }),
      extra: [red, gold.k22(), solid('#fff0c8', { wrap: 0.5 })],
      move: pose({ rx: -0.13 }),
      paint: (u, v, o) => {
        // sacred thread around the neck, hammered belly, a row of chased petals
        if (v > 0.735 && v < 0.79) {
          o.material = ((v - 0.735) / 0.055) % 0.34 < 0.1 ? 2 : 1;
          o.bump = 0.9 * Math.abs(Math.sin((v - 0.735) * 340));
          return;
        }
        if (Math.abs(v - 0.335) < 0.007 || Math.abs(v - 0.655) < 0.007) o.bump = 0.9;
        if (v > 0.35 && v < 0.64) {
          const row = Math.floor((v - 0.35) / 0.036);
          const a = ((((u * 46 + row * 0.5) % 1) + 1) % 1) - 0.5;
          const b = (((v - 0.35) / 0.036) % 1) - 0.5;
          o.bump = -0.42 * Math.max(0, 1 - (a * a + b * b) * 5);
        }
        if (v > 0.18 && v < 0.33) {
          const q = ((((u * 24) % 1) + 1) % 1) - 0.5;
          const e = (v - 0.18) / 0.15;
          const half = 0.46 * Math.sin(Math.PI * Math.min(1, e * 0.62 + 0.38));
          o.bump = Math.abs(q) < half ? 1.1 * (1 - (q / half) ** 2) : 0;
        }
      },
    })
    .render({ ss: 3, reach: 9 });
}
function coconut() {
  const husk = solid('#7b4a26', { shade: '#34170b', light: '#c8925a', wrap: 0.3, shine: 0.05 });
  const r = [
    [0, 2],
    [15, -1],
    [23, -11],
    [25.4, -22],
    [23, -34],
    [16.5, -43],
    [8.6, -49],
    [4.4, -55],
    [1.2, -62],
  ];
  return model()
    .add(lathe(r, { wave: (a, v) => (v > 0.62 ? 0.9 * Math.sin(a * 9 + v * 12) : 0.7 * Math.sin(a * 3)) }), {
      grid: [150, 130],
      material: husk,
      paint: (u, v, o) => {
        o.bump = 0.9 * noise(u * 70 + v * 4, v * 4, 3) + 0.5 * noise(u * 130, v * 7, 6);
        o.tone = 0.28 * noise(u * 46, v * 5, 9);
      },
    })
    .render({ reach: 6 });
}
function offering({ ctx }) {
  const y = TABLE + 4;
  const shade = { dx: 4, dy: 5, blur: 4, alpha: 0.5, color: DARK };
  const bloom = { base: '#fff0ec', tip: '#e2557f' };
  // incense in a little brass holder on each side, and its smoke
  const holder = model()
    .add(
      lathe([
        [0, 0],
        [9, 0],
        [9.5, -2],
        [4, -4],
        [3, -7],
        [5, -9],
        [0, -10],
      ]),
      { grid: [50, 50], material: brass() },
    )
    .render({ reach: 3 });
  for (const [x, s] of [
    [110, 1],
    [280, -1],
  ]) {
    for (const [lean, tall] of [
      [-5, 70],
      [1, 78],
      [7, 66],
    ]) {
      ctx.strokeStyle = '#5c2a12';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + lean, y - tall);
      ctx.stroke();
      glow(ctx, x + lean, y - tall, 9, '#ff7a2a', 0.9);
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath();
      ctx.arc(x + lean, y - tall, 0.9, 0, TAU);
      ctx.fill();
    }
    holder.draw(ctx, x, y, { shadow: shade });
    smoke(
      ctx,
      [
        [x + 1, y - 78],
        [x - 5 * s, 300],
        [x - 16 * s, 262],
        [x - 8 * s, 220],
        [x - 26 * s, 170],
        [x - 12 * s, 112],
        [x - 30 * s, 50],
        [x - 20 * s, -6],
      ],
      { width: 15, seed: s + 3, alpha: 0.17, blur: 1.5 },
    );
    smoke(
      ctx,
      [
        [x + 7, y - 66],
        [x + 8 * s, 308],
        [x - 4 * s, 270],
        [x - 22 * s, 226],
        [x - 12 * s, 176],
        [x - 34 * s, 118],
        [x - 18 * s, 60],
      ],
      { width: 11, seed: s + 9, alpha: 0.12, blur: 1.5 },
    );
  }
  glow(ctx, CX, y - 50, 130, '#ffb04a', 0.5);
  contactShadow(ctx, CX + 8, y, 104, 14, { alpha: 0.65, color: DARK });
  const back = variants(5, (i) =>
    leaf({ size: 58, kind: 'mango', color: ['#3f7a34', '#52903f', '#356b30'][i % 3], seed: i, bend: 0.2 * (i - 2), turn: 0.16 * (i - 2) }),
  );
  const top = [CX, y - 77];
  const fan = (list) =>
    bouquet(
      ctx,
      list.map(([rot, k], i) => ({ sprite: back[i % 5], x: top[0] + Math.sin(rot) * 14, y: top[1] + 2, rot, scale: k })),
      { shadow: shade },
    );
  fan([
    [-0.42, 1.12],
    [0.42, 1.12],
    [-0.72, 1.18],
    [0.72, 1.18],
    [-1.06, 1.14],
    [1.06, 1.14],
    [-1.4, 1.02],
    [1.4, 1.02],
  ]);
  coconut().draw(ctx, CX, y - 76, { shadow: shade });
  fan([
    [-1.78, 0.9],
    [1.78, 0.9],
  ]);
  pitcher().draw(ctx, CX, y, { shadow: { dx: 8, dy: 4, blur: 6, alpha: 0.5, color: DARK } });
  // vermilion and sandal marks
  for (const [dx, dy, r, c] of [
    [0, -38, 4.6, '#c31322'],
    [0, -38, 1.7, '#ffcf4a'],
    [0, -102, 3, '#c31322'],
  ]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(CX + dx, y + dy, r, 0, TAU);
    ctx.fill();
  }
  glint(ctx, CX - 21, y - 49, 13);
  const flowers = garlandFlowers({ size: 5.2 });
  garland(ctx, catenary([CX - 28, y - 76], [CX + 28, y - 76], 15), flowers, { pattern: 'oy', step: 6.6 });
  // lotus before the kalash, petals on the cloth
  for (const [x, dy, size, view, seed] of [
    [146, 8, 25, 0.8, 3],
    [246, 8, 25, 0.8, 7],
    [80, 13, 22, 0.82, 5],
    [312, 13, 22, 0.82, 9],
  ])
    lotus({ size, view, seed, ...bloom }).draw(ctx, x, y + dy, { shadow: shade });
  const petals = variants(4, (i) =>
    loosePetal({ size: 8, seed: i + 2, material: petalSkin(i % 2 ? '#f6a23a' : '#f7d5dc', i % 2 ? '#ffd873' : '#e2557f') }),
  );
  const rand = rng(14);
  for (let i = 0; i < 16; i++)
    rand
      .pick(petals)
      .draw(ctx, rand.range(14, W - 14), rand.range(TABLE + 18, TABLE + 52), {
        rot: rand.range(-0.5, 0.5),
        scale: rand.range(0.7, 1),
        shadow: { dx: 1.4, dy: 2, blur: 1.6, alpha: 0.5, color: DARK },
      });
  sparks(ctx, { count: 24, box: [30, 180, 330, 220], color: '#ffd27a', size: [0.35, 0.9], avoid: [CX, 170, 112, 100], seed: 8 });
}

export const layers = [
  { name: 'back', draw: backdrop },
  { name: 'lamps', draw: lamps, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: offering, shadowOn: ['lamps', 'back'], lightOn: ['lamps', 'back'] },
  { name: 'garland', draw: overhead, shadowOn: ['lamps', 'back'] },
];
