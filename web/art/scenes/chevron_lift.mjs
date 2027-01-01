// The lift of a grand 1920s hotel: black marble, stepped champagne gold, doors just opening on a warm lacquered car, a coupe tower waiting.

import {
  H,
  W,
  clamp,
  fbm,
  glow,
  gold,
  lathe,
  marble,
  mirrored,
  mix,
  model,
  paste,
  pixels,
  rectPath,
  relief,
  rgba,
  solid,
  sparks,
} from '../kit/index.js';
import { champagne, coupe, lacquerBlack, pane, poly, soft, sparkle, stepped } from '../kit/moments-kit.js';

export const look = { names: ['Nisha'], font: 'limelight', ink: '#f8e3b4', scale: 1.2, nameBox: { x: 50, y: 42, w: 46 }, card: 'night' };

const CX = W / 2;
const DOOR = {
  half: 124,
  top: 142,
  bottom: 448,
  steps: [
    [15, 12],
    [15, 12],
    [18, 10],
  ],
};
const LEAF = 29;
const L = CX - DOOR.half;
const R = CX + DOOR.half;
const INNER = { l: 108, r: 282, t: 172, b: 408 };

/** Inside the car: a lit stepped ceiling, bronze mirror walls, a calm lacquered back. */
function car({ ctx }) {
  ctx.fillStyle = '#0a0709';
  ctx.fillRect(0, 0, W, H);
  const { l, r, t, b } = INNER;
  const bottom = DOOR.bottom + 14;
  paste(
    ctx,
    pixels(r - l, b - t, (x, y) => {
      const u = x / (r - l) - 0.5;
      const v = y / (b - t);
      const lamp = Math.exp(-((u * 1.7) ** 2) - v * 2.1);
      const low = Math.exp(-((u * 2.2) ** 2) - ((v - 1) * 3.2) ** 2);
      const k = 0.1 + 0.72 * lamp + 0.34 * low + 0.03 * fbm(x * 0.01, y * 0.03, { seed: 4 });
      return [18 + 110 * k, 11 + 76 * k, 11 + 40 * k];
    }),
    { x: l, y: t },
  );
  // tone on tone chevrons in the lacquer
  ctx.save();
  ctx.beginPath();
  ctx.rect(l, t, r - l, b - t);
  ctx.clip();
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 12; i++) {
    const y = t + 10 + i * 27;
    ctx.strokeStyle = rgba('#e9c680', 0.055);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(l - 4, y + 66);
    ctx.lineTo(CX, y);
    ctx.lineTo(r + 4, y + 66);
    ctx.stroke();
  }
  ctx.restore();
  const side = (g) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const at = (q) => {
        const e = q ** 0.82;
        return [L - 2 + (l - L + 2) * e, 130 + (t - 130) * e, bottom + (b - bottom) * e];
      };
      const [x0, a0, b0] = at(i / n);
      const [x1, a1, b1] = at((i + 1) / n);
      pane(
        g,
        [
          [x0, a0],
          [x1, a1],
          [x1, b1],
          [x0, b0],
        ],
        ['#1a0f0b', '#6d4f2c', '#b8925a', '#4a321c', '#150c0a'],
        [x0, 0],
        [x1, 0],
      );
      pane(
        g,
        [
          [x0, a0],
          [x1, a1],
          [x1, b1],
          [x0, b0],
        ],
        [
          [0, 'rgba(10,6,8,0)'],
          [0.55, 'rgba(10,6,8,.5)'],
          [1, 'rgba(10,6,8,.9)'],
        ],
        [0, t],
        [0, b],
      );
    }
  };
  mirrored(ctx, side);
  // ceiling light in three steps
  pane(
    ctx,
    [
      [L, 128],
      [R, 128],
      [r, t],
      [l, t],
    ],
    ['#2b1c12', '#4a3320'],
    [0, 128],
    [0, t],
  );
  [
    [18, 0, '#9c7740'],
    [34, 3, '#e6bd74'],
    [50, 6, '#fff0c9'],
  ].forEach(([inset, up, c]) =>
    pane(
      ctx,
      [
        [L + inset, 128 + up],
        [R - inset, 128 + up],
        [r - inset * 0.62, t - 3 - up * 0.6],
        [l + inset * 0.62, t - 3 - up * 0.6],
      ],
      [mix(c, '#7a4a1c', 0.2), c],
      [0, 128],
      [0, t],
    ),
  );
  glow(ctx, CX, 160, 130, '#ffd08a', 0.5, { flat: 0.55 });
  // floor of the car
  pane(
    ctx,
    [
      [l, b],
      [r, b],
      [R, bottom],
      [L, bottom],
    ],
    ['#3a2716', '#140d0b'],
    [0, b],
    [0, bottom],
  );
  // edges of the back wall and the hand rail
  const trim = relief({ x: l - 6, y: t - 4, w: r - l + 12, h: b - t + 8 })
    .raise(rectPath(l, t, r - l, 2), { height: 1, bevel: 0.8 })
    .raise(rectPath(l - 0.8, t, 1.6, b - t), { height: 1, bevel: 0.8 })
    .raise(rectPath(r - 0.8, t, 1.6, b - t), { height: 1, bevel: 0.8 })
    .raise(rectPath(l, b - 9, r - l, 9), { height: 1, bevel: 1 })
    .engrave(rectPath(l, b - 5, r - l, 1), { depth: 0.6 })
    .render(champagne());
  trim.draw(ctx);
  ctx.fillStyle = 'rgba(8,5,6,.28)';
  ctx.fillRect(l, t + 30, 3, b - t - 30);
  ctx.fillRect(r - 3, t + 30, 3, b - t - 30);
}

