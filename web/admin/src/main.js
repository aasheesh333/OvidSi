// The admin panel of OvidSi: templates, categories and settings, for the owner.
// It asks the server for the sign-in settings, lets a person sign in, and asks the database whether she is an admin.
// The rules of the database decide; nothing here can give anybody more than they allow.
import { confirmBox, el, icon, say } from './lib/dom.js';
import { createRegistry } from './lib/engine.js';
import { unsaved } from './lib/work.js';
import { categoriesScreen, categoryEditor } from './screens/categories.js';
import { closedDoor, mark, signInScreen, stuck } from './screens/door.js';
import { importScreen } from './screens/import.js';
import { settingsScreen } from './screens/settings.js';
import { templatesScreen } from './screens/templates.js';

const app = document.getElementById('app');
const SECTIONS = [['templates', 'Templates', 'sparkles'], ['categories', 'Categories', 'tags'], ['settings', 'Settings', 'sliders']];
const show = (...nodes) => { app.replaceChildren(...nodes); };
// Whichever panel is open follows the address. Signing out and in again opens a new one.
let onHash = () => {};
window.addEventListener('hashchange', () => onHash());

const replaced = (list, id, document) => [...list.filter((one) => one.id !== id), ...(document ? [document] : [])];

/** What the panel has read from the database, kept while it is open and brought up to date after every save. */
function makeData(store) {
  const data = {
    templates: [], categories: [],
    load: async () => { [data.templates, data.categories] = await Promise.all([store.templates(), store.categories()]); },
    /** With drafts too: the owner works with everything she has made. */
    registry: () => createRegistry(data.categories),
    /** Reads one document again after it was saved or deleted, so the list costs nothing more. */
    refreshTemplate: async (id) => { data.templates = replaced(data.templates, id, await store.template(id)); },
    refreshCategory: async (id) => { data.categories = replaced(data.categories, id, await store.category(id)); },
  };
  return data;
}

function panel({ auth, store, person }) {
  const data = makeData(store);
  const main = el('main', { id: 'main', tabindex: '-1' });
  const links = SECTIONS.map(([id, label, glyph]) => el('a', { href: `#/${id}`, 'data-section': id }, icon(glyph, 22), el('span', {}, label)));
  let leave = () => {};
  let shown = '';

  const go = (hash, again = false) => { if (location.hash === hash) route(again); else location.hash = hash; };

  async function route(again = false) {
    const [section = 'templates', item = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    const place = `${section}/${item}`;
    if (shown && shown !== place && unsaved.what() && !await confirmBox({ title: 'Leave without saving?', text: unsaved.what(), yes: 'Leave', danger: true })) { history.replaceState(null, '', `#/${shown.replace(/\/$/, '')}`); return; }
    leave();
    const context = { data, store, go };
    const made = section === 'categories' ? (item ? categoryEditor({ ...context, id: item }) : categoriesScreen(context))
      : section === 'settings' ? settingsScreen(context)
        : item === 'new' ? importScreen(context) : templatesScreen({ ...context, open: item });
    const { node, leave: after = () => {} } = made instanceof Node ? { node: made } : made;
    leave = after;
    const moved = shown && shown.split('/')[0] !== section;
    shown = place;
    for (const link of links) { if (link.dataset.section === (SECTIONS.some(([id]) => id === section) ? section : 'templates')) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); }
    main.replaceChildren(node);
    document.title = `${node.querySelector('h1')?.textContent ?? 'OvidSi'} · OvidSi admin`;
    window.scrollTo(0, 0);
    if (moved || again) main.focus({ preventScroll: true });
  }

  show(el('div', { class: 'shell' },
    el('header', { class: 'top' },
      el('a', { class: 'brand', href: '#/templates' }, mark(), el('span', {}, 'OvidSi'), el('small', {}, 'admin')),
      el('div', { class: 'who' }, el('span', { class: 'who-mail' }, person.email),
        el('button', { type: 'button', class: 'link', onclick: async () => { if (unsaved.what() && !await confirmBox({ title: 'Sign out without saving?', text: unsaved.what(), yes: 'Sign out', danger: true })) return; auth.signOut(); } }, icon('log-out', 18), el('span', {}, 'Sign out')))),
    el('nav', { class: 'rail glass', 'aria-label': 'Sections' }, links),
    main));
  main.replaceChildren(el('p', { class: 'boot', role: 'status' }, 'Reading the templates'));
  onHash = () => route();
  data.load().then(() => route(), (error) => main.replaceChildren(el('div', { class: 'screen is-narrow stack' }, el('h1', {}, 'The panel could not read the database'), el('p', { class: 'soft', role: 'alert' }, error.message),
    el('button', { type: 'button', class: 'btn amber', onclick: () => location.reload() }, 'Try again'))));
}

async function start() {
  let config;
  try {
    const response = await fetch('/v1/site-config', { signal: AbortSignal.timeout(20_000) });
    // A server that does not know the settings yet answers 404, or without the firebase part.
    config = response.ok ? await response.json() : response.status === 404 ? {} : null;
  } catch {
    config = null;
  }
  if (!config) { show(stuck('OvidSi could not be reached', 'Please check your connection and try again.', () => location.reload())); return; }
  if (!config.firebase) { show(stuck('Sign-in is not set up yet', 'The server does not know the sign-in settings of Firebase yet. Once they are set there, this page lets you in. Nothing is wrong with your account.')); return; }

  let firebase;
  try {
    firebase = (await import('./lib/firebase.js')).start(config.firebase);
  } catch {
    show(stuck('The sign-in could not be loaded', 'Please check your connection and try again.', () => location.reload()));
    return;
  }
  const { auth, store } = firebase;
  let current = 0;
  auth.watch(async (person) => {
    const turn = current += 1;
    onHash = () => {};
    unsaved.clear('import');
    if (!person) { show(signInScreen(auth)); return; }
    show(el('p', { class: 'boot', role: 'status' }, 'Opening the panel'));
    let admin;
    try {
      admin = await store.isAdmin();
    } catch (error) {
      if (turn === current) show(stuck('The panel could not be opened', error.message, () => location.reload()));
      return;
    }
    if (turn !== current) return;
    if (admin) panel({ auth, store, person }); else show(closedDoor(auth, person));
  });
}

start().catch((error) => { console.error(error); say('Something went wrong while the panel opened. Please load the page again.', true); });
