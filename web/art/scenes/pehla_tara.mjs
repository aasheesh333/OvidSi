// A nursery mobile in morning light: felt stars, clouds and a moon on cotton threads, above a bank of stitched clouds.

import { TAU, W, bow, clamp, fbm, lathe, mix, model, paste, pixels, pose, rgb, rng, silk, smooth, wood } from '../kit/index.js';
import { cloudShape, crescentShape, disc, dropShape, felt, fibres, puff, starShape, thread } from '../kit/birthday-kit.js';

export const look = { names: ['Aarav'], font: 'yeseva', ink: '#2f4c6c', scale: 1.5, nameBox: { x: 50, y: 48, w: 52 } };

const BLUE = '#a9c6de';
const DEEP = '#7ea3c4';
const BUTTER = '#f5d584';
const WHITE = '#f8f3ea';
const wallShadow = { dx: 15, dy: 17, blur: 7, alpha: 0.26, color: '#5d7fa6' };
const near = { dx: 3, dy: 5, blur: 4, alpha: 0.34, color: '#55749a' };

/** A stitched cushion of felt around the origin, a little darker towards its foot. patch: [shape, color] sewn on top. */
function cushion(shape, color, { r, cotton = '#ffffff', plump = 0.66, at = 3.2, patch }) {
  const toy = puff({ x: -r - 4, y: -r - 4, w: r * 2 + 8, h: r * 2 + 8 });
  const tone = (x, y) => -0.34 * smooth(-0.2, 1, (y + x * 0.4) / r);
  toy.add(shape, { material: felt(color), puff: plump, bump: fibres, tone, seam: { at, thread: felt(cotton, { shine: 0.05 }) } });
  if (patch)
    toy.stick(patch[0], {
      material: felt(patch[1]),
      puff: 0.4,
      cap: 1.6,
      bump: fibres,
      seam: { at: 1.5, thread: felt('#ffffff'), width: 0.7, dash: [2, 1.9], dip: 0.3 },
    });
  return toy.render({ reach: 7 });
}

function wall({ ctx }) {
  const top = rgb('#c3d9ea');
  const low = rgb('#e9f0f3');
  const sun = rgb('#fffaf1');
  // Morning light through a window of six panes, leaning across the wall.
  const pane = (x, y) => {
    const u = (x - 34 - (y - 60) * 0.34) / 78;
    const v = (y - 62 + x * 0.16) / 98;
    const soft = 0.05;
    const bar = (q, n) => {
      if (q < 0 || q > n) return 0;
      const f = q - Math.floor(q);
      return smooth(0, soft * 2, f - 0.03) * smooth(0, soft * 2, 0.97 - f);
    };
    return bar(u, 3) * bar(v, 4);
  };
  paste(
    ctx,
    pixels(W, 560, (x, y) => {
      const t = clamp(y / 470 + (x / W - 0.5) * -0.12);
      const grain = fbm(x * 0.5, y * 0.5, { octaves: 2, seed: 2 }) * 2.2;
      const light = pane(x, y) * (0.62 - y / 1100) + 0.25 * Math.exp(-((x - 60) ** 2 + (y - 120) ** 2) / 46000);
      return [0, 1, 2].map((i) => {
        const c = top[i] + (low[i] - top[i]) * t + grain;
        return c + (sun[i] - c) * clamp(light);
      });
    }),
  );
  // Small stars pressed into the wall, thinning out behind the name.
  const r = rng(8);
  for (let row = 0; row < 15; row++)
    for (let col = 0; col < 10; col++) {
      const x = col * 44 + (row % 2) * 22 - 4;
      const y = row * 32 + 14;
      const calm = smooth(0.75, 1.5, Math.hypot((x - W / 2) / 110, (y - 262) / 74));
      ctx.save();
      ctx.globalAlpha = 0.5 * calm;
      const turn = r.range(-0.3, 0.3);
      for (const [dx, dy, color] of [
        [0.7, 0.8, '#ffffff'],
        [-0.4, -0.4, '#8fb2d2'],
        [0, 0, '#bfd6e8'],
      ]) {
        ctx.fillStyle = color;
        starShape({ x: x + dx, y: y + dy, r: 4.4, turn })(ctx);
      }
      ctx.restore();
    }
}

