// Reads the HTML of a layout into a tree. What is not on the lists is left out and reported, never guessed.
// One pass from left to right that never goes back, so the time grows with the length and nothing else.

import { esc } from '../text.js';
import { componentOf, conditionOf, EXTRA, listOf, slotOf } from './slots.js';
import { NAME, own, ownVariable } from './names.js';

export const MAX_BYTES = 60 * 1024;
const MAX_DEPTH = 32;
const MAX_NODES = 4000;
const MAX_PROBLEMS = 40;
// <use> draws its target again, and the target may hold more of them: a few lines can ask for millions of shapes.
const MAX_DRAWN = 4000;

const words = (text) => text.trim().split(/\s+/);
const HTML = new Set(words(`div section article header footer nav aside h1 h2 h3 h4 h5 h6 p span b strong i em small s u mark q blockquote cite
  ul ol li dl dt dd figure figcaption time address a sup sub abbr bdi details summary br hr wbr`));
const VOID = new Set(['br', 'hr', 'wbr']);
const SVG = new Map(words(`svg g path circle ellipse rect line polyline polygon defs symbol use linearGradient radialGradient stop clipPath mask
  pattern text tspan`).map((tag) => [tag.toLowerCase(), tag]));
/** Whether a layout can contain this element, in lower case. */
export const isElement = (tag) => HTML.has(tag) || SVG.has(tag);
const WHY_NOT = {
  script: 'A layout has no script. Use {{#if}}, CSS animations or <details>.', style: 'Put the CSS into layout.css.', img: 'Use <ov-art layer="1"> for a picture of the design and <ov-photo> for a photo.',
  iframe: 'Nothing from another page can be shown.', form: 'Use <ov-rsvp> for replies.', input: 'Use <ov-rsvp> for replies.', button: 'Use the ready components for buttons.',
  link: 'Fonts come from fonts.display and fonts.heading, pictures from art.layers.', main: 'The layout already stands inside <main>. Use <section> or <div>.',
  table: 'Use CSS grid instead.', video: 'Use <ov-film>.', html: 'Write only what stands inside the body.', head: 'Write only what stands inside the body.', body: 'Write only what stands inside the body.',
};
// Their content is not HTML.
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const NEVER_CLOSED = new Set(words('img input link meta base embed source area col track'));
// A browser closes an open <p>, heading or list entry by itself before some elements. The closing tags that follow would
// then close something further out, even the root of the layout, so such an element is refused and not only reported.
const ENDS_PARAGRAPH = new Set(words('div section article header footer nav aside h1 h2 h3 h4 h5 h6 p ul ol li dl dt dd figure figcaption blockquote address details summary hr'));
const HEADING = /^h[1-6]$/;
const INSIDE_LINK = new Set(['ov-names', 'ov-photo', 'ov-art']);
// What these hold is drawn for every element that refers to them, so it cannot multiply once more.
const REPEATED = new Set(['mask', 'clippath', 'pattern']);
const NEVER_READ = new Set([...REPEATED, 'defs', 'symbol']);

const text = { slots: true };
const COMMON = {
  class: { names: true }, id: { name: true }, lang: { test: /^(?:en|hi)$/ }, dir: { test: /^(?:ltr|rtl|auto)$/ },
  role: { test: /^(?:img|list|listitem|none|presentation|group|note)$/ }, title: text, 'aria-label': text, 'aria-hidden': { test: /^(?:true|false)$/ },
  'aria-labelledby': { ids: true }, 'aria-describedby': { ids: true }, rise: { flag: 'ov-rise' },
};
const OWN = {
  a: { href: { local: true } }, time: { datetime: { slots: true } }, ol: { start: { test: /^\d{1,3}$/ }, reversed: { empty: true } }, details: { open: { empty: true } },
};
const SVG_NAMES = new Map(words(`viewBox preserveAspectRatio width height fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin
  stroke-dasharray stroke-dashoffset stroke-opacity stroke-miterlimit d cx cy r rx ry x y x1 y1 x2 y2 fx fy dx dy points transform opacity clip-path clip-rule
  mask offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod patternUnits patternTransform patternContentUnits maskUnits
  clipPathUnits href pathLength text-anchor dominant-baseline font-size font-weight font-family letter-spacing vector-effect focusable color`)
  .map((name) => [name.toLowerCase(), name]));
