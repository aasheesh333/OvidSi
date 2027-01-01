// A silk sari gathered into a great round fan of pleats: temple red, a broad gold temple border turned to the centre, bottle green within.

import {
  H,
  TAU,
  W,
  acanthus,
  ball,
  beads,
  catenary,
  clamp,
  curve,
  fbm,
  floret,
  garland,
  garlandFlowers,
  gem,
  gold,
  leaf,
  lerp,
  material,
  model,
  mogra,
  noise,
  paisley,
  paste,
  pixels,
  plumb,
  ramp,
  relief,
  rose,
  smooth,
  variants,
  weave,
} from '../kit/index.js';

export const look = { names: ['Nila', '&', 'Karthik'], font: 'marcellus', ink: '#ffeec8', nameBox: { x: 50, y: 41, w: 48 }, card: 'night' };

const CENTRE = { x: W / 2, y: 232 };
const RIM = { rx: 124, ry: 158 };
const PLEATS = 46;
const REACH = 236;

/** One repeat of the border, inner selvedge at the top, temple spires at the bottom. Drawn where the gold thread shows. */
const borderWeave = weave(
  40,
  64,
  (g, w, h) => {
    const erase = (draw) => {
      g.globalCompositeOperation = 'destination-out';
      draw();
      g.globalCompositeOperation = 'source-over';
    };
    g.fillRect(0, 0, w, 44);
    erase(() => {
      g.fillRect(0, 2.2, w, 1);
      g.fillRect(0, 7.6, w, 1);
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.arc((i + 0.5) * 5, 5.4, 1, 0, TAU);
        g.fill();
      }
      // A vine of florets and mango shapes on a red ground.
      g.fillRect(0, 10.5, w, 18);
      g.fillRect(0, 31, w, 0.9);
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(i * 8 + 4, 33);
        g.lineTo(i * 8 + 7, 36);
        g.lineTo(i * 8 + 4, 39);
        g.lineTo(i * 8 + 1, 36);
        g.fill();
      }
      g.fillRect(0, 40.4, w, 0.9);
    });
    floret(g, { x: 10, y: 19.5, r: 7.6, petals: 8, gap: 0.2 });
    paisley(g, { x: 30, y: 19.5, size: 16, line: 3, dots: 0 });
    for (const x of [0, 20, 40]) {
      g.beginPath();
      g.arc(x, 19.5, 1.3, 0, TAU);
      g.fill();
    }
    // Two stepped temple spires with a small finial each.
    for (const x of [10, 30]) {
      for (let s = 0; s < 6; s++) g.fillRect(x - 8.6 + s * 1.45, 44 + s * 2.3, 17.2 - s * 2.9, 2.5);
      g.beginPath();
      g.arc(x, 60, 1.1, 0, TAU);
      g.fill();
    }
  },
  10,
);

// Temple red: shadows of maroon, lights that turn towards the gold of the weft rather than to pink.
const templeRed = material(['#1d0107', '#56050f', '#9c0b1b', '#c31f20', '#e75f38', '#ffc98c'], {
  metal: 0.5,
  contrast: 1.35,
  wrap: 0.16,
  gloss: 16,
  shine: 0.05,
  occlude: 0.9,
  shadow: 0.66,
  sweep: 0.12,
});