function clouds({ ctx }) {
  const bank = [
    {
      y: 402,
      color: '#a9c8e0',
      list: [
        [18, -14],
        [112, 14],
        [206, 26],
        [292, 14],
        [380, -16],
      ],
      k: 1.04,
    },
    {
      y: 446,
      color: '#cfe0ec',
      list: [
        [-6, -12],
        [86, 12],
        [180, 24],
        [276, 14],
        [374, -12],
      ],
      k: 1.16,
    },
    {
      y: 516,
      color: WHITE,
      list: [
        [30, -12],
        [132, 8],
        [232, 14],
        [330, 2],
        [410, -16],
      ],
      k: 1.3,
    },
  ];
  const shapes = [
    [
      [-0.32, 0.2],
      [-0.06, 0.33],
      [0.24, 0.26],
    ],
    [
      [-0.3, 0.25],
      [0.02, 0.3],
      [0.3, 0.22],
    ],
    [
      [-0.34, 0.18],
      [-0.12, 0.28],
      [0.16, 0.34],
      [0.37, 0.17],
    ],
  ];
  bank.forEach((row, n) => {
    const set = shapes.map((lumps) =>
      cushion(cloudShape({ w: 124, lumps, y: 24 }), row.color, { r: 72, plump: 0.8, at: 4, cotton: n === 2 ? '#e3bd6c' : '#ffffff' }),
    );
    const order = [2, 0, 4, 1, 3];
    for (const i of order) {
      const [x, dy] = row.list[i];
      set[(i + n) % 3].draw(ctx, x, row.y + dy, { scale: row.k, shadow: { dx: 1, dy: -5, blur: 7, alpha: 0.42, color: '#4f759e' } });
    }
    ctx.fillStyle = mix(row.color, '#86a9c8', 0.3);
    ctx.fillRect(-12, row.y + 50, W + 24, 140);
  });
  const resting = { dx: 3, dy: 4, blur: 3.5, alpha: 0.42, color: '#45688f' };
  cushion(starShape({ r: 25 }), BUTTER, { r: 27, cotton: '#fffaf0', at: 3 }).draw(ctx, 62, 372, { rot: -0.3, shadow: resting });
  cushion(starShape({ r: 15 }), DEEP, { r: 17, at: 2.3 }).draw(ctx, 326, 376, { rot: 0.26, shadow: resting });
  cushion(starShape({ r: 11 }), WHITE, { r: 13, at: 2, cotton: '#8db0cf' }).draw(ctx, 350, 388, { rot: -0.2, shadow: resting });
}

const RING = { x: W / 2, y: 50, r: 160, tilt: 0.14 };
/** Where the ring is at x; side 1 is the near half, -1 the far half. */
const onRing = (x, side) => RING.y + side * RING.r * Math.sin(RING.tilt) * Math.sqrt(Math.max(0, 1 - ((x - RING.x) / RING.r) ** 2));

/** The wooden ring, seen from a little below, wrapped here and there with cotton. */
function ring(ctx, side) {
  model()
    .add(
      (u, v) => {
        const a = v * Math.PI * side;
        const q = RING.r + 4 * Math.cos(u * TAU);
        return [q * Math.cos(a), 4 * Math.sin(u * TAU), q * Math.sin(a)];
      },
      {
        grid: [20, 240],
        material: wood('#d8ae7c', { shine: 0.24 }),
        extra: [felt('#fbf7ee')],
        move: pose({ x: RING.x, y: RING.y, rx: RING.tilt }),
        paint: (u, v, out) => {
          if ((v * 5 + 0.14) % 1 < 0.28) {
            out.material = 1;
            out.bump = 0.3 * Math.sin(v * 420 + u * 9);
          } else out.tone = 0.16 * Math.sin(v * 190 + Math.sin(u * 7) * 2.2) * Math.sin(v * 31);
        },
      },
    )
    .render({ reach: 5, inPlace: true })
    .draw(ctx, 0, 0, { shadow: side < 0 ? { ...wallShadow, alpha: 0.2 } : near });
}

const ONE = 'M-8.5 -9.5C-4.5 -11.5 -2 -14.5 0.5 -18.5H6.5V11H11V17.5H-8.5V11H-2.5V-7.5C-4.5 -5.8 -6.3 -4.8 -8.5 -4Z';

