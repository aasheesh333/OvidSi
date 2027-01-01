// Flowers and leaves, built petal by petal as curved sheets. Every maker returns a Sprite centred on the flower (or the stem's start).

import { TAU, clamp, lerp, mix, noise, rad, rng, smooth, tune } from './core.js';
import { leafSkin, petalSkin, solid } from './materials.js';
import { chain, lathe, model, pose } from './mesh.js';

/**
 * One petal as a sheet, growing along -y from the origin and facing the viewer.
 *   length, width     size            shape  (v) => 0..1 width along the petal
 *   open              degrees between the petal's base and the flower's axis: 90 lies flat, 0 stands straight up
 *   curl              degrees the petal turns outwards (+) or inwards (-) by its tip
 *   cup               how strongly the sides rise    ruffle, waves  rippled edge     notch  dent in the tip
 */
export function petal({
  length = 20,
  width = 14,
  shape = roundPetal,
  open = 70,
  curl = 20,
  cup = 0.5,
  ruffle = 0,
  waves = 3,
  notch = 0,
  base = 0,
  seed = 1,
  twist = 0,
}) {
  const n = 24;
  const spine = [[base, 0]];
  let r = base;
  let h = 0;
  for (let i = 0; i < n; i++) {
    const a = rad(open + curl * ((i + 0.5) / n) ** 1.6);
    r += (Math.sin(a) * length) / n;
    h += (Math.cos(a) * length) / n;
    spine.push([r, h]);
  }
  const turn = (v) => rad(open + curl * v ** 1.6);
  return (u, v) => {
    const s = (u - 0.5) * 2;
    const edge = Math.abs(s);
    const vv = v * (1 - shape.dome * edge ** 2.4) * (1 - notch * (1 - edge) ** 2 * v ** 6);
    const f = vv * n;
    const i = Math.min(n - 1, Math.floor(f));
    const k = f - i;
    const R = lerp(spine[i][0], spine[i + 1][0], k);
    const Z = lerp(spine[i][1], spine[i + 1][1], k);
    const half = (width / 2) * shape(vv);
    const a = turn(vv);
    const bend = Math.max(0.05, cup);
    const across = (half * Math.sin(bend * s)) / bend;
    const rise =
      (half * (1 - Math.cos(bend * s))) / bend +
      twist * s * vv +
      (ruffle ? ruffle * vv ** 3 * (0.35 + edge) * (Math.sin(s * waves * 2.2 + seed * 7.1) + 0.7 * noise(s * waves * 1.3, vv * 3, seed)) : 0);
    return [across, -(R - rise * Math.cos(a)), Z + rise * Math.sin(a)];
  };
}
// Outlines: how wide the petal is along its length, and dome, how round its free edge is.
const outline = (fn, dome = 0) => Object.assign(fn, { dome });
export const widePetal = outline((v) => 0.22 + 0.78 * smooth(0, 0.72, v), 0.4);
export const roundPetal = outline((v) => 0.3 + 0.7 * Math.sin(Math.PI * clamp(v * 0.72)) ** 0.8, 0.5);
export const slimPetal = outline((v) => 0.2 + 0.8 * Math.sin(Math.PI * clamp(v * 0.86)) ** 0.9, 0.42);
export const pointedPetal = outline((v) => (0.3 + 0.7 * smooth(0, 0.48, v)) * (1 - clamp((v - 0.42) / 0.58) ** 2.1) + 0.02);
export const lotusPetal = outline((v) => (0.26 + 0.74 * smooth(0, 0.5, v)) * (1 - clamp((v - 0.4) / 0.6) ** 2.6) + 0.01, 0.06);

const veined =
  (strength, lines, shadeBase = 0.32) =>
  (u, v, out) => {
    const s = Math.abs(u - 0.5) * 2;
    const fan = Math.abs(Math.sin((u - 0.5) * lines * (1.25 - v * 0.35) * Math.PI));
    out.tone = -shadeBase * (1 - v) ** 2 + strength * (fan - 0.6) * (0.3 + v * 0.7) + 0.16 * smooth(0.55, 1, v) + 0.06 * s + (out.back ? 0.07 : 0);
  };