const SVG_VALUE = /^[\w\s.,#%()+*/-]*$/;
const SVG_CALL = /([a-z-]+)\(/gi;
const SVG_CALLS = new Set(words('rotate translate scale skewx skewy matrix rgb rgba hsl hsla var calc'));
const LOCAL_URL = /^url\(#([\w-]+)\)$/;

/** An attribute of a drawing, or null when it is not a plain number, colour, path or transform. */
function drawingValue(name, value) {
  if (name === 'href') return /^#[\w-]+$/.test(value) ? `#${own(value.slice(1))}` : null;
  const local = LOCAL_URL.exec(value.trim());
  if (local) return `url(#${own(local[1])})`;
  if (!SVG_VALUE.test(value)) return null;
  for (const [, call] of value.matchAll(SVG_CALL)) if (!SVG_CALLS.has(call.toLowerCase())) return null;
  return value.replace(/--[\w-]+/g, ownVariable);
}

// Text keeps the entities an author writes, such as &middot;, and escapes everything else.
const ENTITY = /&(?:[a-z][a-z0-9]{1,31}|#\d{1,7}|#x[\da-f]{1,6});/giy;
function literal(value) {
  let out = '';
  let from = 0;
  for (let at = value.indexOf('&'); at >= 0; at = value.indexOf('&', from)) {
    ENTITY.lastIndex = at;
    const entity = ENTITY.exec(value)?.[0];
    out += esc(value.slice(from, at)) + (entity ?? '&amp;');
    from = at + (entity?.length ?? 1);
  }
  return out + esc(value.slice(from));
}

/**
 * parseLayout(source, { extras }) -> { nodes, problems }
 *
 * Nodes: a string is finished HTML. { slot, item } is a value, { if, item, then, else } a choice, { each, body } a list,
 * { part, options, attributes } a component. `item` says that the name belongs to the list around it.
 */
export function parseLayout(source, { extras = new Set() } = {}) {
  const found = [];
  // What stands inside something that is refused anyway is not worth a second message.
  const report = (message, at = pos) => { if (!skipping && found.length < MAX_PROBLEMS) found.push({ at, message }); };

  let pos = 0;
  const root = { body: [] };
  const open = [root];
  const ids = new Map();
  const extent = new Map();
  const uses = [];
  const wanted = [];
  const used = new Set();
  let nodes = 0;
  let list = null;
  let drawing = 0;
  let skipping = 0;

  const put = (node) => {
    const around = open.at(-1);
    // A component draws itself. Saying so once is enough.
    if (around.filled && !around.said && skipping === 1 && (typeof node !== 'string' || node.trim())) {
      around.said = true;
      if (found.length < MAX_PROBLEMS) found.push({ at: around.at, message: `What stands inside <${around.tag}> is not shown. It draws its content itself, so close it right away: <${around.tag}></${around.tag}>.` });
    }
    if (skipping) return;
    const { body } = open.at(-1);
    if (typeof node === 'string' && typeof body.at(-1) === 'string') body[body.length - 1] += node;
    else body.push(node);
  };
  const enter = (frame) => { open.push(frame); };

  const known = (name) => {
    if (list && listOf.get(list).has(name)) return { item: true };
    if (slotOf.has(name)) return { item: false };
    if (EXTRA.test(name)) {
      if (!extras.has(name.slice(6))) report(`{{${name}}} is not in extraFields of template.json.`);
      return { item: false };
    }
    return null;
  };
  /** In a drawing only <text> is read, and not where shapes are merely kept. */
  const isRead = () => open.some((frame) => frame.tag === 'text') && !open.some((frame) => NEVER_READ.has(frame.tag));
  const slotNode = (name, at) => {
    const place = known(name);
    if (!place) { report(`There is no {{${name}}}${listOf.has(name) ? `. It is a list: {{#each ${name}}}...{{/each}}` : ''}.`, at); return null; }
    return { slot: name, item: place.item, ...(drawing ? { flat: true, quiet: !isRead() } : {}) };
  };

  /** Reads {{...}} at pos and returns what is inside, or null. */
  function expression() {
    const end = source.indexOf('}}', pos + 2);
    if (end < 0) { report('This {{ is never closed.'); pos = source.length; return null; }
    const inside = source.slice(pos + 2, end).trim();
    const at = pos;
    pos = end + 2;
    if (inside.startsWith('!')) return null;
    if (inside.length > 80) { report('This {{...}} is too long.', at); return null; }
    return inside;
  }

  const tooDeep = (at) => {
    if (open.length <= MAX_DEPTH) return false;
    report(`Elements and {{#if}} are nested more than ${MAX_DEPTH} deep.`, at);
    return true;
  };

  function mustache() {
    const at = pos;
    const inside = expression();
    if (inside === null) return;
    const block = /^#(if|each)\s+(\S+)$/.exec(inside);
    const name = block?.[2];
    if (block?.[1] === 'if') {
      const isCondition = (conditionOf.has(name) || listOf.has(name)) && !listOf.get(list)?.has(name);
      const place = isCondition ? { item: false } : known(name);
      if (!place) report(`{{#if ${name}}}: there is nothing called ${name}.`, at);
      // An unknown name is never true.
      const node = { if: place ? name : '', item: place?.item ?? false, then: [], else: [] };
      if (tooDeep(at)) return enter({ kind: 'if', body: [], node, at });
      put(node);
      enter({ kind: 'if', body: node.then, node, at });
    } else if (block) {
      if (!listOf.has(name)) report(`{{#each ${name}}}: there is no such list. Use one of: ${[...listOf.keys()].join(', ')}.`, at);
      if (list) report('A list cannot stand inside another list.', at);
      const node = { each: name, body: [] };
      const fine = listOf.has(name) && !list && !tooDeep(at);
      if (fine) { put(node); list = name; }
      enter({ kind: 'each', body: node.body, fine, at });
    } else if (inside === 'else') {
      const frame = open.at(-1);
      if (frame.kind !== 'if' || frame.turned) report('{{else}} must stand directly inside {{#if}}, once.', at);
      else { frame.body = frame.node.else; frame.turned = true; }
    } else if (inside === '/if' || inside === '/each') {
      leave(inside.slice(1), at);
    } else if (/^[\w.-]+$/.test(inside)) {
      const node = slotNode(inside, at);
      if (node) put(node);
    } else {
      report(`{{${inside.slice(0, 40)}}} is not understood. Use {{name}}, {{#if name}}, {{else}}, {{/if}}, {{#each list}} or {{/each}}.`, at);
    }
  }

  const idOf = (pairs, name = 'id') => pairs.find((pair) => pair[0] === name)?.[1] ?? '';

  /** How many elements all the <use> of the layout draw, counted up to a little over the limit. */
  function drawnByUse() {
    const known = new Map();
    const count = (id) => {
      if (known.has(id)) return known.get(id);
      // A shape that holds itself is not drawn again.
      known.set(id, 0);
      const { from = 1, to = 0 } = extent.get(id) ?? {};
      let sum = to - from + 1;
      for (const use of uses) if (use.node >= from && use.node <= to && sum <= MAX_DRAWN) sum += count(use.target);
      known.set(id, sum);
      return sum;
    };
    return uses.reduce((sum, use) => sum + count(use.target), 0);
  }

  const label = (frame) => (frame.tag ? `<${frame.tag}>` : `{{#${frame.kind}}}`);
  const isIt = (frame, what) => (frame.tag ?? frame.kind) === what;

  /** Closes the innermost `what`. Whatever was left open inside it is closed as well, and reported. */
  function leave(what, at, isTag = false) {
    const index = open.findLastIndex((frame) => isIt(frame, what) && Boolean(frame.tag) === isTag);
    // An element never closes a block around it, nor the other way round.
    const wall = open.findLastIndex((frame) => (isTag ? !frame.tag : false));
    if (index < 1 || index < wall) { report(`${isTag ? `</${what}>` : `{{/${what}}}`} has nothing to close.`, at); return; }
    while (open.length > index) {
      const frame = open.at(-1);
      if (open.length - 1 > index) report(`${label(frame)} is not closed before ${isTag ? `</${what}>` : `{{/${what}}}`}.`, at);
      close(frame);
    }
  }
  function close(frame) {
    open.pop();
    if (frame.id) extent.set(frame.id, { from: frame.from, to: nodes });
    if (frame.tag && frame.out) put(`</${frame.out}>`);
    if (frame.drawing) drawing -= 1;
    if (frame.hidden) skipping -= 1;
    if (frame.fine) list = null;
  }

  const SPACE = /\s*/y;
  const space = () => { SPACE.lastIndex = pos; SPACE.exec(source); pos = SPACE.lastIndex; };
  const ATTRIBUTE = /[A-Za-z][\w:-]*/y;

  /** Reads the attributes up to > and returns [name, value] pairs, or null when the tag never ends. */
  function attributes() {
    const pairs = [];
    for (;;) {
      space();
      if (pos >= source.length) return null;
      if (source[pos] === '>') { pos += 1; return { pairs, closed: false }; }
      if (source.startsWith('/>', pos)) { pos += 2; return { pairs, closed: true }; }
      ATTRIBUTE.lastIndex = pos;
      const name = ATTRIBUTE.exec(source)?.[0];
      if (!name) { report(`Unexpected ${JSON.stringify(source[pos])} inside a tag. Write attributes as name="value".`); pos += 1; continue; }
      const at = pos;
      pos += name.length;
      space();
      if (source[pos] !== '=') { pairs.push([name.toLowerCase(), '', at]); continue; }
      pos += 1;
      space();
      const quote = source[pos];
      if (quote !== '"' && quote !== "'") {
        report(`${name} needs quotes: ${name}="value".`, at);
        while (pos < source.length && !/[\s>]/.test(source[pos])) pos += 1;
        continue;
      }
      const end = source.indexOf(quote, pos + 1);
      if (end < 0) return null;
      pairs.push([name.toLowerCase(), source.slice(pos + 1, end), at]);
      pos = end + 1;
    }
  }

  /** The value of an attribute that may hold slots, as nodes. */
  function mixed(value, at) {
    const out = [];
    for (const [i, piece] of value.split(/\{\{([^{}]*)\}\}/).entries()) {
      if (i % 2 === 0) { if (piece) out.push(literal(piece)); continue; }
      const name = piece.trim();
      if (/^[#/]|^else$/.test(name)) { report('{{#if}} and {{#each}} cannot stand inside an attribute.', at); continue; }
      const node = slotNode(name, at);
      if (node) out.push({ ...node, quiet: true, flat: true });
    }
    return out;
  }

  /** Cleans the attributes of an element. Returns nodes to write after the tag name. */
  function clean(tag, pairs, isDrawing) {
    const out = [];
    const classes = [];
    const seen = new Set();
    for (const [name, value, at] of pairs) {
      if (seen.has(name)) { report(`${name} is there twice.`, at); continue; }
      seen.add(name);
      if (name === 'style') { report('There is no style attribute in a layout. Give the element a class and style it in layout.css.', at); continue; }
      if (name.startsWith('on')) { report(`${name} is not allowed. A layout has no script.`, at); continue; }
      const rule = OWN[tag]?.[name] ?? COMMON[name];
      if (!rule && isDrawing && SVG_NAMES.has(name)) {
        const shown = drawingValue(name, value);
        const shape = LOCAL_URL.exec(value.trim())?.[1];
        if (shape && open.some((frame) => frame.tag === 'pattern') && !/gradient$/.test(ids.get(shape))) report(`Inside <pattern>, ${name} can only refer to a gradient that stands before it.`, at);
        else if (shown === null) report(`${name}="${value.slice(0, 40)}" is not allowed. Use numbers, colours and references such as url(#name).`, at);
        else out.push(` ${SVG_NAMES.get(name)}="${esc(shown)}"`);
        continue;
      }
      if (!rule) { report(`<${tag}> cannot have ${name}.`, at); continue; }
      if (!rule.slots && value.includes('{{')) { report(`{{...}} cannot stand in ${name}.`, at); continue; }
      if (rule.names) {
        for (const word of value.split(/\s+/).filter(Boolean)) {
          if (NAME.test(word)) classes.push(own(word)); else report(`"${word.slice(0, 40)}" is not a usable class name. Use letters, digits, - and _.`, at);
        }
      } else if (rule.flag) classes.push(rule.flag);
      else if (rule.name) {
        if (!NAME.test(value)) report(`"${value.slice(0, 40)}" is not a usable id.`, at);
        else if (ids.has(value)) report(`The id "${value}" is used twice.`, at);
        else { ids.set(value, tag); out.push(` id="${own(value)}"`); }
      } else if (rule.ids) {
        const names = value.split(/\s+/).filter((word) => NAME.test(word));
        names.forEach((word) => wanted.push([word, at]));
        out.push(` ${name}="${names.map(own).join(' ')}"`);
      } else if (rule.local) {
        if (/^#[A-Za-z_][\w-]*$/.test(value)) { wanted.push([value.slice(1), at]); out.push(` href="#${own(value.slice(1))}"`); }
        else report('A layout cannot link to another address. href must look like #plan. Use <ov-map-button>, <ov-film> and <ov-contact> for the rest.', at);
      } else if (rule.empty) out.push(` ${name}`);
      else if (rule.test) { if (rule.test.test(value)) out.push(` ${name}="${esc(value)}"`); else report(`${name}="${value.slice(0, 40)}" is not allowed here.`, at); }
      else out.push(` ${name}="`, ...mixed(value, at), '"');
    }
    return classes.length ? [` class="${classes.join(' ')}"`, ...out] : out;
  }

  /** Why an element cannot stand here, or ''. */
  function misplaced(tag) {
    if (skipping) return '';
    const tags = open.filter((frame) => frame.tag && !frame.hidden).map((frame) => frame.tag);
    const [parent, above] = [tags.at(-1), tags.at(-2)];
    const inside = (name) => tags.includes(name);
    const part = componentOf.get(tag);
    const isBlock = part ? !part.inline : ENDS_PARAGRAPH.has(tag);
    if (isBlock && inside('p')) return `<p> cannot hold <${tag}>. Browsers close the paragraph before it. Use <div> around both.`;
    const heading = tags.find((name) => HEADING.test(name));
    if (heading && (HEADING.test(tag) || (part && isBlock))) return `<${heading}> cannot hold <${tag}>.`;
    if (tag === 'li' && parent !== 'ul' && parent !== 'ol') return '<li> must stand directly inside <ul> or <ol>.';
    if ((tag === 'dt' || tag === 'dd') && parent !== 'dl' && !(parent === 'div' && above === 'dl')) return `<${tag}> must stand directly inside <dl>, or in a <div> directly inside <dl>.`;
    if (tag === 'a' && inside('a')) return 'A link cannot stand inside another link.';
    if (part && inside('a') && !INSIDE_LINK.has(tag)) return `<${tag}> cannot stand inside a link.`;
    if (tag === 'use' && tags.some((name) => REPEATED.has(name))) return '<use> cannot stand inside <mask>, <clipPath> or <pattern>. Draw the shape there.';
    return '';
  }

  function component(tag, pairs, at) {
    const spec = componentOf.get(tag);
    const options = {};
    const rest = [];
    for (const pair of pairs) {
      const [name, value] = pair;
      if (!spec.options[name]) rest.push(pair);
      else if (spec.options[name].test(value)) options[name] = Number(value);
      else report(`${name}="${value.slice(0, 20)}" is not possible for <${tag}>.`, pair[2]);
    }
    if (tag === 'ov-art' && !options.layer) report('<ov-art> needs layer="1", the place of the picture in art.layers.', at);
    if (spec.once && list) report(`<${tag}> cannot stand inside {{#each}}.`, at);
    else if (spec.once && used.has(tag)) report(`<${tag}> can be there only once.`, at);
    else put({ part: tag, options, item: spec.inside.includes(list), attributes: clean(tag, rest, false) });
    used.add(tag);
  }

  function endTag() {
    const at = pos;
    const match = /^<\/([A-Za-z][\w-]*)\s*>/.exec(source.slice(pos, pos + 80));
    if (!match) { report('This closing tag is broken.'); pos += 2; return; }
    pos += match[0].length;
    const name = match[1].toLowerCase();
    if (VOID.has(name)) { report(`</${name}> is not needed.`, at); return; }
    if (componentOf.has(name) && open.at(-1).tag !== name) { report(`</${name}> has nothing to close.`, at); return; }
    leave(name, at, true);
  }

  const TAG = /<([A-Za-z][\w-]*)/y;
  function startTag() {
    const at = pos;
    TAG.lastIndex = pos;
    const given = TAG.exec(source)?.[1];
    if (!given) { report('Write &lt; for this sign.'); put('&lt;'); pos += 1; return; }
    pos += given.length + 1;
    const name = given.toLowerCase();
    const read = attributes();
    if (!read) { report(`<${name}> never ends. Is a quote or a > missing?`, at); pos = source.length; return; }
    nodes += 1;
    if (nodes > MAX_NODES) { if (nodes === MAX_NODES + 1) report(`A layout can have at most ${MAX_NODES} elements.`, at); return; }

    const isDrawing = name === 'svg' || drawing > 0;
    const canonical = isDrawing ? SVG.get(name) : HTML.has(name) && name;
    const part = componentOf.has(name) && !drawing;
    const why = canonical || part ? misplaced(name) : '';
    if (why) report(why, at);
    const refused = (canonical || part) && (tooDeep(at) || Boolean(why));
    if (!canonical && !part) {
      const reason = drawing ? 'It cannot stand inside <svg>.' : SVG.has(name) ? 'It belongs inside <svg>.' : WHY_NOT[name] ?? (name.startsWith('ov-') ? `Components are: ${[...componentOf.keys()].join(', ')}.` : 'It is not one of the allowed elements.');
      report(`<${name}> is not possible. ${reason}`, at);
      if (RAW.has(name)) {
        const end = new RegExp(`</${name}\\s*>`, 'gi');
        end.lastIndex = pos;
        pos = end.exec(source) ? end.lastIndex : source.length;
        return;
      }
    }

    if (VOID.has(name) && canonical) {
      if (refused) return;
       put('<'); put(name); clean(name, read.pairs, false).forEach(put); put('>'); return; }
    if (part) {
      if (!refused) component(name, read.pairs, at);
      if (!read.closed) { enter({ tag: name, body: [], hidden: true, filled: !refused, at }); skipping += 1; }
      return;
    }
    if (!canonical || refused) {
      // What stands inside a refused element goes with it.
      if (!read.closed && !NEVER_CLOSED.has(name)) { enter({ tag: name, body: [], hidden: true, at }); skipping += 1; }
      return;
    }
    put(`<${canonical}`);
    clean(name, read.pairs, isDrawing).forEach(put);
    put('>');
    if (name === 'use') uses.push({ node: nodes, target: idOf(read.pairs, 'href').slice(1), at });
    if (read.closed) { if (!isDrawing) report(`<${name}/> must be written as <${name}></${name}>.`, at); put(`</${canonical}>`); return; }
    if (isDrawing) drawing += 1;
    enter({ tag: name, out: canonical, body: open.at(-1).body, drawing: isDrawing, at, id: idOf(read.pairs), from: nodes });
  }

  while (pos < source.length) {
    const tag = source.indexOf('<', pos);
    const brace = source.indexOf('{{', pos);
    const next = Math.min(tag < 0 ? source.length : tag, brace < 0 ? source.length : brace);
    if (next > pos) { put(literal(source.slice(pos, next).replace(/\s+/g, ' '))); pos = next; continue; }
    if (next === brace) mustache();
    else if (source.startsWith('<!--', pos)) {
      const end = source.indexOf('-->', pos + 4);
      if (end < 0) { report('This comment never ends.'); break; }
      pos = end + 3;
    } else if (source.startsWith('</', pos)) endTag();
    else startTag();
  }
  while (open.length > 1) { const frame = open.at(-1); close(frame); report(`${label(frame)} is never closed.`, frame.at); }
  for (const [id, at] of wanted) if (!ids.has(id)) report(`There is no element with the id "${id}".`, at);
  if (drawnByUse() > MAX_DRAWN) {
    report(`The <use> of this layout draw more than ${MAX_DRAWN} shapes, which a phone cannot do. Nothing of the layout is shown until this is solved.`, uses[0].at);
    root.body = [];
  }
  return { nodes: root.body, problems: withLines(source, found, 'layout.html') };
}

/** Turns places in a text into line numbers, in one pass. */
export function withLines(source, found, where) {
  let line = 1;
  let from = 0;
  const once = new Map(found.map((problem) => [`${problem.at} ${problem.message}`, problem]));
  return [...once.values()].sort((a, b) => a.at - b.at).map(({ at, ...rest }) => {
    for (let next = source.indexOf('\n', from); next >= 0 && next < at; next = source.indexOf('\n', from)) { line += 1; from = next + 1; }
    return { where, line, ...rest };
  });
}
