// A pointed arch in carved ivory plaster, a curtain of pearl strings drawn aside, and a thin crescent of mother of pearl in teal light.

import {
  archPath,
  clamp,
  fbm,
  floret,
  gem,
  glint,
  glow,
  godRays,
  gold,
  H,
  material,
  mirrored,
  moulding,
  paste,
  pixels,
  ramp,
  rectPath,
  relief,
  smooth,
  solid,
  tassel,
  vignette,
  vines,
  W,
} from '../kit/index.js';
import { glaze, pearlSet, pearlString, warmPearl } from '../kit/nikah-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'great_vibes', ink: '#14474b', nameBox: { x: 50, y: 54, w: 50 } };

const arch = { kind: 'pointed', x: W / 2, top: 58, bottom: 620, w: 250, rise: 170 };
const opening = archPath(arch);
const inner = archPath({ ...arch, top: 76, w: 222, rise: 156 });
const MOON = { x: W / 2, y: 166, r: 29 };
const SHADE = '#6d5a4a';

const plaster = (o) =>
  material(
    [
      [0, '#7f6a55'],
      [0.22, '#b8a48c'],
      [0.44, '#e3d2b4'],
      [0.62, '#f7ecd6'],
      [0.82, '#fdf9f0'],
      [1, '#ffffff'],
    ],
    { wrap: 0.35, shine: 0.05, gloss: 18, occlude: 0.66, shadow: 0.5, ...o },
  );

/** The room behind the arch: teal dusk that pales to light where the names stand. */
function dusk({ ctx }) {
  const tones = ramp(['#4f8f92', '#7fb5b3', '#b4d8d2', '#dff0ea', '#f8fbf4']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const d = Math.hypot((x - W / 2) / 122, (y - 300) / 190);
      const t = 0.9 - 0.52 * smooth(0.35, 1.35, d) - 0.16 * smooth(190, 70, y) + fbm(x * 0.01, y * 0.012, { seed: 6 }) * 0.05;
      const k = Math.round(clamp(t) * 255) * 3;
      return [tones[k], tones[k + 1], tones[k + 2]];
    }),
  );
  // A polished marble floor: slabs running towards us, and the light of the room lying on it.
  const far = 440;
  const floor = ctx.createLinearGradient(0, far, 0, H);
  floor.addColorStop(0, '#d3e4da');
  floor.addColorStop(0.3, '#eef2e6');
  floor.addColorStop(1, '#b3ccc4');
  ctx.fillStyle = floor;
  ctx.fillRect(0, far, W, H - far);
  ctx.strokeStyle = 'rgba(70,112,112,.34)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = -7; i <= 7; i++) {
    ctx.moveTo(W / 2 + (i - 0.5) * 22, far);
    ctx.lineTo(W / 2 + (i - 0.5) * 50, H);
  }
  for (const y of [far + 9, far + 22, far + 41, far + 68]) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  glow(ctx, W / 2, far + 26, 90, '#fffdf0', 0.7, { flat: 0.35 });
  const shade = ctx.createLinearGradient(0, far - 16, 0, far + 5);
  shade.addColorStop(0, 'rgba(44,92,96,0)');
  shade.addColorStop(0.76, 'rgba(44,92,96,.34)');
  shade.addColorStop(1, 'rgba(44,92,96,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, far - 16, W, 21);
  glow(ctx, MOON.x, MOON.y, 120, '#fff6dc', 0.55);
}

