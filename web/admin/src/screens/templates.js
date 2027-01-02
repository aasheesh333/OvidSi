// Templates: every built-in and imported one, with search and filters, and a sheet to change one.
import { changeOf, find, listOf, moved, STATES } from '../lib/catalogue.js';
import { button, choice, confirmBox, el, icon, notice, say, sheet } from '../lib/dom.js';
import { poster } from '../lib/poster.js';
import { previewPane } from '../lib/preview.js';

// What was searched for stays while the owner looks at a template and comes back.
const filter = { search: '', category: '', tier: '', state: '' };
const ADDED_LIMIT = 100;

const stateOf = (entry) => STATES.find((state) => state.id === entry.state);
const statePill = (entry) => entry.state !== 'live' && el('span', { class: 'pill card-state' }, el('i'), stateOf(entry).label);

export function templatesScreen({ data, store, go, open }) {
  const registry = data.registry();
  const count = el('p', { class: 'soft', role: 'status' });
  const grid = el('ul', { class: 'cards' });
  const empty = el('div', { class: 'empty', hidden: true },
    el('p', {}, 'No template fits what you are looking for.'),
    button('Show all templates', () => { Object.assign(filter, { search: '', category: '', tier: '', state: '' }); drawTools(); draw(); }, { cls: 'small' }));
  const tools = el('div', { class: 'tools' });

  const all = () => listOf(data.templates);
  const shown = () => find(all(), filter, registry);
  const categoryNames = (spec) => spec.occasions.map((id) => (registry.has(id) ? registry.category(id).label.en : id)).join(', ');

  function card(entry) {
    const { spec } = entry;
    return el('li', {}, el('button', { type: 'button', class: 'card', 'data-id': entry.id, onclick: () => openSheet(entry.id) },
      el('span', { class: 'card-art' }, poster(entry, registry), statePill(entry), spec.tier === 'pro' && el('span', { class: 'pill gold card-tier' }, icon('crown', 13, 2.2), 'Pro')),
      el('span', { class: 'card-name' }, spec.name),
      el('span', { class: 'card-meta' }, `${categoryNames(spec)} · ${spec.tier === 'pro' ? 'Pro' : 'Free'}${entry.builtIn ? '' : ' · Imported'}`),
      entry.state !== 'live' && el('span', { class: 'sr' }, `, ${stateOf(entry).label}`)));
  }

  function draw() {
    const list = shown();
    const total = all().length;
    grid.replaceChildren(...list.map(card));
    empty.hidden = list.length > 0;
    count.textContent = list.length === total ? `${total} templates` : `${list.length} of ${total} templates`;
  }

  function drawTools() {
    const used = new Set(all().flatMap((entry) => entry.spec.occasions));
    const categories = registry.categories.filter((category) => used.has(category.id));
    tools.replaceChildren(
      el('label', { class: 'search' }, el('span', { class: 'sr' }, 'Search templates'), icon('search', 20),
        el('input', { class: 'well', type: 'search', placeholder: 'Search by name or category', value: filter.search, autocomplete: 'off', oninput: (event) => { filter.search = event.target.value; draw(); } })),
      el('label', { class: 'pick' }, el('span', { class: 'sr' }, 'Category'),
        el('select', { class: 'well', onchange: (event) => { filter.category = event.target.value; draw(); } },
          el('option', { value: '' }, 'Every category'), categories.map((category) => el('option', { value: category.id, selected: category.id === filter.category }, category.label.en)))),
      choice('Free or Pro', 'tier', [['', 'All'], ['free', 'Free'], ['pro', 'Pro']], filter.tier, (tier) => { filter.tier = tier; draw(); }),
      choice('In the gallery or not', 'state', [['', 'All'], ['live', 'Live'], ['draft', 'Draft'], ['hidden', 'Hidden']], filter.state, (state) => { filter.state = state; draw(); }),
    );
  }

  /** Stores one change and shows it at once. */
  async function save(entry, change) {
    const { spec, status } = changeOf(entry, change);
    await store.saveTemplate(spec, status, entry.stored);
    await data.refreshTemplate(entry.id);
  }

  function openSheet(id) {
    const current = () => all().find((entry) => entry.id === id);
    if (!current()) { say('That template is not here any more.', true); history.replaceState(null, '', '#/templates'); return; }
    let pane = null;
    const body = el('div', { class: 'detail' });
    const box = sheet({ title: current().spec.name, cls: 'is-wide' }, body);
    // The address names the open template, so that it can be sent to somebody or opened again.
    history.replaceState(null, '', `#/templates/${id}`);
    box.closed.then(() => { pane?.close(); if (location.hash === `#/templates/${id}`) history.replaceState(null, '', '#/templates'); draw(); });

    /** Runs one change, says how it went, and shows the template as it is now. The focus stays where it was. */
    async function act(work, done) {
      const key = document.activeElement?.dataset?.key;
      body.setAttribute('aria-busy', 'true');
      for (const control of body.querySelectorAll('button, input')) control.disabled = true;
      try {
        await work();
        say(done);
      } catch (error) {
        say(error.message, true);
      }
      body.removeAttribute('aria-busy');
      if (!current()) { box.close(); return; }
      drawBody();
      (body.querySelector(`[data-key="${key}"]:not(:disabled)`) ?? box.node.querySelector('.icon-btn')).focus();
    }

    function drawBody() {
      const entry = current();
      const { spec } = entry;
      const list = shown().some((one) => one.id === id) ? shown() : all();
      const place = list.findIndex((one) => one.id === id);
      const move = (step, label, glyph) => el('button', {
        type: 'button', class: 'icon-btn', 'aria-label': label, 'data-key': label, disabled: !moved(list, id, step).length,
        onclick: () => act(async () => {
          for (const { id: other, order } of moved(list, id, step)) await save(all().find((one) => one.id === other), { order });
        }, step < 0 ? 'Moved one place earlier' : 'Moved one place later'),
      }, icon(glyph, 20));

      const gallery = el('input', {
        type: 'checkbox', role: 'switch', 'data-key': 'gallery', checked: entry.state === 'live', 'aria-labelledby': `gallery-${id}`,
        onchange: ({ target: { checked } }) => act(() => save(entry, { state: checked ? 'live' : 'hidden' }), checked ? `${spec.name} is in the gallery` : entry.builtIn ? `${spec.name} is hidden` : `${spec.name} is a draft now`),
      });
      const seeIt = pane?.node ?? button('See it as a page', () => {
        pane = previewPane({ template: spec, registry, categories: data.categories });
        seeIt.replaceWith(pane.node);
      }, { cls: 'small', glyph: 'eye', 'data-key': 'see' });
      pane?.show({ template: spec });
      const remove = (question, done) => async () => {
        if (!await confirmBox(question)) return;
        act(async () => { await store.removeTemplate(id); await data.refreshTemplate(id); }, done);
      };

      body.replaceChildren(
        el('div', { class: 'detail-art' }, poster(entry, registry)),
        el('div', { class: 'stack' },
          el('p', { class: 'soft' }, spec.subtitle),
          el('dl', { class: 'facts' },
            el('dt', {}, 'Made for'), el('dd', {}, categoryNames(spec)),
            el('dt', {}, 'Comes from'), el('dd', {}, entry.builtIn ? (entry.stored ? 'Built into the website, with your changes' : 'Built into the website') : 'Imported here'),
            el('dt', {}, 'Kind'), el('dd', {}, spec.kind === 'custom' ? 'Its own page' : 'A scene')),

          el('div', { class: 'setting' }, el('div', {}, el('h3', {}, 'Free or Pro'), el('p', { class: 'hint' }, 'A Pro template is for accounts with OvidSi Pro.')),
            choice('Free or Pro', `tier-${id}`, [['free', 'Free'], ['pro', 'Pro']], spec.tier, (tier) => act(() => save(entry, { tier }), tier === 'pro' ? `${spec.name} is Pro now` : `${spec.name} is free now`))),

          el('div', { class: 'setting' }, el('div', {}, el('h3', { id: `gallery-${id}` }, 'In the gallery'),
            el('p', { class: 'hint' }, entry.builtIn ? 'Off hides it from the app and the website. Whoever already uses it keeps it.' : 'Off makes it a draft that only you can see.')),
          el('label', { class: 'switch' }, gallery)),

          el('div', { class: 'setting' }, el('div', {}, el('h3', {}, 'Place in the gallery'), el('p', { class: 'hint' }, `Number ${place + 1} of ${list.length}${list.length === all().length ? '' : ' in this view'}.`)),
            el('div', { class: 'row' }, move(-1, 'Move earlier', 'arrow-up'), move(1, 'Move later', 'arrow-down'))),

          seeIt,

          el('div', { class: 'row detail-end' },
            !entry.builtIn && button('Bring a new version', () => { box.close(); go('#/templates/new'); }, { cls: 'small', glyph: 'upload' }),
            entry.builtIn && entry.stored && button('Back to how it was built',
              remove({ title: 'Undo your changes?', text: `${spec.name} goes back into the gallery with the tier and the place it was built with.`, yes: 'Undo my changes' }, `${spec.name} is as it was built`),
              { cls: 'small', glyph: 'rotate-ccw' }),
            !entry.builtIn && button('Delete',
              remove({ title: `Delete ${spec.name}?`, text: 'It leaves the gallery for good. Invitations that are already published with it keep working.', yes: 'Delete it', danger: true }, `${spec.name} is deleted`),
              { cls: 'small danger', glyph: 'trash' })),
        ),
      );
    }
    drawBody();
  }

  drawTools();
  draw();
  const added = data.templates.length;
  const node = el('div', { class: 'screen' },
    el('div', { class: 'screen-head' },
      el('div', {}, el('h1', {}, 'Templates'), count),
      button('Import a template', () => go('#/templates/new'), { cls: 'amber', glyph: 'upload' })),
    added > ADDED_LIMIT * 0.8 && notice(`${added} templates are kept in the database, changed built-in ones included. The app reads them in one go, and about ${ADDED_LIMIT} fit.`),
    tools, grid, empty);
  if (open) queueMicrotask(() => openSheet(open));
  return node;
}
