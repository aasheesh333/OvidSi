// Pieces for the temple family: towers, pennants and lamps; the snow peak; peacock, kadamba and flute; banana plants and offerings; the lamp tower.

import { rectPath } from './arches.js';
import { TAU, W, clamp, curve, darken, lerp, lighten, makeCanvas, mix, noise, paste, rgb, rgba, rng, sheet, smooth } from './core.js';
import { ball, blossom, leaf, variants, widePetal } from './flora.js';
import { glow, nightfall } from './fx.js';
import { flame } from './lamps.js';
import { brass, gold, leafSkin, petalSkin, sandstone, solid } from './materials.js';
import { lathe, model, pose } from './mesh.js';
import { ribbon } from './ornament.js';
import { petalRing } from './pillars.js';
import { relief } from './relief.js';
import { Sprite } from './sprite.js';

// Distance from the axis to the wall of a square tower whose faces step out towards the middle.
const squarePlan = (a) => {
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  const across = Math.min(c, s) / Math.max(c, s);
  const step = across < 0.3 ? 0.2 : across < 0.62 ? 0.1 : 0;
  return (1 + step) / Math.max(c, s);
};
/**
 * A curved temple tower standing on the origin: square plan with stepped faces, rows of carved bands, ribbed stone and pot on top.
 *   h  height without the pot      r  half its width at the foot      turn  which corner faces us      bands  rows of carving
 */
export function shikhara({ h = 90, r = 20, turn = 0.55, bands = 15, material = sandstone('#d9a878'), crown = gold.k22(), ss = 3 } = {}) {
  const body = (t) => (1 - 0.62 * t ** 2.3) * (1 - 0.06 * t);
  const m = model();
  const move = pose({ rx: -0.05 });
  m.add(
    (u, v) => {
      const a = u * TAU;
      const q = r * 0.84 * body(v) * squarePlan(a + turn);
      return [q * Math.cos(a), -v * h, q * Math.sin(a)];
    },
    {
      grid: [220, 90],
      material,
      move,
      paint: (u, v, o) => {
        const row = (v * bands) % 1;
        const cells = (((u * TAU + turn) / TAU) * 44) % 1;
        o.bump = 0.5 * smooth(0, 0.25, row) * smooth(1, 0.62, row) + 0.22 * Math.sin(cells * TAU) * smooth(0.3, 0.5, row);
        o.tone = -0.5 * smooth(0.16, 0, row);
      },
    },
  );
  const neck = h * 0.985;
  const w = r * 0.36;
  m.add(
    lathe(
      [
        [0, 0],
        [w * 0.8, 0],
        [w * 0.8, -w * 0.3],
        [w * 1.5, -w * 0.5],
        [w * 1.75, -w * 0.95],
        [w * 1.4, -w * 1.4],
        [w * 0.5, -w * 1.6],
        [0, -w * 1.6],
      ],
      { wave: (a, v) => (v > 0.3 && v < 0.85 ? w * 0.14 * Math.abs(Math.sin(a * 11)) : 0) },
    ),
    { grid: [140, 40], material, move: pose({ y: -neck }) },
  );
  m.add(
    lathe([
      [0, 0],
      [w * 0.5, 0],
      [w * 0.35, -w * 0.25],
      [w * 0.78, -w * 0.8],
      [w * 0.7, -w * 1.15],
      [w * 0.25, -w * 1.5],
      [w * 0.36, -w * 1.8],
      [w * 0.14, -w * 2.2],
      [0, -w * 3],
    ]),
    { grid: [40, 60], material: crown, move: pose({ y: -neck - w * 1.5 }) },
  );
  return m.render({ ss, reach: r * 0.35 });
}

/**
 * A long silk pennant flying from the origin to the right, its tail split in two. drop: how far the tail sinks. wind: depth of its waves.
 * band: material of its woven edge.
 */
export function pennant({ length = 130, height = 46, material, band = gold.k22(), drop = 16, waves = 2.1, wind = 7, seed = 1, tails = 2 } = {}) {
  const surface = (u, v) => {
    const t = u;
    const half = (height / 2) * (1 - 0.5 * t ** 1.3);
    const phase = t * waves * TAU + seed - (v - 0.5) * 2.2;
    const z = wind * t ** 0.7 * Math.sin(phase);
    const x = length * (t - 0.055 * t * Math.sin(phase * 2) * 0.5);
    const y = half * (v * 2 - 1) + drop * t ** 1.5 + wind * 0.5 * t * Math.sin(phase + 0.9) + Math.sin(v * Math.PI) * 1.5;
    return [x, y, z];
  };
  return model()
    .add(surface, {
      grid: [150, 30],
      material,
      extra: [band],
      paint: (u, v, o) => {
        const e = Math.min(v, 1 - v);
        const notch = tails > 1 ? 1 - 0.42 * (1 - Math.abs(v - 0.5) * 2) ** 0.9 : 1;
        o.hole = u > notch;
        if ((e > 0.06 && e < 0.13) || (u < notch && u > notch - 0.025)) o.material = 1;
      },
    })
    .render({ reach: 7, ss: 3 });
}

/** A turned pole with a small pot on top; (0, 0) is its foot. */
export function pole({ h = 300, r = 2, material = brass() } = {}) {
  const top = -h;
  return model()
    .add(
      lathe(
        [
          [0, 0],
          [r, 0],
          [r * 0.8, top + r * 5],
          [r * 1.7, top + r * 4.4],
          [r * 1.7, top + r * 3.6],
          [r * 0.7, top + r * 3],
          [r * 2.4, top],
          [r * 2.2, top - r * 1.4],
          [r * 0.8, top - r * 2.8],
          [r * 1.1, top - r * 3.6],
          [0, top - r * 7],
        ],
        { smoothed: false },
      ),
      { grid: [30, 320], material },
    )
    .render({ reach: 4 });
}

