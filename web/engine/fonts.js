// Font catalogue. Files are built by web/art/fonts/build_fonts.py; licences in web/assets/fonts/LICENSES.md.
//
// baseScale is the size that makes a name in this font look as large as the same name in Cinzel capitals.
// It is the default for a template's fonts.scale, not an extra multiplier on top of it.

import { cssUrl } from './text.js';

const LATIN = 'U+0000-08FF,U+1E00-200B,U+200E-25CB,U+25CD-FFFF';
const DEVANAGARI = 'U+0900-097F,U+1CD0-1CFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF';

// The Devanagari files also hold digits and common signs, for pages that are written in Hindi.
const SIGNS = 'U+0020-0040,U+00B7,U+2013-2014,U+2018-2019,U+201C-201D,U+2026';

const GENERIC = { serif: 'Georgia,serif', script: 'cursive', rounded: 'system-ui,sans-serif', sans: 'system-ui,sans-serif' };

const font = (key, family, label, category, weights, options = {}) => {
  const { devanagari = false, fallback, upperOk = true, baseScale = 1, generic = 'serif' } = options;
  return {
    key,
    family,
    label,
    category,
    weights,
    upperOk,
    baseScale,
    devanagari,
    devanagariFallback: devanagari ? key : fallback,
    generic,
    files: weights.flatMap((weight) => [
      { weight, script: 'latin', file: `${key}-${weight}-latin.woff2` },
      ...(devanagari ? [{ weight, script: 'deva', file: `${key}-${weight}-deva.woff2` }] : []),
    ]),
    nativeFiles: weights.map((weight) => ({ weight, file: `${key}-${weight}.ttf` })),
  };
};

const list = [
  font('playfair', 'OV Classic', 'Playfair Display', 'serif', [500, 600], { fallback: 'tiro', baseScale: 1.1 }),
  font('cinzel', 'OV Roman', 'Cinzel', 'roman', [500, 600], { fallback: 'rozha' }),
  font('great_vibes', 'OV Vow', 'Great Vibes', 'script', [400], { fallback: 'amita', upperOk: false, baseScale: 1.45, generic: 'script' }),
  font('cormorant', 'OV Garden', 'Cormorant Garamond', 'serif', [500, 600], { fallback: 'tiro', baseScale: 1.22 }),
  font('marcellus', 'OV Temple', 'Marcellus', 'roman', [400], { fallback: 'tiro', baseScale: 1.06 }),
  font('italiana', 'OV Atelier', 'Italiana', 'roman', [400], { fallback: 'tiro', baseScale: 1.18 }),
  font('pinyon', 'OV Letter', 'Pinyon Script', 'script', [400], { fallback: 'amita', upperOk: false, baseScale: 1.42, generic: 'script' }),
  font('yeseva', 'OV Bloom', 'Yeseva One', 'serif', [400], { fallback: 'rozha', baseScale: 1.04 }),
  font('bodoni', 'OV Vogue', 'Bodoni Moda', 'serif', [500, 600], { fallback: 'rozha', baseScale: 1.08 }),
  font('limelight', 'OV Deco', 'Limelight', 'deco', [400], { fallback: 'rozha', baseScale: 0.98 }),
  font('fredoka', 'OV Play', 'Fredoka', 'kids', [500, 600], { fallback: 'baloo', baseScale: 1.12, generic: 'rounded' }),
  font('baloo', 'OV Gola', 'Baloo 2', 'kids', [500, 600], { devanagari: true, baseScale: 1.2, generic: 'rounded' }),
  font('rozha', 'OV Mahal', 'Rozha One', 'serif', [400], { devanagari: true, baseScale: 1.08 }),
  font('tiro', 'OV Patra', 'Tiro Devanagari Hindi', 'serif', [400], { devanagari: true, baseScale: 1.12 }),
  font('amita', 'OV Kalam', 'Amita', 'script', [400, 700], { devanagari: true, upperOk: false, baseScale: 1.12, generic: 'script' }),
  font('jakarta', 'OV Sans', 'Plus Jakarta Sans', 'body', [400, 500, 600, 700], { fallback: 'mukta', generic: 'sans' }),
  font('mukta', 'OV Hindi Sans', 'Mukta', 'body', [400, 600], { devanagari: true, baseScale: 1.08, generic: 'sans' }),
];

export const FONTS = Object.fromEntries(list.map((f) => [f.key, f]));

for (const f of list) f.stack = `'${f.family}',${GENERIC[f.generic]}`;

/** Every font key whose files a page may need: the given ones and their Devanagari partners. */
export function withFallbacks(keys) {
  const known = keys.filter((key) => FONTS[key]);
  return [...new Set(known.flatMap((key) => [key, FONTS[key].devanagariFallback]))];
}

// Each weight also answers for the weights around it, so the browser never fakes a bold.
const weightSpan = (weights, i) => `${i === 0 ? 100 : weights[i - 1] + 1} ${i === weights.length - 1 ? 900 : weights[i]}`;
const nearest = (weights, weight) => weights.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best));

// Both scripts of a family are declared with the same weight spans: browsers only combine faces whose weights are equal.
function faces(own, source, script, base, range, kept = source.weights) {
  const scale = source.baseScale / own.baseScale;
  const size = Math.abs(scale - 1) < 0.01 ? '' : `size-adjust:${Math.round(scale * 100)}%;`;
  return own.weights.map((weight, i) => {
    const { file } = source.files.find((f) => f.script === script && f.weight === nearest(kept, weight));
    return (
      `@font-face{font-family:'${own.family}';font-style:normal;font-weight:${weightSpan(own.weights, i)};font-display:swap;` +
      `${size}src:${cssUrl(base + file)} format('woff2');unicode-range:${range}}`
    );
  });
}

/**
 * The @font-face rules for these fonts. Every family also answers for Devanagari: when the font itself has none, its
 * partner is served under the same family name, sized to match. So a name in Hindi, or in both scripts, always fits.
 * A file is only downloaded when the page shows that script and weight. With hindi, digits and signs come from the
 * Devanagari files too, so a page in Hindi only loads a Latin file for Latin letters.
 */
export function fontFaceCss(keys, assetBase = '', { hindi = false } = {}) {
  const base = `${assetBase.replace(/\/$/, '')}/fonts/`;
  return [...new Set(keys)]
    .filter((key) => FONTS[key])
    .flatMap((key) => {
      const own = FONTS[key];
      const deva = faces(own, FONTS[own.devanagariFallback], 'deva', base, hindi ? `${DEVANAGARI},${SIGNS}` : DEVANAGARI);
      // On a Hindi page Latin is the exception, so it gets by with fewer weights.
      const few = own.weights.filter((weight) => weight === 400 || weight === 600);
      const latin = faces(own, own, 'latin', base, LATIN, hindi && few.length ? few : own.weights);
      // The later face wins where both hold a sign, such as the rupee.
      return hindi ? [...latin, ...deva] : [...deva, ...latin];
    })
    .join('');
}

/** The file that shows a font's strongest weight, the one the closed entrance is set in. */
export function leadFile(key, { hindi = false } = {}) {
  const source = hindi ? FONTS[FONTS[key].devanagariFallback] : FONTS[key];
  const weight = nearest(source.weights, 600);
  return source.files.find((f) => f.script === (hindi ? 'deva' : 'latin') && f.weight === weight).file;
}
