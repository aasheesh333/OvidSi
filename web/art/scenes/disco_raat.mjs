// A seventies dance floor: a mirror ball in front of nested arches in orange, magenta and violet, coloured beams, lit floor tiles.

import {
  H,
  SCALE,
  TAU,
  W,
  archPath,
  clamp,
  fbm,
  glint,
  glow,
  gold,
  makeCanvas,
  mix,
  model,
  paste,
  pixels,
  puffStar,
  relief,
  rgb,
  rgba,
  rng,
  silver,
  smooth,
  solid,
  sparks,
  vignette,
} from '../kit/index.js';
import { discoBall, lacquer } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'limelight', ink: '#ffeccb', scale: 1.5, nameBox: { x: 50, y: 46, w: 46 }, card: 'night' };

const FLOOR = 384;
const BALL = { x: W / 2, y: 104, r: 50 };
const COLORS = { orange: '#ff7a24', amber: '#ffb635', pink: '#ff4f8f', magenta: '#d81f84', violet: '#7c35d6', plum: '#3a1266' };
const deep = { dx: 5, dy: 8, blur: 7, alpha: 0.6, color: '#14021f' };

/** From the outside in: [width of the opening, top, material, how far it stands out]. */
const ARCHES = [
  [452, -46, 'violet'],
  [404, -14, 'magenta'],
  [358, 16, 'pink'],
  [312, 46, 'orange'],
  [268, 76, 'amber'],
];
const opening = (w, top) => archPath({ kind: 'round', x: W / 2, top, bottom: 620, w, rise: w * 0.5 });

function stage({ ctx }) {
  const inner = rgb('#34105c');
  const outer = rgb('#16062f');
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = clamp(Math.hypot(x - BALL.x, (y - 210) * 0.8) / 210);
      const smoke = 0.12 * fbm(x * 0.011, y * 0.014, { seed: 6 });
      return [0, 1, 2].map((i) => inner[i] + (outer[i] - inner[i]) * clamp(d + smoke));
    }),
  );
  // Each arch is a board standing a step behind the one before it; a thin gold line closes its edge.
  const skins = Object.fromEntries(
    Object.entries(COLORS).map(([name, c]) => [name, lacquer(c, { shine: 0.12, gloss: 30, wrap: 0.3, light: mix(c, '#ffe2b8', 0.42) })]),
  );
  const line = gold.k18({ shine: 0.4 });
  for (const [w, top, color] of [...ARCHES].reverse()) {
    const [inside, crown] = [w - 42, top + 21];
    relief({ x: -10, y: -10, w: W + 20, h: FLOOR + 20 })
      .mould(
        opening(inside, crown),
        [
          { w: 4, h: 3.4, shape: 'ogee' },
          { w: 13, h: 3.4, shape: 'flat' },
          { w: 4, h: 2.2, shape: 'ogee' },
          { w: 200, h: 2.2, shape: 'flat' },
        ],
        { material: 0 },
      )
      .render(skins[color], { reach: 12 })
      .draw(ctx, 0, 0, { shadow: { dx: 5, dy: 8, blur: 8, alpha: 0.7, color: '#5a0638' } });
    trim(ctx, inside / 2, crown, line);
  }
  lightRays(ctx, 0.5);
  reflections(ctx, BALL, 210, 11, [0, 0, W, FLOOR], 0.62);
  floor(ctx);
  vignette(ctx, { color: '#0d0220', alpha: 0.55, clear: 0.5 });
}