const crown = { x: CX, y: 117, r: 37 };

/** The wall: marble, the stepped portal, its dial and sunburst, half open doors, tiered lamps. */
function lobby({ ctx }) {
  paste(ctx, marble({ color: '#17131a', vein: '#8d7550', warm: '#4b3a2c', strength: 0.62, scale: 1.15, seed: 12 }));
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(6,4,8,.35)');
  shade.addColorStop(0.3, 'rgba(6,4,8,0)');
  shade.addColorStop(1, 'rgba(6,4,8,.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  const wall = relief({});
  const gilt = champagne();
  // thin gold steps echoing up the wall
  const echo = (grow, width) => (g) => {
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    g.lineWidth = width;
    g.stroke(new Path2D(stepped({ ...DOOR, x: CX, bottom: 600, grow })));
  };
  for (const [grow, width] of [
    [34, 2.4],
    [41, 1],
    [58, 2.4],
    [65, 1],
    [84, 2.4],
    [91, 1],
    [112, 2.4],
    [119, 1],
  ])
    wall.raise(echo(grow, width), { height: 1, bevel: 0.7 });
  // the portal: gold, lacquer, gold
  const bands = [
    [20, 2.2, 0],
    [15.5, 3.4, 1],
    [11.5, 4.8, 0],
    [7, 3.6, 1],
    [3.4, 2.2, 0],
  ];
  for (const [grow, height, mat] of bands)
    wall.raise(stepped({ ...DOOR, x: CX, bottom: 600, grow }), { height, bevel: 0.9, edge: 'chamfer', material: mat, flatten: 0 });
  wall.cut(stepped({ ...DOOR, x: CX, bottom: 600 }));
  wall.render([gilt, lacquerBlack()]).draw(ctx, 0, 0, { shadow: { dx: 3, dy: 5, blur: 5, alpha: 0.8, color: '#020103' } });
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.fill(new Path2D(stepped({ ...DOOR, x: CX, bottom: 600 })));
  ctx.restore();

  doors(ctx);
  sunburst(ctx, gilt);
  mirrored(ctx, (g) => lamp(g, 26, 236));
}

/** Two door leaves drawn back to the sides; closed, their chevrons would meet. */
function doors(ctx) {
  mirrored(ctx, (g, s) => {
    const x = s > 0 ? L : L;
    const leafShape = poly([
      [x, 560],
      [x, 176],
      [x + 15, 176],
      [x + 15, 164],
      [x + LEAF, 164],
      [x + LEAF, 560],
    ]);
    const r = relief({ x: x - 1, y: 150, w: LEAF + 3, h: 410 }).raise(leafShape, { height: 2, bevel: 0.8 });
    const chevrons = (c) => {
      for (let i = 0; i < 13; i++) {
        const y = 150 + i * 31;
        for (const [d, thick] of [
          [0, 11],
          [15, 3.4],
          [21, 1.6],
        ]) {
          c.beginPath();
          c.moveTo(x + LEAF - 3, y + d);
          c.lineTo(x + LEAF - 3, y + d + thick);
          c.lineTo(x + 2, y + d + thick + 22);
          c.lineTo(x + 2, y + d + 22);
          c.fill();
        }
      }
    };
    r.raise(chevrons, { height: 0.9, bevel: 0.8, inside: true, material: 1 });
    r.engrave(rectPath(x + LEAF - 2.2, 150, 0.8, 410), { depth: 0.8 });
    r.render([lacquerBlack(), champagne()]).draw(g, 0, 0, { shadow: { dx: 4, dy: 2, blur: 5, alpha: 0.7, color: '#020103' } });
    const fall = g.createLinearGradient(0, 160, 0, 450);
    fall.addColorStop(0, 'rgba(8,4,6,0)');
    fall.addColorStop(1, 'rgba(8,4,6,.55)');
    g.fillStyle = fall;
    g.fillRect(x, 160, LEAF, 400);
  });
}

/** The floor dial in a fan of stepped rays. */
function sunburst(ctx, gilt) {
  const { x, y, r } = crown;
  const fan = relief({ x: 70, y: 0, w: 250, h: 150 });
  const n = 17;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + ((i + 0.5) / n) * Math.PI;
    const half = (Math.PI / n) * 0.46;
    const k = Math.abs(i - (n - 1) / 2);
    const len = [108, 92, 99, 82, 88, 72, 76, 62, 64][k];
    const ray = (q, h) =>
      poly([
        [x + 30 * Math.cos(a - h), y + 30 * Math.sin(a - h)],
        [x + q * Math.cos(a - h), y + q * Math.sin(a - h)],
        [x + (q + 5) * Math.cos(a), y + (q + 5) * Math.sin(a)],
        [x + q * Math.cos(a + h), y + q * Math.sin(a + h)],
        [x + 30 * Math.cos(a + h), y + 30 * Math.sin(a + h)],
      ]);
    fan.raise(ray(len, half), { height: 1.6, bevel: 1.1, edge: 'chamfer', material: i % 2 ? 1 : 0 });
    if (!(i % 2)) fan.engrave(ray(len - 9, half * 0.38), { depth: 0.8, bevel: 0.6, material: 1 });
  }
  fan.render([gilt, lacquerBlack({ lift: 0.06 })]).draw(ctx, 0, 0, { shadow: { dx: 2, dy: 3, blur: 3, alpha: 0.8, color: '#020103' } });
  const half = (q, drop = 0) => `M${x - q} ${y + drop}A${q} ${q} 0 0 1 ${x + q} ${y + drop}Z`;
  const rim = relief({ x: x - r - 12, y: y - r - 10, w: 2 * r + 24, h: r + 20 })
    .raise(half(r + 7, 5), { height: 3.4, bevel: 1.6 })
    .raise(half(r + 2, 2), { height: -2.2, bevel: 1 })
    .render(gilt);
  rim.draw(ctx, 0, 0, { shadow: { dx: 2, dy: 4, blur: 3, alpha: 0.8, color: '#020103' } });
  const face = ctx.createRadialGradient(x, y, 4, x, y, r);
  face.addColorStop(0, '#fffbe9');
  face.addColorStop(0.7, '#fbe3ae');
  face.addColorStop(1, '#d59a4c');
  ctx.fillStyle = face;
  ctx.fill(new Path2D(half(r)));
  // marks for the floors and the hand
  const marks = relief({ x: x - r - 2, y: y - r - 2, w: 2 * r + 4, h: r + 10, ss: 3 });
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + ((i + 0.6) / 9.2) * Math.PI;
    const big = i % 2 === 0;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const q = r - 6;
    const w = big ? 2.2 : 1.3;
    marks.raise(
      poly([
        [x + (q + w * 1.4) * c, y + (q + w * 1.4) * s],
        [x + q * c - w * s, y + q * s + w * c],
        [x + (q - w * 1.4) * c, y + (q - w * 1.4) * s],
        [x + q * c + w * s, y + q * s - w * c],
      ]),
      { height: 0.9, bevel: 0.8, material: 1 },
    );
  }
  const a = Math.PI * 1.68;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const hand = (b, e, w0, w1) =>
    poly([
      [x + b * c - w0 * s, y + b * s + w0 * c],
      [x + e * c - w1 * s, y + e * s + w1 * c],
      [x + e * c + w1 * s, y + e * s - w1 * c],
      [x + b * c + w0 * s, y + b * s - w0 * c],
    ]);
  marks.raise(hand(0, r - 15, 1.1, 0.8), { height: 1.4, bevel: 0.8 }).raise(
    poly([
      [x + (r - 16) * c - 3.4 * s, y + (r - 16) * s + 3.4 * c],
      [x + (r - 7) * c, y + (r - 7) * s],
      [x + (r - 16) * c + 3.4 * s, y + (r - 16) * s - 3.4 * c],
    ]),
    { height: 1.4, bevel: 0.9 },
  );
  marks.raise(`M${x - 7} ${y}A7 7 0 0 1 ${x + 7} ${y}Z`, { height: 2, bevel: 2 });
  marks.render([gold.k22({ lift: -0.14 }), lacquerBlack()]).draw(ctx, 0, 0, { shadow: { dx: 1.4, dy: 2, blur: 1.4, alpha: 0.5, color: '#5a2c08' } });
  glow(ctx, x, y - 12, 78, '#ffd590', 0.34);
}

