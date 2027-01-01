// A panel of zardozi: gold thread vines, silk flowers, pearls and spangles on plum velvet, cut open over a field of mulberry satin.
// A jewel on strings of pearls hangs in front.

import {
  along,
  ball,
  catenary,
  clamp,
  cloth,
  fbm,
  floret,
  gem,
  glint,
  gold,
  H,
  lathe,
  mirrored,
  model,
  paste,
  pixels,
  ramp,
  relief,
  rng,
  smooth,
  solid,
  vignette,
  W,
  walk,
} from '../kit/index.js';
import { Needlework, sequins, warmPearl } from '../kit/nikah-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'playfair', ink: '#ffe9c9', nameBox: { x: 50, y: 48, w: 44 }, card: 'night' };

/** Left half of the satin field's outline, from its crown to its foot: a long cartouche with cusped shoulders. */
const LEFT = [
  ['M', 195, 132],
  ['C', 187, 145, 175, 151, 159, 154],
  ['C', 145, 157, 137, 163, 135, 174],
  ['C', 119, 176, 106, 184, 100, 199],
  ['C', 95, 212, 96, 226, 96, 242],
  ['L', 96, 366],
  ['C', 96, 384, 95, 398, 100, 412],
  ['C', 106, 428, 119, 437, 135, 439],
  ['C', 137, 451, 145, 458, 159, 461],
  ['C', 175, 464, 187, 471, 195, 486],
];
const half = LEFT.map(([c, ...v]) => c + v.join(' ')).join('');
const FIELD = `${half}${LEFT.map(([c, ...v]) => c + v.map((n, i) => (i % 2 ? n : W - n)).join(' ')).join('')}`;
const PLUM = '#430f33';
const SHADOW = { dx: 1.8, dy: 2.6, blur: 2, alpha: 0.62, color: '#12020d' };
const [GOLD, PALE, ROSE, BLUSH] = [0, 1, 2, 3];
const threads = () => [
  gold.k22({ shine: 0.36 }),
  gold.k14({ shine: 0.3 }),
  solid('#a93a5b', { shine: 0.3, gloss: 16, metal: 0.3, occlude: 0.7 }),
  solid('#eeb3ac', { shine: 0.3, gloss: 16, metal: 0.24, occlude: 0.7 }),
];

/** Points of the field's left edge, moved outwards. */
function rim(off, step) {
  const out = [];
  along(half, step, (x, y, a) => out.push([x - Math.sin(a) * off, y + Math.cos(a) * off, a + Math.PI / 2]));
  return out;
}

function satin({ ctx }) {
  const tones = ramp(['#2c0820', '#501437', '#782749', '#a2455f', '#cf8488']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const drift = fbm(x * 0.004, y * 0.0024, { octaves: 2, seed: 7 }) * 46;
      const fold = (across, wide) => 0.5 + 0.5 * Math.cos(((x + y * 0.24 + drift) / wide) * 2 * Math.PI + across);
      const light =
        0.23 +
        0.23 * fold(0.4, 118) ** 1.6 +
        0.08 * fold(2, 47) ** 2 +
        0.1 * smooth(460, 90, y) +
        0.05 * smooth(300, 90, x) +
        Math.sin(y * 3.1) * 0.005;
      const k = Math.round(clamp(light) * 255) * 3;
      return [tones[k], tones[k + 1], tones[k + 2]];
    }),
  );
}

/** A full silk flower: gold sepals, two rows of petals, room for pearls in its heart. */
function silkFlower(work, x, y, r, turn = 0) {
  const petals = r > 15 ? 10 : 8;
  for (let i = 0; i < petals; i++)
    work.leaf({ x, y, rot: turn + (i / petals) * 2 * Math.PI + 0.3, size: r * 1.22, wide: 0.36, curl: 0, material: PALE, pass: 2, rib: false });
  work.flower({ x, y, r, petals, turn, material: ROSE, pass: 3 });
  work.flower({ x, y, r: r * 0.64, petals: petals - 2, turn: turn + 0.2, material: BLUSH, pass: 4, height: 1.2 });
}

/** A short twig of three leaves to fill a gap between scrolls. */
function twig(work, x, y, rot, size) {
  const end = [x + Math.cos(rot) * size, y + Math.sin(rot) * size];
  work.cord([[x, y], [(x + end[0]) / 2, (y + end[1]) / 2], end], { width: 1.5, material: GOLD });
  for (const [s, k] of [
    [-0.75, 0.8],
    [0.75, 0.8],
    [0, 1],
  ])
    work.leaf({ x: end[0], y: end[1], rot: rot + s, size: size * k, wide: 0.44, curl: s * 0.5, material: s ? GOLD : PALE });
}

