// Categories: the kinds of celebration. The list, and an editor with a live preview of the form and of a page.
import { listOf } from '../lib/catalogue.js';
import { busy, button, choice, confirmBox, el, icon, notice, say } from '../lib/dom.js';
import { CATALOG, createRegistry, FIELDS, FORM_GROUPS, normalizeCategory, REGISTRY, validateCategory } from '../lib/engine.js';
import { previewPane } from '../lib/preview.js';
import { kept } from '../lib/work.js';

const LOCKED = ['name1', 'date'];
const HOSTS = [['single', 'One name'], ['couple', 'Two names'], ['single,couple', 'Either, mostly one'], ['couple,single', 'Either, mostly two']];
// Where each word stands on the page. A word without a line here is shown under its own name.
const WORDS = {
  headline: 'Under the names', lead: 'Above the date', until: 'Above the countdown', today: 'On the day itself', invitation: 'What the invitation is called',
  families: 'Above the hosts', story: 'Title of the story', schedule: 'Title of the plan', gallery: 'Title of the photos', film: 'Title of the film', filmText: 'Line under the film title',
  rsvp: 'Question of the reply form', message: 'Label of the message box', messageHint: 'Inside the empty message box', thanksYes: 'After a yes', thanksNo: 'After a no', past: 'After the day', dress: 'Title of the dress code',
};
const FIRST_WORDS = ['headline', 'lead', 'until', 'today', 'invitation'];
const clone = (value) => JSON.parse(JSON.stringify(value));
const idFrom = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '').slice(0, 32);
const badge = (label) => el('span', { class: 'badge', 'aria-hidden': 'true' }, [...label.en.trim()][0]?.toUpperCase() ?? '?');

/** Every category the panel knows: [{ id, category, builtIn, stored, status }], in the order of the app. */
export function categoryList(documents) {
  const stored = new Map(documents.map((document) => [document.id, document]));
  const all = createRegistry(documents).categories;
  return all.map((category) => {
    const document = stored.get(category.id) ?? null;
    return { id: category.id, category, builtIn: REGISTRY.has(category.id), stored: document, status: document?.status ?? 'live' };
  });
}

export function categoriesScreen({ data, go }) {
  const list = categoryList(data.categories);
  const uses = (id) => listOf(data.templates).filter((entry) => entry.spec.occasions.includes(id)).length;
  const groupName = (id) => REGISTRY.groups.find((group) => group.id === id)?.label.en ?? id;
  return el('div', { class: 'screen' },
    el('div', { class: 'screen-head' },
      el('div', {}, el('h1', {}, 'Categories'), el('p', { class: 'soft' }, 'The kinds of celebration people can choose. Each one has its own form and its own words on the page.')),
      button('Add a category', () => go('#/categories/new'), { cls: 'amber', glyph: 'plus' })),
    el('ul', { class: 'rows' }, list.map(({ id, category, builtIn, stored, status }) => el('li', {}, el('a', { class: 'rowlink', href: `#/categories/${id}` },
      badge(category.label),
      el('span', { class: 'grow' }, el('span', { class: 'rowlink-name' }, category.label.en, el('span', { class: 'quiet', lang: 'hi' }, ` · ${category.label.hi}`)),
        el('span', { class: 'rowlink-meta' }, `${groupName(category.group)} · ${uses(id)} ${uses(id) === 1 ? 'template' : 'templates'}`)),
      el('span', { class: 'row' },
        builtIn && !stored && el('span', { class: 'pill plain' }, 'Built in'),
        builtIn && stored && el('span', { class: 'pill plain' }, status === 'live' ? 'Built in, changed' : 'Built in, draft of changes'),
        !builtIn && el('span', { class: `pill ${status === 'live' ? 'is-live' : ''}` }, el('i'), status === 'live' ? 'Live' : 'Draft')),
      icon('chevron-right', 20))))));
}