function wall({ ctx }) {
  const gild = gold.k14();
  const cast = { dx: 5, dy: 7, blur: 7, alpha: 0.45, color: '#2c4a4a' };
  relief()
    .mould(
      inner,
      [
        { w: 1.3, h: 1.5, shape: 'bead', material: 1 },
        { w: 5, h: 2.6, shape: 'ogee' },
        { w: 34, h: 3.4, shape: 'slope' },
      ],
      { material: 0 },
    )
    .render([plaster({ lift: -0.13 }), gold.k14({ lift: -0.06 })], { reach: 8 })
    .draw(ctx, 0, 0, { shadow: cast });

  const face = relief().raise(`${rectPath(-4, -4, W + 8, H + 8)}${opening}`, { height: 3, bevel: 1, edge: 'soft' });
  const spandrel = `M62 32H195V${arch.top - 20}C168 62 120 96 92 138C76 162 62 190 56 226H55V32Z`;
  const side = `M9 496V62C10 48 18 42 24 34C30 42 38 48 39 62V496Z`;
  const both = (draw) => (g) => mirrored(g, draw);
  face
    .raise(
      both((g) =>
        vines(g, spandrel, {
          box: { x: 48, y: 28, w: 148, h: 200 },
          start: [66, 44],
          radius: [5, 24],
          stem: 2.2,
          seed: 9,
          gap: 1.6,
          flowers: 0.7,
          petals: 8,
          groove: 0.5,
        }),
      ),
      {
        height: 1.9,
        bevel: 1.5,
        inside: true,
      },
    )
    .raise(
      both((g) =>
        vines(g, side, {
          box: { x: 7, y: 32, w: 34, h: 468 },
          start: [25, 498],
          radius: [5, 15],
          stem: 1.9,
          seed: 4,
          gap: 1.4,
          flowers: 1,
          petals: 8,
          groove: 0.5,
        }),
      ),
      {
        height: 1.8,
        bevel: 1.4,
        inside: true,
      },
    );
  face.raise(
    both((g) => {
      g.lineWidth = 2.2;
      g.stroke(new Path2D(`M5.5 500V60C7 44 16 38 24 27C32 38 41 44 42.5 60V500`));
    }),
    { height: 1.5, bevel: 1.1, inside: true },
  );
  const line = (x, y, w, h, width) => (g) => {
    g.lineWidth = width;
    g.strokeRect(x, y, w, h);
  };
  face
    .raise(line(51, 24, W - 102, 620, 3.4), { height: 1.8, bevel: 1.7, inside: true })
    .raise(line(47.6, 20.6, W - 95.2, 620, 1.1), { height: 1.2, bevel: 0.55, inside: true, material: 1 });
  face.mould(
    opening,
    [
      { w: 1.6, h: 2.6, shape: 'bead', material: 1 },
      ...moulding('stone', 8, 4.6),
      { w: 1, h: 2, shape: 'slope' },
      { w: 4.6, h: 2, shape: 'flat', material: 2 },
      { w: 1, h: 3, shape: 'slope' },
      { w: 2.6, h: 4.6, shape: 'bead' },
      { w: 1.2, h: 3, shape: 'bead', material: 1 },
      { w: 1, h: 2.6, shape: 'slope' },
    ],
    { material: 0 },
  );
  face
    .raise(rectPath(-4, 506, W + 8, 60), { height: 4, bevel: 3, material: 0, flatten: 3 })
    .raise(rectPath(-4, 513, W + 8, 2), { height: 1, bevel: 1, material: 1, inside: true })
    .raise(rectPath(-4, 526, W + 8, 40), { height: 2, bevel: 2, inside: true });
  face.render([plaster(), gild, glaze('#4f9896')], { reach: 10 }).draw(ctx, 0, 0, { shadow: cast });

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const light = ctx.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, 'rgba(255,230,184,.5)');
  light.addColorStop(0.45, 'rgba(255,244,222,0)');
  light.addColorStop(1, 'rgba(60,104,110,.34)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  godRays(ctx, { x: -40, y: -10, angle: 0.9, spread: 0.7, count: 8, alpha: 0.36, color: '#fff0d0', blur: 7 });
  vignette(ctx, { color: '#35585c', alpha: 0.3, clear: 0.5 });
  ctx.restore();
}

