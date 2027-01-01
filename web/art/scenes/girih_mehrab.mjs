// A wall of glazed ten-point star tiles around a pointed niche of ivory plaster; an enamelled glass lamp burns in its crown.

import {
  archPath,
  clamp,
  fbm,
  floret,
  glow,
  glowing,
  gold,
  H,
  lathe,
  model,
  moulding,
  paste,
  pillar,
  pixels,
  pose,
  ramp,
  rectPath,
  relief,
  smooth,
  solid,
  tube,
  vignette,
  W,
} from '../kit/index.js';
import { glaze, ivoryStone, starCentres, starTiles, tenLines } from '../kit/nikah-kit.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'marcellus', ink: '#0e4636', nameBox: { x: 50, y: 51, w: 46 } };

const CELL = 100;
const CENTRE = [W / 2, 26];
const arch = { kind: 'pointed', x: W / 2, top: 66, bottom: 620, w: 232, rise: 150 };
const opening = archPath(arch);
const inner = archPath({ ...arch, top: 86, w: 200, rise: 136 });
const LAMP = { x: W / 2, y: 134 };

/** The niche: a shallow curved wall of ivory plaster, lit from the left and by the lamp. */
function niche({ ctx }) {
  const tone = ramp(['#8d7c5e', '#cdbd9c', '#eee3ca', '#fbf5e6', '#fffdf5']);
  paste(
    ctx,
    pixels(W, H, (x, y) => {
      const across = (x - W / 2) / 100;
      const round = 0.76 - 0.42 * smooth(0.3, 1.2, Math.abs(across)) + 0.09 * across;
      const lamp = 0.36 * Math.exp(-(((x - LAMP.x) / 62) ** 2) - ((y - LAMP.y - 8) / 66) ** 2);
      const hood = -0.36 * smooth(215, 80, y);
      const k = Math.round(clamp(round + lamp + hood + fbm(x * 0.02, y * 0.012, { seed: 4 }) * 0.03) * 255) * 3;
      return [tone[k], tone[k + 1], tone[k + 2]];
    }),
  );
  // Star lines incised in the plaster of the hood, gone before the names begin.
  const incised = (dy, color) => {
    const layer = document.createElement('canvas');
    layer.width = W * 2;
    layer.height = H * 2;
    const g = layer.getContext('2d');
    g.scale(2, 2);
    g.translate(dy, dy);
    g.strokeStyle = color;
    g.lineWidth = 0.9;
    tenLines(g, { x: 80, y: 60, w: 230, h: 200, cell: 46, at: [W / 2, 128] });
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 90, 0, 196);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(-9, -9, W + 20, H + 20);
    ctx.drawImage(layer, 0, 0, W, H);
  };
  incised(0.8, 'rgba(255,252,240,.55)');
  incised(0, 'rgba(120,92,50,.34)');
  dado(ctx);
  glow(ctx, LAMP.x, LAMP.y + 10, 140, '#ffcf7c', 0.5);
}

/** A low skirting of small star tiles around the foot of the niche, under an ivory rail. */
function dado(ctx) {
  const gild = gold.k18();
  starTiles({
    x: 80,
    y: 396,
    w: 230,
    h: 168,
    cell: 52,
    at: [W / 2, 436],
    bar: 1.5,
    strap: 0,
    fields: { star: 1, ray: 1, petal: 2, pentagon: 2, kite: 2, shield: 3 },
  })
    .render([ivoryStone(), glaze('#11604a'), glaze('#efe5cc', { metal: 0.1 }), glaze('#55a68f')])
    .draw(ctx);
  relief({ x: 76, y: 380, w: 240, h: 24 })
    .raise(rectPath(76, 384, 240, 15), { height: 3, bevel: 2.4 })
    .raise(rectPath(76, 388, 240, 1.6), { height: 0.9, bevel: 0.8, material: 1 })
    .raise(rectPath(76, 401, 240, 1.6), { height: 1.4, bevel: 0.8, material: 1 })
    .render([ivoryStone(), gild])
    .draw(ctx, 0, 0, { shadow: { dx: 1, dy: 3, blur: 4, alpha: 0.5, color: '#2c2413' } });
  const round = ctx.createLinearGradient(95, 0, 295, 0);
  round.addColorStop(0, 'rgba(50,34,14,.62)');
  round.addColorStop(0.3, 'rgba(50,34,14,0)');
  round.addColorStop(0.75, 'rgba(50,34,14,0)');
  round.addColorStop(1, 'rgba(50,34,14,.4)');
  ctx.fillStyle = round;
  ctx.fillRect(80, 384, 230, 180);
}

