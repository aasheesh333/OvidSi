// Cuts CSS into tokens, in one pass. Backslashes outside strings are refused, so a word is always what it looks like.

const SPACE = /\s+/y;
// The letters outside ASCII that CSS allows in a name. Browsers end a name at any other sign, such as \u00D7.
const LETTER = String.raw`\u00B7\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u037D\u037F-\u1FFF\u200C\u200D\u203F\u2040\u2070-\u218F\u2C00-\u2FEF\u3001-\uDFFF\uF900-\uFDCF\uFDF0-\uFFFD`;
const WORD = new RegExp(`-{0,2}[A-Za-z_${LETTER}][\\w${LETTER}-]*`, 'y');
const NUMBER = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?(?:%|[A-Za-z]+)?/iy;
const HASH = new RegExp(`#[\\w${LETTER}-]+`, 'y');
const SIMPLE = { '{': 'open', '}': 'close', '(': 'paren', ')': 'end', '[': 'bracket', ']': 'unbracket', ':': 'colon', ';': 'semi', ',': 'comma' };

const isLetter = (c) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');

const quoted = (text) => `"${text.replace(/["\\<\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`;

/** The text of a string after its opening quote, with escapes resolved, and where it ends; -1 when it never does. */
function readString(source, from, quote) {
  let text = '';
  let at = from;
  for (;;) {
    const c = source[at];
    if (c === undefined || c === '\n') return { text, end: -1, at };
    if (c === quote) return { text, end: at + 1 };
    if (c !== '\\') { text += c; at += 1; continue; }
    const hex = /^[\da-f]{1,6}/i.exec(source.slice(at + 1, at + 7))?.[0];
    if (hex) {
      const code = parseInt(hex, 16);
      text += code && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\uFFFD';
      at += 1 + hex.length;
      if (/\s/.test(source[at] ?? '')) at += 1;
    } else {
      if (source[at + 1] !== '\n') text += source[at + 1] ?? '';
      at += 2;
    }
  }
}

/** tokenize(source, report) -> [{ type, text, value, at }]. `text` is what is written out again. */
export function tokenize(source, report) {
  const tokens = [];
  let pos = 0;
  const push = (type, text, value = text, at = pos) => { tokens.push({ type, text, value, at }); };
  /** Moves past what the pattern finds here, and returns it; '' when there is nothing. */
  const read = (pattern) => {
    pattern.lastIndex = pos;
    if (!pattern.test(source)) return '';
    const found = source.slice(pos, pattern.lastIndex);
    pos = pattern.lastIndex;
    return found;
  };

  while (pos < source.length) {
    const at = pos;
    const c = source[pos];
    // The most frequent signs first. Nothing below begins with one of them.
    if (SIMPLE[c]) { pos += 1; push(SIMPLE[c], c, c, at); continue; }
    let found = isLetter(c) ? read(WORD) : '';
    if (!found) {
      if (read(SPACE)) { push('space', ' ', ' ', at); continue; }
      if (source.startsWith('/*', pos)) {
        const end = source.indexOf('*/', pos + 2);
        if (end < 0) { report('This comment never ends.', at); break; }
        pos = end + 2;
        push('space', ' ', ' ', at);
        continue;
      }
      if (c === '"' || c === "'") {
        const { text, end, at: stop } = readString(source, pos + 1, c);
        if (end < 0) { report('This string never ends.', at); pos = stop; push('bad', '', '', at); continue; }
        pos = end;
        push('string', quoted(text), text, at);
        continue;
      }
      if (source.startsWith('<!--', pos) || source.startsWith('-->', pos)) { report('This is not a comment in CSS. Use /* */.', at); pos += 3; push('bad', '', '', at); continue; }
      if ((found = read(NUMBER))) { push('number', found, found, at); continue; }
      found = read(WORD);
    }
    if (found) {
      if (source[pos] !== '(') { push('word', found, found, at); continue; }
      pos += 1;
      if (found.toLowerCase() !== 'url') { push('call', `${found}(`, found.toLowerCase(), at); continue; }
      const end = source.indexOf(')', pos);
      const address = (end < 0 ? '' : source.slice(pos, end)).trim().replace(/^(["'])(.*)\1$/, '$2').trim();
      pos = end < 0 ? source.length : end + 1;
      push('url', '', address, at);
      continue;
    }
    if ((found = read(HASH))) { push('hash', found, found.slice(1), at); continue; }
    if (c === '@') {
      pos += 1;
      found = read(WORD);
      if (found) push('at', `@${found}`, found.toLowerCase(), at);
      else push('mark', '@', '@', at);
      continue;
    }
    pos += 1;
    if (c < ' ' || c >= '\u007F') { report('This sign can only stand inside quotes.', at); push('bad', '', '', at); }
    else if (c === '\\') { report('Write names without a backslash.', at); push('bad', '', '', at); }
    // A space after < keeps "</" from ever appearing in the page. In "<=" the two must stay together.
    else push('mark', c === '<' && source[pos] !== '=' ? '< ' : c, c, at);
  }
  return tokens;
}