const SCROLLS = [
  [38, 536, 31],
  [38, 470, 31],
  [38, 404, 31],
  [38, 338, 31],
  [38, 272, 31],
  [39, 205, 31],
  [54, 134, 38],
  [117, 84, 34],
];

function embroidery({ ctx }) {
  paste(ctx, cloth({ color: PLUM, kind: 'velvet', seed: 5 }));
  vignette(ctx, { color: '#10020c', alpha: 0.55, clear: 0.34 });
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(new Path2D(FIELD));
  ctx.restore();

  const work = new Needlework();
  const hearts = [];
  work.scrolls(SCROLLS, {
    spin: -1,
    start: [62, 566],
    width: 2.7,
    material: GOLD,
    leaf: PALE,
    bloom(x, y, r, i) {
      silkFlower(work, x, y, r * 0.47, i * 0.5);
      hearts.push([x, y, r * 0.47]);
    },
  });
  for (const [x, y, rot, size] of [
    [5, 371, 0, 9],
    [5, 305, 0, 9],
    [6, 238, 0, 9],
    [7, 172, -0.5, 10],
    [14, 82, 0, 13],
    [22, 40, 0.5, 14],
    [66, 34, 0.3, 14],
  ])
    twig(work, x, y, rot, size);
  // The edge of the field: a fringe of small leaves between two cords; the pearls come later.
  rim(11, 8.4).forEach(([x, y, a], i) =>
    work.leaf({ x, y, rot: a, size: i % 2 ? 8 : 10.5, wide: 0.62, curl: 0, material: i % 2 ? ROSE : GOLD, pass: 1, rib: false }),
  );
  work.cord(
    rim(10.4, 1.4).map(([x, y]) => [x, y]),
    { width: 2.3, material: GOLD, pass: 5 },
  );
  work.cord(
    rim(1.2, 1.4).map(([x, y]) => [x, y]),
    { width: 2.6, material: PALE, pass: 5 },
  );

  const sewn = work.sew({ x: -2, y: 0, w: W / 2 + 2, h: H, ss: 2 });
  const field = new Path2D(FIELD);
  const free = (x, y, gap) => {
    if (ctx.isPointInPath(field, x * 2, y * 2)) return false;
    for (let a = 0; a < 12; a++)
      for (const q of [0, gap * 0.5, gap]) {
        const i = Math.round((y + Math.sin(a) * q) * sewn.px) * sewn.w + Math.round((x + 2 + Math.cos(a) * q) * sewn.px);
        if (sewn.cover[i]) return false;
      }
    return true;
  };
  const sprite = sewn.render(threads(), { reach: 5 });
  const spangles = sequins(gold.k18({ shine: 0.9 }), 1.6);
  const tiny = sequins(gold.k14({ shine: 0.9 }), 1);
  const bead = model()
    .add(ball(2.35), { grid: [22, 16], material: warmPearl() })
    .render({ reach: 2 });
  const seed = model()
    .add(ball(1.25), { grid: [16, 12], material: warmPearl() })
    .render({ reach: 1 });
  const rand = rng(12);
  const scattered = [];
  for (let i = 0; i < 2600; i++) {
    const x = rand.range(2, 193);
    const y = rand.range(3, 556);
    const big = i < 1300;
    if (scattered.some((p) => Math.hypot(p[0] - x, p[1] - y) < (big ? 15 : 9)) || !free(x, y, big ? 4.6 : 3)) continue;
    scattered.push([x, y, big]);
  }
  const close = { dx: 0.8, dy: 1.2, blur: 0.8, alpha: 0.6, color: '#12020d' };
  mirrored(ctx, (g) => {
    for (const [x, y, big] of scattered) rand.pick(big ? spangles : tiny).draw(g, x, y, { shadow: close });
    sprite.draw(g, 0, 0, { shadow: SHADOW });
    for (const [x, y] of rim(5.8, 4.9)) bead.draw(g, x, y, { shadow: close });
    for (const [x, y, r] of hearts) {
      for (let i = 0; i < 7; i++) seed.draw(g, x + Math.cos(i * 0.898) * r * 0.24, y + Math.sin(i * 0.898) * r * 0.24, { shadow: close });
      bead.draw(g, x, y, { scale: r * 0.06, shadow: close });
    }
  });
  // Crown and foot of the field, where the two halves meet.
  const crest = new Needlework();
  for (const [y, up] of [
    [124, -1],
    [494, 1],
  ]) {
    for (const s of [-0.62, 0.62, 0])
      crest.leaf({
        x: W / 2,
        y: y - up * 2,
        rot: (up * Math.PI) / 2 + s,
        size: s ? 13 : 17,
        wide: 0.5,
        curl: s * 0.6,
        material: s ? PALE : GOLD,
        pass: 1,
      });
    crest.flower({ x: W / 2, y, r: 7.5, petals: 8, material: ROSE, pass: 2 });
  }
  crest.sew({ x: 170, y: 96, w: 50, h: 430 }).render(threads(), { reach: 5 }).draw(ctx, 0, 0, { shadow: SHADOW });
  for (const y of [124, 494]) bead.draw(ctx, W / 2, y, { scale: 1.3, shadow: close });

  const light = ctx.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, 'rgba(255,200,160,.13)');
  light.addColorStop(0.4, 'rgba(255,214,170,0)');
  light.addColorStop(1, 'rgba(24,2,26,.5)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** The jewel: a ruby in a gold flower, with three pearl drops. Its origin is the ring it hangs from. */
function jewel() {
  const box = { x: -26, y: -4, w: 52, h: 70, ss: 3 };
  const petals = (n, r0, r1, wide) => (g) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI - Math.PI / 2;
      g.save();
      g.translate(0, 24);
      g.rotate(a);
      g.beginPath();
      g.moveTo(r0, 0);
      g.bezierCurveTo(r0 + 2, wide, r1 - 2, wide, r1, 0);
      g.bezierCurveTo(r1 - 2, -wide, r0 + 2, -wide, r0, 0);
      g.fill();
      g.restore();
    }
  };
  const disc =
    (r, y = 24) =>
    (g) => {
      g.beginPath();
      g.arc(0, y, r, 0, 7);
      g.fill();
    };
  return relief(box)
    .raise(petals(12, 6, 21, 5), { height: 2, bevel: 2, material: 0 })
    .raise(petals(12, 9, 18, 2.4), { height: 1, bevel: 1, material: 1, inside: true })
    .raise(disc(10.4), { height: 2.6, bevel: 2, material: 0, flatten: 0 })
    .raise(disc(7.6), { height: 2.6, bevel: 6, material: 1, edge: 'chamfer' })
    .raise((g) => floret(g, { x: 0, y: 3, r: 4.4, petals: 5 }), { height: 1.6, bevel: 1.4, material: 0 })
    .render([gold.k22({ shine: 0.4 }), gem('#b0163c')], { reach: 5 });
}

