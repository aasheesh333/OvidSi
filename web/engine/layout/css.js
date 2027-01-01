// Reads the CSS of a layout and writes it again so that it can only touch the layout itself (contract section 11.3).
// Every selector starts at the root of the layout, nested rules are unfolded first, and only known properties and
// functions are kept. What is refused is reported and left out; the rest still works.

import { ANIMATION_WORDS, COMPONENT_ELEMENTS, FUNCTIONS, PROPERTIES, PSEUDO } from './css-lists.js';
import { tokenize } from './css-tokens.js';
import { isElement, MAX_BYTES, withLines } from './html.js';
import { componentOf } from './slots.js';
import { NAME, own, ownVariable, ROOT_ID } from './names.js';

const MAX_DEPTH = 10;
const MAX_SELECTORS = 6000;
const MAX_SELECTOR_TOKENS = 200;
// Enough for a sky of stars made of shadows. Longer values, or many blurs over each other, stop a phone.
const MAX_VALUE_TOKENS = 2000;
const MAX_BLURS = 4;
// Nested rules repeat the selectors around them, so a small file could become a very large one.
const MAX_WRITTEN = 512 * 1024;
const MAX_PROBLEMS = 40;
const ROOT = `:where(#${ROOT_ID})`;
const OPENERS = { paren: 'end', call: 'end', bracket: 'unbracket', open: 'close' };
const WHY_NOT = {
  import: 'Nothing can be loaded from another address. Put all CSS into layout.css.',
  'font-face': 'Fonts come from fonts.display and fonts.heading. Use var(--font-names), var(--font-heading) and var(--font-text).',
  property: 'Registered properties would reach the whole page.', page: 'It has no use on a phone.',
};

const write = (tokens) => {
  let text = '';
  for (const token of tokens) text += token.text;
  return text.trim();
};
const trim = (tokens) => {
  let [from, to] = [0, tokens.length];
  while (from < to && tokens[from].type === 'space') from += 1;
  while (to > from && tokens[to - 1].type === 'space') to -= 1;
  return from || to < tokens.length ? tokens.slice(from, to) : tokens;
};

/** Splits at the commas that are not inside brackets. */
function byComma(tokens) {
  const parts = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (OPENERS[token.type]) depth += 1;
    else if (token.type === 'end' || token.type === 'unbracket') depth -= 1;
    if (token.type === 'comma' && depth === 0) parts.push([]);
    else parts.at(-1).push(token);
  }
  return parts.map(trim);
}