/** A leaf cup with petals, carrying a flame on water. Draw it with afloat(). */
export function leafBoat({ size = 20, leafColor, petals, seed = 1 } = {}) {
  const r = size / 2;
  const rand = rng(seed);
  const m = model();
  const move = pose({ rx: -0.62 });
  m.add(
    lathe(
      [
        [0, 0],
        [r * 0.62, -r * 0.04],
        [r * 0.9, -r * 0.24],
        [r * 1.02, -r * 0.42],
      ],
      { wave: (a, v) => r * 0.07 * v * Math.sin(a * 7) },
    ),
    {
      grid: [70, 20],
      material: leafColor,
      move,
      paint: (u, v, o) => {
        o.tone = 0.12 * Math.sin(u * TAU * 21) * v;
      },
    },
  );
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU;
    const q = r * rand.range(0.5, 0.78);
    m.add(ball(r * rand.range(0.15, 0.22)), {
      grid: [10, 8],
      material: rand.pick(petals),
      move: (p) => move([p[0] + Math.cos(a) * q, p[1] * 0.7 - r * 0.28, p[2] + Math.sin(a) * q]),
    });
  }
  return m.render({ reach: r * 0.5 });
}

/** A lamp on water: its light, its broken reflection, the boat and the flame. Without a boat it is a far point of light. */
export function afloat(ctx, x, y, size, { boat, seed = 1, power = 1 } = {}) {
  const rand = rng(seed);
  const flameH = size * 0.78;
  glow(ctx, x, y, size * 2.6, '#ff9434', 0.5 * power, { flat: 0.42 });
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const rows = Math.max(3, Math.round(size * 0.9));
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const w = size * (0.16 + 0.26 * Math.sin(Math.PI * (0.2 + t * 0.75))) * rand.range(0.5, 1.1);
    const gx = x + rand.range(-1, 1) * size * 0.1;
    const gy = y + size * 0.22 + t * size * 1.9;
    const g = ctx.createLinearGradient(gx - w, 0, gx + w, 0);
    g.addColorStop(0, rgba('#ffb350', 0));
    g.addColorStop(0.5, rgba(mix('#ffe6a4', '#ff8a2a', t), 0.75 * power * (1 - t) ** 1.1));
    g.addColorStop(1, rgba('#ffb350', 0));
    ctx.fillStyle = g;
    ctx.fillRect(gx - w, gy, w * 2, Math.max(0.5, size * 0.055));
  }
  ctx.restore();
  if (boat) {
    boat.draw(ctx, x, y + size * 0.12, { scale: (size * 1.15) / boat.w });
    flame(ctx, x, y - size * 0.1, flameH, { halo: 0.9 });
  } else {
    glow(ctx, x, y - size * 0.3, size * 1.1, '#ffc56a', 0.9 * power);
    ctx.fillStyle = '#fff1c6';
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.25, Math.max(0.4, size * 0.13), Math.max(0.55, size * 0.24), 0, 0, TAU);
    ctx.fill();
  }
}

/** Warm light washing up a building from its foot, only on what is already drawn. */
export function uplight(ctx, { y, h, color = '#ff9a3c', alpha = 0.6 }) {
  const g = ctx.createLinearGradient(0, y, 0, y - h);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.5, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = g;
  ctx.fillRect(0, y - h, 400, h + 4);
  ctx.restore();
}

/**
 * One great snow peak, modelled as real ground and lit from the left. Draws it with its foot on the line y.
 *   x, top, y  summit and shore      w  half the width of the massif      colours: snow in light, snow in shade, rock in light and shade, air
 */
export function snowPeak(
  ctx,
  {
    x = W / 2,
    top = 210,
    y = 350,
    w = 160,
    warm = '#ffd3a0',
    light = '#fff6ec',
    shade = '#7fa3d4',
    deep = '#3c5c9c',
    rock = '#5c678c',
    dark = '#28375f',
    air = '#a9c4e4',
    mist = 0.5,
    seed = 4,
  } = {},
) {
  const k = 2;
  const cols = W * k;
  const rows = 760;
  const tall = y - top;
  const ground = new Float32Array(cols * rows);
  const ridge = (a, b, s) => {
    let sum = 0;
    let amp = 0.5;
    let f = 1;
    let keep = 1;
    for (let i = 0; i < 5; i++) {
      const n = (1 - Math.abs(noise(a * f, b * f, s + i))) ** 2 * keep;
      sum += n * amp;
      keep = clamp(n * 1.6);
      amp *= 0.42;
      f *= 2.05;
    }
    return sum;
  };
  for (let j = 0; j < rows; j++) {
    const z = (j / rows - 0.42) * 2.6;
    for (let i = 0; i < cols; i++) {
      const px = (i / k - x) / w;
      const bend = 0.1 * noise(px * 2.2, z * 2.2, seed);
      // A broad dome on steep flanks with sharp corners, like a cut stone.
      const d = (Math.abs(px + bend * 0.5) ** 1.35 + Math.abs(z * 0.9) ** 1.35) ** (1 / 1.35) * 1.02;
      const cone = d < 1.05 ? (1 - (d / 1.05) ** 1.02) * 1.03 : 0;
      const dome = Math.min(cone, 0.94 + 0.1 * (cone - 0.94));
      const wall = ridge(px * 2.3 + 5, z * 2.3 + 2, seed);
      const foot = 0.34 * ridge(px * 1.25 + 9, z * 1.4, seed + 9) * smooth(-1.05, -0.35, z) * (0.35 + 0.65 * smooth(0.25, 1, Math.abs(px)));
      let h = Math.max(dome + (wall - 0.5) * 0.27 * smooth(0, 0.14, 1 - d * 0.2) * (0.35 + d), foot);
      // Beds of rock run level across the face.
      h += 0.0035 * Math.sin(h * 88 + noise(px * 3, z * 3, 2) * 3) * smooth(0.25, 0.5, h);
      ground[j * cols + i] = Math.max(0, h * smooth(-1.09, -0.9, z)) * tall;
    }
  }
  const at = (i, j) => ground[clamp(j, 0, rows - 1) * cols + clamp(i, 0, cols - 1)];
  const far = (2.6 * w * k) / rows;
  const c = makeCanvas(cols, tall * k * 1.2);
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const bottom = c.height - 1;
  const lamp = [-0.72, 0.5, -0.46];
  const colours = Object.fromEntries(Object.entries({ warm, light, shade, deep, rock, dark, air }).map(([n, v]) => [n, rgb(v)]));
  const blend = (a, b, t) => [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t);
  for (let i = 0; i < cols; i++) {
    let high = -1;
    for (let j = 0; j < rows; j++) {
      const h = at(i, j) * k;
      const sy = h * 0.965 + Math.max(0, j / rows - 0.02) * tall * 0.1 * k;
      if (sy <= high || h < 0.6) continue;
      const nx = (at(i - 1, j) - at(i + 1, j)) * k * 0.5;
      const nz = ((at(i, j - 1) - at(i, j + 1)) * k * 0.5) / far;
      const n = Math.hypot(nx, 1, nz);
      let sun = (nx * lamp[0] + lamp[1] + nz * lamp[2]) / n;
      // Is anything between this point and the light?
      let hidden = 0;
      for (let q = 2; q < 90; q += 3) {
        const over = at(Math.round(i - q * 0.95), j) * k - h - q * 0.5;
        if (over > hidden) hidden = over;
      }
      sun = clamp(sun * 1.25 + 0.12) * (1 - 0.8 * smooth(0, 9, hidden));
      const rise = h / (tall * k);
      const steep = Math.hypot(nx, nz);
      const grain = noise(i * 0.05, j * 0.05, 7) * 0.5;
      const bare = smooth(1.75, 2.9, steep + grain * 0.9 - (rise - 0.45) * 0.9);
      const snow =
        sun > 0.42
          ? blend(colours.shade, blend(colours.light, colours.warm, 0.62 * smooth(0.2, 1, rise)), smooth(0.42, 0.86, sun))
          : blend(colours.deep, colours.shade, smooth(0, 0.42, sun));
      const stone = blend(colours.dark, colours.rock, smooth(0.05, 0.7, sun));
      let p = blend(snow, stone, bare * 0.86);
      p = blend(p, colours.air, clamp(mist * (1 - smooth(0, 0.62, rise)) + 0.05));
      const from = Math.max(0, Math.ceil(high));
      for (let v = from; v <= sy; v++) {
        const o = ((bottom - v) * cols + i) * 4;
        if (o < 0) break;
        img.data[o] = p[0];
        img.data[o + 1] = p[1];
        img.data[o + 2] = p[2];
        img.data[o + 3] = 255;
      }
      high = sy;
    }
    const lip = ((bottom - Math.floor(high)) * cols + i) * 4;
    if (lip >= 0) img.data[lip + 3] *= high % 1;
  }
  g.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y - c.height / k + 0.5, W, c.height / k);
}

