// The live preview: a page drawn by the engine inside a frame that is a stranger to the panel.
// The frame cannot read the sign-in, store anything or ask any server; it gets a template and made-up people, nothing else.
import { choice, el, icon } from './dom.js';
import { casesOf, SAMPLE_PHOTOS } from './samples.js';

const SIZES = { phone: { width: 390, height: 780 }, desktop: { width: 1280, height: 800 } };
const STATES = [['closed', 'Closed'], ['open', 'Open'], ['scrolled', 'Scrolled']];
let count = 0;

/**
 * previewPane({ template, registry, categories, assets, category }) -> { node, show(next), close() }
 *   template    a complete spec; pictures kept in the database are named db:<id>
 *   categories  the documents of categories made here, for a template that is for one of them
 *   assets      { pictureId: address } for pictures that are not saved yet
 */
export function previewPane(given) {
  let now = { ...given };
  let chosen = { category: given.category ?? given.template.occasions[0], details: 'usual', state: 'closed', size: 'phone' };
  let ready = false;
  const name = `preview-${count += 1}`;

  const frame = el('iframe', { class: 'preview-frame', title: 'Preview of the invitation', sandbox: 'allow-scripts', src: 'preview.html' });
  const stage = el('div', { class: 'preview-stage' }, frame);
  const post = (type, payload) => frame.contentWindow?.postMessage({ type, payload }, '*');

  function draw() {
    if (!ready) return;
    const { template, registry, categories, assets } = now;
    const category = template.occasions.includes(chosen.category) ? chosen.category : template.occasions[0];
    const cases = casesOf(template, category, registry);
    const { details, lang } = cases.find((one) => one.id === chosen.details) ?? cases[0];
    post('show', { template, details, lang, categories, assets, photos: SAMPLE_PHOTOS });
  }

  // Only this frame is listened to, and only the few things the page of the engine says.
  function hear(event) {
    if (event.source !== frame.contentWindow || typeof event.data !== 'string') return;
    let said;
    try { said = JSON.parse(event.data); } catch { return; }
    if (said?.type === 'frame') { ready = true; draw(); }
    if (said?.type === 'ready' && chosen.state !== 'closed') post(chosen.state);
  }
  window.addEventListener('message', hear);

  function fit() {
    const { width, height } = SIZES[chosen.size];
    const scale = Math.min(1, stage.clientWidth / width);
    Object.assign(frame.style, { width: `${width}px`, height: `${height}px`, transform: `scale(${scale})` });
    stage.style.height = `${Math.round(height * scale)}px`;
    stage.dataset.size = chosen.size;
  }
  const watcher = new ResizeObserver(fit);
  watcher.observe(stage);

  const set = (change, redraw) => { chosen = { ...chosen, ...change }; if (redraw) draw(); else post(chosen.state); fit(); };
  const select = (label, options, value, onchange) => el('label', { class: 'field' }, el('span', {}, label),
    el('select', { class: 'well', onchange: (event) => onchange(event.target.value) }, options.map(([id, text]) => el('option', { value: id, selected: id === value }, text))));
  const categoryName = (id) => (now.registry.has(id) ? now.registry.category(id).label.en : id);
  const tools = el('div', { class: 'preview-tools' });
  function drawTools() {
    const { template, registry } = now;
    tools.replaceChildren(
      template.occasions.length > 1 && select('Made for', template.occasions.map((id) => [id, categoryName(id)]), chosen.category, (category) => set({ category, state: 'closed' }, true)),
      select('Filled in with', casesOf(template, template.occasions[0], registry).map((one) => [one.id, one.label]), chosen.details, (details) => set({ details }, true)),
      el('div', { class: 'row' },
        choice('What the guest sees', `${name}-state`, STATES, chosen.state, (state) => set({ state })),
        choice('Screen', `${name}-size`, [['phone', 'Phone'], ['desktop', 'Desktop']], chosen.size, (size) => set({ size })),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Play the entrance again', onclick: () => { chosen.state = 'closed'; drawTools(); draw(); } }, icon('rotate-ccw', 20))),
    );
  }
  drawTools();

  return {
    node: el('div', { class: 'preview' }, tools, stage),
    show(next) { now = { ...now, ...next }; drawTools(); draw(); },
    close() { window.removeEventListener('message', hear); watcher.disconnect(); },
  };
}