/** A gold rod along the edge of an arch. */
function trim(ctx, r, crown, material) {
  const spring = crown + r;
  const drop = FLOOR - spring;
  const length = Math.PI * r + 2 * drop;
  const at = (v) => {
    const d = v * length;
    if (d < drop) return [-r, FLOOR - d, Math.PI];
    if (d > length - drop) return [r, spring + d - (length - drop), 0];
    const a = Math.PI * (1 + (d - drop) / (Math.PI * r));
    return [r * Math.cos(a), spring + r * Math.sin(a), a];
  };
  model()
    .add(
      (u, v) => {
        const [x, y, a] = at(v);
        const q = 1.1 * Math.cos(u * TAU);
        return [W / 2 + x + Math.cos(a) * q, y + Math.sin(a) * q, 1.1 * Math.sin(u * TAU)];
      },
      { grid: [12, 260], material },
    )
    .render({ ss: 4, reach: 3, inPlace: true })
    .draw(ctx, 0, 0, { shadow: { dx: 1, dy: 1.6, blur: 1.4, alpha: 0.5, color: '#5a0638' } });
}

/** A floor of glass tiles lit from below, with everything above mirrored in it. */
function floor(ctx) {
  const k = SCALE;
  const copy = makeCanvas(W * k, H * k);
  copy.getContext('2d').drawImage(ctx.canvas, 0, 0);
  const lamps = [COLORS.orange, COLORS.pink, COLORS.violet, COLORS.amber, COLORS.magenta, COLORS.plum].map(rgb);
  const r = rng(14);
  const pattern = Array.from({ length: 900 }, () => [r.int(0, 5), r.range(0.12, 1) ** 1.6]);
  const tiles = pixels(W, H - FLOOR, (x, y) => {
    const depth = 30 / (y + 11);
    const u = (x - W / 2) * depth * 0.034 + 20.5;
    const v = depth * 2.6 + 0.2;
    const [iu, iv] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - iu, v - iv];
    const [which, power] = pattern[(iu * 31 + iv * 17 + 900) % 900];
    const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
    const pane = smooth(0.02, 0.07, edge);
    const heart = 0.5 + 0.5 * smooth(0.75, 0, Math.hypot(fu - 0.5, fv - 0.5));
    const lit = pane * power * heart * smooth(0, 22, y + 8);
    return lamps[which].map((c, i) => [22, 8, 44][i] * (1 - 0.5 * pane) + c * lit);
  });
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FLOOR, W, H - FLOOR);
  ctx.clip();
  paste(ctx, tiles, { y: FLOOR });
  ctx.globalCompositeOperation = 'screen';
  for (let d = 0; d < H - FLOOR; d += 0.5) {
    ctx.globalAlpha = 0.62 * Math.exp(-d / 62);
    const from = FLOOR - d * 1.05 - 1;
    ctx.drawImage(copy, 0, from * k, W * k, k * 0.5, 0.35 * Math.sin(d * 0.7) - 1, FLOOR + d, W + 2, 0.55);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const edge = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 14);
  edge.addColorStop(0, 'rgba(18,2,34,.75)');
  edge.addColorStop(1, 'rgba(18,2,34,0)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, FLOOR, W, 14);
  ctx.restore();
  glow(ctx, W / 2, FLOOR + 30, 210, '#ff5fa0', 0.3, { flat: 0.3 });
}