/** A bead of rudraksha: a brown seed with five deep clefts. */
export function rudraksha({ r = 5, seed = 1, turn = 0 } = {}) {
  const skin = solid('#8a4526', { shine: 0.16, gloss: 16, occlude: 0.75 });
  return model()
    .add(ball(r), {
      grid: [46, 34],
      material: skin,
      move: pose({ rz: 1.1 + turn, rx: 0.4 }),
      paint: (u, v, o) => {
        const cleft = Math.abs(((((u * 5 + 0.1 * noise(v * 6, u * 3, seed)) % 1) + 1) % 1) - 0.5) * 2;
        const knobs = noise(u * 17, v * 9, seed) + 0.6 * noise(u * 34, v * 17, seed + 1);
        o.bump = r * (0.09 * knobs - 0.2 * smooth(0.22, 0, 1 - cleft));
        o.tone = 0.22 * knobs - 0.8 * smooth(0.16, 0, 1 - cleft);
      },
    })
    .render({ reach: r * 0.8 });
}

/** A bilva leaf: three pointed leaflets on one stalk, growing up from the origin. */
export function bilva({ size = 34, color = '#4f8a55', seed = 1, bend = 0, turn = 0 } = {}) {
  const one = (k, i) =>
    leaf({ size: size * k, kind: 'plain', color, seed: seed + i, bend: bend + (i - 1) * 0.16, fold: 0.34, turn: turn + (i - 1) * 0.3 });
  const parts = [one(0.62, 0), one(0.62, 2), one(0.74, 1)];
  return {
    draw(ctx, x, y, { rot = 0, scale = 1, shadow } = {}) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.strokeStyle = mix(color, '#d9d08a', 0.35);
      ctx.lineCap = 'round';
      ctx.lineWidth = size * 0.028;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -size * 0.34);
      ctx.stroke();
      const joint = -size * 0.28;
      parts[0].draw(ctx, 0, joint, { rot: -1.02, shadow });
      parts[1].draw(ctx, 0, joint, { rot: 1.02, shadow });
      parts[2].draw(ctx, 0, joint - size * 0.05, { shadow });
      ctx.restore();
    },
  };
}

/** A weathered boulder resting on the origin. */
export function boulder({ w = 60, h = 30, color = '#6d7c9c', snow = true, seed = 1 } = {}) {
  const cap = solid('#dfeaf6', { light: '#ffffff', shade: '#8fa9cf', shine: 0.04 });
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const b = v * Math.PI;
        const n = [Math.sin(b) * Math.cos(a), -Math.cos(b), Math.sin(b) * Math.sin(a)];
        const q = 1 + 0.26 * noise(n[0] * 1.6 + seed, n[1] * 1.6, seed) + 0.12 * noise(n[0] * 4 + n[2] * 3, n[1] * 4, seed + 2);
        return [(n[0] * q * w) / 2, n[1] * q * h * 0.62 - h * 0.4, (n[2] * q * w) / 2];
      },
      {
        grid: [90, 60],
        material: solid(color, { shine: 0.06, occlude: 0.7 }),
        extra: [cap],
        paint: (u, v, o) => {
          const n = noise(u * 26, v * 14, seed);
          o.bump = 0.5 * n + 0.3 * noise(u * 60, v * 30, seed + 1);
          if (snow && v + 0.1 * n < 0.33) o.material = 1;
        },
      },
    )
    .render({ reach: h * 0.3 });
}