/** A wall lamp: three tiers of frosted glass in a stepped gold mount. */
function lamp(ctx, x, y) {
  glow(ctx, x, y - 24, 92, '#ffc479', 0.5);
  soft(ctx, 9, (g) => {
    pane(
      g,
      [
        [x - 9, y - 44],
        [x + 9, y - 44],
        [x + 34, y - 150],
        [x - 34, y - 150],
      ],
      ['rgba(255,206,132,.75)', 'rgba(255,206,132,0)'],
      [0, y - 44],
      [0, y - 150],
    );
    pane(
      g,
      [
        [x - 7, y + 26],
        [x + 7, y + 26],
        [x + 26, y + 120],
        [x - 26, y + 120],
      ],
      ['rgba(255,196,120,.5)', 'rgba(255,196,120,0)'],
      [0, y + 26],
      [0, y + 120],
    );
  });
  const tier = (w, top, bottom) => {
    pane(
      ctx,
      [
        [x - w, bottom],
        [x - w, top],
        [x + w, top],
        [x + w, bottom],
      ],
      ['#c98437', '#ffe2a4', '#fffdf0', '#ffe6b0', '#b87430'],
      [x - w, 0],
      [x + w, 0],
    );
    pane(
      ctx,
      [
        [x - w, bottom],
        [x - w, top],
        [x + w, top],
        [x + w, bottom],
      ],
      ['rgba(140,70,20,0)', 'rgba(140,70,20,.5)'],
      [0, top],
      [0, bottom],
    );
  };
  tier(4, y - 62, y);
  tier(8, y - 48, y);
  tier(12.5, y - 32, y);
  const mount = relief({ x: x - 20, y: y - 66, w: 40, h: 110 });
  for (const s of [-1, 1])
    for (const [w, top] of [
      [4, -62],
      [8, -48],
      [12.5, -32],
    ])
      mount.raise(rectPath(x + s * w - 0.7, y + top, 1.4, -top), { height: 1.2, bevel: 0.6 });
  for (const [w, top] of [
    [4, -62],
    [8, -48],
    [12.5, -32],
  ])
    mount.raise(rectPath(x - w - 0.7, y + top - 0.6, 2 * w + 1.4, 1.6), { height: 1.2, bevel: 0.6 });
  for (const [w, a, b] of [
    [15, 0, 6],
    [11, 6, 13],
    [7, 13, 21],
    [3.4, 21, 32],
  ])
    mount.raise(rectPath(x - w, y + a, 2 * w, b - a), { height: 2.4, bevel: 1.1 });
  mount.render(champagne()).draw(ctx, 0, 0, { shadow: { dx: 2, dy: 4, blur: 3, alpha: 0.7, color: '#020103' } });
  glow(ctx, x, y - 26, 34, '#fff0c6', 0.5);
}

