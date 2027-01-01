// Colour maths for the palette: mixing, contrast, and colour words in a dress code.

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (value) => typeof value === 'string' && HEX.test(value);
export const hexOr = (value, fallback) => (isHex(value) ? value.toUpperCase() : fallback);

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (channels) => `#${channels.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** amount 0 keeps a, 1 gives b. */
export const mix = (a, b, amount) => {
  const [x, y] = [rgb(a), rgb(b)];
  return toHex(x.map((c, i) => c + (y[i] - c) * amount));
};
/** The same hue at a light, clean strength, so that mixing it into paper never turns grey. */
export const vivid = (hex) => {
  const channels = rgb(hex);
  const [low, high] = [Math.min(...channels), Math.max(...channels)];
  return toHex(channels.map((c) => 255 - ((high - c) / Math.max(40, high - low)) * 150));
};
export const alpha = (hex, opacity) => `rgba(${rgb(hex).join(',')},${opacity})`;

const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
export const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The colour itself when it reads on every background, else the nearest darker or lighter shade that does. */
export function readable(color, backgrounds, min = 4.5) {
  const worst = (c) => Math.min(...backgrounds.map((bg) => contrast(c, bg)));
  if (worst(color) >= min) return color;
  const target = worst('#000000') >= worst('#FFFFFF') ? '#000000' : '#FFFFFF';
  for (let step = 0.08; step < 1; step += 0.08) {
    const shade = mix(color, target, step);
    if (worst(shade) >= min) return shade;
  }
  return target;
}

// English words first, then Hindi. Longer names come before the words they contain.
const COLOUR_WORDS = [
  ['#1F3A5F', 'midnight blue'], ['#0F4C5C', 'peacock'], ['#7FC8D8', 'powder blue'], ['#A7C7E7', 'pastel blue', 'baby blue', 'sky blue'], ['#2F5DA8', 'royal blue'],
  ['#F7C6CF', 'blush', 'baby pink', 'pastel pink'], ['#C2185B', 'rani pink', 'hot pink', 'fuchsia', 'magenta', 'रानी'], ['#A8B89A', 'sage'], ['#CDB4DB', 'lavender', 'lilac', 'pastel'],
  ['#F3C6A5', 'peach', 'आड़ू'], ['#F5B83D', 'sunshine yellow', 'marigold', 'गेंदा'], ['#E8A33D', 'saffron', 'केसरिया', 'भगवा'], ['#D9A521', 'mustard', 'turmeric', 'सरसों'],
  ['#F2CC4D', 'yellow', 'पीला', 'पीले', 'पीली'], ['#E57C2F', 'orange', 'नारंगी'], ['#B5502F', 'rust', 'terracotta', 'burnt orange'],
  ['#6B1426', 'maroon', 'burgundy', 'wine', 'मैरून'], ['#A61C2E', 'crimson', 'scarlet', 'vermilion', 'सिंदूरी'], ['#B3262E', 'red', 'लाल'],
  ['#F0A6A0', 'coral'], ['#E38AA0', 'rose', 'pink', 'गुलाबी'], ['#0F6B4F', 'emerald', 'bottle green', 'पन्ना'], ['#7DBE5A', 'parrot green', 'तोतिया'], ['#9FD8C0', 'mint'], ['#6B7F3A', 'olive', 'henna'],
  ['#2F8F5B', 'green', 'हरा', 'हरे', 'हरी'], ['#1B8A8F', 'teal', 'turquoise', 'फ़िरोज़ी'], ['#1E2A52', 'navy', 'midnight', 'indigo'], ['#3F6FB5', 'blue', 'नीला', 'नीले', 'नीली'],
  ['#5B2A6B', 'purple', 'plum', 'aubergine', 'बैंगनी'], ['#7B4FA0', 'violet', 'जामुनी'],
  ['#D8B25A', 'gold', 'golden', 'zardozi', 'सुनहरा', 'सुनहरे', 'सुनहरी'], ['#E9D3A6', 'champagne', 'beige'], ['#C9CCD2', 'silver', 'metallic', 'चाँदी'], ['#B87346', 'copper', 'bronze'],
  ['#FFF6E0', 'ivory', 'cream', 'off-white', 'off white', 'क्रीम'], ['#FBFAF6', 'white', 'pearl', 'सफ़ेद', 'सफेद'], ['#8A8D93', 'grey', 'gray', 'स्लेटी'], ['#7A5230', 'brown', 'भूरा'], ['#1A1718', 'black', 'काला', 'काले', 'काली'],
];
const LETTER = '[\\p{L}\\p{M}]';
const PATTERN = new RegExp(`(?<!${LETTER})(?:${COLOUR_WORDS.flatMap(([, ...words]) => words).sort((a, b) => b.length - a.length).join('|')})(?!${LETTER})`, 'giu');
const HEX_BY_WORD = new Map(COLOUR_WORDS.flatMap(([hex, ...words]) => words.map((word) => [word, hex])));

/** The colours named in a text, in order, without repeats. */
export function coloursIn(text, max = 5) {
  const found = (text.match(PATTERN) ?? []).map((word) => HEX_BY_WORD.get(word.toLowerCase()));
  return [...new Set(found)].filter(Boolean).slice(0, max);
}