/** Rings of petals: each ring { count, length, width, open, curl, cup, ruffle, base, lift, ... }, outermost first. */
export function blossom(rings, { material, rand = rng(1), tilt = 0.25, turn = 0, roll = 0, grid = [14, 18], paint = veined(0.07, 7), extra } = {}) {
  const m = model();
  const whole = pose({ rx: tilt, ry: turn, rz: roll });
  let k = 0;
  rings.forEach((ring, j) => {
    const first = rand() * TAU;
    for (let i = 0; i < ring.count; i++, k++) {
      const loose = ring.loose ?? 0.12;
      const size = 1 + rand.around(0, loose);
      const sheet = petal({
        ...ring,
        length: ring.length * size,
        width: ring.width * (1 + rand.around(0, loose)),
        open: ring.open + rand.around(0, loose * 60),
        curl: (ring.curl ?? 0) + rand.around(0, loose * 90),
        seed: k + 1,
      });
      const a = first + ((i + rand.around(0, loose * 0.8)) / ring.count) * TAU;
      m.add(sheet, {
        grid,
        material: Array.isArray(material) ? material[Math.min(j, material.length - 1)] : material,
        paint: ring.paint ?? paint,
        move: chain(pose({ rz: a, z: ring.lift ?? 0 }), whole),
      });
    }
  });
  extra?.(m, whole);
  return m;
}

const stamens = (count, spread, color, length, rand) => (m, whole) => {
  const gold = solid(color, { shine: 0.3 });
  const thread = solid(mix(color, '#fff3d6', 0.5));
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const r = spread * Math.sqrt((i + 0.5) / count);
    const h = length * (1 - 0.3 * (r / spread) ** 2) * rand.range(0.85, 1.1);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    m.add((u, v) => [x * (0.5 + v * 0.5) + Math.cos(u * TAU) * 0.16, y * (0.5 + v * 0.5) + Math.sin(u * TAU) * 0.16, v * h], {
      grid: [5, 4],
      material: thread,
      move: whole,
    });
    m.add(ball(0.52 * rand.range(0.8, 1.2)), { grid: [7, 6], material: gold, move: chain(pose({ x, y, z: h }), whole) });
  }
};
export const ball = (r) => (u, v) => {
  const a = u * TAU;
  const b = v * Math.PI;
  return [r * Math.sin(b) * Math.cos(a), -r * Math.cos(b), r * Math.sin(b) * Math.sin(a)];
};

