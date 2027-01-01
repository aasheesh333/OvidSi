// Ready materials, and large textured grounds: paper, silk, velvet, stone, wood, marble, brushed metal.

import { H, W, clamp, darken, fbm, lighten, mix, noise, pixels, ramp, rgb, smooth, tune } from './core.js';
import { material } from './light.js';

const metal = (stops, o = {}) => material(stops, { metal: 0.92, gloss: 46, shine: 0.28, occlude: 0.72, shadow: 0.5, grain: 0.012, ...o });

/** Gold by karat and mood. Deep shadows stay warm brown, never grey. */
export const gold = {
  /** 22 karat temple gold: deep and orange. */
  k22: (o) =>
    metal(
      [
        [0, '#2b0f04'],
        [0.16, '#5d2a08'],
        [0.36, '#a35d12'],
        [0.54, '#d6942b'],
        [0.72, '#f2c65a'],
        [0.88, '#ffe9a6'],
        [1, '#fffbe8'],
      ],
      o,
    ),
  /** 18 karat jewellery gold: clear yellow. */
  k18: (o) =>
    metal(
      [
        [0, '#2a1606'],
        [0.16, '#5c3a10'],
        [0.36, '#9f7226'],
        [0.54, '#cfa347'],
        [0.72, '#eccf80'],
        [0.88, '#fdf0c4'],
        [1, '#fffdf2'],
      ],
      o,
    ),
  /** 14 karat champagne gold: pale and cool, for modern and ivory pages. */
  k14: (o) =>
    metal(
      [
        [0, '#31241a'],
        [0.18, '#66503a'],
        [0.38, '#a58a63'],
        [0.56, '#d0b88d'],
        [0.74, '#ecdcb9'],
        [0.9, '#fbf4e1'],
        [1, '#ffffff'],
      ],
      o,
    ),
  rose: (o) =>
    metal(
      [
        [0, '#331310'],
        [0.18, '#6e3329'],
        [0.38, '#b06a58'],
        [0.56, '#d99c86'],
        [0.74, '#f2c9b6'],
        [0.9, '#fdebe0'],
        [1, '#fffaf6'],
      ],
      o,
    ),
  /** Gilded wood: soft sheen, for big carved frames that should not glitter. */
  leaf: (o) =>
    metal(
      [
        [0, '#331606'],
        [0.2, '#6d3c0e'],
        [0.42, '#ad7420'],
        [0.6, '#d8a243'],
        [0.8, '#f0cf82'],
        [1, '#fff3cf'],
      ],
      { metal: 0.6, shine: 0.14, gloss: 20, grain: 0.02, ...o },
    ),
};
export const brass = (o) =>
  metal(
    [
      [0, '#1f1405'],
      [0.2, '#56400f'],
      [0.42, '#967423'],
      [0.6, '#c6a548'],
      [0.8, '#ecd892'],
      [1, '#fffbe2'],
    ],
    o,
  );
export const copper = (o) =>
  metal(
    [
      [0, '#260b06'],
      [0.2, '#6a2814'],
      [0.42, '#ab5231'],
      [0.6, '#d98058'],
      [0.8, '#f6b893'],
      [1, '#fff0e4'],
    ],
    o,
  );
export const silver = (o) =>
  metal(
    [
      [0, '#14161d'],
      [0.2, '#444a57'],
      [0.42, '#858d9b'],
      [0.6, '#b6bdc8'],
      [0.8, '#e2e6ec'],
      [1, '#ffffff'],
    ],
    o,
  );

/** A matte to satin solid of one colour; shadows lean to shade, lights to light. */
export const solid = (color, { shade: dark = darken(color, 0.62), light = lighten(color, 0.55), ...o } = {}) =>
  material(
    [
      [0, darken(dark, 0.35)],
      [0.22, dark],
      [0.56, color],
      [0.86, light],
      [1, lighten(light, 0.5)],
    ],
    o,
  );
