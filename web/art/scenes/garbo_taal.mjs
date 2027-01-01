// A pierced clay garbo lit from within throws circles of light over an indigo wall; crossed dandiya sticks, a mirror-work toran above.

import {
  H,
  TAU,
  W,
  ball,
  border,
  catenary,
  clamp,
  contactShadow,
  diya,
  fbm,
  flame,
  floret,
  garland,
  garlandFlowers,
  glint,
  glow,
  glowing,
  gold,
  lathe,
  lightDiya,
  mandala,
  mirrored,
  mix,
  model,
  noise,
  paste,
  pixels,
  pose,
  rectPath,
  relief,
  rgba,
  rng,
  smooth,
  solid,
  tassel,
  tube,
  vignette,
} from '../kit/index.js';
import { pane, shine } from '../kit/moments-kit.js';

export const look = { names: ['The Patel', 'family'], font: 'rozha', ink: '#fff0cf', scale: 1.0, nameBox: { x: 50, y: 39, w: 46 }, card: 'night' };

const CX = W / 2;
const POT = { x: CX, y: 420, h: 112 };
const HEART = [CX, POT.y - 54];
const C = { red: '#c4182f', indigo: '#2b2f8f', yellow: '#f8b21f', white: '#fbeedb', pink: '#e2387c', green: '#1f8d6c' };

// ---- wall and floor ----

/** The light that comes through the holes: rows of soft discs, larger and fainter with distance. */
function lightCircles(ctx) {
  const [cx, cy] = HEART;
  for (let ring = 0; ring < 9; ring++) {
    const r = 92 + ring * 33 + ring * ring * 1.4;
    const n = 30;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + (ring % 2) * 0.5) / (n - 1)) * Math.PI;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (y > 384) continue;
      const near = ((x - CX) / 104) ** 2 + ((y - 222) / 66) ** 2;
      const calm = smooth(0.75, 1.7, near);
      const power = (0.86 - ring * 0.075) * (0.05 + 0.95 * calm);
      const size = 3.4 + ring * 0.95;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.filter = `blur(${(0.7 + ring * 0.22) * 2}px)`;
      const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.25);
      disc.addColorStop(0, rgba('#ffd27a', power));
      disc.addColorStop(0.7, rgba('#f58a26', power * 0.85));
      disc.addColorStop(1, rgba('#c8402a', 0));
      ctx.fillStyle = disc;
      ctx.scale(1.3, 1);
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.25, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}
function wall({ ctx }) {
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = Math.hypot(x - HEART[0], (y - HEART[1]) * 1.05);
      const warm = Math.exp(-((d / 168) ** 2));
      const rough = 0.05 * fbm(x * 0.03, y * 0.03, { octaves: 5, seed: 4 }) + 0.03 * noise(x * 0.12, y * 0.2, 7);
      const key = 0.16 * clamp(1 - Math.hypot(x - 40, y - 80) / 420);
      const k = 1 + rough * 4 + key * 2;
      const hot = warm * warm;
      return [20 * k + 190 * hot + 62 * warm, 16 * k + 92 * hot + 12 * warm, 74 * k * (1 - 0.6 * hot)];
    }),
  );
  lightCircles(ctx);
  // the cloth on the ground: an embroidered round, seen at a slant
  const ground = 396;
  pane(
    ctx,
    [
      [0, ground],
      [W, ground],
      [W, H],
      [0, H],
    ],
    ['#4a1230', '#2a0c34', '#140a2c'],
    [0, ground],
    [0, H],
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ground, W, H);
  ctx.clip();
  const ring = (kind, n, r0, r1, fill, extra = {}) => ({ kind, n, r0, r1, fill, stroke: kind === 'ring' ? fill : undefined, ...extra });
  const rings = [
    ring('ring', 1, 0, 0.98, C.red),
    ring('ring', 1, 0.9, 0.98, C.yellow),
    ring('triangle', 44, 0.9, 0.975, C.indigo),
    ring('ring', 1, 0.66, 0.84, C.indigo),
    ring('petal', 26, 0.665, 0.835, C.pink),
    ring('dot', 26, 0.725, 0.775, C.white, { turn: 0.5 }),
    ring('dot', 26, 0.72, 0.78, '#ffe9b8'),
    ring('ring', 1, 0.6, 0.63, C.yellow),
    ring('lotus', 18, 0.34, 0.58, C.yellow),
    ring('lotus', 18, 0.36, 0.52, C.green),
    ring('dot', 18, 0.5, 0.55, C.white, { turn: 0.5 }),
  ];
  mandala(ctx, { x: CX, y: 438, r: 232, flat: 0.34, rings });
  ctx.restore();
  const pool = ctx.createRadialGradient(CX, 0, 0, CX, 0, 250);
  pool.addColorStop(0, 'rgba(20,6,40,0)');
  pool.addColorStop(0.35, 'rgba(20,6,40,.18)');
  pool.addColorStop(1, 'rgba(14,6,40,.86)');
  ctx.save();
  ctx.translate(0, 430);
  ctx.scale(1, 0.42);
  ctx.fillStyle = pool;
  ctx.fillRect(0, (ground - 430) / 0.42, W, H);
  ctx.restore();
  glow(ctx, CX, 424, 210, '#ff9a3c', 0.6, { flat: 0.3 });
  pane(
    ctx,
    [
      [0, ground - 10],
      [W, ground - 10],
      [W, ground + 6],
      [0, ground + 6],
    ],
    ['rgba(16,6,40,0)', 'rgba(16,6,40,.5)', 'rgba(16,6,40,0)'],
    [0, ground - 10],
    [0, ground + 6],
  );
  vignette(ctx, { color: '#07051f', alpha: 0.66, clear: 0.4 });
}