function formPreview(form, lang) {
  const text = (label) => label?.[lang] ?? label?.en ?? '';
  const field = (one) => {
    const label = el('span', { class: 'fp-label' }, text(one.label), one.required && el('em', {}, lang === 'hi' ? 'ज़रूरी' : 'needed'));
    if (one.type === 'toggle') return el('div', { class: 'fp-field is-toggle' }, label, el('span', { class: 'fp-switch' }));
    if (one.type === 'choice') return el('div', { class: 'fp-field' }, label, el('div', { class: 'fp-options' }, (one.options ?? []).map((option) => el('span', {}, text(option.label)))));
    if (one.type === 'photo' || one.type === 'photos') return el('div', { class: 'fp-field' }, label, el('div', { class: 'fp-photos' }, Array.from({ length: one.type === 'photos' ? 3 : 1 }, () => el('span'))));
    if (one.type === 'events') return el('div', { class: 'fp-field' }, label, el('div', { class: 'fp-options' }, form.eventSuggestions.map((event) => el('span', {}, text(event.title)))));
    return el('div', { class: 'fp-field' }, label, el('span', { class: `fp-input ${one.type === 'longtext' ? 'is-long' : ''}` }, one.example), one.hint && el('span', { class: 'hint' }, one.hint));
  };
  return el('div', { class: 'form-preview', inert: true }, form.sections.map((section) =>
    el('section', {}, el('h4', {}, text(section.title)), section.hint && el('p', { class: 'hint' }, section.hint), section.fields.map(field))));
}