/** Garden rose: a wound heart opening into broad, rolled outer petals. size is the radius. */
export function rose({ size = 30, base = '#c9546c', tip = '#fbdfe0', open = 1, tilt = 0.35, roll = 0, turn = 0, seed = 1 } = {}) {
  const s = size / 30;
  const o = open;
  const k = (v) => v * s;
  const ring = (count, length, width, angle, curl, lift, cup, extra = {}) => ({
    count,
    length: k(length),
    width: k(width),
    open: angle * o,
    curl,
    cup,
    ruffle: k(0.7),
    waves: 1.3,
    lift: k(lift),
    shape: widePetal,
    loose: 0.09,
    ...extra,
  });
  return blossom(
    [
      ring(5, 27, 34, 72, 40, 0, 0.75),
      ring(5, 23.5, 31, 60, 40, 2, 0.9),
      ring(5, 20.5, 28, 46, 42, 4, 1.05, { base: k(1) }),
      ring(5, 17.5, 25, 32, 42, 5.5, 1.3, { base: k(1.6) }),
      ring(4, 15, 22, 18, 40, 7, 1.6, { base: k(2.2) }),
      ring(4, 13, 17, 8, 34, 8.5, 1.8, { base: k(1.9), ruffle: k(0.3) }),
      ring(3, 11.5, 13, 2, 28, 10, 2, { base: k(1.4), ruffle: 0 }),
      ring(3, 10, 8, -2, 18, 11.5, 2.2, { base: k(0.7), ruffle: 0 }),
    ],
    { material: petalSkin(base, tip, { occlude: 0.72 }), rand: rng(seed), tilt, roll, turn, grid: [18, 18], paint: veined(0.025, 9, 0.6) },
  ).render({ reach: size * 0.3 });
}
/** Peony: large guard petals around a full ruffled heart; stamens show when open is above 1. */
export function peony({ size = 34, base = '#c65a7c', tip = '#ffe6e6', open = 1, tilt = 0.3, roll = 0, turn = 0, seed = 1, heart = '#e2a93a' } = {}) {
  const s = size / 34;
  const o = open;
  const k = (v) => v * s;
  const ring = (count, length, width, angle, curl, lift, ruffle, extra = {}) => ({
    count,
    length: k(length),
    width: k(width),
    open: angle * o,
    curl,
    cup: 0.42,
    ruffle: k(ruffle),
    waves: 2.6,
    notch: 0.1,
    lift: k(lift),
    shape: widePetal,
    ...extra,
  });
  const rand = rng(seed);
  return blossom(
    [
      ring(7, 33, 29, 82, 12, 0, 1.5),
      ring(7, 29, 26, 68, 16, 2, 1.7),
      ring(8, 25, 21, 54, 12, 4, 1.8),
      ring(9, 21, 17, 40, 4, 6, 1.8, { base: k(2) }),
      ring(9, 17.5, 14, 27, -8, 7, 1.6, { base: k(2.4), cup: 0.7 }),
      ring(8, 14.5, 11, 14, -18, 8, 1.3, { base: k(2.2), cup: 0.9 }),
      ...(open > 1.15 ? [] : [ring(6, 12, 9, 2, -22, 9, 1, { base: k(1.4), cup: 1 })]),
    ],
    {
      material: petalSkin(base, tip),
      rand,
      tilt,
      roll,
      turn,
      grid: [18, 16],
      paint: veined(0.05, 8, 0.45),
      extra: open > 1.15 ? stamens(34, k(6), heart, k(13), rand) : undefined,
    },
  ).render({ reach: size * 0.28 });
}
/** Lotus. view 0 looks into the open flower, 1 looks at it from the side. */
export function lotus({ size = 40, base = '#fff1ee', tip = '#e0517f', view = 0.72, open = 1, roll = 0, seed = 1, heart = '#e7b23c' } = {}) {
  const s = size / 40;
  const k = (v) => v * s;
  const rand = rng(seed);
  const o = open;
  const ring = (count, length, width, angle, curl, lift, extra = {}) => ({
    count,
    length: k(length),
    width: k(width),
    open: (angle + (1 - angle / 90) * 42 * (1 - view)) * o,
    curl,
    cup: 0.95,
    lift: k(lift),
    shape: lotusPetal,
    loose: 0.04,
    twist: k(1.6),
    ...extra,
  });
  const skin = petalSkin(base, tip, { wrap: 0.75, shine: 0.06 });
  const line = veined(0.045, 11, -0.06);
  return blossom(
    [
      ring(8, 40, 23, 84, -24, 0),
      ring(8, 38, 23, 62, -24, 1),
      ring(8, 35, 22, 42, -20, 2, { base: k(1) }),
      ring(6, 31, 20, 24, -14, 3, { base: k(1.6), cup: 1.2 }),
      ring(4, 26, 16, 9, -8, 4, { base: k(1.4), cup: 1.5 }),
    ],
    {
      material: skin,
      rand,
      tilt: rad(4 + view * 74),
      roll,
      grid: [16, 20],
      paint: (u, v, out) => {
        line(u, v, out);
        out.tone += 0.34 * smooth(0.35, 1, v) - 0.16;
      },
      extra:
        view < 0.5
          ? (m, whole) => {
              m.add(
                lathe([
                  [0, 0],
                  [k(5.4), 0],
                  [k(6.2), k(0.6)],
                  [k(5), k(1.4)],
                  [0, k(1.5)],
                ]),
                { grid: [36, 20], material: solid('#c9b14a'), move: chain(pose({ rx: Math.PI / 2, z: k(11) }), whole) },
              );
              stamens(46, k(9.5), heart, k(13), rand)(m, whole);
            }
          : undefined,
    },
  ).render({ reach: size * 0.3 });
}
/** Lotus bud on its own. */
export const lotusBud = (o = {}) => lotus({ size: 26, view: 0.95, open: 0.32, ...o });
/** Marigold: a dense pompom of crinkled petals. */
export function marigold({ size = 12, color = '#f08a12', deep, tilt = 0.2, roll = 0, turn = 0, seed = 1, full = 1 } = {}) {
  const s = size / 12;
  const k = (v) => v * s;
  const dark = deep ?? tune(mix(color, '#a11c05', 0.55), { chroma: 1.05 });
  const ring = (count, length, width, angle, lift, base) => ({
    count: Math.round(count * full),
    length: k(length),
    width: k(width),
    open: angle,
    curl: 18,
    cup: 0.35,
    ruffle: k(0.55),
    waves: 3.4,
    notch: 0.16,
    lift: k(lift),
    base: k(base),
    shape: widePetal,
    loose: 0.16,
  });
  return blossom(
    [
      ring(13, 7.6, 6, 98, 0, 4.2),
      ring(13, 7.2, 5.8, 80, 2, 3.6),
      ring(12, 6.8, 5.6, 62, 3.6, 3),
      ring(11, 6.2, 5.2, 46, 5, 2.4),
      ring(9, 5.6, 4.6, 30, 6.2, 1.7),
      ring(7, 5, 4, 15, 7, 1),
      ring(4, 4.4, 3.2, 3, 7.5, 0.3),
    ],
    {
      material: petalSkin(dark, color, { wrap: 0.5, occlude: 0.62 }),
      rand: rng(seed),
      tilt,
      roll,
      turn,
      grid: [8, 7],
      paint: veined(0.05, 5, 0.5),
    },
  ).render({ reach: size * 0.34 });
}
/** Open jasmine: five to seven waxy petals. */
export function jasmine({ size = 11, petals = 5, color = '#fffaf0', base = '#dfe3b8', tilt = 0.35, roll = 0, turn = 0, seed = 1 } = {}) {
  const k = size / 11;
  const rand = rng(seed);
  return blossom([{ count: petals, length: 11 * k, width: 7.4 * k, open: 80, curl: 20, cup: 0.3, twist: 0.8 * k, shape: slimPetal, loose: 0.1 }], {
    material: petalSkin(mix(base, '#9c9f86', 0.35), color, { wrap: 0.7 }),
    rand,
    tilt,
    roll,
    turn,
    paint: veined(0.03, 3, 0.35),
    extra: stamens(5, 0.9 * k, '#eebf4a', 2.4 * k, rand),
  }).render({ reach: size * 0.4 });
}
/** Mogra: a small double jasmine, good in garlands. */
export function mogra({ size = 6, color = '#fffdf6', base = '#cfd3a6', tilt = 0.3, roll = 0, seed = 1 } = {}) {
  const k = size / 6;
  const ring = (count, length, open, lift) => ({
    count,
    length: length * k,
    width: 4.6 * k,
    open,
    curl: 10,
    cup: 0.7,
    lift: lift * k,
    shape: roundPetal,
  });
  return blossom([ring(6, 6, 76, 0), ring(5, 5, 48, 1.2), ring(3, 4, 16, 2)], {
    material: petalSkin(mix(base, '#8f8d78', 0.45), color, { wrap: 0.65 }),
    rand: rng(seed),
    tilt,
    roll,
    grid: [8, 8],
  }).render({ reach: size * 0.45 });
}
/** A closed jasmine bud pointing up, its stalk end at the origin. */
export function jasmineBud({ size = 9, color = '#fffaf0', roll = 0 } = {}) {
  const k = size / 9;
  const pale = petalSkin('#b9bf94', color);
  const m = model();
  const move = pose({ rz: roll });
  m.add(
    lathe(
      [
        [0, -9 * k],
        [0.9 * k, -8.2 * k],
        [1.9 * k, -6 * k],
        [1.7 * k, -3.8 * k],
        [0.7 * k, -2.4 * k],
        [0.6 * k, -0.2 * k],
        [0, 0],
      ],
      { wave: (a, v) => 0.14 * k * Math.sin(a * 5 + v * 5) * (1 - v) },
    ),
    {
      grid: [20, 18],
      material: pale,
      move,
      paint: (u, v, o) => {
        o.tone = -0.3 * smooth(0.5, 1, v);
      },
    },
  );
  m.add(
    lathe([
      [0.4 * k, -1.6 * k],
      [1.1 * k, -1.2 * k],
      [0.9 * k, 0],
      [0, 0.3 * k],
    ]),
    { grid: [12, 8], material: leafSkin('#7c9a55'), move },
  );
  return m.render({ reach: 3 });
}
/** Five-petal blossom such as cherry, frangipani or almond. */
export function fiveflower({
  size = 12,
  base = '#ef9fb2',
  tip = '#fff3f2',
  heart = '#d98a2b',
  tilt = 0.3,
  roll = 0,
  turn = 0,
  seed = 1,
  pointed = false,
} = {}) {
  const k = size / 12;
  const rand = rng(seed);
  return blossom(
    [
      {
        count: 5,
        length: 12 * k,
        width: (pointed ? 9 : 11) * k,
        open: 76,
        curl: 14,
        cup: 0.4,
        ruffle: 0.5 * k,
        waves: 2,
        notch: pointed ? 0 : 0.14,
        twist: pointed ? 1.6 * k : 0,
        shape: pointed ? slimPetal : widePetal,
        loose: 0.08,
      },
    ],
    {
      material: petalSkin(base, tip),
      rand,
      tilt,
      roll,
      turn,
      paint: veined(0.05, 6, 0.5),
      extra: stamens(12, 2.6 * k, heart, 4 * k, rand),
    },
  ).render({ reach: size * 0.4 });
}