/** Coloured beams thrown out by the ball. */
function lightRays(ctx, alpha) {
  const beams = [
    [2.72, 0.05, COLORS.pink],
    [2.38, 0.07, COLORS.amber],
    [2.04, 0.045, '#b06bff'],
    [1.72, 0.04, COLORS.pink],
    [1.4, 0.045, COLORS.amber],
    [1.08, 0.05, '#b06bff'],
    [0.76, 0.07, COLORS.orange],
    [0.4, 0.05, COLORS.pink],
    [3.3, 0.06, COLORS.orange],
    [-0.16, 0.06, '#b06bff'],
    [3.9, 0.07, COLORS.amber],
    [-0.76, 0.07, COLORS.pink],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(BALL.x, BALL.y);
  for (const [soft, k] of [
    [7, 0.8],
    [1.6, 0.5],
  ]) {
    ctx.filter = `blur(${soft * SCALE}px)`;
    for (const [a, w, color] of beams) {
      const g = ctx.createRadialGradient(0, 0, BALL.r * 0.8, 0, 0, 430);
      const quiet = a > 1 && a < 2.1 ? 0.5 : 1;
      g.addColorStop(0, rgba(mix(color, '#ffffff', 0.35), alpha * k * quiet));
      g.addColorStop(0.5, rgba(color, alpha * k * 0.42 * quiet));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(460 * Math.cos(a - w), 460 * Math.sin(a - w));
      ctx.lineTo(460 * Math.cos(a + w), 460 * Math.sin(a + w));
      ctx.fill();
    }
  }
  ctx.restore();
}

/** The small squares of light that a mirror ball throws on everything around it. */
function reflections(ctx, { x, y }, count, seed, box, alpha) {
  const r = rng(seed);
  const colors = ['#fff0d0', '#ffc4de', '#ffd58a', '#d9c0ff'];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const a = r() * TAU;
    const d = 76 + 330 * r() ** 0.8;
    const [px, py] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    if (px < box[0] || px > box[0] + box[2] || py < box[1] || py > box[1] + box[3]) continue;
    if (((px - W / 2) / 108) ** 2 + ((py - 258) / 64) ** 2 < 1) continue;
    const s = 1.6 + d * 0.012 * r.range(0.6, 1.2);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2);
    ctx.filter = `blur(${0.7 * SCALE}px)`;
    ctx.globalAlpha = alpha * r.range(0.3, 1);
    ctx.fillStyle = r.pick(colors);
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function balls({ ctx }) {
  const metal = silver({ contrast: 1.25, shine: 0.5 });
  const tints = ['#ff9d4a', '#ff5f9e', '#a869ff', '#ffd07a'].map((c) => solid(c, { metal: 0.6, shine: 0.5, gloss: 30 }));
  const big = discoBall({ r: BALL.r, cord: BALL.y - BALL.r + 20, rows: 20, silver: metal, tints, seed: 4 });
  const small = discoBall({ r: 22, cord: 280, rows: 13, silver: metal, tints, seed: 8 });
  for (const [x, y, s] of [
    [38, 214, 1],
    [352, 246, 0.86],
  ]) {
    glow(ctx, x, y, 62, '#ff8fc0', 0.35);
    small.draw(ctx, x, y - 302 * s, { scale: s, shadow: deep });
  }
  const star = puffStar({ r: 15, points: 4, inner: 0.34, material: gold.k18({ shine: 0.5 }) });
  const wire = (x, y) => {
    ctx.fillStyle = 'rgba(255,220,170,.55)';
    ctx.fillRect(x - 0.35, -10, 0.7, y);
  };
  for (const [x, y, s] of [
    [78, 128, 1],
    [20, 118, 0.7],
    [310, 150, 0.84],
    [372, 112, 1],
    [70, 282, 0.74],
    [330, 318, 0.66],
  ]) {
    wire(x, y);
    star.draw(ctx, x, y, { scale: s, shadow: deep });
  }
  glow(ctx, BALL.x, BALL.y, 150, '#ffb0d4', 0.5);
  big.draw(ctx, BALL.x, -20, { shadow: { dx: 8, dy: 12, blur: 10, alpha: 0.65, color: '#14021f' } });
  for (const [x, y, s] of [
    [-20, -24, 26],
    [14, 10, 14],
    [-34, 8, 11],
    [26, -30, 10],
  ])
    glint(ctx, BALL.x + x, BALL.y + y, s, { color: '#fff4e2' });
  for (const [x, y, s] of [
    [30, 206, 13],
    [345, 238, 11],
  ])
    glint(ctx, x, y, s, { color: '#fff4e2' });
  sparks(ctx, { count: 36, box: [0, 10, W, 380], color: '#ffd7a0', size: [0.4, 1.1], avoid: [W / 2, 258, 110, 66], seed: 3 });
  // The wires fade in at the top, so that nothing shows when the layer sways.
  const veil = ctx.createLinearGradient(0, 3, 0, 24);
  veil.addColorStop(0, '#000');
  veil.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, 24);
  ctx.restore();
}

export const layers = [
  { name: 'back', draw: stage },
  { name: 'front', draw: balls, shadowOn: 'back', lightOn: 'back' },
];
