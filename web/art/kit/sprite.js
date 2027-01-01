// A rendered piece: pixels plus where they sit in design units. Draw it anywhere, turned and scaled, with a soft shadow.

import { makeCanvas } from './core.js';

// Soft shadows and glows fade to nothing, and fading edges in an alpha channel cost a lot of bytes or show steps. So while a
// layer with shadowOn or lightOn is drawn, its own canvas only takes the part that falls on its own pieces; the rest is
// collected here and painted on the layers behind. The shadow then also stays on the wall when the layer moves.
let cast = null;
export const collectCast = () => {
  cast = { shadows: [], lights: [] };
};
export const isCasting = () => cast !== null;
export const castLight = (ctx, paint) => {
  const matrix = ctx.getTransform();
  cast.lights.push((g) => {
    g.setTransform(matrix);
    paint(g);
  });
};
export function endCast() {
  const all = cast;
  cast = null;
  return all;
}
/** Paint collected shadows or lights on another layer, only where that layer has something to fall on. */
export function applyCast(ctx, items) {
  const { canvas } = ctx;
  const keep = makeCanvas(canvas.width, canvas.height);
  keep.getContext('2d').drawImage(canvas, 0, 0);
  for (const item of items) {
    ctx.save();
    item(ctx);
    ctx.restore();
  }
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(keep, 0, 0);
  ctx.restore();
}

export class Sprite {
  constructor(canvas, x, y, scale, keepLight = false) {
    Object.assign(this, { canvas, x, y, scale, keepLight, w: canvas.width / scale, h: canvas.height / scale });
  }

  /**
   * Draw so that the piece's own origin lands on (x, y).
   * shadow: { dx, dy, blur, alpha, color } in design units. tint: { color, alpha, blend } colours only the piece.
   */
  draw(ctx, x = 0, y = 0, { rot = 0, scale = 1, sx = scale, sy = scale, alpha = 1, shadow, tint, blur = 0, blend } = {}) {
    const source = tint ? this.tinted(tint) : this.canvas;
    const t = ctx.getTransform();
    const unit = Math.hypot(t.a, t.b);
    // Inside mirrored() a loose piece is turned back, so that its light still comes from the upper left.
    const face = this.keepLight && t.a * t.d - t.b * t.c < 0 ? -1 : 1;
    const put = (image) => {
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sx * face, sy);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, this.x, this.y, this.w, this.h);
    };
    if (shadow) {
      const { dx = 2, dy = 3, blur: soft = 3, alpha: dark = 0.4, color = '#1a0a08' } = shadow;
      const image = this.silhouette(color);
      const filter = `blur(${soft * unit}px)`;
      ctx.save();
      ctx.globalAlpha *= dark * alpha;
      ctx.filter = filter;
      if (cast) ctx.globalCompositeOperation = 'source-atop';
      ctx.translate(t.a < 0 ? -dx : dx, dy);
      put(image);
      const matrix = ctx.getTransform();
      const strength = ctx.globalAlpha;
      ctx.restore();
      cast?.shadows.push((g) => {
        g.setTransform(matrix);
        g.globalAlpha = strength;
        g.filter = filter;
        g.imageSmoothingQuality = 'high';
        g.globalCompositeOperation = 'source-atop';
        g.drawImage(image, this.x, this.y, this.w, this.h);
      });
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (blend) ctx.globalCompositeOperation = blend;
    if (blur) ctx.filter = `blur(${blur * unit}px)`;
    put(source);
    ctx.restore();
    return this;
  }

  silhouette(color) {
    this.shapes ??= new Map();
    if (!this.shapes.has(color)) this.shapes.set(color, this.tinted({ color, alpha: 1 }));
    return this.shapes.get(color);
  }

  tinted({ color, alpha = 0.5, blend = 'source-atop' }) {
    const c = makeCanvas(this.canvas.width, this.canvas.height);
    const g = c.getContext('2d');
    g.drawImage(this.canvas, 0, 0);
    g.globalCompositeOperation = blend;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    if (blend !== 'source-atop') {
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(this.canvas, 0, 0);
    }
    return c;
  }
}
