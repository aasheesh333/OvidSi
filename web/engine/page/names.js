// Fits the names into the template's name box without a browser: widths come from measured glyph advances.
// All sizes are in hero units (the hero is 390 x 560).

import { FONTS } from '../fonts.js';
import { WIDTHS } from '../font-metrics.js';
import { graphemes, hasDevanagari } from '../text.js';

const HERO = { width: 390, height: 560 };
const BASE_SIZE = 30;
const ALONE = 1.3;
// Devanagari names are short, and their letters are small beside capitals.
const DEVANAGARI = 1.2;
const SMALLEST_BEFORE_SPLIT = 15;
const MAX_LINES_PER_NAME = 3;
const SCRIPT_SWASH = 1.1;
const JOINER = 0.6;
const HEADLINE_GAP = 8;

/** Width of a text in em for a font at its name weight. */
export function textWidth(text, fontKey, tracking = 0) {
  const table = WIDTHS[fontKey] ?? WIDTHS.playfair;
  let width = 0;
  for (const char of text.normalize('NFD')) {
    const code = char.codePointAt(0);
    if (code >= 0x300 && code <= 0x36f) continue;
    if (code >= 0x900 && code <= 0x97f) width += table.deva[code - 0x900];
    else width += (code >= 0x20 && code <= 0x7e ? table.latin[code - 0x20] : 100);
    width += tracking * 100;
  }
  return width / 100;
}

const END_WIDTH = 330;

/** The names once more at the end of the page: on one line while they fit, else one below the other. */
export function fitEndNames(names, together, { fonts }) {
  const swash = FONTS[fonts.display].category === 'script' ? SCRIPT_SWASH : 1.03;
  const widest = (lines) => Math.max(...lines.map((line) => textWidth(line, fonts.display))) * swash;
  const size = 26 * fonts.scale;
  const stacked = names.length > 1 && widest([together]) * size > END_WIDTH;
  const fitting = END_WIDTH / widest(stacked ? names : [together]);
  return { stacked, size: +Math.min(size, Math.max(size * 0.68, fitting)).toFixed(1) };
}

/** The size in hero units at which a single unbroken word fills at most width. */
export const sizeForWidth = (text, fontKey, width) => +(width / Math.max(0.1, textWidth(text, fontKey) * 1.04)).toFixed(1);

/** The split of words into count lines whose widest line is the narrowest possible. */
function breakInto(words, count, measure) {
  if (count === 1) return [words.join(' ')];
  let best = null;
  for (let i = 1; i <= words.length - count + 1; i += 1) {
    const lines = [words.slice(0, i).join(' '), ...breakInto(words.slice(i), count - 1, measure)];
    const width = Math.max(...lines.map(measure));
    if (!best || width < best.width) best = { lines, width };
  }
  return best.lines;
}

/** Halves a very long single word so that it can be set larger. */
function splitWord(word) {
  const letters = graphemes(word);
  const half = Math.ceil(letters.length / 2);
  return [`${letters.slice(0, half).join('')}-`, letters.slice(half).join('')];
}

const lineBreaks = (name, measure) => {
  const words = name.split(' ').filter(Boolean);
  return Array.from({ length: Math.min(words.length, MAX_LINES_PER_NAME) }, (_, i) => breakInto(words, i + 1, measure));
};

/**
 * names: one or two strings. Returns { size, lineHeight, names: [[line, ...], ...], headlineSize }.
 * The largest size wins that fits the width and the height; of equal sizes the one with fewer lines.
 */
export function fitNames(names, headline, spec, lang) {
  const { fonts, nameBox } = spec;
  const font = FONTS[fonts.display];
  const tracking = fonts.upper ? 0.02 : 0;
  const swash = font.category === 'script' ? SCRIPT_SWASH : 1.03;
  const measure = (line) => textWidth(fonts.upper ? line.toUpperCase() : line, fonts.display, tracking) * swash;
  const boxWidth = (nameBox.w / 100) * HERO.width;
  const lineHeight = names.some(hasDevanagari) ? 1.4 : font.category === 'script' ? 1.2 : 1.12;

  const headlineSize = Math.min(17, Math.max(13, boxWidth / 13.5));
  const headlineLines = headline ? Math.ceil((textWidth(headline, fonts.heading) * headlineSize * 1.08) / boxWidth) : 0;
  const headlineHeight = headlineLines ? headlineLines * headlineSize * 1.35 + HEADLINE_GAP : 0;
  const boxHeight = Math.max(60, (nameBox.h / 100) * HERO.height - headlineHeight);
  const joiner = names.length > 1 ? (lang === 'hi' ? 0.55 : JOINER) * 1.35 : 0;

  const cap = BASE_SIZE * fonts.scale * (names.length > 1 ? 1 : ALONE) * (names.every(hasDevanagari) ? DEVANAGARI : 1);
  const largest = (options) => {
    let best = null;
    for (const first of options[0]) {
      for (const second of options[1] ?? [[]]) {
        const lines = [...first, ...second];
        const size = Math.min(cap, boxWidth / Math.max(...lines.map(measure)), boxHeight / (lines.length * lineHeight + joiner));
        if (!best || size > best.size * 1.06) best = { size, names: second.length ? [first, second] : [first] };
      }
    }
    return best;
  };

  let best = largest(names.map((name) => lineBreaks(name, measure)));
  if (best.size / fonts.scale < SMALLEST_BEFORE_SPLIT) {
    const wider = largest(names.map((name) => [
      ...lineBreaks(name, measure),
      ...(!name.includes(' ') && [...name].length > 12 ? [splitWord(name)] : []),
    ]));
    if (wider.size > best.size * 1.3) best = wider;
  }
  return { size: Math.floor(best.size * 10) / 10, lineHeight, names: best.names, headlineSize: Math.round(headlineSize * 10) / 10 };
}