/** A peacock feather growing up from its quill at the origin. eye: width of the eye. bend: how far the shaft leans by its tip. */
export function peacockFeather({ length = 120, eye = 26, bend = 0, seed = 1, detail = 8 } = {}) {
  const pad = eye * 1.5 + Math.abs(bend) * length;
  const c = makeCanvas(pad * 2 * detail, (length + eye * 0.6) * detail);
  const g = c.getContext('2d');
  g.scale(detail, detail);
  g.translate(pad, length + eye * 0.3);
  g.lineCap = 'round';
  const rand = rng(seed);
  const shaft = (t) => [bend * length * t * t, -length * t];
  const lean = (t) => Math.atan2(2 * bend * t, 1);
  const hair = (from, to, control, colours, width) => {
    const paint = g.createLinearGradient(...from, ...to);
    colours.forEach((q, i) => paint.addColorStop(i / (colours.length - 1), q));
    g.strokeStyle = paint;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...from);
    g.quadraticCurveTo(...control, ...to);
    g.stroke();
  };
  // Loose barbs along the shaft.
  const tones = [
    ['#2c5a36', '#4d8f48', '#b7a24a'],
    ['#1c4f4a', '#2f8f74', '#8fbf5c'],
    ['#4a4a22', '#8c7a34', '#d2b25a'],
  ];
  for (let t = 0.2; t < 0.84; t += 0.0085)
    for (const s of [-1, 1]) {
      const [x, y] = shaft(t);
      const long = eye * lerp(0.3, 0.72, smooth(0.15, 0.8, t)) * rand.range(0.8, 1.12);
      const a = lean(t) + s * rand.range(0.5, 0.74);
      const to = [x + Math.sin(a) * long, y - Math.cos(a) * long];
      hair([x, y], to, [x + Math.sin(a + s * 0.5) * long * 0.5, y - Math.cos(a + s * 0.5) * long * 0.5], rand.pick(tones), 0.34);
    }
  const quill = g.createLinearGradient(-0.6, 0, 0.6, 0);
  quill.addColorStop(0, '#f4e6bd');
  quill.addColorStop(1, '#8a6c3c');
  g.fillStyle = quill;
  for (let i = 0; i < 160; i++) {
    const [x, y] = shaft((i / 160) * 0.86);
    const w = lerp(1.1, 0.4, i / 160);
    g.fillRect(x - w / 2, y - length / 180, w, length / 150);
  }
  // The eye: a fan of barbs, then rings of colour woven from fine threads.
  const [ex, ey] = shaft(0.86);
  g.translate(ex, ey);
  g.rotate(lean(0.9));
  const rim = (a) => {
    const up = Math.cos(a);
    return [Math.sin(a) * eye * 0.56, -up * eye * (up > 0 ? 0.68 : 0.62)];
  };
  for (let i = 0; i < 420; i++) {
    const a = ((i * 0.618034) % 1) * TAU;
    const [x, y] = rim(a);
    const q = rand.range(0.9, 1.1);
    hair(
      [x * 0.2, y * 0.2 + eye * 0.14],
      [x * q, y * q],
      [x * 0.62, y * 0.62 + eye * 0.06],
      rand.chance(0.5) ? ['#1f6a3c', '#3f9a4c', '#c9b04e'] : ['#2a5a2a', '#7a9a3c', '#86b85a'],
      0.36,
    );
  }
  const ring = (w, h, dy, colours, threads) => {
    const r = Math.max(w, h);
    const fill = g.createRadialGradient(-w * 0.3, dy - h * 0.3, 0, 0, dy, r);
    colours.forEach((q, i) => fill.addColorStop(i / (colours.length - 1), q));
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(0, dy, w, h, 0, 0, TAU);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 130; i++) {
      const a = (i / 130) * TAU;
      g.globalAlpha = rand.range(0.08, 0.34);
      g.strokeStyle = i % 2 ? threads[0] : threads[1];
      g.lineWidth = 0.2;
      g.beginPath();
      g.moveTo(0, dy + h * 0.5);
      g.quadraticCurveTo(Math.sin(a) * w * 0.5, dy + h * 0.2 - Math.cos(a) * h * 0.5, Math.sin(a) * w * 1.05, dy - Math.cos(a) * h * 1.05);
      g.stroke();
    }
    g.restore();
  };
  ring(eye * 0.42, eye * 0.47, 0, ['#e7c566', '#b98432', '#6f4a1c'], ['#ffe9a8', '#4a2c0c']);
  ring(eye * 0.345, eye * 0.385, eye * 0.025, ['#c98a3c', '#a3602a', '#7c4420'], ['#f2c27c', '#3c1e0a']);
  ring(eye * 0.255, eye * 0.27, eye * 0.07, ['#7ff0dc', '#1fb3b8', '#0c6f96'], ['#c8fff0', '#045064']);
  // The dark heart, notched from below.
  const k = eye * 0.16;
  const y = eye * 0.1;
  const heart = g.createRadialGradient(-k * 0.4, y - k * 0.5, 0, 0, y, k * 1.5);
  heart.addColorStop(0, '#4a63d8');
  heart.addColorStop(0.5, '#1c2c94');
  heart.addColorStop(1, '#0b1250');
  g.fillStyle = heart;
  g.beginPath();
  g.moveTo(0, y + k * 0.45);
  g.bezierCurveTo(k * 0.25, y + k * 1.15, k * 1.15, y + k * 0.9, k * 1.05, y);
  g.bezierCurveTo(k, y - k * 0.9, k * 0.4, y - k * 1.15, 0, y - k * 1.15);
  g.bezierCurveTo(-k * 0.4, y - k * 1.15, -k, y - k * 0.9, -k * 1.05, y);
  g.bezierCurveTo(-k * 1.15, y + k * 0.9, -k * 0.25, y + k * 1.15, 0, y + k * 0.45);
  g.fill();
  const sheen = g.createLinearGradient(-eye * 0.4, -eye * 0.4, eye * 0.4, eye * 0.4);
  sheen.addColorStop(0, 'rgba(255,255,230,.34)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,10,40,.28)');
  g.fillStyle = sheen;
  g.beginPath();
  g.ellipse(0, 0, eye * 0.42, eye * 0.47, 0, 0, TAU);
  g.fill();
  return new Sprite(c, -pad, -(length + eye * 0.3), detail);
}

