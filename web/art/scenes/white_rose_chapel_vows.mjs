// A white vaulted chapel in morning sun: tall windows, white roses along the aisle, candles on gilded stands.

import {
  H,
  SCALE,
  W,
  bouquet,
  clamp,
  contactShadow,
  fbm,
  flame,
  glow,
  gold,
  haze,
  jasmine,
  lathe,
  leaf,
  lerp,
  makeCanvas,
  material,
  model,
  noise,
  paste,
  peony,
  rng,
  rose,
  silk,
  smooth,
  spray,
  variants,
} from '../kit/index.js';

export const look = { names: ['Ananya', '&', 'Rohan'], font: 'pinyon', ink: '#434a58', nameBox: { x: 50, y: 45, w: 42 } };

// ---- the building ----
// Worked out in three dimensions: every pixel follows a ray to the plaster, then light is added from the windows.
// Metres: x right, y up from the floor, z away from the viewer. Only distances near the eye are needed, so the shapes are plain formulas.


const EYE = { y: 1.5, f: 385, horizon: 337 };
const HALF = 2.8;
const SPRING = 6;
const END = 12;
const BAY = 2.2;
const NAVE_R = 3.59;
const CROSS_R = 5.2;
const WINDOW = { half: 0.7, sill: 1.6, spring: 4.75, r: 1.5, glass: 0.17 };
const ROSE = { y: 7.72, r: 0.86 };
const PEW = { inner: 0.95, outer: 2.55, step: 1.02, first: 4.6, count: 5 };
// From any lit point towards the sun: through the left windows, from a little beyond.
const SUN = (() => {
  const v = [-0.86, 0.36, 0.26];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();

/** Where a point of the chapel lands on the page: [x, y, units per metre]. */
const onPage = (x, y, z) => {
  const k = EYE.f / z;
  return [W / 2 + x * k, EYE.horizon - (y - EYE.y) * k, k];
};

/** Room left inside a pointed arch of half width a, measured across: u sideways, v up. */
const pointed = (u, v, a, spring, r) => (v < spring ? a - Math.abs(u) : r - Math.hypot(Math.abs(u) + r - a, v - spring));
const bayOffset = (z) => z - END - Math.round((z - END) / BAY) * BAY;
const bayCentre = (z) => z - END - (Math.floor((z - END) / BAY) + 0.5) * BAY;
const lancet = (c, y) => Math.min(pointed(c, y, WINDOW.half, WINDOW.spring, WINDOW.r), y - WINDOW.sill);

function roseTracery(px, py) {
  const [x, y] = [px / ROSE.r, py / ROSE.r];
  const r = Math.hypot(x, y);
  const q = Math.PI / 4;
  const a = Math.atan2(y, x);
  const b = a - Math.round(a / q) * q;
  const lobe = Math.abs(Math.hypot(r * Math.cos(b) - 0.68, r * Math.sin(b)) - 0.25);
  const half = Math.abs(Math.hypot(r * Math.cos(b) - 0.21, r * Math.sin(b)) - 0.085);
  return Math.min(Math.abs(r - 0.34), lobe, half) * ROSE.r;
}

/** Distance from a point to the nearest plaster, stone or wood. */
function room(x, y, z) {
  const side = Math.abs(x);
  const nave = pointed(x, y, HALF, SPRING, NAVE_R);
  const c = bayCentre(z);
  const vault = pointed(c, y, BAY / 2, SPRING, CROSS_R);
  const cross = Math.min(vault, HALF - side);
  const depth = side - HALF;
  const light = lancet(c, y);
  const opening = Math.min(light - Math.max(0, depth) * 0.32, WINDOW.glass - depth);
  const inside = Math.max(nave, cross, z < END ? opening : -1);
  const hole = Math.hypot(x, y - ROSE.y);
  let d = Math.min(inside, y, Math.max(END - z, Math.min(ROSE.r - hole - Math.max(0, z - END) * 0.3, END + 0.3 - z)));

  // Shafts run up the walls and on as ribs; thinner ribs follow the crossing of the vaults.
  const b = bayOffset(z);
  const capital = 0.06 * smooth(0.16, 0.02, Math.abs(y - SPRING)) + 0.05 * smooth(0.5, 0.2, y);
  d = Math.min(d, Math.hypot(nave, b) - 0.12 - capital, Math.hypot(nave - 0.03, Math.abs(b) - 0.15) - 0.045);
  if (y > SPRING - 0.3) d = Math.min(d, Math.hypot(Math.max(nave, 0), Math.max(vault, 0)) - 0.055, Math.hypot(x, nave) - 0.07);
  d = Math.min(d, Math.hypot(nave, END - z) - 0.15, Math.hypot(nave - 0.28, END - z) - 0.06);
  if (z < END) {
    d = Math.min(d, Math.hypot(light, depth) - 0.055, Math.hypot(depth, y - WINDOW.sill + 0.16) - 0.05);
    d = Math.min(d, Math.max(Math.hypot(c, depth - 0.24) - 0.035, WINDOW.sill - y));
  }
  d = Math.min(d, Math.hypot(hole - ROSE.r - 0.05, END - z) - 0.07, Math.hypot(hole - ROSE.r - 0.22, END - z) - 0.035);
  if (hole < ROSE.r + 0.2) d = Math.min(d, Math.max(roseTracery(x, y - ROSE.y) - 0.034, Math.abs(z - END - 0.14) - 0.04));

  // Pews: a back, a seat and a shaped end towards the aisle.
  const row = Math.round(clamp((z - PEW.first + 0.17) / PEW.step, 0, PEW.count - 1));
  const p = z - PEW.first - row * PEW.step;
  const s = side - (PEW.inner + PEW.outer) / 2;
  const long = Math.abs(s) - (PEW.outer - PEW.inner) / 2;
  const box = (a, e, g) => Math.hypot(Math.max(a, 0), Math.max(e, 0), Math.max(g, 0)) + Math.min(0, Math.max(a, e, g));
  const back = box(long, Math.abs(y - 0.62) - 0.24, Math.abs(p + 0.02) - 0.02);
  const seat = box(long, Math.abs(y - 0.42) - 0.022, Math.abs(p + 0.2) - 0.18);
  const end = box(Math.abs(side - PEW.inner) - 0.028, Math.abs(y - 0.46) - 0.46 + 0.12 * smooth(-0.1, -0.4, p), Math.abs(p + 0.17) - 0.2) - 0.012;
  return Math.min(d, back, seat, end);
}

/** How much sun reaches a point, 0..1, with edges that soften away from the window. */
function sunAt(x, y, z) {
  const t = (-HALF - 0.1 - x) / SUN[0];
  if (t < 0) return 0;
  const yy = y + SUN[1] * t;
  const zz = z + SUN[2] * t;
  if (zz > END - 0.3) return 0;
  const c = bayCentre(zz);
  const soft = 0.05 + t * 0.02;
  return smooth(-soft, soft, lancet(c, yy) - 0.05) * smooth(0.02, 0.02 + soft, Math.abs(c));
}

function march(ox, oy, oz, dx, dy, dz, from) {
  let t = from;
  for (let i = 0; i < 110; i++) {
    const d = room(ox + dx * t, oy + dy * t, oz + dz * t);
    if (d < 0.0012 * t) break;
    t += d * 0.94;
    if (t > 16) break;
  }
  return t;
}

const GLASS = [255, 252, 244];
/** The light a surface point sends back, as [r, g, b] where 1 is paper white. */
function surface(x, y, z, far) {
  const side = Math.abs(x);
  if ((side > HALF + WINDOW.glass - 0.02 && z < END) || z > END + 0.28) {
    // Old clear glass in lead: diamonds, each pane a breath lighter or darker.
    const [u, v] = z > END ? [x, y] : [z, y];
    const p = (u + v * 0.6) * 5;
    const q = (u - v * 0.6) * 5;
    const edge = Math.min(Math.abs(p - Math.round(p)), Math.abs(q - Math.round(q)));
    const pane = noise(Math.floor(p + 0.5) * 3.1, Math.floor(q + 0.5) * 2.7, 4) * 0.05;
    const lead = z > END ? 1 : lerp(0.84, 1, smooth(0.02, 0.07, edge));
    const k = (x < 0 || z > END ? 1.24 : 1.08) * (lead + pane);
    // Trees stand pale and out of focus behind the lower panes.
    const trees = z > END ? 0 : 0.5 * smooth(4.4, 2, y + 1.1 * fbm(z * 0.9, y * 0.7, { seed: 8 }));
    return GLASS.map((c, i) => lerp((c / 255) * k, [0.56, 0.62, 0.5][i] * k, trees));
  }
  const e = 0.004 * far * 0.4 + 0.002;
  const d0 = room(x, y, z);
  let nx = room(x + e, y, z) - d0;
  let ny = room(x, y + e, z) - d0;
  let nz = room(x, y, z + e) - d0;
  const n = Math.hypot(nx, ny, nz) || 1;
  nx /= n;
  ny /= n;
  nz /= n;
  let open = 0;
  let weight = 0;
  for (const h of [0.05, 0.14, 0.34, 0.75]) {
    const w = 1 / (1 + h * 1.6);
    open += w * clamp(room(x + nx * h, y + ny * h, z + nz * h) / h);
    weight += w;
  }
  open = lerp(0.3, 1, (open / weight) ** 1.15);
  const sun = sunAt(x, y, z) * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
  // The left windows are the bright side; the floor and the lit right wall send warm light back up.
  const sky = 0.36 - 0.21 * nx + 0.08 * ny - 0.06 * nz;
  const bounce = 0.1 * Math.max(0, -ny) + 0.09 * Math.max(0, -nx) + 0.05;
  const deep = smooth(3, END, z) * 0.1;
  const floor = y < 0.02;
  const wood = y < 0.97 && side > PEW.inner - 0.06 && side < PEW.outer + 0.03 && z < PEW.first + PEW.step * PEW.count && !floor;
  let tint = [1, 0.985, 0.955];
  if (wood) tint = [0.93, 0.86, 0.77].map((c) => c * (1 + 0.05 * noise(z * 9 + y * 30, x * 2, 3)));
  else if (floor) {
    const slab = Math.min(Math.abs(x * 1.6 - Math.round(x * 1.6)), Math.abs(z * 1.6 - Math.round(z * 1.6)));
    const runner = smooth(0.74, 0.72, side);
    const stone = 0.8 + 0.05 * noise(Math.round(x * 1.6) * 3.3, Math.round(z * 1.6) * 2.1, 6) - 0.1 * smooth(0.02, 0.005, slab);
    tint = [1, 0.97, 0.92].map((c) => lerp(c * stone, c * (1.02 + 0.03 * Math.sin(z * 90)), runner));
  } else {
    const wash = 1 + 0.025 * fbm(x * 1.3 + z, y * 1.3, { seed: 7 });
    tint = tint.map((c) => c * wash);
  }
  const shade = [0.955, 0.965, 1.0];
  const warm = [1.12, 1.0, 0.82];
  return tint.map((c, i) => c * ((sky + deep) * 1.24 * open * shade[i] + bounce * 1.5 * (0.35 + 0.65 * open) * warm[i] + sun * 1.25 * warm[i]));
}

const curveUp = (v) => 255 * (1 - Math.exp(-v * 2.1)) * 1.055;

/** What the eye sees at one place on the page, as [r, g, b] in 0..255. */
function seenAt(px, py) {
  let dx = (px - W / 2) / EYE.f;
  let dy = (EYE.horizon - py) / EYE.f;
  const l = Math.hypot(dx, dy, 1);
  dx /= l;
  dy /= l;
  const dz = 1 / l;
  const t = march(0, EYE.y, 0, dx, dy, dz, 2.2);
  const p = [dx * t, EYE.y + dy * t, dz * t];
  let c = surface(...p, t);
  if (p[1] < 0.02) {
    // Polished stone: what stands on it shows faintly upside down.
    const off = noise(p[0] * 5, p[2] * 2.2, 3) * 0.012;
    const s = march(p[0], 0.03, p[2], dx + off, -dy, dz, 0.02);
    const seen = surface(p[0] + (dx + off) * s, 0.03 - dy * s, p[2] + dz * s, t + s);
    const mirror = (0.1 + 0.5 * (1 + dy) ** 9) * (Math.abs(p[0]) < 0.74 ? 0.25 : 1);
    c = c.map((v, q) => lerp(v, seen[q], mirror));
  }
  return c.map(curveUp);
}

/** The empty chapel as a canvas the size of the page. */
function chapel() {
  const w = W * SCALE;
  const h = H * SCALE;
  const seen = new Float32Array(w * h * 3);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 3) seen.set(seenAt((i + 0.5) / SCALE, (j + 0.5) / SCALE), k);
  const canvas = makeCanvas(w, h);
  const g = canvas.getContext('2d');
  const image = g.createImageData(w, h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      const c = [0, 1, 2].map((q) => seen[k * 3 + q]);
      // Edges get three more looks, so that they come out smooth.
      const step = (o) => Math.abs((seen[o * 3 + 1] ?? c[1]) - c[1]);
      if (Math.max(step(k - 1), step(k + 1), step(k - w), step(k + w)) > 9) {
        for (const [a, b] of [
          [0.2, 0.3],
          [0.75, 0.15],
          [0.6, 0.85],
        ])
          seenAt((i + a) / SCALE, (j + b) / SCALE).forEach((v, q) => (c[q] += v));
        c.forEach((v, q) => (c[q] = v / 4));
      }
      image.data.set([...c.map((v) => v + ((i * 73 + j * 151) % 17) / 17 - 0.5), 255], k * 4);
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

/** Sunbeams hanging in the air, as a soft canvas to paste with blend 'screen'. */
function sunbeams({ strength = 1.5, color = [255, 238, 206] } = {}) {
  const k = 3;
  const canvas = makeCanvas(W / k, H / k);
  const g = canvas.getContext('2d');
  const image = g.createImageData(canvas.width, canvas.height);
  const rand = rng(3);
  for (let j = 0, q = 0; j < canvas.height; j++)
    for (let i = 0; i < canvas.width; i++, q += 4) {
      const dx = ((i + 0.5) * k - W / 2) / EYE.f;
      const dy = (EYE.horizon - (j + 0.5) * k) / EYE.f;
      let lit = 0;
      const steps = 46;
      const end = Math.min(END, HALF / Math.max(0.001, Math.abs(dx)), dy < 0 ? -EYE.y / dy : END);
      for (let s = 0; s < steps; s++) {
        const z = lerp(3, end, (s + rand()) / steps);
        if (z < end) lit += sunAt(dx * z, EYE.y + dy * z, z);
      }
      const v = strength * (lit / steps) * Math.max(0, end - 3) / 9;
      image.data.set([...color, 255 * clamp(v)], q);
    }
  g.putImageData(image, 0, 0);
  const soft = makeCanvas(W * SCALE, H * SCALE);
  const s = soft.getContext('2d');
  s.filter = 'blur(5px)';
  s.imageSmoothingQuality = 'high';
  s.drawImage(canvas, 0, 0, soft.width, soft.height);
  return soft;
}

// ---- what stands in it ----

const SOFT = { dx: 1.6, dy: 2.6, blur: 2.4, alpha: 0.3, color: '#4b4a4a' };
const PEWS = [0, 1, 2, 3, 4].map((i) => 4.43 + i * 1.02);

const roses = [
  ...variants(3, (i) => rose({ size: 30, base: '#dccfb2', tip: '#fffefa', seed: i + 3, roll: i * 0.7, tilt: 0.25 + 0.16 * i, turn: 0.34 * (i - 1) })),
  ...variants(2, (i) => peony({ size: 31, base: '#d8cbb0', tip: '#fffefa', seed: i + 6, tilt: 0.35, turn: i ? -0.35 : 0.3 })),
];
const small = variants(3, (i) => jasmine({ size: 12, seed: i, roll: i * 0.7, turn: 0.3 * (i - 1) }));
const green = variants(6, (i) => leaf({ size: 34, kind: 'rose', color: ['#62805c', '#76906c', '#4f6e50'][i % 3], seed: i, bend: 0.15 * (i - 2.5), turn: 0.28 * (i - 2.5) }));
const olive = variants(5, (i) => leaf({ size: 26, kind: 'olive', color: '#93a688', seed: i, bend: 0.2 * (i - 2), turn: 0.3 * (i - 2) }));

/** A posy of white roses about 60 units across, drawn smaller for the far ones. */
function posy(ctx, x, y, scale, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (let i = 0; i < 7; i++) spray(ctx, i % 2 ? olive : green, { rot: -2.4 + i * 0.85 + r.range(-0.2, 0.2), length: r.range(34, 52), pairs: 4, scale: 0.72, bend: r.range(-0.4, 0.4), rand: r, stem: '#7c8468', shadow: SOFT });
  bouquet(
    ctx,
    [
      { sprite: r.pick(small), x: -22, y: -16 },
      { sprite: r.pick(small), x: 24, y: 10 },
      { sprite: r.pick(roses), x: 14, y: -12, scale: 0.56 },
      { sprite: r.pick(roses), x: -14, y: 8, scale: 0.6 },
      { sprite: r.pick(roses), x: 8, y: 12, scale: 0.52 },
      { sprite: r.pick(roses), x: -5, y: -7, scale: 0.7 },
      { sprite: r.pick(small), x: 2, y: 24, scale: 0.8 },
    ],
    { shadow: SOFT },
  );
  ctx.restore();
}

/** A slim gilded stand, 1.25 m tall, with a wax candle; drawn at 100 units per metre, its foot at the origin. */
const stand = () => {
  const metal = gold.k14({ lift: -0.04 });
  const wax = material(['#a98f6c', '#dccdb0', '#f8efdc', '#fffaf0', '#ffffff'], { wrap: 0.8, occlude: 0.3, shine: 0.05 });
  const m = model();
  m.add(lathe([[0, -125], [9, -125], [10, -123], [3, -120], [1.6, -116], [1.6, -70], [3.2, -67], [1.6, -64], [1.6, -14], [3, -10], [12, -3], [13, 0]]), { grid: [40, 160], material: metal });
  m.add(lathe([[0, -152], [4.4, -152], [5, -150.5], [5, -125]]), { grid: [30, 30], material: wax, paint: (u, v, o) => { o.tone = 0.3 * (1 - v); } });
  return m.render({ reach: 6 });
};

function back({ ctx }) {
  paste(ctx, chapel());
  paste(ctx, sunbeams({ strength: 1.6 }), { blend: 'screen' });
  // A bank of roses along the far wall.
  const r = rng(4);
  for (let i = 0; i < 13; i++) {
    const t = i / 12 - 0.5;
    const [x, y, k] = onPage(t * 3.5, 0.34 + 0.34 * Math.abs(t * 2) ** 1.5 + r.range(-0.04, 0.04), 11.4);
    posy(ctx, x, y, k * 0.0108 * r.range(0.9, 1.1), i + 2);
  }
  haze(ctx, { y: 320, h: 80, color: '#fff3df', alpha: 0.3, peak: 0.5 });
}

function aisle({ ctx }) {
  const candle = stand();
  const ribbon = silk('#efe9dd');
  PEWS.slice(1).reverse().forEach((z, i) => {
    for (const side of [-1, 1]) {
      const [cx, cy, ck] = onPage(side * 0.94, 0, z - 0.52);
      contactShadow(ctx, cx, cy, ck * 0.3, ck * 0.07, { alpha: 0.3, color: '#4b4a4a' });
      candle.draw(ctx, cx, cy, { scale: ck / 100, shadow: SOFT });
      flame(ctx, cx, cy - ck * 1.53, ck * 0.13, { halo: 0.7 });
      const [x, y, k] = onPage(side * 0.9, 0.83, z - 0.12);
      posy(ctx, x, y, k * 0.0075, i * 2 + (side > 0 ? 31 : 40));
    }
  });
  glow(ctx, W / 2, 372, 120, '#ffe7bd', 0.18);
}

function front({ ctx }) {
  for (const [x, y, scale, seed] of [
    [14, 392, 1.5, 11],
    [66, 414, 1.15, 12],
    [378, 396, 1.5, 21],
    [326, 416, 1.1, 24],
  ])
    posy(ctx, x, y, scale, seed);
}

export const layers = [
  { name: 'back', draw: back },
  { name: 'aisle', draw: aisle, shadowOn: 'back', lightOn: 'back' },
  { name: 'front', draw: front, shadowOn: ['back', 'aisle'] },
];