// ---- leaves ----

/**
 * One leaf growing up from its stalk end at the origin.
 * kind: 'mango' long and glossy, 'rose' toothed oval, 'olive' slim and matte, 'betel' heart-shaped, 'plain' soft oval
 */
export function leaf({ size = 30, kind = 'plain', color = '#4f7a4b', bend = 0.25, fold = 0.35, turn = 0, roll = 0, seed = 1, material } = {}) {
  const K = {
    mango: [0.24, (v) => Math.sin(Math.PI * v ** 0.72) ** 0.85 * (1 - 0.25 * v)],
    rose: [0.56, (v) => Math.sin(Math.PI * v ** 0.66) ** 0.8],
    olive: [0.2, (v) => Math.sin(Math.PI * v ** 0.85) ** 0.9],
    betel: [0.86, (v) => (v < 0.3 ? Math.sqrt(1 - ((0.3 - v) / 0.3) ** 2) : 1 - ((v - 0.3) / 0.7) ** 1.55)],
    plain: [0.42, (v) => Math.sin(Math.PI * v ** 0.7)],
  }[kind];
  const half = (size * K[0]) / 2;
  const teeth = kind === 'rose' ? 0.07 : 0;
  const ribs = kind === 'mango' ? 15 : kind === 'olive' ? 5 : 8;
  const surface = (u, v) => {
    const s = (u - 0.5) * 2;
    const e = Math.abs(s);
    const w = half * Math.max(0, K[1](v)) * (1 - teeth * e * ((v * 13) % 1));
    const a = bend * v * v * 2.2;
    const back = kind === 'betel' ? Math.sin(Math.min(1, e * 1.25) * Math.PI * 0.6) * size * 0.16 * (1 - smooth(0, 0.42, v)) : 0;
    return [
      s * w * Math.cos(fold * 0.9) + Math.sin(a) * v * size * 0.34,
      -(v * size * (1 - 0.1 * Math.abs(bend)) - back),
      e * w * Math.sin(fold) + Math.sin(v * Math.PI) * size * 0.07 + noise(v * 3.2, s, seed) * size * 0.025,
    ];
  };
  const paint = (u, v, o) => {
    const e = Math.abs(u - 0.5) * 2;
    const rib = Math.abs((((((v * 1.04 - e * 0.13 * (size / half) * 0.3) * ribs) % 1) + 1) % 1) - 0.5) * 2;
    const mid = smooth(0.09, 0.02, e);
    o.bump = -0.1 * smooth(0.25, 0, 1 - rib) * (1 - e * 0.5) - 0.3 * mid;
    o.tone = 0.22 * mid + 0.09 * smooth(0.3, 0, 1 - rib) + (u < 0.5 ? 0.06 : -0.05) + noise(u * 3, v * 4, seed) * 0.07 + (e > 0.95 ? 0.1 : 0);
  };
  return model()
    .add(surface, { grid: [16, kind === 'rose' ? 65 : 30], material: material ?? leafSkin(color), paint, move: pose({ ry: turn, rz: roll }) })
    .render({ reach: size * 0.12 });
}
/** A family of ready variants so a wreath does not repeat one picture: variants(6, (i) => leaf({ seed: i })) */
export const variants = (n, make) => Array.from({ length: n }, (_, i) => make(i));