/** A kadamba blossom: a golden ball bristling with pale-tipped threads, centred on the origin. */
export function kadamba({ r = 13, seed = 1, core = '#d9660e', flesh = '#f7a11f', tip = '#fff6d8' } = {}) {
  const detail = 8;
  const size = r * 2.7;
  const c = makeCanvas(size * detail, size * detail);
  const g = c.getContext('2d');
  g.scale(detail, detail);
  g.translate(size / 2, size / 2);
  g.lineCap = 'round';
  const rand = rng(seed);
  const spin = rand() * 9;
  const n = 760;
  const dots = Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * (i + 0.5)) / n;
    const q = Math.sqrt(1 - z * z);
    const a = i * 2.39996 + spin;
    return [q * Math.cos(a), q * Math.sin(a), z];
  })
    .filter((p) => p[2] > -0.35)
    .sort((a, b) => a[2] - b[2]);
  const ground = g.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r * 0.95);
  ground.addColorStop(0, flesh);
  ground.addColorStop(1, darken(core, 0.45));
  g.fillStyle = ground;
  g.beginPath();
  g.arc(0, 0, r * 0.88, 0, TAU);
  g.fill();
  for (const [x, y, z] of dots) {
    const lit = clamp(0.5 - 0.42 * x - 0.5 * y + 0.3 * z);
    const from = r * 0.74;
    const to = r * rand.range(1.0, 1.12);
    const body = mix(darken(core, 0.5), flesh, lit);
    const bristle = g.createLinearGradient(x * from, y * from, x * to, y * to);
    bristle.addColorStop(0, body);
    bristle.addColorStop(1, mix(body, tip, 0.1 + 0.4 * lit));
    g.strokeStyle = bristle;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(x * from, y * from);
    g.lineTo(x * to, y * to);
    g.stroke();
    g.fillStyle = mix(mix(body, tip, 0.42), tip, lit * 0.8);
    g.beginPath();
    g.arc(x * to, y * to, r * 0.034, 0, TAU);
    g.fill();
  }
  return new Sprite(c, -size / 2, -size / 2, detail);
}

/** A bamboo flute lying from left to right, its middle on the origin: nodes, finger holes, gold bands and silk binding. */
export function flute({ length = 220, r = 5, bamboo = '#d8a457', band = gold.k22(), binding = '#a3122e' } = {}) {
  const cane = solid(bamboo, { shine: 0.34, gloss: 36, shade: '#6b3c14' });
  const dark = solid('#2a1206', { shine: 0 });
  const thread = solid(binding, { shine: 0.2, gloss: 18 });
  const nodes = [0.27, 0.63];
  const holes = [0.17, 0.44, 0.5, 0.56, 0.68, 0.74, 0.8];
  const bands = [0.012, 0.085, 0.33, 0.915, 0.988];
  const near = (list, v, w) => list.some((t) => Math.abs(v - t) < w);
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const swell = nodes.reduce((s, t) => s + 0.09 * Math.exp(-(((v - t) / 0.008) ** 2)), 0);
        const q = r * (1 + swell + (near(bands, v, 0.012) ? 0.13 : 0) - 0.05 * v);
        return [(v - 0.5) * length, q * Math.cos(a), q * Math.sin(a)];
      },
      {
        grid: [40, 420],
        material: cane,
        extra: [band, dark, thread],
        move: pose({ rx: 0.35 }),
        paint: (u, v, o) => {
          const across = (((u - 0.64 + 1.5) % 1) - 0.5) * TAU * r;
          const hole = holes.find((t) => Math.hypot((v - t) * length, across) < r * (t < 0.2 ? 0.44 : 0.34));
          o.tone = 0.16 * noise(v * 9, u * 60) + 0.05 * noise(v * 60, u * 9) + (near(nodes, v, 0.004) ? -0.5 : 0);
          if (near(bands, v, 0.012)) {
            o.material = 1;
            o.bump = 0.3 * Math.abs(Math.sin(v * length * 1.2));
          } else if ((v > 0.024 && v < 0.073) || (v > 0.927 && v < 0.976)) {
            o.material = 3;
            o.bump = 0.35 * Math.abs(Math.sin(v * length * 2));
          } else if (hole !== undefined) {
            o.material = 2;
            o.tone = -0.3;
          }
        },
      },
    )
    .render({ reach: r, ss: 3 });
}

/** The two towers a temple() is built from. */
export const templeTowers = () => ({
  main: shikhara({ h: 78, r: 17, bands: 15, crown: gold.k22({ lift: 0.1 }) }),
  side: shikhara({ h: 70, r: 15, bands: 12, turn: 0.75 }),
});
/** A whole temple standing on (x, y): a hall with lit doorways, small towers climbing to the great one. towers comes from templeTowers(). */
export function temple(ctx, towers, x, y, h, { dusk = '#6a62b8', depth = 0.6, warmth = 0.5, flag = '#d8402a' } = {}) {
  const g = sheet();
  const k = h / 100;
  const put = (kind, dx, scale, lift = 0) => towers[kind].draw(g, x + dx * k, y - (20 + lift) * k, { scale: k * scale });
  put('side', -33, 0.5);
  put('side', 33, 0.5);
  put('side', -21, 0.72);
  put('side', 21, 0.72);
  put('main', 0, 1);
  put('side', -9, 0.56);
  put('side', 10, 0.56);
  put('side', 0, 0.4);
  const hall = relief({ x: x - 50 * k, y: y - 24 * k, w: 100 * k, h: 25 * k, ss: 3 })
    .raise(rectPath(x - 46 * k, y - 20 * k, 92 * k, 21 * k), { height: 1.4, bevel: 0.6 })
    .raise(rectPath(x - 48 * k, y - 23 * k, 96 * k, 3.4 * k), { height: 2, bevel: 1 })
    .raise(rectPath(x - 48 * k, y - 4 * k, 96 * k, 5 * k), { height: 1.6, bevel: 0.8 });
  hall.render(sandstone('#d9a878')).draw(g);
  for (let i = -4; i <= 4; i++) {
    const w = 5.4 * k;
    const px = x + i * 10 * k;
    const lit = g.createLinearGradient(0, y - 18 * k, 0, y - 4 * k);
    lit.addColorStop(0, '#c65a12');
    lit.addColorStop(1, '#ffe7a6');
    g.fillStyle = lit;
    g.beginPath();
    g.moveTo(px - w / 2, y - 4 * k);
    g.lineTo(px - w / 2, y - 12 * k);
    g.quadraticCurveTo(px - w / 2, y - 16 * k, px, y - 18 * k);
    g.quadraticCurveTo(px + w / 2, y - 16 * k, px + w / 2, y - 12 * k);
    g.lineTo(px + w / 2, y - 4 * k);
    g.fill();
  }
  nightfall(g, {
    color: dusk,
    alpha: depth,
    lamps: [{ x, y: y - 10 * k, r: 105 * k, color: '#ffcf94', power: 1 }],
  });
  uplight(g, { y, h: 84 * k, color: '#ff9a3e', alpha: warmth });
  // A small red flag flies from the great tower.
  const mast = y - 126 * k;
  g.fillStyle = '#e8c27a';
  g.fillRect(x - 0.35, mast, 0.7, 14 * k);
  g.fillStyle = flag;
  g.beginPath();
  g.moveTo(x + 0.3, mast);
  g.quadraticCurveTo(x + 9 * k, mast - 1.5 * k, x + 17 * k, mast + 5 * k);
  g.quadraticCurveTo(x + 8 * k, mast + 5 * k, x + 0.3, mast + 8 * k);
  g.fill();
  paste(ctx, g);
}

