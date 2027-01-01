// Turns Lucide SVGs (ISC licence) into lib/core/icons/ov_icons.dart.
// Add a name to NAMES and run:  node lib/core/icons/generate_icons.mjs /path/to/lucide/icons
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMES = `
arrow-down arrow-left arrow-right arrow-up arrow-up-right baby badge-check bell book-heart cake calendar calendar-days
calendar-heart camera check check-check chevron-down chevron-left chevron-right chevron-up circle-alert circle-check
circle-help circle-x clock cloud-off copy crown door-open download droplet droplets ellipsis external-link eye eye-off
file-code file-text film flame flower-2 gem gift globe grip-vertical hand-heart heart house image image-plus images info
landmark languages layout-grid link loader-circle lock log-in log-out mail map-pin message-circle message-square-heart
minus moon music navigation palette party-popper pause pencil phone play plus qr-code redo-2 refresh-cw rotate-ccw save
scroll-text search send settings share-2 shield-check shirt signature sliders-horizontal smartphone sparkles stamp star
sun tag theater timer trash-2 triangle-alert type undo-2 user-round user-round-plus user-round-x users-round wand-sparkles
wifi-off x
`.trim().split(/\s+/);

const DART_WORDS = new Set(['switch', 'in', 'is', 'new', 'do', 'if', 'for']);
const num = (v) => String(Math.round(v * 1000) / 1000);
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

function shapeToPath(name, a) {
  const n = (k, d = 0) => (a[k] === undefined ? d : parseFloat(a[k]));
  switch (name) {
    case 'path': return a.d;
    case 'line': return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
    case 'polyline': return `M${a.points}`;
    case 'polygon': return `M${a.points}Z`;
    case 'circle': case 'ellipse': {
      const rx = n('r', n('rx')), ry = n('r', n('ry')), cx = n('cx'), cy = n('cy');
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`;
    }
    case 'rect': {
      const x = n('x'), y = n('y'), w = n('width'), h = n('height'), r = n('rx', n('ry'));
      if (!r) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}`
        + `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    }
    default: throw new Error(`Unsupported element ${name}`);
  }
}

// SVG end-point arc to cubic Beziers (SVG 1.1, appendix F.6).
function arcToCubics(x1, y1, rx, ry, rotation, large, sweep, x2, y2) {
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  const phi = (rotation * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const px = cos * dx + sin * dy, py = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const grow = (px * px) / (rx * rx) + (py * py) / (ry * ry);
  if (grow > 1) { rx *= Math.sqrt(grow); ry *= Math.sqrt(grow); }
  const top = rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top / (rx * rx * py * py + ry * ry * px * px)));
  const cxp = (k * rx * py) / ry, cyp = (-k * ry * px) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const start = Math.atan2((py - cyp) / ry, (px - cxp) / rx);
  let sweepAngle = Math.atan2((-py - cyp) / ry, (-px - cxp) / rx) - start;
  if (!sweep && sweepAngle > 0) sweepAngle -= 2 * Math.PI;
  if (sweep && sweepAngle < 0) sweepAngle += 2 * Math.PI;
  const parts = Math.ceil(Math.abs(sweepAngle) / (Math.PI / 2) - 1e-6) || 1;
  const step = sweepAngle / parts, t = (4 / 3) * Math.tan(step / 4);
  const at = (u, v) => [cx + cos * rx * u - sin * ry * v, cy + sin * rx * u + cos * ry * v];
  return Array.from({ length: parts }, (_, i) => {
    const a = start + i * step, b = a + step;
    return [
      ...at(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)),
      ...at(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)),
      ...(i === parts - 1 ? [x2, y2] : at(Math.cos(b), Math.sin(b))),
    ];
  });
}

const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Rewrites path data as absolute M, L, C and Z only, so the app needs no SVG parser. */
function simplify(d) {
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, lastControl = null;
  const emit = (op, ...v) => { out.push(op + v.map(num).join(' ')); };
  const cubic = (v) => { emit('C', ...v); lastControl = [v[2], v[3]]; [x, y] = [v[4], v[5]]; };
  for (const [, cmd, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    let op = cmd.toUpperCase();
    const rel = cmd !== op;
    const source = [];
    const number = /[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gy;
    const flag = /[01]/gy;
    let at = 0;
    while (true) {
      while (/[\s,]/.test(rest[at] ?? '')) at++;
      if (at >= rest.length) break;
      const index = source.length % 7;
      const re = op === 'A' && (index === 3 || index === 4) ? flag : number;
      re.lastIndex = at;
      const m = re.exec(rest);
      if (!m) throw new Error(`Cannot read "${rest}" in ${d}`);
      source.push(parseFloat(m[0]));
      at = re.lastIndex;
    }
    if (op === 'Z') { out.push('Z'); [x, y] = [sx, sy]; lastControl = null; continue; }
    for (let i = 0; i < source.length; i += ARGS[op]) {
      const v = source.slice(i, i + ARGS[op]);
      const X = (k) => v[k] + (rel ? x : 0), Y = (k) => v[k] + (rel ? y : 0);
      if (op === 'M') {
        [x, y] = [X(0), Y(1)]; [sx, sy] = [x, y]; emit('M', x, y); lastControl = null; op = 'L'; i += 2 - ARGS.L; continue;
      }
      if (op === 'L') { [x, y] = [X(0), Y(1)]; emit('L', x, y); lastControl = null; }
      else if (op === 'H') { x = X(0); emit('L', x, y); lastControl = null; }
      else if (op === 'V') { y = Y(0); emit('L', x, y); lastControl = null; }
      else if (op === 'C') cubic([X(0), Y(1), X(2), Y(3), X(4), Y(5)]);
      else if (op === 'S') cubic([...(lastControl ? [2 * x - lastControl[0], 2 * y - lastControl[1]] : [x, y]), X(0), Y(1), X(2), Y(3)]);
      else if (op === 'A') {
        const end = [X(5), Y(6)];
        for (const c of arcToCubics(x, y, v[0], v[1], v[2], v[3], v[4], ...end)) emit('C', ...c);
        [x, y] = end; lastControl = null;
      } else throw new Error(`Unsupported command ${op} in ${d}`);
    }
  }
  return out.join('');
}

const iconsDir = process.argv[2];
if (!iconsDir) throw new Error('Pass the folder that holds the Lucide SVG files.');

const camel = (name) => {
  const id = name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  return DART_WORDS.has(id) ? `${id}Icon` : id;
};
const lines = [...new Set(NAMES)].sort().map((name) => {
  const svg = readFileSync(join(iconsDir, `${name}.svg`), 'utf8');
  const body = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.indexOf('</svg>'));
  const d = [...body.matchAll(/<(\w+)([^>]*?)\/?>/g)].map((m) => simplify(shapeToPath(m[1], attrs(m[2])))).join('');
  return `  static const ${camel(name)} = OvIconData('${d}');`;
});

writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'ov_icons.dart'), `// Generated by generate_icons.mjs from Lucide 0.468.0. Do not edit by hand.
//
// Lucide, ISC License. Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of
// Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
// Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is
// hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

import 'ov_icon.dart';

/// Icons on a 24 by 24 grid, drawn with a round stroke. Draw one with [OvIcon].
abstract final class OvIcons {
${lines.join('\n')}
}
`);
console.log(`${lines.length} icons`);
