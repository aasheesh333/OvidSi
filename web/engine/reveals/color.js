const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function parse(hex) {
  const s = String(hex).replace('#', '');
  const full = s.length === 3 ? [...s].map((c) => c + c).join('') : s.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0);
}

const format = (rgb) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');

export const mix = (a, b, t) => {
  const [x, y] = [parse(a), parse(b)];
  return format(x.map((v, i) => v + (y[i] - v) * t));
};

export const alpha = (hex, a) => `rgba(${parse(hex).join(',')},${a})`;

export const luminance = (hex) => {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Moves `fg` towards `target` until it reads on `bg`. */
export function readable(fg, bg, target, ratio = 4.8) {
  let c = fg;
  for (let t = 0.1; contrast(c, bg) < ratio && t <= 1; t += 0.1) c = mix(fg, target, t);
  return c;
}

function towardsLuminance(hex, lo, hi) {
  let c = hex;
  for (let i = 0; i < 12 && luminance(c) > hi; i++) c = mix(c, '#0A0206', 0.14);
  for (let i = 0; i < 12 && luminance(c) < lo; i++) c = mix(c, '#FFFFFF', 0.06);
  return c;
}

/** Same hue, scaled so its strongest channel sits at `peak`. */
export function saturateTo(hex, peak) {
  const rgb = parse(hex);
  const k = (peak * 255) / Math.max(...rgb, 1);
  return format(rgb.map((v) => v * k));
}

const FALLBACK = { ink: '#7A2814', accent: '#C58E3C', surface: '#FFF8EC', wash: '#D25E3A', deep: '#2A0712', onDeep: '#FFF6EA' };

/**
 * The materials every entrance is built from, derived from a template palette so that
 * light, dark, gold, silver and neon palettes all give a finished scene.
 */
export function materials(palette = {}) {
  const p = { ...FALLBACK };
  for (const key of Object.keys(p)) if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(palette[key] || '')) p[key] = palette[key];

  // Night templates carry a light ink; their wood, velvet and stone come from `deep` instead.
  const rich = towardsLuminance(luminance(p.ink) > 0.16 ? mix(p.deep, p.wash, 0.28) : p.ink, 0.012, 0.075);
  const night = towardsLuminance(mix(rich, p.deep, 0.5), 0.002, 0.014);
  const metal = towardsLuminance(p.accent, 0.3, 0.42);
  const paperIsLight = luminance(p.surface) > 0.5;
  const paper = paperIsLight ? p.surface : mix(rich, p.onDeep, 0.06);

  return {
    ...p,
    rich,
    night,
    metal,
    metalDark: mix(metal, '#3A1A06', 0.46),
    metalLight: mix(metal, '#FFF1C6', 0.66),
    metalShine: mix(metal, '#FFF8E2', 0.84),
    onMetal: readable(mix(rich, '#2A1204', 0.3), mix(metal, '#FFF1C6', 0.3), '#120602', 5.5),
    onNight: readable(p.onDeep, night, '#FFFFFF', 7),
    paper,
    paperLight: paperIsLight ? mix(paper, '#FFFFFF', 0.6) : mix(paper, '#FFFFFF', 0.07),
    paperShade: paperIsLight ? mix(paper, mix(p.accent, p.ink, 0.25), 0.24) : mix(paper, '#050103', 0.42),
    paperLine: paperIsLight ? mix(metal, p.ink, 0.22) : mix(metal, '#FFF1C6', 0.2),
    onPaper: readable(p.ink, paper, paperIsLight ? '#140604' : '#FFFFFF', 7),
    paperIsLight,
    petal: towardsLuminance(p.wash, 0.14, 0.4),
  };
}
