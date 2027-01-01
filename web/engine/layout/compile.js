// Turns the two files of a custom layout into something that can be rendered quickly, and says what is wrong with them.

import { cleanCss } from './css.js';
import { MAX_BYTES, parseLayout } from './html.js';
import { componentOf, listOf, slotOf } from './slots.js';

/** The form field a piece belongs to. */
const FIELDS_OF = { 'date.day': ['date'], 'date.month': ['date'], 'person.name': ['name1', 'name2'], 'person.family': ['family1', 'family2'] };
export const fieldsOf = (piece) => FIELDS_OF[piece] ?? [piece.split('.')[0]];
const IN_PLACE = { 'ov-photo': ['cover', 'photos'], 'ov-calendar-button': [] };

function usesOf(nodes) {
  const slots = new Set();
  const components = new Set();
  const fields = new Set();
  const visit = (list, name) => {
    for (const node of list) {
      if (node.slot) {
        slots.add(node.item ? `${name}.${node.slot}` : node.slot);
        if (node.slot.startsWith('extra.')) fields.add(node.slot);
        const { shows } = (node.item ? listOf.get(name) : slotOf).get(node.slot) ?? { shows: [] };
        if (!node.quiet) shows.flatMap(fieldsOf).forEach((id) => fields.add(id));
      } else if (node.part) {
        components.add(node.part);
        (IN_PLACE[node.part] ?? componentOf.get(node.part).shows.flatMap(fieldsOf)).forEach((id) => fields.add(id));
      } else if (node.if) { visit(node.then, name); visit(node.else, name); } else if (node.each) visit(node.body, node.each);
    }
  };
  visit(nodes, '');
  return { slots: [...slots].sort(), components: [...components].sort(), fields: [...fields].sort() };
}

/**
 * compileLayout({ html, css, extraFields }) -> { nodes, css, problems, uses }
 *
 * Never throws: what is refused is left out and named in problems ([{ where, line, message }]). A layout with
 * problems is not accepted by check or by the admin panel, but it can always be shown without danger.
 * uses = { slots, components, fields }: what the layout refers to, for the admin panel and the guide. What a guest
 * really sees is only known once it is rendered, see renderLayout().
 */
export function compileLayout({ html = '', css = '', extraFields = [] } = {}) {
  const problems = [];
  let source = typeof html === 'string' ? html : '';
  if (new TextEncoder().encode(source).length > MAX_BYTES) {
    problems.push({ where: 'layout.html', line: 1, message: `The layout is larger than ${MAX_BYTES / 1024} KB.` });
    source = '';
  }
  const extras = new Set((Array.isArray(extraFields) ? extraFields : []).map((field) => field?.key).filter(Boolean));
  const parsed = parseLayout(source, { extras });
  const style = cleanCss(typeof css === 'string' ? css : '');
  if (!problems.length && !parsed.problems.length && !parsed.nodes.some((node) => typeof node !== 'string' || node.trim())) problems.push({ where: 'layout.html', line: 1, message: 'The layout is empty.' });
  return { nodes: parsed.nodes, css: style.css, problems: [...problems, ...parsed.problems, ...style.problems], uses: usesOf(parsed.nodes) };
}