export const marbleStone = (o) =>
  material(
    [
      [0, '#553a34'],
      [0.2, '#9a7c72'],
      [0.4, '#d0b9aa'],
      [0.58, '#eee0d2'],
      [0.78, '#fdf7ed'],
      [1, '#ffffff'],
    ],
    { wrap: 0.3, shine: 0.14, gloss: 30, occlude: 0.7, shadow: 0.55, ...o },
  );
export const sandstone = (color = '#cf9a6a', o) =>
  material(
    [
      [0, '#3d1d12'],
      [0.25, mix(color, '#4d2418', 0.62)],
      [0.55, color],
      [0.8, lighten(color, 0.38)],
      [1, lighten(color, 0.72)],
    ],
    { wrap: 0.4, shine: 0.02, occlude: 0.68, grain: 0.03, ...o },
  );
export const wood = (color = '#7a4423', o) => solid(color, { shine: 0.14, gloss: 26, occlude: 0.7, ...o });
/** Petals: light goes through them, so shadows stay coloured and bright. */
export const petalSkin = (base, tip, o) =>
  material(
    [
      [0, mix(base, '#3c0d1c', 0.5)],
      [0.24, base],
      [0.5, mix(base, tip, 0.6)],
      [0.76, tip],
      [1, lighten(tip, 0.6)],
    ],
    { wrap: 0.7, shine: 0.03, gloss: 12, occlude: 0.5, shadow: 0.32, ...o },
  );
export const leafSkin = (color = '#4f7a4b', o) =>
  material(
    [
      [0, mix(color, '#0c1d18', 0.75)],
      [0.3, mix(color, '#14302a', 0.45)],
      [0.58, color],
      [0.82, tune(lighten(color, 0.3), { hue: -14 })],
      [1, '#f2f6dc'],
    ],
    { wrap: 0.45, shine: 0.12, gloss: 16, occlude: 0.55, ...o },
  );
/** Silk: broad bright bands where a fold turns. */
export const silk = (color, o) =>
  material(
    [
      [0, darken(color, 0.72)],
      [0.2, darken(color, 0.48)],
      [0.46, color],
      [0.7, lighten(tune(color, { hue: 6 }), 0.24)],
      [0.9, lighten(color, 0.56)],
      [1, lighten(color, 0.8)],
    ],
    { metal: 0.4, contrast: 1.3, wrap: 0.18, gloss: 14, shine: 0.05, occlude: 0.88, shadow: 0.62, sweep: 0.1, ...o },
  );
/** Velvet: dark face, light catching only where the pile turns away. */
export const velvet = (color, o) =>
  material(
    [
      [0, darken(color, 0.84)],
      [0.3, darken(color, 0.55)],
      [0.6, color],
      [0.86, lighten(color, 0.26)],
      [1, lighten(color, 0.5)],
    ],
    { wrap: 0.2, shine: 0, sheen: 0.5, occlude: 0.75, grain: 0.03, lift: -0.06, ...o },
  );
export const pearl = (o) =>
  material(
    [
      [0, '#77686f'],
      [0.3, '#b9a9ab'],
      [0.55, '#e8dcd6'],
      [0.8, '#fdf7ee'],
      [1, '#ffffff'],
    ],
    { metal: 0.3, gloss: 60, shine: 0.7, wrap: 0.6, occlude: 0.5, ...o },
  );
/** A cut stone: ruby, emerald, sapphire... */
export const gem = (color, o) =>
  material(
    [
      [0, darken(color, 0.72)],
      [0.3, darken(color, 0.3)],
      [0.6, color],
      [0.85, lighten(color, 0.45)],
      [1, '#ffffff'],
    ],
    { metal: 0.55, contrast: 1.5, gloss: 80, shine: 0.9, occlude: 0.4, ...o },
  );
/** Something lit from inside: lantern glass, windows, flames. */
export const glowing = (stops = ['#b85412', '#f59a2c', '#ffd680', '#fff7dc'], o) => material(stops, { glow: 1, ...o });
export const rubber = (color, o) => solid(color, { wrap: 0.6, gloss: 50, shine: 0.75, occlude: 0.4, metal: 0.16, ...o });