/** The crescent: a sliver of mother of pearl in a gold rim. */
function crescent() {
  const { r } = MOON;
  const shape = (grow) => {
    const a = r + grow;
    const b = r * 0.88 - grow;
    return (g) => {
      g.beginPath();
      g.arc(0, 0, a, 0, 7);
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.arc(r * 0.19, -r * 0.15, b, 0, 7);
      g.fill();
    };
  };
  return relief({ x: -r - 4, y: -r - 4, w: r * 2 + 8, h: r * 2 + 8, ss: 3 })
    .raise(shape(1), { height: 2.4, bevel: 1.2, material: 0 })
    .raise(shape(-0.9), { height: 1.8, bevel: 4, material: 1, inside: true })
    .render([gold.k18({ shine: 0.4 }), warmPearl({ shine: 0.9 })], { reach: 4 });
}

function pearls({ ctx }) {
  const set = pearlSet(gold.k18({ shine: 0.4 }));
  const near = { dx: 4, dy: 6, blur: 4, alpha: 0.34, color: '#2a4a4c' };
  const close = { dx: 1, dy: 1.6, blur: 1, alpha: 0.4, color: SHADE };
  pearlString(
    ctx,
    [
      [MOON.x, 40],
      [MOON.x, MOON.y - MOON.r - 2],
    ],
    set,
    { small: 1.5, every: 6, shadow: near },
  );
  glow(ctx, MOON.x, MOON.y, 62, '#fffbe9', 0.5);
  crescent().draw(ctx, MOON.x, MOON.y, { shadow: near });
  glint(ctx, MOON.x - 19, MOON.y + 18, 12, { alpha: 0.95 });

  const brooch = relief({ x: -12, y: -14, w: 24, h: 28, ss: 3 })
    .raise((g) => floret(g, { r: 11, petals: 10 }), { height: 2.4, bevel: 2, material: 0 })
    .raise((g) => floret(g, { r: 5.2, petals: 1, heart: 1 }), { height: 2.6, bevel: 4, material: 1, flatten: 2 })
    .render([gold.k18({ shine: 0.4 }), gem('#2f8f8c')], { reach: 4 });

  // Strings fall from the crown of the arch and are gathered at the jambs.
  const TIE = [70, 318];
  const falls = new Path2D(opening);
  falls.rect(50, 250, W - 100, 200);
  const silk = tassel({ h: 54, r: 8, material: solid('#4f9a99', { shine: 0.2, metal: 0.25, gloss: 14 }), head: gold.k18(), cord: 8 });
  mirrored(ctx, (g) => {
    g.save();
    g.clip(falls);
    for (let i = 6; i >= 0; i--) {
      const from = [186 - i * 16, 56 + i * i * 2.1];
      const pull = [from[0] - 40 + i * 7, 176 + i * 14];
      const points = Array.from({ length: 41 }, (_, k) => {
        const t = k / 40;
        return [0, 1].map((j) => (1 - t) ** 2 * from[j] + 2 * t * (1 - t) * pull[j] + t * t * (TIE[j] + (j ? 0 : i * -1.2)));
      });
      pearlString(g, points, set, { small: 1.7, large: i % 2 ? 2.2 : 3, every: i % 2 ? 7 : 0, shadow: i ? close : near });
    }
    g.restore();
    for (const [dx, length] of [
      [-10, 66],
      [8, 74],
      [-1, 92],
    ])
      pearlString(
        g,
        [
          [TIE[0] + dx * 0.4, TIE[1] + 4],
          [TIE[0] + dx, TIE[1] + length],
        ],
        set,
        { small: 2, large: 2.6, every: 8, shadow: near },
      );
    brooch.draw(g, TIE[0], TIE[1] + 2, { shadow: near });
    silk.draw(g, TIE[0] - 1, TIE[1] + 88, { shadow: near });
  });
}

export const layers = [
  { name: 'dusk', draw: dusk },
  { name: 'wall', draw: wall, shadowOn: 'dusk' },
  { name: 'pearls', draw: pearls, shadowOn: ['wall', 'dusk'] },
];