const SPRAY_SHADOW = { dx: 1.4, dy: 2.2, blur: 1.8, alpha: 0.32 };
/**
 * A leafy twig from (0,0) along a curve. leaves: list of sprites to pick from. Draws straight onto ctx.
 * length, bend (radians over the whole length), pairs, size (scale of the leaves at the base), stem colour.
 */
export function spray(
  ctx,
  leaves,
  {
    length = 90,
    bend = 0.6,
    pairs = 7,
    scale = 1,
    stem = '#6b6a3f',
    rot = 0,
    x = 0,
    y = 0,
    rand = rng(4),
    spread = 0.85,
    buds,
    shadow = SPRAY_SHADOW,
  } = {},
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const n = pairs * 2;
  const points = [[0, 0]];
  let a = -Math.PI / 2;
  for (let i = 0; i < 40; i++) {
    a += bend / 40;
    const p = points[i];
    points.push([p[0] + (Math.cos(a) * length) / 40, p[1] + (Math.sin(a) * length) / 40]);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.moveTo(...points[i]);
    ctx.lineTo(...points[i + 1]);
    ctx.lineWidth = lerp(1.9, 0.5, i / 40) * scale;
    ctx.strokeStyle = mix(stem, '#d9cf96', (i / 40) * 0.4);
    ctx.stroke();
  }
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = points[Math.round(lerp(4, 40, t))];
    const heading = -Math.PI / 2 + bend * t + Math.PI / 2;
    const side = i === n ? 0 : i % 2 ? 1 : -1;
    const item = buds && rand.chance(buds.chance ?? 0.25) && side ? rand.pick(buds.sprites) : rand.pick(leaves);
    item.draw(ctx, p[0], p[1], {
      rot: heading + side * spread * rand.range(0.8, 1.2) * (1 - t * 0.25),
      scale: scale * lerp(1, 0.55, t) * rand.range(0.88, 1.1),
      shadow,
    });
  }
  ctx.restore();
}
/** Group flowers and leaves around a point: items = [{ sprite, x, y, rot, scale }], drawn back to front with contact shadows. */
export function bouquet(ctx, items, { x = 0, y = 0, scale = 1, mirror = false, shadow = { dx: 2.5, dy: 4, blur: 4, alpha: 0.38 } } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);
  for (const it of items)
    it.sprite.draw(ctx, it.x, it.y, { rot: it.rot ?? 0, scale: it.scale ?? 1, alpha: it.alpha ?? 1, shadow: it.shadow ?? shadow });
  ctx.restore();
}