function mobile({ ctx }) {
  const rain = (color, r = 6) =>
    puff({ x: -10, y: -12, w: 20, h: 24 })
      .add(dropShape({ r }), { material: felt(color), puff: 0.8, bump: fibres })
      .render();
  const pom = (color) =>
    puff({ x: -9, y: -9, w: 18, h: 18 })
      .add(disc(0, 0, 7), { material: felt(color), bump: (x, y) => 2.6 * fibres(x * 1.4, y * 1.4) })
      .render();
  const toys = {
    first: cushion(starShape({ r: 52, round: 0.24 }), BUTTER, { r: 54, cotton: '#fffdf4', at: 5.4, patch: [ONE, '#fbf6ea'] }),
    moon: cushion(crescentShape({ r: 48, open: 0.5, turn: -0.35 }), '#fbeabb', { r: 50, cotton: '#d9a850', at: 4, plump: 0.8 }),
    white: cushion(starShape({ r: 25 }), WHITE, { r: 27, cotton: '#86abcc', at: 3.2 }),
    blue: cushion(starShape({ r: 22 }), DEEP, { r: 24, at: 3 }),
    tiny: cushion(starShape({ r: 16 }), BUTTER, { r: 18, at: 2.5, cotton: '#fffdf4' }),
    cloud: cushion(cloudShape({ w: 100, y: 16 }), WHITE, { r: 54, cotton: '#86abcc', at: 3.8, plump: 0.78 }),
    puffy: cushion(
      cloudShape({
        w: 74,
        y: 12,
        lumps: [
          [-0.28, 0.2],
          [0.02, 0.29],
          [0.3, 0.19],
        ],
      }),
      BLUE,
      { r: 40, at: 3.2, plump: 0.78 },
    ),
  };
  const bead = model()
    .add(
      lathe([
        [0, -4.6],
        [3.8, -2.8],
        [4.8, 0],
        [3.8, 2.8],
        [0, 4.6],
      ]),
      { grid: [28, 28], material: wood('#dcb585', { shine: 0.4 }) },
    )
    .render();
  const poms = [DEEP, BUTTER, WHITE].map(pom);
  const drops = [DEEP, WHITE, BLUE].map((c) => rain(c));
  const line = { offset: [13, 15], shadow: 'rgba(80,115,155,.2)', width: 1 };

  for (const x of [66, 324])
    for (const side of [-1, 1])
      thread(
        ctx,
        [
          [W / 2, -80],
          [x + side * 14, onRing(x, side)],
        ],
        { ...line, width: 1.2 },
      );
  // [toy, x, y, top of the toy, turn, pom or nothing]
  const hang = (list, side) => {
    for (const [name, x, y, top, rot, ball] of list) {
      thread(
        ctx,
        [
          [x, onRing(x, side)],
          [x, y - top],
        ],
        line,
      );
      if (ball !== undefined) {
        bead.draw(ctx, x, y - top - 9, { shadow: wallShadow });
        poms[ball].draw(ctx, x, y - top - 19, { shadow: wallShadow });
      }
    }
    for (const [name, x, y, , rot] of list) {
      if (name === 'cloud' || name === 'puffy') {
        const wide = name === 'cloud' ? 26 : 19;
        [-1, 0, 1].forEach((k) => {
          const end = y + 42 + (k === 0 ? 14 : 2) - (name === 'puffy' ? 8 : 0);
          thread(
            ctx,
            [
              [x + k * wide, y + 14],
              [x + k * wide, end - 6],
            ],
            line,
          );
          drops[k + 1].draw(ctx, x + k * wide, end, { shadow: wallShadow });
        });
      }
      toys[name].draw(ctx, x, y, { rot, shadow: wallShadow });
    }
  };
  ring(ctx, -1);
  hang(
    [
      ['blue', 110, 116, 21, 0.14, 2],
      ['puffy', 286, 108, 20, -0.05],
    ],
    -1,
  );
  hang(
    [
      ['tiny', 82, 304, 15, 0.16, 0],
      ['moon', 52, 186, 46, -0.1, 1],
      ['cloud', 334, 196, 25, 0.04, 1],
      ['white', 30, 300, 24, -0.14, 0],
      ['tiny', 364, 314, 15, 0.2, 2],
      ['first', W / 2, 142, 50, 0.02],
    ],
    1,
  );
  ring(ctx, 1);
  const ribbon = silk('#f4dda0', { metal: 0.15, contrast: 1.05 });
  bow({ size: 42, material: ribbon, seed: 2 }).draw(ctx, W / 2, onRing(W / 2, 1) + 1, { shadow: near });
}

export const layers = [
  { name: 'back', draw: wall },
  { name: 'clouds', draw: clouds, shadowOn: 'back' },
  { name: 'mobile', draw: mobile, shadowOn: ['back', 'clouds'] },
];