// ---- grounds: each returns a sheet to paste() ----

const shadeBy = (color, k) => {
  const c = rgb(color);
  return k < 0 ? c.map((v) => v * (1 + k)) : c.map((v) => v + (255 - v) * k);
};
const lightField = (x, y, w, h) => 1 - Math.hypot(x / w - 0.34, (y / h - 0.22) * 0.9);

/** Cotton paper: soft mottling, tiny fibres, a gentle fall of light. */
export function paper({ w = W, h = H, color = '#fbf4e6', tooth = 1, seed = 3 } = {}) {
  return pixels(w, h, (x, y) => {
    const t = fbm(x * 0.5, y * 0.5, { octaves: 3, seed }) - fbm(x * 0.5 + 0.35, y * 0.5 + 0.35, { octaves: 3, seed });
    return shadeBy(color, t * 0.11 * tooth + fbm(x * 0.012, y * 0.012, { seed }) * 0.022 + (lightField(x, y, w, h) - 0.55) * 0.05);
  });
}
/** Polished marble with drifting veins and a second, finer set. */
export function marble({ w = W, h = H, color = '#f6f1ec', vein = '#a99690', warm = '#d8b892', strength = 1, scale = 1, seed = 9 } = {}) {
  const v0 = rgb(vein);
  const w0 = rgb(warm);
  return pixels(w, h, (px, py) => {
    const x = px / scale;
    const y = py / scale;
    const wx = fbm(x * 0.009, y * 0.009, { seed }) * 62;
    const wy = fbm(x * 0.009, y * 0.009, { seed: seed + 9 }) * 62;
    const line = (f, s, sharp) => Math.max(0, 1 - Math.abs(fbm((x + wx) * f, (y * 0.62 + wy) * f, { octaves: 5, seed: s })) * sharp) ** 3;
    const mask = smooth(-0.25, 0.5, fbm(x * 0.006, y * 0.006, { seed: seed + 3 }));
    const a = (line(0.008, seed + 1, 8) * 0.55 * mask + line(0.02, seed + 2, 10) * 0.2) * strength;
    const b = line(0.006, seed + 5, 5) * 0.16 * strength;
    const c = shadeBy(color, fbm(x * 0.01, y * 0.01, { seed: seed + 4 }) * 0.035 - 0.01);
    return c.map((q, i) => q + (v0[i] - q) * a + (w0[i] - q) * b);
  });
}
/** Dressed stone blocks with worn joints, or one plain face when rows is 0. */
export function stone({ w = W, h = H, color = '#cda27a', rows = 9, seed = 5, depth = 1 } = {}) {
  const rowH = rows ? h / rows : 1e9;
  const blockW = rowH * 1.9;
  return pixels(w, h, (x, y) => {
    const wob = noise(x * 0.06, y * 0.06, seed) * 0.5;
    const row = Math.floor((y + wob) / rowH);
    const shift = (row % 2) * blockW * 0.5 + noise(row * 3.1, 0.5, seed) * blockW * 0.3;
    const bx = (((x + wob + shift) % blockW) + blockW) % blockW;
    const by = y + wob - row * rowH;
    const col = Math.floor((x + shift) / blockW);
    const edge = rows ? Math.min(bx, by, blockW - bx, rowH - by) : 9;
    const lit = rows && (by < 2.6 || bx < 2.6) ? 0.07 * smooth(0, 1, edge) : 0;
    const grain = fbm(x * 0.35, y * 0.35, { octaves: 3, seed }) * 0.05 + fbm(x * 0.03, y * 0.05, { seed: seed + 2 }) * 0.1;
    const block = noise(row * 7.3 + 0.3, col * 5.1 + 0.3, seed) * 0.09;
    return shadeBy(color, (grain + block + lit - 0.2 * smooth(1.5, 0, edge)) * depth + (lightField(x, y, w, h) - 0.5) * 0.16);
  });
}
/** Planks with growth rings and pores. */
export function woodgrain({ w = W, h = H, color = '#8a5230', planks = 4, vertical = true, seed = 4 } = {}) {
  const across = vertical ? w : h;
  const each = across / planks;
  return pixels(w, h, (x, y) => {
    const a = vertical ? x : y;
    const l = vertical ? y : x;
    const i = Math.floor(a / each);
    const q = a - i * each;
    const s = seed + i * 11;
    const ring = Math.sin((a * 0.16 + fbm(a * 0.03, l * 0.005, { seed: s }) * 9 + noise(i * 5.5, 1.5, s) * 6) * 1.9);
    const pore = noise(a * 1.7, l * 0.05, s) * 0.5 + noise(a * 3.4, l * 0.11, s + 1) * 0.3;
    const seam = smooth(1.2, 0.1, Math.min(q, each - q)) * 0.5;
    return shadeBy(color, ring * 0.075 + pore * 0.11 + noise(i * 3.3, 0.2, s) * 0.08 - seam + (lightField(x, y, w, h) - 0.5) * 0.14);
  });
}
/** Brushed metal: fine strokes and broad bands of reflected light. */
export function brushed({
  w = W,
  h = H,
  stops = ['#5c3a10', '#a67828', '#d8ae54', '#f4deA0', '#c4943a', '#8c6220', '#dcb765', '#fbefc8'],
  seed = 6,
} = {}) {
  const r = ramp(stops);
  return pixels(w, h, (x, y) => {
    const t = clamp((x * 0.75 + y * 0.55) / (w * 0.75 + h * 0.55) + fbm(x * 0.004, y * 0.004, { seed }) * 0.14);
    const k = Math.round(t * 255) * 3;
    const s = 1 + noise(x * 0.02, y * 2.6, seed) * 0.05 + noise(x * 0.05, y * 5.2, seed + 1) * 0.045;
    return [r[k] * s, r[k + 1] * s, r[k + 2] * s];
  });
}
/** Crushed velvet or watered silk laid flat, for backgrounds. kind: 'velvet' | 'silk'. */
export function cloth({ w = W, h = H, color = '#0f4a38', kind = 'velvet', seed = 8 } = {}) {
  const deep = darken(color, 0.6);
  const high = lighten(color, kind === 'silk' ? 0.34 : 0.14);
  const r = ramp([
    [0, deep],
    [0.5, color],
    [1, high],
  ]);
  return pixels(w, h, (x, y) => {
    const wx = fbm(x * 0.01, y * 0.007, { seed }) * 70;
    const fold = fbm((x + wx) * 0.012, (y + wx * 0.6) * 0.006, { octaves: 5, seed: seed + 2 });
    const weave = kind === 'silk' ? (Math.sin(x * 5.2) + Math.sin(y * 5.2)) * 0.008 : noise(x * 1.9, y * 1.9, seed) * 0.05;
    const k = Math.round(clamp(0.46 + fold * (kind === 'silk' ? 0.62 : 0.44) + weave + (lightField(x, y, w, h) - 0.55) * 0.26) * 255) * 3;
    return [r[k], r[k + 1], r[k + 2]];
  });
}
/** Damask: cloth or paper with a repeated motif one tone away. motif(ctx, cell) draws one cell in white around 0,0. */
export function damask(ground, motif, { cell = 64, color = '#c9a86a', alpha = 0.16, w = W, h = H } = {}) {
  ground.save();
  ground.globalAlpha = alpha;
  ground.fillStyle = ground.strokeStyle = color;
  ground.lineCap = 'round';
  for (let j = -1, y = 0; y < h + cell; j++, y = j * cell * 0.86)
    for (let x = j % 2 ? cell / 2 : 0; x < w + cell; x += cell) {
      ground.save();
      ground.translate(x, y);
      motif(ground, cell);
      ground.restore();
    }
  ground.restore();
  return ground;
}
