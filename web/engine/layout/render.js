// Fills a compiled layout with the details of one invitation.

import { esc, escLines } from '../text.js';
import { componentOf, listOf, slotOf } from './slots.js';

const covers = (shown, piece) => shown.has(piece) || shown.has(piece.replace(/\.\d+$/, ''));
/** What one entry of a list shows: events.venue.2 for the second event, name2 for the second person. */
const pieceOf = (piece, place) => (piece.startsWith('person.') ? `${piece.slice(7)}${place}` : `${piece}.${place}`);
// A list repeats what stands in it. Past this length nothing more is filled in, so no layout can exhaust the server.
const MAX_FILLED = 512 * 1024;

/**
 * renderLayout(compiled, data, components) -> { html, shown, rest }
 *
 * data (see layoutData in data.js) is plain text, escaped here for the place it goes to:
 *   values  { slot: text }            every slot of slots.js and extra.<key>; '' or missing when there is nothing
 *   lists   { list: [{ slot: text }] }
 *   is      { condition: boolean }
 *   filled  { field: [piece] }        what the host filled in and left switched on, in pieces as in slots.js, with the
 *                                     place of the entry for a list: events.venue.2
 *   shows   { slot: [piece] }         optional, where a slot shows something else than slots.js says
 *   hides   [field]                   what the template says it leaves out on purpose
 *
 * components (see layoutComponents in components.js) is { tag: (options, entry) => '' | html | { html, shows } }.
 * `entry` is the entry of the list the component stands in, or null. `shows` replaces the pieces named in slots.js.
 * ov-rest gets ({ field: [piece] }) with everything filled in that the guest would otherwise not see.
 *
 * shown and rest are the pieces that the layout and <ov-rest> show. Slots in attributes do not count as seen.
 */
export function renderLayout(compiled, data, components) {
  const shown = new Set();
  const out = [];
  let restAt = -1;
  let restTag = '<ov-rest>';
  let room = MAX_FILLED;

  const has = (name, entry) => Boolean(entry ? entry[name] : data.lists[name]?.length || data.is[name] || data.values[name]);

  const piecesOf = (node, list, place) => {
    if (node.item) return listOf.get(list).get(node.slot).shows.map((piece) => pieceOf(piece, place));
    return node.slot.startsWith('extra.') ? [node.slot] : data.shows?.[node.slot] ?? slotOf.get(node.slot).shows;
  };

  function slot(node, list, entry, place) {
    const text = room > 0 ? String((node.item ? entry[node.slot] : data.values[node.slot]) ?? '') : '';
    if (text && !node.quiet) piecesOf(node, list, place).forEach((piece) => shown.add(piece));
    const html = node.flat ? esc(text.replace(/\n+/g, ' ')) : escLines(text);
    room -= html.length;
    return html;
  }

  function part(node, list, entry, place) {
    const attributes = [];
    write(node.attributes, list, entry, place, attributes);
    const tag = `<${node.part}${attributes.join('')}>`;
    if (node.part === 'ov-rest') { restAt = out.length; restTag = tag; return; }
    const drawn = room > 0 && components[node.part]?.(node.options, node.item ? entry : null);
    const { html, shows } = typeof drawn === 'object' && drawn ? drawn : { html: drawn };
    if (!html) return;
    room -= html.length;
    for (const piece of shows ?? componentOf.get(node.part).shows) shown.add(node.item && piece.startsWith('events.') ? pieceOf(piece, place) : piece);
    out.push(tag, html, `</${node.part}>`);
  }

  function write(nodes, list, entry, place, to = out) {
    for (const node of nodes) {
      if (typeof node === 'string') {
        to.push(node);
        if (list) room -= node.length;
      } else if (node.slot) to.push(slot(node, list, entry, place));
      else if (node.part) part(node, list, entry, place);
      else if (node.if) write(has(node.if, node.item ? entry : null) ? node.then : node.else, list, entry, place, to);
      else if (node.each) {
        for (const [i, each] of (data.lists[node.each] ?? []).entries()) {
          if (room <= 0) break;
          write(node.body, node.each, each, i + 1, to);
        }
      }
    }
  }
  write(compiled.nodes, '', null, 0);

  const missing = {};
  for (const [field, pieces] of Object.entries(data.filled)) {
    const left = data.hides.includes(field) ? [] : pieces.filter((piece) => !covers(shown, piece));
    if (left.length) missing[field] = left;
  }
  const rest = Object.keys(missing).length ? components['ov-rest'](missing) : '';
  if (rest) out.splice(restAt < 0 ? out.length : restAt, 0, `${restTag}${rest}</ov-rest>`);
  return { html: out.join(''), shown: [...shown], rest: rest ? missing : {} };
}