function strings({ ctx }) {
  const pearls = warmPearl();
  const bead = (r) =>
    model()
      .add(ball(r), { grid: [24, 18], material: pearls })
      .render({ reach: r });
  const small = bead(2);
  const large = bead(3.1);
  const gilt = model()
    .add(ball(1.5), { grid: [18, 14], material: gold.k22() })
    .render({ reach: 1 });
  const drop = model()
    .add(
      lathe([
        [0, 0],
        [1, 1],
        [2.4, 5],
        [3.6, 9],
        [3.2, 12],
        [0, 14],
      ]),
      { grid: [30, 30], material: pearls },
    )
    .render({ reach: 3 });
  const shadow = { dx: 4, dy: 6, blur: 4, alpha: 0.55, color: '#12020d' };
  const top = [W / 2, 40];
  mirrored(ctx, (g) => {
    for (const [x, sag] of [
      [-6, 40],
      [44, 24],
    ])
      walk(catenary([x, -6], [top[0] - 8, top[1] + (x < 0 ? 2 : -3)], sag), 4.2, (px, py, a, i) =>
        (i % 9 === 4 ? gilt : small).draw(g, px, py, { shadow }),
      );
  });
  jewel().draw(ctx, top[0], top[1] - 8, { shadow });
  for (const [dx, y, n] of [
    [-9, 72, 1],
    [9, 72, 1],
    [0, 76, 2],
  ]) {
    gilt.draw(ctx, top[0] + dx, y, { shadow });
    for (let i = 0; i < n - 1; i++) large.draw(ctx, top[0] + dx, y + 4 + i * 6, { shadow });
    drop.draw(ctx, top[0] + dx, y + 1 + (n - 1) * 6, { shadow });
  }
  glint(ctx, top[0] - 3, top[1] + 12, 12, { alpha: 0.9 });
}

export const layers = [
  { name: 'satin', draw: satin },
  { name: 'embroidery', draw: embroidery, shadowOn: 'satin' },
  { name: 'strings', draw: strings, shadowOn: ['embroidery', 'satin'] },
];