/** A banana leaf on its stalk. It leaves the origin at the angle from (radians, 0 is up, right is positive) and bends by bend until its tip. */
export function bananaLeaf({
  length = 190,
  width = 48,
  from = -0.4,
  bend = -1.3,
  stalk = 0.12,
  tears = 9,
  color = '#5f9f3a',
  twist = 0.5,
  seed = 1,
} = {}) {
  const n = 80;
  const spine = [[0, 0, from]];
  for (let i = 0; i < n; i++) {
    const a = from + bend * ((i + 0.5) / n) ** 1.3;
    const [x, y] = spine[i];
    spine.push([x + (Math.sin(a) * length) / n, y - (Math.cos(a) * length) / n, a]);
  }
  const rand = rng(seed);
  const slits = Array.from({ length: tears }, () => [rand.range(0.2, 0.93), rand.chance(0.5) ? 1 : -1, rand.range(0.25, 0.75)]);
  const skin = leafSkin(color, { shine: 0.2, gloss: 22, wrap: 0.55 });
  const rib = solid('#d8e08a', { shine: 0.2 });
  return model()
    .add(
      (u, v) => {
        const [x, y, a] = spine[Math.round(v * n)];
        const s = (u - 0.5) * 2;
        const t = clamp((v - stalk) / (1 - stalk));
        const half = v < stalk ? 1.4 : Math.max(1.4, (width / 2) * Math.min(1, t * 7) ** 0.6 * (1 - t ** 5) ** 0.7 * (0.9 + 0.1 * Math.sin(t * 3)));
        const droop = Math.abs(s) * half;
        const roll = twist * Math.sin(v * 2.6 + seed);
        const across = s * half * Math.cos(0.5 + roll * s * 0.4);
        return [
          x + Math.cos(a) * across,
          y + Math.sin(a) * across + droop * 0.16,
          -droop * 0.45 + roll * s * half * 0.5 + 0.9 * Math.sin(v * 50 + s * 2 + seed) * Math.abs(s),
        ];
      },
      {
        grid: [26, 240],
        material: skin,
        extra: [rib],
        paint: (u, v, o) => {
          const s = (u - 0.5) * 2;
          const e = Math.abs(s);
          if (v < stalk || e < 0.07) {
            o.material = 1;
            o.bump = 0.4 * (1 - e / 0.07);
            return;
          }
          const line = Math.abs(((((v * 46 - e * 2.4) % 1) + 1) % 1) - 0.5) * 2;
          o.bump = 0.16 * line;
          o.tone = 0.1 * line + 0.1 * noise(v * 20, s * 2, seed) + (e > 0.94 ? 0.12 : 0) + 0.14 * (1 - v);
          o.hole = slits.some(
            ([at, side, depth]) => s * side > 1 - depth && Math.abs(v - at - (e - 1) * 0.05) < 0.0052 * (1 + 2.4 * (e - 1 + depth)),
          );
        },
      },
    )
    .render({ reach: 8, ss: 2 });
}

/** The pale layered stem of a banana plant, its foot on the origin. */
export function bananaStem({ h = 260, r = 13, seed = 1 } = {}) {
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const q = r * (1.12 - 0.3 * v) * (1 - 0.72 * smooth(0.86, 1, v)) * (1 + 0.05 * Math.max(0, Math.sin(a * 2 + v * 9)));
        return [q * Math.cos(a) + 3 * Math.sin(v * 2.2 + seed), -v * h, q * Math.sin(a)];
      },
      {
        grid: [60, 160],
        material: solid('#a9bf62', { shade: '#4c6a2c', light: '#eef0b8', shine: 0.16, gloss: 22 }),
        extra: [solid('#b98a5a', { shade: '#5a3420', light: '#ecd0a0', shine: 0.06 })],
        paint: (u, v, o) => {
          const sheath = (((u * 2 + v * 2.9) % 1) + 1) % 1;
          o.bump = 0.9 * smooth(0, 0.05, sheath) * smooth(1, 0.8, sheath);
          o.tone = -0.5 * smooth(0.07, 0, sheath) + 0.14 * noise(u * 26, v * 5, seed) + 0.06 * noise(u * 70, v * 12, seed);
          if (noise(u * 9, v * 7, seed + 3) > 0.44) o.material = 1;
        },
      },
    )
    .render({ reach: 8 });
}

/** Red hibiscus: five ruffled petals and a long column tipped with gold dust. */
export function hibiscus({ size = 30, base = '#9a0714', tip = '#f23a2c', tilt = 0.4, turn = 0, roll = 0, seed = 1 } = {}) {
  const k = size / 30;
  const rand = rng(seed);
  const pollen = solid('#f6c33a', { shine: 0.3 });
  return blossom(
    [
      {
        count: 5,
        length: 29 * k,
        width: 31 * k,
        open: 72,
        curl: 26,
        cup: 0.35,
        ruffle: 2.1 * k,
        waves: 3.2,
        notch: 0.06,
        twist: 3 * k,
        shape: widePetal,
        loose: 0.07,
      },
    ],
    {
      material: petalSkin(base, tip, { wrap: 0.6, shine: 0.07 }),
      rand,
      tilt,
      turn,
      roll,
      grid: [30, 26],
      paint: (u, v, o) => {
        const vein = Math.abs(Math.sin((u - 0.5) * 13 * (1.2 - v * 0.5) * Math.PI));
        o.tone = -0.62 * (1 - v) ** 2.2 + 0.07 * (vein - 0.5) * v + 0.16 * smooth(0.7, 1, v);
        o.bump = 0.14 * k * vein * v;
      },
      extra: (m, whole) => {
        const column = (t) => [5 * k * t * t, 7 * k * t * t, 25 * k * t];
        m.add(
          (u, v) => {
            const [x, y, z] = column(v);
            const q = k * (1.25 - 0.5 * v);
            return [x + q * Math.cos(u * TAU), y + q * Math.sin(u * TAU), z];
          },
          { grid: [12, 24], material: petalSkin('#b3121c', '#ff8a70'), move: whole },
        );
        for (let i = 0; i < 38; i++) {
          const t = rand.range(0.45, 1);
          const [x, y, z] = column(t);
          const a = rand() * TAU;
          const q = k * rand.range(1.6, 2.9);
          m.add(ball(0.72 * k), {
            grid: [8, 6],
            material: pollen,
            move: (p) => whole([p[0] + x + q * Math.cos(a), p[1] + y + q * Math.sin(a), p[2] + z]),
          });
        }
      },
    },
  ).render({ reach: size * 0.28 });
}

