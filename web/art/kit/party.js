// Party things: balloons, bunting, confetti, streamers, stars, gift boxes, a mirror ball.

import { H, TAU, W, lerp, mix, rng } from './core.js';
import { gold, rubber, silver, solid } from './materials.js';
import { lathe, model, pose } from './mesh.js';
import { bow } from './drape.js';

/** A latex balloon; its knot is at the origin and the string hangs below. h is the height of the balloon. */
export function balloon({ h = 60, color = '#f0576a', material = rubber(color), roll = 0 } = {}) {
  const r = h * 0.42;
  const p = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = t * Math.PI;
    p.push([r * Math.sin(a) * (1 - 0.17 * t ** 2.4), -h + (h * (1 - Math.cos(a))) / 2]);
  }
  p[30] = [h * 0.02, -h * 0.015];
  return model()
    .add(lathe(p), { grid: [80, 90], material, move: pose({ rz: roll }) })
    .add(
      lathe([
        [h * 0.012, -h * 0.03],
        [h * 0.02, 0],
        [h * 0.05, h * 0.03],
        [0, h * 0.025],
      ]),
      { grid: [20, 10], material, move: pose({ rz: roll }) },
    )
    .render({ reach: h * 0.12 });
}
/** Balloons tied together. list: [{ sprite, x, y, scale }], positions of the knots around (x, y); strings run to the tie point. */
export function balloonBunch(
  ctx,
  list,
  { x = 0, y = 0, tie = [0, 120], string = 'rgba(120,90,90,.55)', shadow = { dx: 3, dy: 6, blur: 6, alpha: 0.22 } } = {},
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = string;
  for (const b of list) {
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.bezierCurveTo(b.x + 4, lerp(b.y, tie[1], 0.35), tie[0] + (b.x - tie[0]) * 0.2, lerp(b.y, tie[1], 0.7), ...tie);
    ctx.stroke();
  }
  for (const b of list) b.sprite.draw(ctx, b.x, b.y, { scale: b.scale ?? 1, shadow });
  ctx.restore();
}
/** Cloth or paper flags along points from catenary(). shape: 'triangle' | 'swallow' | 'scallop' */
export function bunting(
  ctx,
  points,
  { colors = ['#f6c453', '#ef6f6c', '#6fb7c9', '#fbf3e2'], w = 16, h = 20, shape = 'triangle', seed = 1, gap = 3 } = {},
) {
  const rand = rng(seed);
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const at = (d) => {
    let i = 1;
    while (i < along.length - 1 && along[i] < d) i++;
    const t = (d - along[i - 1]) / (along[i] - along[i - 1]);
    return [lerp(points[i - 1][0], points[i][0], t), lerp(points[i - 1][1], points[i][1], t)];
  };
  const total = along[along.length - 1];
  const n = Math.floor(total / (w + gap));
  const pad = (total - n * (w + gap)) / 2;
  for (let i = 0; i < n; i++) {
    const a = at(pad + i * (w + gap) + gap / 2);
    const b = at(pad + (i + 1) * (w + gap) - gap / 2);
    const color = colors[i % colors.length];
    const sway = rand.range(-1.6, 1.6);
    const width = (v) => (shape === 'triangle' ? 1 - v : 1);
    model()
      .add(
        (u, v) => {
          const c = (u - 0.5) * width(v) + 0.5;
          const bottom =
            shape === 'scallop'
              ? Math.sqrt(Math.max(0, 1 - ((u - 0.5) * 2) ** 2)) * 0.5 + 0.5
              : shape === 'swallow'
                ? 0.72 + 0.28 * Math.abs(u - 0.5) * 2
                : 1;
          return [lerp(a[0], b[0], c) + sway * v, lerp(a[1], b[1], c) + v * h * bottom, 1.8 * Math.sin(u * 4 + i * 1.7 + v * 2)];
        },
        {
          grid: [12, 12],
          material: solid(color, { wrap: 0.5, shine: 0.02 }),
          paint: (u, v, o) => {
            o.tone = v < 0.07 ? -0.25 : 0;
          },
        },
      )
      .render({ reach: 4, inPlace: true })
      .draw(ctx, 0, 0, { shadow: { dx: 1.5, dy: 3, blur: 2.5, alpha: 0.28 } });
  }
  ctx.save();
  ctx.strokeStyle = mix(colors[0], '#4a3326', 0.6);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.stroke();
  ctx.restore();
}
/** Falling paper confetti and curls, each piece turned in space. avoid = [x, y, rx, ry] keeps the names clear. */
export function confetti(
  ctx,
  {
    count = 90,
    box = [0, 0, W, H],
    colors = ['#f6c453', '#ef6f6c', '#6fb7c9', '#9d7bd8', '#fbf3e2'],
    size = [2.5, 5.5],
    seed = 6,
    avoid,
    curls = 0.15,
  } = {},
) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand.range(box[0], box[0] + box[2]);
    const y = rand.range(box[1], box[1] + box[3]);
    if (avoid && ((x - avoid[0]) / avoid[2]) ** 2 + ((y - avoid[1]) / avoid[3]) ** 2 < 1) continue;
    const s = rand.range(...size);
    const color = rand.pick(colors);
    const flip = Math.cos(rand() * TAU);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    const g = ctx.createLinearGradient(-s, 0, s, 0);
    g.addColorStop(0, mix(color, '#2a1020', 0.25));
    g.addColorStop(0.5, color);
    g.addColorStop(1, mix(color, '#ffffff', 0.45));
    ctx.fillStyle = ctx.strokeStyle = g;
    ctx.shadowColor = 'rgba(40,10,20,.3)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    if (rand.chance(curls)) {
      ctx.lineWidth = s * 0.34;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k <= 30; k++) {
        const t = k / 30;
        ctx[k ? 'lineTo' : 'moveTo'](s * 4 * (t - 0.5), s * Math.sin(t * 12) * 0.9);
      }
      ctx.stroke();
    } else if (rand.chance(0.3)) {
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.55, s * 0.55 * (0.25 + 0.75 * Math.abs(flip)), 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.scale(1, 0.2 + 0.8 * Math.abs(flip));
      ctx.fillRect(-s * 0.7, -s * 0.4, s * 1.4, s * 0.8);
    }
    ctx.restore();
  }
}
/** A curled paper streamer hanging from the origin. */
export function streamer({ length = 130, turns = 7, r = 7, width = 5, material = solid('#ef6f6c') } = {}) {
  return model()
    .add(
      (u, v) => {
        const a = v * turns * TAU;
        const q = r * (0.5 + 0.5 * v);
        return [q * Math.cos(a), v * length + (u - 0.5) * width, q * Math.sin(a)];
      },
      { grid: [6, turns * 40], material },
    )
    .render({ reach: r * 0.8 });
}
/** A puffed star. points 5 by default; material gold, foil or felt. */
export function puffStar({ r = 16, points = 5, material = gold.k18(), inner = 0.46, puff = 0.34, roll = 0 } = {}) {
  const edge = (a) => {
    const q = ((((a / TAU) * points) % 1) + 1) % 1;
    const t = Math.abs(q - 0.5) * 2;
    const s = Math.PI / points;
    const A = [1, 0];
    const B = [inner * Math.cos(s), inner * Math.sin(s)];
    const x = Math.cos((1 - t) * s);
    const y = Math.sin((1 - t) * s);
    const c = x * (B[1] - A[1]) - y * (B[0] - A[0]);
    return (A[0] * (B[1] - A[1]) - A[1] * (B[0] - A[0])) / c;
  };
  return model()
    .add(
      (u, v) => {
        const a = u * TAU;
        const q = r * edge(a + Math.PI * (1 / points)) * v ** 0.9;
        const b = a - Math.PI / 2 + Math.PI / points;
        return [q * Math.cos(b), q * Math.sin(b), r * puff * Math.sqrt(Math.max(0, 1 - v ** 1.7))];
      },
      { grid: [points * 24, 26], material, move: pose({ rz: roll }) },
    )
    .render({ reach: r * 0.4 });
}
/** A wrapped box with a bow, standing on the origin. */
export function giftBox({ w = 44, h = 36, color = '#e8596a', ribbon = gold.k14(), turn = 0.6 } = {}) {
  const skin = solid(color, { wrap: 0.4, shine: 0.12 });
  const m = model();
  const move = pose({ ry: turn, rx: -0.36 });
  const box = (hw, y0, y1, mat, band) => {
    for (let i = 0; i < 4; i++)
      m.add((u, v) => [(u - 0.5) * 2 * hw, lerp(y0, y1, v), hw], {
        grid: [8, 8],
        material: mat,
        extra: [ribbon],
        paint: (u, v, o) => {
          if (Math.abs(u - 0.5) < band) o.material = 1;
        },
        move: (p) => move(pose({ ry: (i * Math.PI) / 2 })(p)),
      });
    m.add((u, v) => [(u - 0.5) * 2 * hw, y0, (v - 0.5) * 2 * hw], {
      grid: [8, 8],
      material: mat,
      extra: [ribbon],
      paint: (u, v, o) => {
        if (Math.abs(u - 0.5) < band || Math.abs(v - 0.5) < band) o.material = 1;
      },
      move,
    });
  };
  box(w / 2, -h * 0.74, 0, skin, 0.09);
  box(w * 0.54, -h, -h * 0.72, skin, 0.085);
  const sprite = m.render({ reach: w * 0.2 });
  const knot = bow({ size: w * 0.62, material: ribbon, tails: 0 });
  return {
    draw(ctx, x, y, { scale = 1, shadow } = {}) {
      sprite.draw(ctx, x, y, { scale, shadow });
      knot.draw(ctx, x, y - h * 0.99 * scale, { scale, shadow: { dx: 1, dy: 2, blur: 2, alpha: 0.35 } });
    },
  };
}
/** A mirror ball hanging from the origin; tiles catch different colours. */
export function mirrorBall({ r = 40, cord = 30, rows = 18, seed = 2, colors = ['#ff8ad8', '#7ad7ff', '#ffd76a', '#b79bff'] } = {}) {
  const base = silver({ contrast: 1.5, sweep: 0 });
  const lights = colors.map((c) => solid(c, { metal: 0.7, shine: 0.5, gloss: 40 }));
  const rand = rng(seed);
  const pick = Array.from({ length: rows * 80 }, () => [rand(), rand.range(-0.5, 0.5), rand.int(1, lights.length)]);
  return model()
    .add((u, v) => [0.5 * Math.cos(u * TAU), v * cord, 0.5 * Math.sin(u * TAU)], { grid: [6, 3], material: silver() })
    .add(
      (u, v) => {
        const a = u * TAU;
        const b = v * Math.PI;
        return [r * Math.sin(b) * Math.cos(a), cord + r - r * Math.cos(b), r * Math.sin(b) * Math.sin(a)];
      },
      {
        grid: [90, 60],
        material: base,
        extra: lights,
        paint: (u, v, o) => {
          const row = Math.floor(v * rows);
          const n = Math.max(6, Math.round(Math.sin(((row + 0.5) / rows) * Math.PI) * rows * 2));
          const col = Math.floor(u * n);
          const fx = u * n - col;
          const fy = v * rows - row;
          const t = pick[(row * 79 + col) % pick.length];
          o.tone = fx < 0.07 || fy < 0.08 ? -0.9 : t[1];
          if (t[0] > 0.72) o.material = t[2];
        },
      },
    )
    .render({ reach: r * 0.1 });
}
