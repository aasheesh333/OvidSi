// Building the page by hand: elements, icons, what was just said, and sheets that open over the page.
import { iconMarkup } from './icons.js';

/** el('button', { class: 'btn', onclick }, 'Save'). false, null and undefined children are left out; lists are flattened. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key in node && !key.startsWith('aria') && key !== 'list' && key !== 'form') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== false && child !== null && child !== undefined));
  return node;
}

const holder = document.createElement('template');
export function icon(name, size, width) {
  holder.innerHTML = iconMarkup(name, size, width);
  return holder.content.firstChild;
}

export const button = (label, onclick, { cls = '', glyph, type = 'button', ...more } = {}) =>
  el('button', { type, class: `btn ${cls}`.trim(), onclick, ...more }, glyph && icon(glyph, 18), label);

/** Runs work() while the button says what is going on. Returns what work() returns; the button is itself again afterwards. */
export async function busy(node, label, work) {
  if (node.disabled) return undefined;
  const before = [...node.childNodes];
  node.disabled = true;
  node.setAttribute('aria-busy', 'true');
  node.replaceChildren(el('span', { class: 'spin' }, icon('loader', 18)), label);
  try {
    return await work();
  } finally {
    node.disabled = false;
    node.removeAttribute('aria-busy');
    node.replaceChildren(...before);
  }
}

let region;
let fading;
/** Says something once, for eyes and for screen readers. */
export function say(text, bad = false) {
  region ??= document.body.appendChild(el('p', { class: 'said glass', role: 'status', 'aria-live': 'polite' }));
  region.textContent = text;
  region.classList.toggle('is-bad', bad);
  region.classList.add('is-shown');
  clearTimeout(fading);
  fading = setTimeout(() => region.classList.remove('is-shown'), bad ? 7000 : 3200);
}

/** A few choices, one of them chosen: radio buttons that look like one control. options: [[value, label]]. */
export function choice(legend, name, options, value, onchange, { disabled = [] } = {}) {
  return el('fieldset', { class: 'choice' }, el('legend', { class: 'sr' }, legend), options.map(([id, label]) =>
    el('label', {}, el('input', { type: 'radio', name, value: id, 'data-key': `${name}:${id}`, checked: id === value, disabled: disabled.includes(id), onchange: () => onchange(id) }), label)));
}

export const notice = (text, kind = '') => el('p', { class: `notice ${kind && `is-${kind}`}`.trim() }, icon(kind === 'bad' ? 'triangle-alert' : kind === 'good' ? 'circle-check' : 'info', 20), el('span', {}, text));

/**
 * A sheet over the page. Closes with Escape, the close button, or a click beside it, and gives the focus back.
 * -> { node, close, closed }; closed is a promise of what close(value) was called with.
 */
export function sheet({ title, cls = '' }, ...content) {
  let done;
  const closed = new Promise((resolve) => { done = resolve; });
  const from = document.activeElement;
  const heading = el('h2', { id: `sheet-${Math.random().toString(36).slice(2)}` }, title);
  const node = el('dialog', { class: `sheet glass ${cls}`.trim(), 'aria-labelledby': heading.id },
    el('div', { class: 'sheet-head' }, heading, el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => close() }, icon('x', 20))),
    el('div', { class: 'sheet-body' }, content));
  let result;
  function close(value) { result = value; node.close(); }
  node.addEventListener('close', () => { node.remove(); from?.focus?.(); done(result); });
  node.addEventListener('click', (event) => { if (event.target === node) close(); });
  document.body.append(node);
  node.showModal();
  return { node, close, closed };
}

/** Asks before something that cannot be taken back. -> true when the person said yes. */
export function confirmBox({ title, text, yes, danger = false }) {
  const box = sheet({ title, cls: 'is-small' },
    el('p', { class: 'soft' }, text),
    el('div', { class: 'row sheet-actions' },
      button(yes, () => box.close(true), { cls: danger ? 'danger' : 'amber' }),
      button('Not now', () => box.close(false))));
  return box.closed.then(Boolean);
}