export function categoryEditor({ data, store, go, id }) {
  const isNew = id === 'new';
  const existing = isNew ? null : categoryList(data.categories).find((one) => one.id === id);
  if (!isNew && !existing) return { node: el('div', { class: 'screen' }, el('h1', {}, 'This category is not here'), el('a', { class: 'link', href: '#/categories' }, icon('arrow-left', 18), 'All categories')) };

  const last = Math.max(...categoryList(data.categories).map((one) => one.category.order));
  const fresh = () => clone(isNew ? { ...normalizeCategory({ id: 'new_category', hosts: ['single'], order: Math.min(last + 10, 100000), icon: 'party-popper', group: 'other' }), id: '', label: { en: '', hi: '' } } : existing.category);
  const draftName = `category:${id}`;
  const earlier = kept.read(draftName);
  let value = earlier?.value ?? fresh();
  let idTouched = !isNew || Boolean(earlier);
  let wordsTouched = new Set(earlier?.words ?? []);
  let look = { what: 'form', lang: 'en', hosts: value.hosts[0] };
  let pane = null;
  let later;

  const problems = el('div', { class: 'stack', role: 'status' });
  const preview = el('div', { class: 'stack' });
  const actions = el('div', { class: 'row' });
  const restored = el('div', {});
  const complete = () => normalizeCategory(value);
  const others = () => data.categories.filter((one) => one.id !== value.id);

  function changed(redrawPreview = true) {
    kept.write(draftName, { value, words: [...wordsTouched] });
    const found = validateCategory(value);
    if (isNew && categoryList(data.categories).some((one) => one.id === value.id)) found.unshift(`There is a category with the short name "${value.id}" already. Choose another.`);
    problems.replaceChildren(found.length ? el('section', { class: 'findings is-bad' }, el('h3', {}, icon('triangle-alert', 20), found.length === 1 ? 'One thing is missing' : `${found.length} things are missing`), el('ol', {}, found.slice(0, 8).map((line) => el('li', {}, el('p', {}, line))))) : notice('Ready to be saved.', 'good'));
    for (const node of actions.querySelectorAll('button')) node.disabled = found.length > 0;
    clearTimeout(later);
    if (redrawPreview) later = setTimeout(drawPreview, 350);
  }

  // ---- the preview ----
  function templateFor(category) {
    const fits = (spec) => category.hosts.includes(spec.hosts);
    const made = listOf(data.templates).find((entry) => entry.spec.occasions.includes(category.id) && fits(entry.spec))?.spec;
    return { ...(made ?? CATALOG.find((spec) => spec.hosts === look.hosts && spec.tier === 'free') ?? CATALOG.find(fits) ?? CATALOG[0]), occasions: [category.id] };
  }
  function drawPreview() {
    const category = complete();
    if (!category.hosts.includes(look.hosts)) look.hosts = category.hosts[0];
    const registry = createRegistry([...others(), category]);
    const tools = el('div', { class: 'row' },
      choice('Preview of', 'look-what', [['form', 'The form'], ['page', 'A page']], look.what, (what) => { look.what = what; drawPreview(); }),
      look.what === 'form' && choice('Language', 'look-lang', [['en', 'English'], ['hi', 'हिन्दी']], look.lang, (lang) => { look.lang = lang; drawPreview(); }),
      category.hosts.length > 1 && choice('Names', 'look-hosts', [['single', 'One name'], ['couple', 'Two names']], look.hosts, (hosts) => { look.hosts = hosts; drawPreview(); }));
    if (look.what === 'form') {
      pane?.close();
      pane = null;
      preview.replaceChildren(tools, formPreview(registry.form(category.id, look.hosts), look.lang));
      return;
    }
    const given = { template: { ...templateFor(category), hosts: look.hosts }, registry, categories: [...others(), category], category: category.id };
    if (pane) pane.show(given); else pane = previewPane(given);
    preview.replaceChildren(tools, pane.node);
  }

  // ---- the editor ----
  const input = (label, read, write, { hint, length, lang, type = 'text', list, ...more } = {}) => el('label', { class: 'field' }, el('span', {}, label),
    el('input', { class: 'well', type, value: read(), maxlength: length, lang, list, autocomplete: 'off', ...more, oninput: (event) => { write(event.target.value, event.target); changed(); } }),
    hint && el('small', {}, hint));
  const shortName = input('Short name in addresses', () => value.id, (text) => { value.id = text; idTouched = true; },
    { length: 32, pattern: '[a-z][a-z0-9_]{1,31}', disabled: !isNew, spellcheck: 'false', hint: isNew ? 'Lowercase letters, digits and _. It can never be changed later.' : 'This never changes.' });

  const names = el('section', { class: 'panel stack' }, el('h2', {}, 'Its name'),
    el('div', { class: 'pair' },
      input('Name in English', () => value.label.en, (text) => { value.label.en = text; if (!idTouched) { value.id = idFrom(text); shortName.querySelector('input').value = value.id; } }, { length: 40, placeholder: 'Kitty party' }),
      input('Name in Hindi', () => value.label.hi, (text) => { value.label.hi = text; }, { length: 40, lang: 'hi', placeholder: 'किटी पार्टी' })),
    shortName,
    el('div', { class: 'pair' },
      el('label', { class: 'field' }, el('span', {}, 'Shown in the gallery under'),
        el('select', { class: 'well', onchange: (event) => { value.group = event.target.value; changed(); } }, REGISTRY.groups.map((group) => el('option', { value: group.id, selected: group.id === value.group }, group.label.en)))),
      input('Icon', () => value.icon, (text) => { value.icon = text.trim(); }, { length: 40, list: 'icon-names', spellcheck: 'false', hint: 'The name of a Lucide icon, such as party-popper. The app draws it.' })),
    el('datalist', { id: 'icon-names' }, [...new Set(REGISTRY.categories.map((category) => category.icon))].map((name) => el('option', { value: name }))),
    el('div', { class: 'pair' },
      el('div', { class: 'field' }, el('span', { class: 'label' }, 'Whose name is on it'),
        choice('Whose name is on it', 'hosts', HOSTS, value.hosts.join(','), (hosts) => {
          value.hosts = hosts.split(',');
          // A new category starts with the words that fit one name or two, until the owner writes her own.
          if (isNew) for (const lang of ['en', 'hi']) for (const [key, word] of Object.entries(normalizeCategory({ id: 'x', hosts: value.hosts }).copy[lang])) if (!wordsTouched.has(`${lang}.${key}`)) value.copy[lang][key] = word;
          drawWords();
          changed();
        })),
      input('Place in the list', () => value.order, (text) => { value.order = text === '' ? NaN : Number(text); }, { type: 'number', min: 0, max: 100000, step: 1, inputmode: 'numeric', hint: 'A smaller number comes first. Birthday has 90, Party 100.' })));

  const stateOf = (field) => (value.form.required.includes(field) ? 'required' : value.form.optional.includes(field) ? 'asked' : 'off');
  function setField(field, state) {
    const place = (list) => FIELDS.map((one) => one.id).filter((one) => (one === field ? false : list.includes(one)));
    value.form.required = place(value.form.required);
    value.form.optional = place(value.form.optional);
    if (state !== 'off') {
      const list = state === 'required' ? 'required' : 'optional';
      value.form[list] = FIELDS.map((one) => one.id).filter((one) => one === field || value.form[list].includes(one));
    }
    changed();
  }
  const asks = el('section', { class: 'panel stack' }, el('h2', {}, 'What the form asks'),
    el('p', { class: 'soft' }, 'The first name and the date are always needed. A switch turns a part of the page on or off and can only be asked.'),
    FORM_GROUPS.map((group) => el('fieldset', { class: 'asks' }, el('legend', {}, group.label.en),
      FIELDS.filter((field) => field.group === group.id).map((field) => el('div', { class: 'ask' },
        el('span', { class: 'ask-name' }, field.label.en, field.hosts === 'couple' && el('small', {}, 'with two names')),
        choice(field.label.en, `ask-${field.id}`, [['required', 'Needed'], ['asked', 'Asked'], ['off', 'Not asked']], stateOf(field.id), (state) => setField(field.id, state),
          { disabled: LOCKED.includes(field.id) ? ['asked', 'off'] : field.type === 'toggle' ? ['required'] : [] }))))));

  const words = el('section', { class: 'panel stack' });
  function drawWords() {
    const keys = [...new Set([...FIRST_WORDS, ...Object.keys(value.copy.en), ...Object.keys(value.copy.hi)])].filter((key) => key !== 'headlineWithAge');
    const row = (key) => el('div', { class: 'word' }, el('h3', {}, WORDS[key] ?? key),
      el('div', { class: 'pair' }, ['en', 'hi'].map((lang) => input(lang === 'en' ? 'English' : 'Hindi', () => value.copy[lang][key] ?? '', (text) => { value.copy[lang][key] = text; wordsTouched.add(`${lang}.${key}`); }, { length: key === 'headline' ? 80 : 120, lang }))));
    words.replaceChildren(el('h2', {}, 'Words on the page'),
      el('p', { class: 'soft' }, 'What a guest reads around the names, the date and the reply form.'),
      keys.filter((key) => FIRST_WORDS.includes(key)).map(row),
      el('details', {}, el('summary', {}, 'More words'), el('div', { class: 'stack' }, keys.filter((key) => !FIRST_WORDS.includes(key)).map(row))));
  }
  drawWords();

  async function save(node, status) {
    try {
      await busy(node, status === 'live' ? 'Making it live' : 'Saving the draft', async () => {
        const category = complete();
        await store.saveCategory(category, status, existing?.stored ?? null);
        await data.refreshCategory(category.id);
      });
    } catch (error) {
      say(error.message, true);
      return;
    }
    kept.drop(draftName);
    say(status === 'live' ? `${value.label.en} is live` : `${value.label.en} is saved as a draft`);
    go('#/categories');
  }
  const remove = (question, done) => async () => {
    if (!await confirmBox(question)) return;
    try {
      await store.removeCategory(id);
      await data.refreshCategory(id);
    } catch (error) {
      say(error.message, true);
      return;
    }
    kept.drop(draftName);
    say(done);
    go('#/categories');
  };
  actions.append(
    button(existing?.builtIn ? 'Save and use it' : 'Make it live', (event) => save(event.currentTarget, 'live'), { cls: 'amber' }),
    button('Save as a draft', (event) => save(event.currentTarget, 'draft')));

  if (earlier) {
    restored.append(notice(el('span', {}, 'What you changed here earlier was kept on this computer and is back. ',
      el('button', { type: 'button', class: 'link inline', onclick: () => { kept.drop(draftName); go(`#/categories/${id}`, true); } }, 'Throw it away')), 'info'));
  }

  const name = isNew ? 'A new category' : existing.category.label.en;
  const node = el('div', { class: 'screen' },
    el('div', { class: 'screen-head' }, el('div', {},
      el('a', { class: 'link back', href: '#/categories' }, icon('arrow-left', 18), 'Categories'),
      el('h1', {}, name),
      existing?.builtIn && el('p', { class: 'soft' }, existing.stored ? 'Built in, with your changes.' : 'Built in. What you save here takes the place of the built-in words and form.'))),
    restored,
    el('div', { class: 'editor-grid' },
      el('div', { class: 'stack' }, names, asks, words,
        el('section', { class: 'panel stack' }, el('h2', {}, 'Save it'),
          el('p', { class: 'soft' }, 'A live category reaches the app within about half an hour. What you type is kept on this computer until you save.'),
          problems, actions,
          el('div', { class: 'row detail-end' },
            existing?.builtIn && existing.stored && button('Back to the built-in one', remove({ title: 'Undo your changes?', text: `${name} gets its built-in form and words back.`, yes: 'Undo my changes' }, `${name} is as it was built`), { cls: 'small', glyph: 'rotate-ccw' }),
            existing && !existing.builtIn && button('Delete', remove({ title: `Delete ${name}?`, text: 'Invitations made for it stay and are shown as general invitations. Templates made for it stay too.', yes: 'Delete it', danger: true }, `${name} is deleted`), { cls: 'small danger', glyph: 'trash' })))),
      el('aside', { class: 'panel stack editor-preview', 'aria-label': 'Preview' }, el('h2', {}, 'Preview'), preview)));
  changed(false);
  drawPreview();
  return { node, leave: () => { pane?.close(); clearTimeout(later); } };
}
