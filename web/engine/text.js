// Cleaning and escaping. Every value that reaches a page goes through one of these.

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** For text nodes and for double-quoted attributes. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Text whose line breaks are kept. */
export const escLines = (value) => esc(value).replace(/\n/g, '<br>');

const JSON_UNSAFE = { '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' };
/** JSON that is safe inside a script element. */
export const scriptJson = (value) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => JSON_UNSAFE[c]);

/** A url() value for the style block. */
export const cssUrl = (url) => `url("${String(url).replace(/["\\\n\r<>]/g, encodeURIComponent)}")`;

// Control characters, and the invisible direction marks that can disguise a name or a link.
// Halves of a surrogate pair go too: an address cannot be made from them.
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF\p{Cs}]/gu;
// Signs stacked on one letter paint over the lines around it. No language needs more than this many.
const STACKED = /(\p{M}{8})\p{M}+/gu;
// Patterns with \p are slow. These say at once that a text, in English or in Hindi, needs none of that work.
const MAYBE_CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF\uD800-\uDFFF]/;
const MAYBE_STACKED = /[^\s!-~\u0904-\u0939]{9}/;
const UNEVEN_SPACE = /\s\s|[^\S ]/;
const replaced = (text, maybe, pattern, by) => (maybe.test(text) ? text.replace(pattern, by) : text);
// Anything but signs without a letter, spaces, and characters that are drawn as nothing.
const VISIBLE = /[^\p{M}\p{Z}\p{Cc}\p{Cf}\u115F\u1160\u2800\u3164\uFFA0]/u;
const MAX_LINES = 40;

/** The text of a string or a number; '' for everything else. */
export const textOf = (value) => (typeof value === 'string' || Number.isFinite(value) ? String(value) : '');

/** Whether map has this name itself. A list with one name in it, or an object, is not a name. */
export const isKeyOf = (map, name) => typeof name === 'string' && Object.hasOwn(map, name);

/** No line ends in spaces, no two empty lines follow each other, and after MAX_LINES the text runs on. */
function tidyLines(text) {
  const rows = text.split('\n').map((row) => row.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').split('\n');
  return [...rows.slice(0, MAX_LINES - 1), rows.slice(MAX_LINES - 1).filter(Boolean).join(' ')].join('\n');
}

/** A trimmed single or multi line string of at most max characters. Reads a text of any length in one pass. */
export function cleanText(value, max, { lines = false } = {}) {
  const printable = replaced(textOf(value).replace(/\r\n?/g, '\n'), MAYBE_CONTROL, CONTROL, '');
  const plain = replaced(printable, MAYBE_STACKED, STACKED, '$1').trim();
  const text = lines ? tidyLines(plain) : replaced(plain, UNEVEN_SPACE, /\s+/g, ' ');
  if (!VISIBLE.test(text)) return '';
  return text.length <= max ? text.trim() : [...text.slice(0, max * 2)].slice(0, max).join('').trim();
}

/** A wrong value as a message quotes it: short, and never more than text. */
export const quoted = (value) => `"${cleanText(value && typeof value === 'object' ? 'a list or an object' : String(value), 40)}"`;

/** An https address without credentials, or ''. max counts the encoded address, so what is kept once is kept again. */
export function httpsUrl(value, max = 300) {
  const text = cleanText(value, max + 1);
  if (!/^https:\/\//i.test(text)) return '';
  try {
    const url = new URL(text);
    return url.href.length <= max && !url.username && !url.password && url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

const PLAIN = /^[\x20-\x7E]*$/;
let segmenter;
/** Without halves of a surrogate pair, from which no address can be made. */
export const wellFormed = (text) => replaced(text, /[\uD800-\uDFFF]/, /\p{Cs}/gu, '');

/** Splits into what a reader sees as letters, so Devanagari signs stay with their consonant. */
export function graphemes(text) {
  if (PLAIN.test(text)) return [...text];
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    segmenter ??= new Intl.Segmenter('hi', { granularity: 'grapheme' });
    return [...segmenter.segment(text)].map((s) => s.segment);
  }
  return text.match(/\P{M}\p{M}*/gu) ?? [];
}

// A title or an article is not the initial of a name.
const BEFORE_NAME = /^(?:the|shri|smt|dr|mr|mrs|ms|श्री|श्रीमती|डॉ)\.?\s+(?=\S)/iu;
export const initial = (name) => (graphemes(name.trim().replace(BEFORE_NAME, ''))[0] ?? '').toUpperCase();
export const hasDevanagari = (text) => /[\u0900-\u097F]/.test(text);