function pleatedSari(ctx) {
  const zari = gold.k22({ metal: 0.72, shine: 0.16, gloss: 22, grain: 0.03 });
  const sheet = (u, v) => {
    const p = u * PLEATS;
    const i = Math.min(PLEATS - 1, Math.floor(p));
    const f = p - i;
    const turn = u * TAU;
    const wander = noise(Math.cos(turn) * 1.9 + 3, Math.sin(turn) * 1.9, 6) * 0.1 + noise(Math.cos(turn) * 1.4 + 9, Math.sin(turn) * 1.4 + v * 1.2, 3) * 0.12 * v;
    const overlap = (f - 0.5) * (0.03 + 0.012 * v);
    const a = turn - Math.PI / 2 + wander + overlap;
    const r = v * REACH;
    const ridge = Math.sin(Math.PI * f ** 0.62);
    const deep = lerp(6.5, 13.5, smooth(0, 0.7, v)) * (1 + 0.24 * noise(i * 1.7, 0.5, 2));
    const hem = (1 - ridge) * 2.6;
    return [CENTRE.x + Math.cos(a) * (RIM.rx + r - hem), CENTRE.y + Math.sin(a) * (RIM.ry + r * 1.06 - hem), deep * ridge];
  };
  const bandWidth = 62 / REACH;
  const paint = (u, v, o) => {
    o.tone = noise(u * 260, v * 14, 4) * 0.05;
    if (v > bandWidth) return;
    if (borderWeave(u * PLEATS, v / bandWidth) > 0.5) {
      o.material = 1;
      o.bump = 0.2 + 0.05 * Math.sin(v * REACH * 9);
    } else o.tone -= 0.12 * smooth(1, 0.72, v / bandWidth);
  };
  model()
    .add(sheet, { grid: [PLEATS * 18, 64], material: templeRed, paint, extra: [zari] })
    .render({ ss: 2, reach: 15, inPlace: true, clip: { x: -12, y: -12, w: W + 24, h: 584 } })
    .draw(ctx, 0, 0, { shadow: { dx: 6, dy: 9, blur: 9, alpha: 0.62, color: '#021009' } });
  // Light falls in from the upper left and dies towards the lower right.
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const fall = ctx.createLinearGradient(40, 20, 380, 560);
  fall.addColorStop(0, 'rgba(255,190,120,.14)');
  fall.addColorStop(0.4, 'rgba(70,0,16,0)');
  fall.addColorStop(1, 'rgba(38,0,14,.62)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Gold buttas woven into the green, left out where the names stand. */
const butta = (g, x, y, size) => {
  g.save();
  g.translate(x, y);
  floret(g, { y: -size * 0.2, r: size * 0.5, petals: 8 });
  for (const s of [1, -1]) acanthus(g, { y: size * 0.62, rot: -Math.PI / 2 + s * 1.05, size: size * 0.62, flip: s, lobes: 0 });
  g.fillRect(-size * 0.04, size * 0.2, size * 0.08, size * 0.5);
  g.restore();
};

function greenSilk({ ctx }) {
  const tones = ramp(['#03170f', '#0a3324', '#125039', '#3f8a68']);
  paste(
    ctx,
    pixels(W, 560, (x, y) => {
      const wander = fbm(x * 0.008, y * 0.006, { seed: 4 }) * 40;
      const fold = Math.sin((x * 0.8 + y * 0.42 + wander) * 0.032) * 0.07 + fbm((x + wander) * 0.01, y * 0.007, { seed: 9 }) * 0.16;
      const light = 0.2 * (1 - Math.hypot((x - 140) / 200, (y - 130) / 260));
      const thread = (Math.sin(x * 5.4) + Math.sin(y * 5.4)) * 0.006;
      const k = Math.round(clamp(0.4 + fold + light + thread) * 255) * 3;
      return [tones[k], tones[k + 1], tones[k + 2]];
    }),
  );
  const cells = [];
  for (let row = 0, y = 82; y < 420; row++, y += 20)
    for (let x = CENTRE.x - 156 + (row % 2) * 12; x < 360; x += 24) {
      const d = Math.hypot((x - CENTRE.x) / RIM.rx, (y - CENTRE.y) / RIM.ry);
      const near = Math.hypot((x - CENTRE.x) / 112, (y - CENTRE.y) / 118);
      if (d < 1.1 && near > 1) cells.push([x, y]);
    }
  relief()
    .raise((g) => cells.forEach(([x, y]) => butta(g, x, y, 7.4)), { height: 0.3, bevel: 0.35 })
    .render(gold.k22({ metal: 0.7, shine: 0.1 }))
    .draw(ctx, 0, 0, { alpha: 0.7 });
}

/** A temple-gold pendant on pearls: an open lotus set with rubies, a row of pearl drops below. */
function pendant(ctx, x, y) {
  const drop = { dx: 3.5, dy: 6, blur: 4.5, alpha: 0.6, color: '#020c07' };
  const soft = { dx: 1.2, dy: 2.4, blur: 1.6, alpha: 0.55, color: '#020c07' };
  const pearls = { r: 1.55, every: 0, shadow: soft };
  for (const s of [-1, 1]) beads(ctx, catenary([x + s * 62, y - 16], [x + s * 15, y + 8], 11), { ...pearls, every: 6 });
  const tip = model().add(ball(2.1), { grid: [20, 16], material: gem('#b00c2c') }).render({ reach: 2 });
  for (let i = -3; i <= 3; i++) {
    const length = 20 - Math.abs(i) * 4;
    const top = y + 30 - Math.abs(i) * 1.6;
    beads(ctx, plumb(x + i * 4.6, top, length, 0), pearls);
    tip.draw(ctx, x + i * 4.6, top + length + 1.4, { shadow: soft });
  }
  const oval = (cx, cy, rx, ry = rx) => (g) => {
    g.beginPath();
    g.ellipse(x + cx, y + cy, rx, ry, 0, 0, TAU);
    g.fill();
  };
  const petal = (angle, length, width) => (g) => {
    g.translate(x, y + 20);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-width, -length * 0.45, -width * 0.8, -length * 0.75, 0, -length);
    g.bezierCurveTo(width * 0.8, -length * 0.75, width, -length * 0.45, 0, 0);
    g.fill();
  };
  const piece = relief({ x: x - 32, y: y - 18, w: 64, h: 54, ss: 3 });
  for (const [i, length] of [
    [3, 25],
    [2, 29],
    [1, 32],
    [0, 34],
  ])
    for (const s of i ? [-1, 1] : [1]) {
      piece.raise(petal(s * i * 0.5, length, 7.6), { height: 1.7, bevel: 2.2, flatten: 1 });
      piece.engrave(petal(s * i * 0.5, length * 0.82, 4.2), { depth: 0.9, bevel: 0.6 });
      piece.raise(petal(s * i * 0.5, length * 0.74, 3), { height: 1.3, bevel: 1.8, material: i % 2 ? 2 : 1 });
    }
  piece.raise(oval(0, 20, 12.6), { height: 2.4, bevel: 2.4, material: 0, flatten: 1.4 }).engrave(oval(0, 20, 9.6), { depth: 0.9, bevel: 0.6 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    piece.raise(oval(Math.cos(a) * 11.1, 20 + Math.sin(a) * 11.1, 0.9), { height: 1, bevel: 0.9 });
  }
  piece
    .raise(oval(0, 20, 6.8), { height: 3, bevel: 5, material: 1 })
    .raise(oval(-17.5, 21, 3, 3), { height: 1.6, bevel: 1.8, material: 2 })
    .raise(oval(17.5, 21, 3, 3), { height: 1.6, bevel: 1.8, material: 2 });
  piece.render([gold.k22(), gem('#b00c2c'), gem('#0d7a4f')], { reach: 5 }).draw(ctx, 0, 0, { shadow: drop });
}

/** Strung jasmine laid across the folds, the way it is worn with silk. */
function jasmine(ctx) {
  const flowers = {
    ...garlandFlowers({ size: 6.4, seed: 3 }),
    w: variants(7, (i) => mogra({ size: 6.2, base: '#ecebd2', color: '#ffffff', seed: i + 1, tilt: 0.16 * (i % 4), roll: i * 0.5 })),
  };
  const shadow = { dx: 2.4, dy: 4, blur: 2.6, alpha: 0.5, color: '#1c0207' };
  garland(
    ctx,
    curve([
      [-14, 300],
      [22, 346],
      [66, 372],
      [118, 380],
      [158, 402],
      [176, 440],
      [170, 486],
    ]),
    flowers,
    { pattern: 'wwwwwwwwwwwwr', step: 6.4, rows: 3, shadow },
  );
  const green = variants(3, (i) => leaf({ kind: 'rose', size: 24, color: '#3f6b3d', seed: i, bend: 0.2 * (i - 1) }));
  for (const [i, rot] of [2.3, -2.4, 3.3].entries()) green[i].draw(ctx, 170, 490, { rot, shadow });
  rose({ size: 17, base: '#8f0d22', tip: '#e2566a', seed: 4 }).draw(ctx, 170, 490, { shadow });
}

function ornaments({ ctx }) {
  pendant(ctx, CENTRE.x, 84);
  jasmine(ctx);
}

export const layers = [
  { name: 'back', draw: greenSilk },
  { name: 'silk', draw: ({ ctx }) => pleatedSari(ctx), shadowOn: 'back' },
  { name: 'front', draw: ornaments, shadowOn: ['silk', 'back'] },
];