/** A steamed modak: a pleated drop on the origin. */
export function modak({ size = 20 } = {}) {
  const k = size / 20;
  return model()
    .add(
      lathe(
        [
          [0, 0],
          [7.4, 0],
          [9.6, -3],
          [9.3, -7],
          [6.2, -11.6],
          [2.9, -15.2],
          [1.2, -18.4],
          [0, -20.5],
        ].map(([a, b]) => [a * k, b * k]),
        { wave: (a, v) => 0.75 * k * Math.abs(Math.sin(a * 7 + v * 1.2)) * smooth(0.22, 0.5, v) * smooth(1, 0.86, v) },
      ),
      {
        grid: [130, 70],
        material: solid('#f7e6c4', { shade: '#b88a58', light: '#fffaf0', wrap: 0.6, shine: 0.2, gloss: 26 }),
        move: pose({ rx: -0.25 }),
      },
    )
    .render({ reach: 5 * k });
}

/** A sheaf of durva grass tied with red thread, its cut ends at the origin. */
export function durva(ctx, { x = 0, y = 0, h = 60, count = 21, rot = 0, spread = 0.9, seed = 1, scale = 1 } = {}) {
  const rand = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const blade = (points, width, color) => {
    const g = ctx.createLinearGradient(-2, 0, 4, -h);
    g.addColorStop(0, darken(color, 0.45));
    g.addColorStop(0.5, color);
    g.addColorStop(1, lighten(color, 0.45));
    ctx.fillStyle = g;
    ribbon(ctx, curve(points, 24), (t) => width * Math.sin(Math.PI * (0.12 + 0.88 * (1 - t) * 0.6)));
  };
  for (let i = 0; i < count; i++) {
    const a = ((i + rand()) / count - 0.5) * spread;
    const l = h * rand.range(0.7, 1.05);
    const tip = [Math.sin(a * 1.5) * l, -Math.cos(a) * l];
    const mid = [Math.sin(a * 0.7) * l * 0.5, -l * 0.52];
    const color = rand.pick(['#4f9a3a', '#6fb04a', '#3c8440', '#87bd55']);
    blade([[rand.range(-1.6, 1.6), 0], mid, tip], 2.1, color);
    for (const s of [-1, 1]) {
      const q = l * rand.range(0.2, 0.3);
      blade(
        [
          mid,
          [mid[0] + Math.sin(a + s * 0.5) * q * 0.6, mid[1] - q * 0.7],
          [mid[0] + Math.sin(a + s * 0.75) * q * 1.3, mid[1] - Math.cos(a + s * 0.6) * q * 1.3],
        ],
        1.5,
        color,
      );
    }
  }
  ctx.restore();
}

/** A full pot for a blessing: polished brass, mango leaves, a husked coconut, red thread. Its foot is on the origin. Returns a Sprite-like { draw }. */
export function kalash({ h = 110, metal = brass() } = {}) {
  const k = h / 110;
  const at = (rows) => rows.map(([a, b]) => [a * k, -b * k]);
  const red = solid('#c41f1a', { shine: 0.2 });
  const pot = model()
    .add(
      lathe(
        at([
          [0, 0],
          [17, 0],
          [18, 2],
          [13, 5],
          [12, 8],
          [21, 13],
          [31, 24],
          [34, 35],
          [31, 46],
          [22, 54],
          [15.5, 57],
          [14.5, 61],
          [20, 66],
          [21.5, 68],
          [20, 69.5],
          [14, 67],
        ]),
        {
          wave: (a, v, y) => petalRing(a, y, { y0: -12 * k, y1: -25 * k, count: 18, depth: 1.5 * k }),
        },
      ),
      {
        grid: [170, 220],
        material: metal,
        extra: [red],
        move: pose({ rx: -0.14 }),
        paint: (u, v, o) => {
          const beads = (u * 54) % 1;
          if (v > 0.585 && v < 0.6) o.bump = 1.1 * k;
          if (v > 0.43 && v < 0.447) o.bump = 1.1 * k;
          if (v > 0.5 && v < 0.535) o.bump = 1.4 * k * Math.max(0, Math.sin(beads * Math.PI));
          if (v > 0.765 && v < 0.81) {
            o.material = 1;
            o.bump = 0.8 * k * Math.abs(Math.sin(v * 420));
          }
        },
      },
    )
    .render({ reach: 9 * k, ss: 3 });
  const husk = solid('#a2673a', { shade: '#4b2612', light: '#e0b27c', shine: 0.05, occlude: 0.7 });
  const nut = model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const b = v * Math.PI;
        const q = 15.5 * k * Math.sin(b) ** 0.92 * (1 + 0.05 * Math.cos(a * 3)) * (1 - 0.34 * smooth(0.45, 0, v));
        return [q * Math.cos(a), -Math.cos(b) * 21 * k, q * Math.sin(a)];
      },
      {
        grid: [90, 70],
        material: husk,
        paint: (u, v, o) => {
          const fibre = noise(u * 80, v * 5, 3) + 0.6 * noise(u * 150, v * 9, 4);
          o.bump = 0.55 * k * fibre;
          o.tone = 0.3 * fibre;
        },
      },
    )
    .render({ reach: 5 * k, ss: 3 });
  const leaves = variants(5, (i) =>
    leaf({
      size: 58 * k,
      kind: 'mango',
      color: ['#3f8a34', '#4f9a3a', '#2f7434'][i % 3],
      seed: i,
      bend: 0.12 * (i - 2),
      turn: 0.24 * (i - 2),
      fold: 0.45,
    }),
  );
  const soft = { dx: 1.5, dy: 2.4, blur: 2, alpha: 0.42, color: '#5a1c08' };
  return {
    draw(ctx, x, y, { shadow } = {}) {
      const g = sheet();
      const mouth = y - 67 * k;
      for (const [i, a] of [
        [2, -0.42],
        [3, 0.42],
        [1, -0.8],
        [4, 0.8],
        [0, -1.2],
        [2, 1.2],
      ])
        leaves[i].draw(g, x + Math.sin(a) * 9 * k, mouth + 3 * k, { rot: a, scale: 1.02, shadow: soft });
      nut.draw(g, x, mouth - 17 * k, { shadow: soft });
      for (const [i, a] of [
        [3, -1.02],
        [1, 1.02],
        [4, -0.5],
        [0, 0.5],
      ])
        leaves[i].draw(g, x + Math.sin(a) * 15 * k, mouth + 3 * k, { rot: a * 1.2, scale: 0.6, shadow: soft });
      pot.draw(g, x, y);
      if (shadow) paste(ctx, tintOf(g, shadow.color), { alpha: shadow.alpha, blur: shadow.blur, x: shadow.dx, y: shadow.dy });
      paste(ctx, g);
    },
  };
}
const tintOf = (source, color) => {
  const g = sheet();
  paste(g, source);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, W, 560);
  return g;
};