/** A fan palm leaf: folded blades spreading from a stalk. */
function fanPalm({ size = 90, blades = 15, spread = 2.5, material, tilt = 0 }) {
  const m = model();
  for (let i = 0; i < blades; i++) {
    const t = i / (blades - 1) - 0.5;
    const a = t * spread + tilt;
    const len = size * (1 - 0.55 * Math.abs(t) ** 1.6);
    m.add(
      (u, v) => {
        const w = size * 0.085 * Math.sin(Math.PI * clamp(v * 0.9 + 0.08)) ** 0.7 * (1 - v ** 5);
        const e = (u - 0.5) * 2;
        const droop = len * 0.16 * v ** 3;
        const px = e * w;
        const py = -len * v;
        return [
          px * Math.cos(a) - py * Math.sin(a),
          px * Math.sin(a) + py * Math.cos(a) + droop,
          3 * Math.abs(e) * w * 0.3 + 6 * Math.sin(v * 2.6) - Math.abs(t) * 4,
        ];
      },
      { grid: [8, 26], material },
    );
  }
  return m.render({ reach: 5 });
}

/** Near the guest: palms in urns and the coupe tower on its black table. */
function welcome({ ctx }) {
  // polished floor with chevrons running to the doors
  const y0 = 446;
  pane(
    ctx,
    [
      [-4, y0],
      [W + 4, y0],
      [W + 4, H],
      [-4, H],
    ],
    ['#1b1416', '#0c080b'],
    [0, y0],
    [0, H],
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(-4, y0, W + 8, H);
  ctx.clip();
  const at = (u, v) => {
    const d = 1 / (1 - v * 0.62);
    return [CX + u * 38 * d, y0 + (d - 1) * 74];
  };
  for (let row = -1; row < 9; row++)
    for (const [from, thick, color] of [
      [0, 0.055, '#b8965f'],
      [0.075, 0.01, '#8c6c3f'],
    ]) {
      const edge = (add) => Array.from({ length: 17 }, (_, i) => at(i - 8, row * 0.12 + from + add + (i % 2 ? 0.055 : 0)));
      pane(ctx, [...edge(0), ...edge(thick).reverse()], [mix(color, '#2a1a10', 0.45), color, mix(color, '#2a1a10', 0.5)], [40, 0], [W - 40, 0]);
    }
  ctx.restore();
  pane(
    ctx,
    [
      [-4, y0],
      [W + 4, y0],
      [W + 4, H],
      [-4, H],
    ],
    [
      [0, 'rgba(8,5,8,.1)'],
      [0.5, 'rgba(8,5,8,.35)'],
      [1, 'rgba(8,5,8,.8)'],
    ],
    [0, y0],
    [0, H],
  );
  const sill = relief({ x: -4, y: y0 - 5, w: W + 8, h: 10 })
    .raise(rectPath(-4, y0 - 3, W + 8, 6), { height: 1.6, bevel: 1.4 })
    .render(champagne());
  sill.draw(ctx, 0, 0, { shadow: { dx: 0, dy: 3, blur: 3, alpha: 0.6, color: '#020103' } });

  const green = solid('#3c5a44', { shade: '#122620', light: '#a9b583', shine: 0.2 });
  const gilded = gold.k18({ lift: -0.05 });
  const urn = model()
    .add(
      lathe(
        [
          [0, 0],
          [22, 0],
          [22, -7],
          [13, -12],
          [13, -18],
          [30, -40],
          [36, -66],
          [35, -84],
          [40, -87],
          [40, -93],
          [33, -93],
        ],
        { smoothed: false },
      ),
      {
        grid: [80, 200],
        material: lacquerBlack(),
        extra: [champagne()],
        paint: (u, v, o) => {
          if (v < 0.2 || (v > 0.52 && v < 0.55) || v > 0.86) o.material = 1;
        },
      },
    )
    .render();
  mirrored(ctx, (g) => {
    const put = (o, x, y, rot, scale = 1) =>
      fanPalm(o).draw(g, x, y, { rot, scale, shadow: { dx: 3, dy: 5, blur: 5, alpha: 0.6, color: '#020103' } });
    put({ size: 112, material: green }, 4, 430, 0.12);
    put({ size: 90, material: gilded, spread: 2.2 }, 22, 452, 0.52);
    put({ size: 92, material: green }, -8, 452, -0.25);
    urn.draw(g, 10, 540, { shadow: { dx: 4, dy: 4, blur: 6, alpha: 0.7, color: '#020103' } });
  });

  tower(ctx);
  sparks(ctx, { count: 26, box: [90, 300, 210, 130], color: '#ffdf9a', size: [0.3, 0.8], seed: 9 });
}

function tower(ctx) {
  const base = 424;
  const table = relief({ x: CX - 74, y: base - 8, w: 148, h: 144 })
    .raise(rectPath(CX - 70, base - 3, 140, 7), { height: 2, bevel: 1.4 })
    .raise(rectPath(CX - 64, base + 4, 128, 5), { height: 1.4, bevel: 1, material: 1 })
    .raise(rectPath(CX - 58, base + 9, 116, 130), { height: 1, bevel: 1, material: 1 })
    .raise(
      (g) => {
        g.lineJoin = 'miter';
        for (const [y, width] of [
          [20, 5],
          [30, 2],
          [36, 1],
          [64, 5],
          [74, 2],
          [80, 1],
        ]) {
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(CX - 54, base + y + 34);
          g.lineTo(CX, base + y);
          g.lineTo(CX + 54, base + y + 34);
          g.stroke();
        }
      },
      { height: 0.8, bevel: 0.7, inside: true, material: 0 },
    )
    .render([champagne(), lacquerBlack()]);
  table.draw(ctx, 0, 0, { shadow: { dx: 2, dy: 6, blur: 6, alpha: 0.7, color: '#020103' } });
  const w = 24;
  const rise = 19.4;
  glow(ctx, CX, base - 34, 96, '#ffc873', 0.42);
  const rims = [];
  for (let row = 0; row < 4; row++) {
    const n = 4 - row;
    for (let i = 0; i < n; i++) {
      const x = CX + (i - (n - 1) / 2) * w * 1.02;
      const y = base - 2 - row * rise;
      coupe(ctx, x, y, w);
      if ((i + row) % 2 === 0) rims.push([x - w * 0.42, y - w * 0.9, 6]);
    }
  }
  sparkle(ctx, rims);
}

export const layers = [
  { name: 'back', draw: car },
  { name: 'lobby', draw: lobby, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: welcome, shadowOn: ['lobby', 'back'], lightOn: ['lobby', 'back'] },
];