// ---- sticks ----

/** A lacquered dandiya between two points: spiral bands, rings of gold, mirrors, a pompom at the far end. */
function dandiya(ctx, from, to, { r = 6, colors, seed = 1 }) {
  const [a, b] = colors.map((c) => solid(c, { shine: 0.5, gloss: 44, wrap: 0.4 }));
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const rings = [0.02, 0.3, 0.335, 0.62, 0.655, 0.93, 0.97];
  model()
    .add(
      tube(
        [from, to],
        (t) =>
          r * (0.9 + 0.1 * Math.cos(t * TAU)) * (rings.some((q) => Math.abs(t - q) < 3 / length) ? 1.22 : 1) * (t > 0.995 || t < 0.005 ? 0.6 : 1),
      ),
      {
        grid: [48, 520],
        material: a,
        extra: [b, gold.k22(), solid(C.white, { shine: 0.3 })],
        paint: (u, v, o) => {
          if (rings.some((q) => Math.abs(v - q) < 3.4 / length)) {
            o.material = 2;
            return;
          }
          const wind = ((((v * length) / 34 + u) % 1) + 1) % 1;
          if (wind < 0.42) o.material = 1;
          else if (wind < 0.47 || wind > 0.95) o.material = 3;
        },
      },
    )
    .render({ inPlace: true, reach: 5 })
    .draw(ctx, 0, 0, { shadow: { dx: 7, dy: 11, blur: 7, alpha: 0.5, color: '#08041e' } });
  const rand = rng(seed);
  for (let t = 0.07; t < 0.92; t += 34 / length) mirror(ctx, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 2.1, rand);
}
/** A small round mirror sewn or set in: it shows a scrap of night, or a scrap of lamp. */
function mirror(ctx, x, y, r, rand) {
  const lit = rand.chance(0.45);
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  const a = rand.range(0.3, 0.6);
  g.addColorStop(0, lit ? '#fff6dc' : '#dfe6ff');
  g.addColorStop(a, lit ? '#ffc76a' : '#7f8fd0');
  g.addColorStop(a + 0.04, lit ? '#a85a22' : '#2a3278');
  g.addColorStop(1, lit ? '#ffe2a4' : '#aebbf0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  if (lit && r > 2.6) glint(ctx, x - r * 0.3, y - r * 0.3, r * 2.2, { alpha: 0.75 });
}
const pompom = (color, r = 7) =>
  model()
    .add(ball(r), {
      grid: [60, 44],
      material: solid(color, { wrap: 0.6, shine: 0 }),
      paint: (u, v, o) => {
        o.bump = 1.1 * noise(u * 26, v * 15, 3);
        o.tone = 0.3 * noise(u * 30, v * 18, 8);
      },
    })
    .render({ reach: r * 0.6 });

function sticks({ ctx }) {
  const cross = [CX, 392];
  const reach = (s, far, near) => [
    [cross[0] - s * near * 0.72, cross[1] + near * 0.7],
    [cross[0] + s * far * 0.7, cross[1] - far * 0.95],
  ];
  const [a0, a1] = reach(1, 224, 90);
  const [b0, b1] = reach(-1, 224, 90);
  dandiya(ctx, b0, b1, { colors: [C.yellow, C.red], seed: 5 });
  dandiya(ctx, a0, a1, { colors: [C.red, C.indigo], seed: 2 });
  for (const [[x, y], s] of [
    [a1, 1],
    [b1, -1],
  ]) {
    const cords = [
      [s * 9, 24, C.yellow],
      [s * 2, 34, C.pink],
      [s * -5, 22, C.green],
    ];
    ctx.lineWidth = 1;
    for (const [dx, dy, c] of cords) {
      ctx.strokeStyle = mix(C.yellow, '#7a2a10', 0.3);
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.quadraticCurveTo(x + dx * 0.9, y + dy * 0.4, x + dx, y + dy);
      ctx.stroke();
      pompom(c, 5.6).draw(ctx, x + dx, y + dy + 3, { shadow: { dx: 4, dy: 6, blur: 4, alpha: 0.5, color: '#08041e' } });
    }
  }
}

// ---- the garbo ----

function garbo() {
  const k = POT.h / 112;
  const profile = [
    [0, 0],
    [20, 0],
    [24, -2],
    [40, -12],
    [54, -30],
    [59, -48],
    [55, -66],
    [42, -80],
    [28, -88],
    [24, -93],
    [25, -97],
    [33, -102],
    [35, -105],
    [32, -107],
    [24, -104],
  ].map(([r, y]) => [r * k, y * k]);
  const clayPot = solid('#a8481f', { shine: 0.1, gloss: 18, wrap: 0.34, occlude: 0.6 });
  const inner = glowing(['#b83a08', '#ff8a1c', '#ffc448', '#ffeaa0']);
  const holes = [
    [0.27, 22, 0.013, 'dot'],
    [0.355, 18, 0.034, 'petal'],
    [0.455, 24, 0.016, 'dot'],
    [0.545, 18, 0.036, 'petal'],
    [0.635, 20, 0.014, 'dot'],
  ];
  const bands = [
    [0.215, C.white],
    [0.235, C.red],
    [0.69, C.red],
    [0.71, C.white],
    [0.77, C.yellow],
    [0.9, C.red],
  ];
  return model()
    .add(lathe(profile), {
      grid: [220, 260],
      material: clayPot,
      extra: [inner, ...bands.map(([, c]) => solid(c, { wrap: 0.4 }))],
      move: pose({ rx: -0.14 }),
      paint: (u, v, o) => {
        o.tone = 0.05 * noise(u * 20, v * 30, 3);
        for (const [row, n, r, kind] of holes) {
          const q = ((((u * n + (kind === 'dot' ? 0.5 : 0)) % 1) + 1) % 1) - 0.5;
          const dy = (v - row) / r;
          const dx = (q * (kind === 'dot' ? 0.075 : 0.052) * 22) / n / (kind === 'dot' ? 0.0135 : 0.0165);
          const d = kind === 'dot' ? Math.hypot(dx, dy) : Math.hypot(dx * (1 + 0.5 * dy), dy * 0.9);
          if (d < 1) {
            o.material = 1;
            o.tone = -0.02 - 0.5 * d * d - (dy < -0.35 ? 0.16 : 0);
            return;
          }
          if (d < 1.35) o.tone -= 0.22;
        }
        bands.forEach(([row], i) => {
          if (Math.abs(v - row) < 0.0085) o.material = 2 + i;
        });
        const bead = ((((u * 46) % 1) + 1) % 1) - 0.5;
        if (Math.hypot(bead * 0.9, (v - 0.74) * 46) < 0.34) o.material = 2;
      },
    })
    .render({ ss: 3, reach: 9 });
}
function lamp({ ctx }) {
  const { x, y } = POT;
  contactShadow(ctx, x, y - 2, 96, 15, { alpha: 0.7, color: '#1a0424' });
  glow(ctx, ...HEART, 170, '#ff8f2e', 0.5);
  garbo().draw(ctx, x, y);
  shine(ctx, (g) => {
    const warm = g.createRadialGradient(...HEART, 0, ...HEART, 74);
    warm.addColorStop(0, 'rgba(255,170,70,.2)');
    warm.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = warm;
    g.fillRect(x - 80, y - 130, 160, 150);
  });
  flame(ctx, x, y - POT.h * 0.9, 24, { halo: 1.1 });
  const flowers = garlandFlowers({ size: 6.4, orange: '#f5820f', yellow: '#ffc21f' });
  garland(ctx, catenary([x - 70, y - 4], [x + 70, y - 4], 15), flowers, { pattern: 'oyorgo', step: 8, rows: 2 });
  const cup = diya({ size: 23 });
  for (const [dx, dy] of [
    [-106, 2],
    [106, 2],
    [-150, -10],
    [150, -10],
  ])
    lightDiya(ctx, cup, x + dx, y + dy, { flameH: 16 });
}

// ---- the toran ----

/** Kutch style door hanging: a mirror-work band and pointed flags, all stitched. */
function toranCloth({ ctx }) {
  const colors = [C.red, C.yellow, C.indigo, C.pink, C.green, C.white];
  const id = (c) => colors.indexOf(c);
  const rand = rng(11);
  const mirrors = [];
  const r = relief({ x: -6, y: -4, w: W + 12, h: 122 });
  const n = 7;
  const w = W / n;
  const flag = (i, k = 1) => {
    const x = (i + 0.5) * w;
    const q = (w / 2) * k;
    const tip = 46 + 62 * k;
    return `M${x - q} 40L${x - q} ${46 + 20 * k}C${x - q} ${46 + 40 * k} ${x - q * 0.3} ${46 + 44 * k} ${x} ${tip}C${x + q * 0.3} ${46 + 44 * k} ${x + q} ${46 + 40 * k} ${x + q} ${46 + 20 * k}L${x + q} 40Z`;
  };
  const cloths = [C.red, C.yellow, C.indigo];
  for (let i = 0; i < n; i++) {
    const main = cloths[i % 3];
    const second = cloths[(i + 1) % 3];
    const x = (i + 0.5) * w;
    r.raise(flag(i, 0.985), { height: 2, bevel: 1.6, material: id(main) });
    r.raise(
      (g) => {
        g.lineWidth = 2;
        g.stroke(new Path2D(flag(i, 0.84)));
      },
      { height: 0.8, bevel: 0.8, inside: true, material: id(C.white) },
    );
    r.raise((g) => floret(g, { x, y: 68, r: 15, petals: 8, heart: 0.1 }), { height: 1, bevel: 1.2, inside: true, material: id(second) });
    r.raise((g) => floret(g, { x, y: 68, r: 9.4, petals: 8, rot: 0.39, heart: 0.5 }), {
      height: 0.8,
      bevel: 0.8,
      inside: true,
      material: id(C.white),
    });
    r.raise(
      (g) => {
        for (const s of [-1, 1]) floret(g, { x: x + s * 15, y: 52, r: 4.6, petals: 5, heart: 0.3 });
        floret(g, { x, y: 92, r: 5, petals: 5, heart: 0.3 });
      },
      { height: 0.9, bevel: 0.8, inside: true, material: id(i % 3 === 2 ? C.pink : C.green) },
    );
    mirrors.push([x, 68, 5.6], [x, 92, 1.9], [x - 15, 52, 1.8], [x + 15, 52, 1.8]);
  }
  r.raise(rectPath(-6, -4, W + 12, 48), { height: 3, bevel: 1.4, material: id(C.indigo), flatten: 0 });
  r.raise(
    (g) => {
      border(g, { x: -6, y: 36, w: W + 12, h: 7, kind: 'petals' });
      border(g, { x: -6, y: 2, w: W + 12, h: 6, kind: 'diamonds' });
    },
    { height: 0.9, bevel: 0.9, inside: true, material: id(C.yellow) },
  );
  r.raise(
    (g) => {
      g.fillRect(-6, 10, W + 12, 1.3);
      g.fillRect(-6, 33, W + 12, 1.3);
    },
    { height: 0.8, bevel: 0.6, inside: true, material: id(C.white) },
  );
  for (let i = 0; i < 14; i++) {
    const x = (i + 0.5) * (W / 14);
    r.raise((g) => floret(g, { x, y: 22, r: 10, petals: 8, heart: 0.1 }), {
      height: 1,
      bevel: 1,
      inside: true,
      material: id(i % 2 ? C.red : C.pink),
    });
    r.raise((g) => floret(g, { x, y: 22, r: 6, petals: 8, rot: 0.39, heart: 0.5 }), { height: 0.8, bevel: 0.7, inside: true, material: id(C.white) });
    mirrors.push([x, 22, 3.7]);
  }
  // rows of thread
  r.ripple((x, y) => 0.09 * Math.sin((x + y) * 3.1) + 0.06 * Math.sin((x - y) * 4.3));
  r.render(colors.map((c) => solid(c, { wrap: 0.42, shine: 0.05, occlude: 0.7 }))).draw(ctx, 0, 0, {
    shadow: { dx: 5, dy: 9, blur: 6, alpha: 0.6, color: '#06031c' },
  });
  for (const [x, y, q] of mirrors) mirror(ctx, x, y, q, rand);
  const lift = ctx.createLinearGradient(0, 0, 0, 112);
  lift.addColorStop(0, 'rgba(12,6,44,.5)');
  lift.addColorStop(1, 'rgba(12,6,44,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = lift;
  ctx.fillRect(0, 0, W, 112);
  ctx.restore();
  const cloth = { dx: 5, dy: 8, blur: 5, alpha: 0.5, color: '#06031c' };
  const balls = [pompom(C.yellow, 5), pompom(C.red, 5), pompom(C.pink, 5), pompom(C.green, 5)];
  for (let i = 0; i < n; i++) balls[i % 2].draw(ctx, (i + 0.5) * w, 111, { shadow: cloth });
  mirrored(ctx, (g, s) => {
    for (const [x, length] of [
      [8, 150],
      [0 + w, 74],
    ]) {
      if (s < 0 && x > W) continue;
      for (let i = 0; i * 15 < length; i++) {
        const y = 74 + i * 15;
        balls[(i + (s > 0 ? 0 : 1)) % 4].draw(g, x, y, { scale: 0.92, shadow: cloth });
      }
      tassel({ h: 26, material: solid(s > 0 ? C.yellow : C.red, { wrap: 0.5 }), head: gold.k22(), cord: 4 }).draw(g, x, 74 + length - 4, {
        shadow: cloth,
      });
    }
  });
}

export const layers = [
  { name: 'back', draw: wall },
  { name: 'sticks', draw: sticks, shadowOn: 'back' },
  { name: 'garbo', draw: lamp, shadowOn: ['sticks', 'back'], lightOn: ['sticks', 'back'] },
  { name: 'toran', draw: toranCloth, shadowOn: 'back' },
];