/**
 * A stone lamp tower standing on the origin: a tapering drum with a ledge, a belt of petals and a ring of bracket lamps on every tier.
 * Returns { sprite, wicks: [[x, y, size], ...] }, the far lamps first.
 */
export function lampTower({ h = 500, r = 36, tiers = 10, arms = 10, material = sandstone('#b98c6c'), bowl = brass(), first = 0.17 } = {}) {
  const radius = (t) => r * (1 - 0.6 * t) + r * 0.1 * (1 - t) ** 6;
  const tilt = 0.1;
  const m = model();
  const move = pose({ rx: -tilt });
  const levels = Array.from({ length: tiers }, (_, i) => first + (0.955 - first) * (i / (tiers - 1)) ** 0.94);
  const profile = [
    [0, 0],
    [radius(0) * 1.36, 0],
    [radius(0) * 1.36, -h * 0.022],
    [radius(0) * 1.2, -h * 0.03],
    [radius(0) * 1.26, -h * 0.055],
    [radius(0) * 1.08, -h * 0.065],
  ];
  for (const t of levels) {
    const q = radius(t);
    const y = -t * h;
    const e = q * 0.1 + 0.9;
    profile.push(
      [q + 0.6, y + e * 3.4],
      [q + e * 0.7, y + e * 2.6],
      [q + e * 0.7, y + e * 1.9],
      [q + e * 1.9, y + e * 0.9],
      [q + e * 2.1, y],
      [q + e * 2, y - e * 0.6],
      [q * 0.97, y - e * 1.1],
    );
  }
  profile.push([radius(1), -h], [0, -h]);
  m.add(
    lathe(profile, {
      smoothed: false,
      from: 0,
      wave: (a, v, y) => {
        const t = -y / h;
        const i = levels.findIndex((l) => l > t);
        if (i < 1) return 0;
        const base = levels[i - 1];
        const gap = levels[i] - base;
        const up = (t - base) / gap;
        return (
          petalRing(a, t, { y0: base + gap * 0.16, y1: base + gap * 0.42, count: 16, depth: radius(t) * 0.07 }) +
          (up > 0.46 && up < 0.8 ? -radius(t) * 0.035 * Math.abs(Math.cos(a * 8)) ** 0.6 : 0)
        );
      },
    }),
    {
      grid: [160, 900],
      material,
      move,
      paint: (u, v, o) => {
        o.tone = 0.1 * noise(u * 22, v * 70, 4);
      },
    },
  );
  const wicks = [];
  levels.forEach((t, i) => {
    const q = radius(t);
    const s = lerp(1, 0.56, t);
    for (let j = 0; j < arms; j++) {
      const a = ((j + (i % 2) * 0.5) / arms) * TAU + 0.12;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const reach = q + 13 * s;
      const y = -t * h;
      const on = (k, lift, z = 0) => [c * k - d * z, lift, d * k + c * z];
      m.add(
        (u, v) => {
          const k = lerp(q, reach, v);
          const w = u * TAU;
          const thick = s * (2.6 - 0.9 * v);
          return on(k, y - s * 5 * v ** 2 + s * 3 * Math.sin(v * Math.PI) + Math.sin(w) * thick, Math.cos(w) * thick);
        },
        { grid: [12, 10], material, move },
      );
      const cup = lathe([
        [0, s * 1.2],
        [s * 2.2, s * 1],
        [s * 5, -s * 2.4],
        [s * 5.6, -s * 4.4],
        [s * 4.9, -s * 4.2],
        [s * 3, -s * 2.4],
        [0, -s * 2],
      ]);
      const seat = on(reach, y - s * 5);
      m.add(cup, { grid: [22, 14], material: bowl, move: (p) => move([p[0] + seat[0], p[1] + seat[1], p[2] + seat[2]]) });
      const [wx, wy] = move([seat[0], seat[1] - s * 3, seat[2]]);
      if (d > -0.42) wicks.push([wx, wy, s, d]);
    }
  });
  const sprite = m.render({ ss: 2, reach: 9 });
  return { sprite, wicks: wicks.sort((a, b) => a[3] - b[3]).map((p) => p.slice(0, 3)) };
}

/** An eight-petal rosette as a flat shape for carving: petals, a groove between them, a round heart. */
export function rosette(g, x, y, r) {
  g.save();
  g.translate(x, y);
  for (let i = 0; i < 8; i++) {
    g.rotate(TAU / 8);
    g.beginPath();
    g.moveTo(r * 0.24, 0);
    g.bezierCurveTo(r * 0.45, -r * 0.37, r * 0.86, -r * 0.4, r, 0);
    g.bezierCurveTo(r * 0.86, r * 0.4, r * 0.45, r * 0.37, r * 0.24, 0);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, r * 0.2, 0, TAU);
  g.fill();
  g.restore();
}
