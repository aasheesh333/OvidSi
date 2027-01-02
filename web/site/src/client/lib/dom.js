// A few lines instead of a framework. Text always goes in as text, never as HTML.

import { icon } from '../../icons.js';

const given = (children) => children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false && child !== '');

/** el('button', { class: 'btn', onclick }, 'Save'). Attributes that are false or null are left out. */
export function el(tag, attributes, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes ?? {})) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...given(children));
  return node;
}

export function glyph(name, size, width) {
  const holder = document.createElement('template');
  holder.innerHTML = icon(name, size, width);
  return holder.content.firstChild;
}

/** A web address that, when it has to break, breaks after a dot and not in the middle of a word. */
export const address = (text) => text.split(/(?<=\.)/).flatMap((part, i) => (i ? [document.createElement('wbr'), part] : [part]));

/** Puts a view in place and tells a screen reader, which would otherwise stay where the old view was. */
export function show(place, ...view) {
  const first = !place.hasChildNodes();
  place.replaceChildren(...given(view));
  const heading = place.querySelector('h1, h2');
  if (first || !heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  const { top } = place.getBoundingClientRect();
  if (top < 0) scrollBy({ top: top - 24 });
}

export const button = (label, onclick, { cls = 'amber', before, type = 'button', ...rest } = {}) =>
  el('button', { type, class: `btn ${cls}`, onclick, ...rest }, before && glyph(before, 20, 2), label);

/** While work runs the button says so and cannot be pressed twice. A disabled button would lose the focus. */
export async function busy(node, label, work) {
  if (node.getAttribute('aria-disabled') === 'true') return undefined;
  const before = [...node.childNodes];
  node.setAttribute('aria-disabled', 'true');
  node.replaceChildren(el('i', { class: 'spin', 'aria-hidden': 'true' }), label);
  try {
    return await work();
  } finally {
    node.removeAttribute('aria-disabled');
    node.replaceChildren(...before);
  }
}

let toastTimer;
export function toast(text) {
  const place = document.getElementById('toast');
  place.textContent = text;
  place.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => place.classList.remove('is-on'), 3200);
}