function wall({ ctx }) {
  const ivory = ivoryStone({ shine: 0.2 });
  const gild = gold.k18();
  const glazes = [glaze('#0c5f47'), glaze('#f0e7d0', { metal: 0.12 }), glaze('#c08a30'), glaze('#4aa389')];
  const cast = { dx: 4, dy: 6, blur: 6, alpha: 0.42, color: '#4b3a24' };

  // The far edge of the niche, seen through the near one.
  relief()
    .mould(
      inner,
      [
        { w: 1.4, h: 1.6, shape: 'bead', material: 1 },
        { w: 4, h: 2.6, shape: 'ogee' },
        { w: 30, h: 3.4, shape: 'slope' },
      ],
      { material: 0 },
    )
    .render([ivoryStone({ lift: -0.14 }), gold.k18({ lift: -0.06 })], { reach: 8 })
    .draw(ctx, 0, 0, { shadow: { ...cast, dx: 2, dy: 4 } });

  const tiles = starTiles({ cell: CELL, at: CENTRE, bar: 2.2, strap: 0, fields: { star: 2, ray: 2, petal: 3, pentagon: 3, kite: 4, shield: 5 } });
  tiles.raise(
    (g) => {
      for (const [x, y] of starCentres({ cell: CELL, at: CENTRE })) floret(g, { x, y, r: 9, petals: 10, heart: 0.3, pointed: true });
    },
    { height: 0.9, bevel: 1, material: 1, inside: true },
  );
  tiles.cut(opening);
  tiles
    .mould(
      opening,
      [
        { w: 1.8, h: 2.6, shape: 'bead', material: 1 },
        ...moulding('stone', 9, 5),
        { w: 1, h: 2.2, shape: 'slope' },
        { w: 6.4, h: 2.2, shape: 'flat', material: 2 },
        { w: 1, h: 3, shape: 'slope' },
        { w: 3, h: 5, shape: 'bead' },
        { w: 1.4, h: 3.2, shape: 'bead', material: 1 },
        { w: 1, h: 1.6, shape: 'slope' },
      ],
      { material: 0 },
    )
    .render([ivory, gild, ...glazes], { reach: 9 })
    .draw(ctx, 0, 0, { shadow: cast });

  const column = pillar({ style: 'slim', h: 300, r: 7, material: ivory });
  for (const x of [71, W - 71]) column.draw(ctx, x, 514, { shadow: cast });
  // The threshold the columns stand on.
  relief({ y: 500, h: 60 })
    .raise(rectPath(-4, 512, W + 8, 60), { height: 5, bevel: 3 })
    .raise(rectPath(-4, 519, W + 8, 1.8), { height: 1, bevel: 0.9, material: 1 })
    .raise(rectPath(-4, 530, W + 8, 40), { height: 2, bevel: 2 })
    .render([ivory, gild])
    .draw(ctx, 0, 0, { shadow: { ...cast, dy: -2, alpha: 0.3 } });

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const light = ctx.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, 'rgba(255,240,205,.3)');
  light.addColorStop(0.45, 'rgba(255,240,205,0)');
  light.addColorStop(1, 'rgba(8,38,40,.42)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  vignette(ctx, { color: '#062a26', alpha: 0.4, clear: 0.5 });
  ctx.restore();
}

/** A blown glass lamp with an enamelled belly, on three chains. Its origin is the top of the chain. */
function glassLamp({ chain = 70, k = 1 } = {}) {
  const glass = glowing(['#a85a10', '#e8952c', '#ffcb6a', '#fff0c8']);
  const enamel = solid('#0f6b50', { shine: 0.5, gloss: 60 });
  const gild = gold.k18();
  const y = (v) => chain + 26 * k + v * k;
  const body = lathe(
    [
      [14.5, 0],
      [13.4, 1],
      [10.6, 8],
      [8.2, 15],
      [8, 17],
      [12, 20],
      [16.4, 26],
      [17, 31],
      [14, 38],
      [8, 44],
      [5.4, 47],
      [5.6, 49],
      [9.4, 53],
      [9.6, 54.4],
      [0, 54.6],
    ].map(([r, v]) => [r * k, y(v)]),
  );
  const m = model().add(body, {
    grid: [180, 150],
    material: glass,
    extra: [enamel, gild],
    paint: (u, v, o) => {
      const row = v * 100;
      const turn = (((u * 20) % 1) + 1) % 1;
      const petal = (from, to) => {
        const t = (row - from) / (to - from);
        return t > 0 && t < 1 && Math.abs(turn - 0.5) < 0.3 * Math.sin(Math.PI * t ** 0.8);
      };
      const band = [1.5, 22.5, 27, 62, 73].some((b) => Math.abs(row - b) < 0.9);
      if (band || row > 76) {
        o.material = 2;
        o.bump = 0.3;
      } else if (petal(4, 21) || petal(30, 59) || petal(63, 72)) {
        o.material = 1;
        o.bump = 0.25;
      } else o.tone = 0.2 - 0.9 * Math.abs(row - 46) * 0.01;
    },
  });
  const knot = [0, chain];
  for (const s of [-1, 0, 1])
    m.add(
      tube(
        [
          [knot[0], knot[1], 0],
          [s * 13.4 * k, y(0.5), s ? 3 : 13],
        ],
        (t) => 0.5 * k + 0.22 * k * Math.sin(t * 60),
      ),
      { grid: [8, 60], material: gild },
    );
  m.add(
    tube(
      [
        [0, 0],
        [0, chain],
      ],
      (t) => 0.6 * k + 0.3 * k * Math.sin(t * 95),
    ),
    { grid: [8, 160], material: gild },
  );
  m.add(
    lathe([
      [0, -5],
      [1.6, -4],
      [3.4, 0],
      [1.6, 3.4],
      [0, 5],
    ]),
    { grid: [30, 24], material: gild, move: pose({ x: knot[0], y: knot[1], s: k }) },
  );
  return m.render({ reach: 6 });
}

function lamp({ ctx }) {
  const sprite = glassLamp({ chain: 62, k: 1.3 });
  glow(ctx, LAMP.x, LAMP.y, 92, '#ffb54a', 0.5);
  sprite.draw(ctx, LAMP.x, 0);
  glow(ctx, LAMP.x, LAMP.y - 2, 32, '#ffe2a0', 0.45);
}

export const layers = [
  { name: 'niche', draw: niche },
  { name: 'wall', draw: wall, shadowOn: 'niche' },
  { name: 'lamp', draw: lamp, lightOn: ['wall', 'niche'] },
];