/** cleanCss(source) -> { css, problems } */
export function cleanCss(source) {
  const found = [];
  let at = 0;
  const report = (message, place = at) => { if (found.length < MAX_PROBLEMS) found.push({ at: place, message }); };
  if (source.length > MAX_BYTES) return { css: '', problems: [{ where: 'layout.css', line: 1, message: `The CSS is larger than ${MAX_BYTES / 1024} KB.` }] };

  const tokens = tokenize(source, report);
  const keyframes = new Set();
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].type !== 'at' || !/^(?:-webkit-)?keyframes$/.test(tokens[i].value)) continue;
    const name = tokens.slice(i + 1, i + 3).find((next) => next.type !== 'space');
    if (name?.type === 'word') keyframes.add(name.value);
  }
  let pos = 0;
  let selectors = 0;
  let written = 0;

  /** Takes tokens up to ; or { or } on this level, and says which one it was. Brackets left open make the part unusable. */
  function take() {
    const part = [];
    const waiting = [];
    let usable = true;
    for (; pos < tokens.length; pos += 1) {
      const token = tokens[pos];
      const { type } = token;
      if (type === 'open' || type === 'close' || type === 'semi') {
        if (waiting.length) { report('A bracket is not closed here.', token.at); usable = false; }
        return { part: trim(part), usable, end: type };
      }
      if (type === 'paren' || type === 'call' || type === 'bracket') waiting.push(OPENERS[type]);
      else if (type === 'end' || type === 'unbracket') {
        if (waiting.pop() !== type) { report('This bracket closes nothing.', token.at); usable = false; }
      } else if (type === 'bad') usable = false;
      part.push(token);
    }
    return { part: trim(part), usable, end: waiting.length ? 'broken' : 'eof' };
  }

  /** Passes over a whole { } block. pos stands on its first token. */
  function skipBlock() {
    for (let depth = 1; pos < tokens.length && depth; pos += 1) {
      if (tokens[pos].type === 'open') depth += 1;
      if (tokens[pos].type === 'close') depth -= 1;
    }
  }

  // Values

  function valueProblem(property, value) {
    if (value.length > MAX_VALUE_TOKENS) return `The value of ${property} is too long.`;
    let blurs = 0;
    for (const token of value) if (token.type === 'call' && (token.value === 'blur' || token.value === 'drop-shadow')) blurs += 1;
    if (blurs > MAX_BLURS) return `${property} can have at most ${MAX_BLURS} blurs and shadows.`;
    for (const token of value) {
      // Most values are these, and always fine.
      if (token.type === 'space' || token.type === 'word' || token.type === 'number') continue;
      if (token.type === 'url' && !(token.value.startsWith('#') && NAME.test(token.value.slice(1)))) {
        return 'url() can only point into the layout, such as url(#shape). For a picture add it to art.layers and use var(--art-1).';
      }
      if (token.type === 'url' && !/^(?:-webkit-)?(?:mask|mask-image|clip-path)$/.test(property)) return 'url(#shape) works for mask and clip-path. Write a gradient or a pattern as fill="url(#shape)" into layout.html.';
      if (token.type === 'call' && !FUNCTIONS.has(token.value.replace(/^-webkit-/, ''))) return `${token.value}) is not available in a layout.`;
      if (token.type === 'at' || token.type === 'bracket' && !property.startsWith('grid') && !property.startsWith('--')) return `"${token.text}" does not belong into a value.`;
      if (token.type === 'mark' && token.value === '!') return 'Leave out !important. Later and more exact rules win by themselves.';
    }
    return '';
  }

  const ownToken = (token) => {
    if (token.type === 'word' && token.value.startsWith('--')) return { ...token, text: ownVariable(token.value) };
    if (token.type === 'url') return { ...token, text: `url(#${own(token.value.slice(1))})` };
    return token;
  };

  function animationToken(token, depth) {
    if (token.type !== 'word' || depth || token.value.startsWith('--') || ANIMATION_WORDS.has(token.value.toLowerCase())) return token;
    if (!keyframes.has(token.value)) report(`There is no @keyframes ${token.value}.`, token.at);
    return { ...token, text: own(token.value) };
  }

  /** A finished declaration, or '' when it is refused. */
  function declaration(part, usable) {
    if (!part.length) return '';
    at = part[0].at;
    const colon = part.findIndex((token) => token.type === 'colon');
    const name = part[0];
    if (name.type !== 'word' || trim(part.slice(1, Math.max(colon, 1))).length || colon < 1) { report(`"${write(part).slice(0, 40)}" is not a declaration. Is a ; or } missing before it?`); return ''; }
    const property = name.value.startsWith('--') ? name.value : name.value.toLowerCase();
    let value = trim(part.slice(colon + 1));
    const important = value.findIndex((token) => token.type === 'mark' && token.value === '!');
    if (important >= 0 && write(value.slice(important)).replace(/\s/g, '').toLowerCase() === '!important') {
      report('Leave out !important. Later and more exact rules win by themselves.');
      value = trim(value.slice(0, important));
    }
    const isVariable = property.startsWith('--');
    if (!isVariable && !PROPERTIES.has(property.replace(/^-(?:webkit|moz)-/, ''))) { report(`The property ${property} is not known or not available in a layout.`); return ''; }
    if (!usable) { report(`The value of ${property} cannot be read.`); return ''; }
    if (!value.length) { if (!isVariable) report(`${property} has no value.`); return ''; }
    const problem = valueProblem(property, value);
    if (problem) { report(problem); return ''; }
    if (property === 'position' && value.some((token) => token.value.toLowerCase?.() === 'fixed')) { report('position: fixed is not possible, so that nothing can lie over the page. Use absolute or sticky.'); return ''; }
    const isAnimation = /^(?:-webkit-)?animation(?:-name)?$/.test(property);
    let depth = 0;
    let written = '';
    for (const token of value) {
      if (token.type === 'call' || token.type === 'paren') depth += 1;
      else if (token.type === 'end') depth -= 1;
      written += ownToken(isAnimation ? animationToken(token, depth) : token).text;
    }
    return `${isVariable ? ownVariable(property) : property}:${written.trim()};`;
  }

  // Selectors

  function selectorProblem(parts) {
    for (const [i, token] of parts.entries()) {
      const before = parts[i - 1];
      const isClass = before?.type === 'mark' && before.value === '.';
      const isPseudo = before?.type === 'colon';
      if (isPseudo && (token.type === 'word' || token.type === 'call') && !PSEUDO.has(token.value.toLowerCase())) return `:${token.value} is not available in a layout.`;
      if (token.type === 'call' && !isPseudo) return `"${token.text}" is not understood.`;
      if (token.type === 'word' && !isClass && !isPseudo && !inBrackets(parts, i) && !isElement(token.value.toLowerCase()) && !componentOf.has(token.value.toLowerCase()) && !COMPONENT_ELEMENTS.has(token.value.toLowerCase())) return `There is no <${token.value}> in a layout.`;
      if (token.type === 'number' && !inBrackets(parts, i)) return `"${token.text}" is not understood in a selector. A class name starts with a letter.`;
      if (isClass && token.type !== 'word') return 'A class name is missing after the dot.';
      if (isClass && /^ov-/.test(token.value)) return `.${token.value} belongs to the engine. Give the component a class of your own and style its elements, such as .reply button.`;
      if (token.type === 'bracket' && !/^(?:open|lang|dir|role|type|name|start|number|layer|aria-[a-z]+)$/.test(parts[i + 1]?.value ?? '')) return 'Only attributes such as [open], [lang], [type] and [aria-hidden] can be used in a selector.';
      if (token.type === 'mark' && !'.>+~*=^$|'.includes(token.value)) return `"${token.value}" is not understood in a selector.`;
      if (['url', 'at', 'paren', 'semi'].includes(token.type)) return `"${token.text}" is not understood in a selector.`;
    }
    return '';
  }
  // Inside [ ] and :nth-child( ) a word is not an element.
  function inBrackets(parts, i) {
    for (let j = i - 1, depth = 0; j >= 0; j -= 1) {
      const { type, value } = parts[j];
      if (type === 'end' || type === 'unbracket') depth += 1;
      else if (type === 'bracket' || type === 'call' || type === 'paren') {
        if (depth) depth -= 1;
        else if (type === 'bracket' || /^(?:nth-|lang|dir)/.test(value)) return true;
      }
    }
    return false;
  }

  /** One finished selector that starts at the root of the layout, or '' when it is refused. */
  function scoped(parts) {
    if (!parts.length || parts.length > MAX_SELECTOR_TOKENS) { report(parts.length ? 'This selector is too long.' : 'A selector is missing.'); return ''; }
    let rest = parts;
    let isRoot = false;
    // html, body and :root all mean the root of the layout.
    for (;;) {
      const size = rest[0]?.type === 'colon' && rest[1]?.value === 'root' ? 2 : rest[0]?.type === 'word' && /^(?:html|body)$/i.test(rest[0].value) ? 1 : 0;
      if (!size) break;
      isRoot = true;
      const after = rest.slice(size);
      if (after.length && after[0].type !== 'space') { rest = after; break; }
      rest = trim(after);
    }
    const problem = selectorProblem(rest);
    if (problem) { report(problem); return ''; }
    const written = write(rest.map((token, i) => {
      if (token.type === 'hash') return { text: `#${own(token.value)}` };
      if (token.type === 'word' && rest[i - 1]?.value === '.' && rest[i - 1].type === 'mark') return { text: own(token.value) };
      return token;
    }));
    if (!rest.length) return ROOT;
    const joined = isRoot && parts[parts.length - rest.length - 1]?.type !== 'space';
    return `${ROOT}${joined ? '' : ' '}${written}`;
  }

  /** The selectors of a nested rule, with those of the rule around it put in. */
  function unfold(own_, around) {
    if (!around) return own_;
    return own_.flatMap((inner) => {
      // Checked before they are joined: thousands of long selectors would fill the memory.
      const fitting = around.filter((outer) => outer.length + inner.length < MAX_SELECTOR_TOKENS);
      if (fitting.length < around.length) report('This selector is too long.');
      const marks = inner.filter((token) => token.type === 'mark' && token.value === '&').length;
      if (marks > 1) { report('Use & once in a selector.'); return []; }
      if (!marks) return fitting.map((outer) => [...outer, { type: 'space', text: ' ', value: ' ' }, ...inner]);
      const place = inner.findIndex((token) => token.value === '&' && token.type === 'mark');
      return fitting.map((outer) => [...inner.slice(0, place), ...outer, ...inner.slice(place + 1)]);
    });
  }

  // Rules

  /** The body of a style rule. Returns finished CSS with nested rules after one another. */
  function styleBlock(around, depth) {
    let out = '';
    let own_ = '';
    const flush = () => {
      if (!own_) return;
      selectors += around.length;
      const names = selectors > MAX_SELECTORS ? [] : around.map(scoped).filter(Boolean);
      const finished = names.length ? `${[...new Set(names)].join(',')}{${own_.slice(0, -1)}}` : '';
      own_ = '';
      written += finished.length;
      if (selectors > MAX_SELECTORS) report('There are too many selectors.');
      else if (written > MAX_WRITTEN) report('This becomes too large once nested rules are written out. Use shorter selectors or less nesting.');
      else out += finished;
    };
    for (;;) {
      if (tokens[pos]?.type === 'space') { pos += 1; continue; }
      const start = pos;
      const { part, usable, end } = take();
      pos += 1;
      at = part[0]?.at ?? tokens[Math.min(start, tokens.length - 1)]?.at ?? 0;
      if (part[0]?.type === 'at') { flush(); out += atRule(part, usable, end, depth, around); }
      else if (end === 'open') {
        flush();
        out += rule(part, usable, depth, around);
      } else own_ += declaration(part, usable);
      if (end !== 'semi' && end !== 'open') {
        if (end !== 'close') report('This rule never ends. A } is missing.', tokens.at(-1)?.at);
        flush();
        return out;
      }
    }
  }

  function rule(part, usable, depth, around) {
    const names = byComma(part);
    selectors += names.length * (around?.length ?? 1);
    if (!usable || !part.length || depth > MAX_DEPTH || selectors > MAX_SELECTORS) {
      report(selectors > MAX_SELECTORS ? 'There are too many selectors.' : depth > MAX_DEPTH ? 'Rules are nested too deep.' : 'This selector cannot be read.');
      skipBlock();
      return '';
    }
    return styleBlock(unfold(names, around), depth + 1);
  }

  /** The condition of @media, @supports and @container. */
  function condition(part) {
    for (const token of part) {
      if (!['space', 'word', 'number', 'paren', 'end', 'colon', 'comma', 'mark', 'call'].includes(token.type)) return null;
      if (token.type === 'mark' && !'<>=/'.includes(token.value)) return null;
      if (token.type === 'call' && !['style', 'selector'].includes(token.value) && !FUNCTIONS.has(token.value)) return null;
    }
    return write(part.map(ownToken));
  }

  function atRule(part, usable, end, depth, around) {
    const name = part[0].value.replace(/^-webkit-/, '');
    const rest = trim(part.slice(1));
    const refuse = (message) => { report(message); if (end === 'open') skipBlock(); return ''; };
    if (!['media', 'supports', 'container', 'keyframes', 'layer'].includes(name)) return refuse(`@${name} is not possible in a layout. ${WHY_NOT[name] ?? ''}`.trim());
    if (!usable || depth > MAX_DEPTH) return refuse(`@${name} cannot be read.`);
    if (name === 'layer' && end === 'semi') {
      const names = byComma(rest).map(write);
      return names.every((layer) => NAME.test(layer)) ? `@layer ${names.map(own).join(',')};` : refuse('@layer needs simple names.');
    }
    if (end !== 'open') return refuse(`@${name} needs a { } block.`);
    if (name === 'keyframes') {
      if (rest.length !== 1 || rest[0].type !== 'word' || !NAME.test(rest[0].value)) return refuse('@keyframes needs a simple name.');
      return `@keyframes ${own(rest[0].value)}{${frames()}}`;
    }
    const head = name === 'layer' ? (NAME.test(write(rest)) ? own(write(rest)) : null) : condition(rest);
    if (head === null || (!head && name !== 'layer')) return refuse(`The condition of @${name} cannot be read.`);
    const body = around ? styleBlock(around, depth + 1) : rules(depth + 1);
    return body && `@${name} ${head}{${body}}`;
  }

  function frames() {
    let out = '';
    for (;;) {
      const { part, usable, end } = take();
      pos += 1;
      at = part[0]?.at ?? at;
      if (end !== 'open') {
        if (end !== 'close') report('These keyframes never end. A } is missing.');
        else if (part.length) report('Keyframes look like 0% { ... } or from { ... }.');
        return out;
      }
      const steps = byComma(part).map(write);
      const fine = usable && steps.every((step) => /^(?:from|to|\d{1,3}(?:\.\d+)?%)$/i.test(step));
      let body = '';
      for (;;) {
        const inner = take();
        pos += 1;
        if (inner.end === 'open') { report('Nothing can be nested inside keyframes.'); skipBlock(); continue; }
        body += declaration(inner.part, inner.usable);
        if (inner.end !== 'semi') break;
      }
      if (fine) out += `${steps.join(',')}{${body.slice(0, -1)}}`;
      else report('Keyframes look like 0% { ... } or from { ... }.');
    }
  }

  /** Rules up to the } of a block around them, or to the end. */
  function rules(depth = 0) {
    let out = '';
    while (pos < tokens.length) {
      if (tokens[pos].type === 'space' || tokens[pos].type === 'semi') { pos += 1; continue; }
      const { part, usable, end } = take();
      pos += 1;
      at = part[0]?.at ?? at;
      if (part[0]?.type === 'at') out += atRule(part, usable, end, depth, null);
      else if (end === 'open') out += rule(part, usable, depth, null);
      else if (part.length) report(`"${write(part).slice(0, 40)}" stands outside of a rule.`);
      if (end === 'close') {
        if (depth) return out;
        report('This } closes nothing.');
      }
    }
    if (depth) report('This block never ends. A } is missing.');
    return out;
  }

  const css = rules();
  const safe = !/<\/|<!--|-->/.test(css);
  return { css: safe ? css : '', problems: withLines(source, found, 'layout.css') };
}
