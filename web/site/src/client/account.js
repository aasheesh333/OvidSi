// /account: pages, guests, Pro, payments and profile of the person who is signed in.

import { el, glyph, show, button, busy } from './lib/dom.js';
import { openSession } from './lib/session.js';
import { signInForm } from './lib/sign-in.js';
import { pagesView } from './lib/my-pages.js';
import { guestsView } from './lib/guests.js';
import { paymentsView } from './lib/payments.js';
import { profileView } from './lib/profile.js';
import { proView } from './lib/pro.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const tabs = $('tabs');
const VIEWS = { pages: pagesView, guests: guestsView, pro: proView, payments: paymentsView, profile: profileView };

let session;
let person = null;
let turn = 0;

/** Answers are kept until something changes, so moving between the tabs costs no more database reads. */
const kept = new Map();
const load = (path) => {
  if (!kept.has(path)) kept.set(path, session.api('GET', path).catch((error) => { kept.delete(path); throw error; }));
  return kept.get(path);
};
const forget = (...paths) => paths.forEach((path) => kept.delete(path));

const waiting = (text) => el('p', { class: 'waiting', role: 'status' }, el('i', { class: 'spin', 'aria-hidden': 'true' }), text);

function notice(title, text, action) {
  return el('div', { class: 'card glass' }, el('h1', {}, title), el('p', { class: 'under' }, text), action && el('div', { class: 'do' }, action));
}

function mark(tab) {
  const links = [...tabs.querySelectorAll('a')];
  links.forEach((link) => (link.dataset.tab === tab ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current')));
  const current = links.find((link) => link.dataset.tab === tab);
  if (current) Object.assign($('thumb').style, { width: `${current.offsetWidth}px`, height: `${current.offsetHeight}px`, transform: `translate(${current.offsetLeft}px, ${current.offsetTop}px)` });
}

async function route() {
  if (!person) return;
  const [name, id = ''] = location.hash.slice(1).split('/');
  const tab = Object.hasOwn(VIEWS, name) ? name : 'pages';
  const mine = turn += 1;
  tabs.hidden = false;
  mark(tab === 'guests' ? 'pages' : tab);
  const place = el('div', { class: 'scene' }, waiting('One moment'));
  view.replaceChildren(place);
  const context = { session, person, load, forget, id: decodeURIComponent(id), again: route };
  try {
    const content = await VIEWS[tab](context);
    if (mine !== turn) return;
    show(place, content);
    if (mine > 1) scrollTo({ top: 0 });
  } catch (error) {
    if (mine === turn) show(place, notice('This did not work', error.message, button('Try again', (event) => busy(event.currentTarget, 'Trying', route), { before: 'refresh-cw' })));
  }
}

function signIn() {
  tabs.hidden = true;
  turn += 1;
  show(view, el('div', { class: 'card glass' }, el('h1', {}, 'Your account'), el('p', { class: 'under' }, 'Sign in with the same Google or email account as in the app.'), signInForm(session.auth)));
}

async function start() {
  session = await openSession();
  if (!session.auth) {
    show(view, notice('Not available yet', 'Signing in on the website is not possible at the moment. Your pages keep working, and you can manage them in the app.', el('a', { class: 'btn clear', href: '/' }, 'Go to the home page')));
    return;
  }
  session.auth.watch((user) => {
    person = user;
    kept.clear();
    if (user) route(); else signIn();
  });
}
addEventListener('hashchange', route);
addEventListener('resize', () => { if (!tabs.hidden) mark(tabs.querySelector('[aria-current]')?.dataset.tab); });
const open = () => start().catch((error) => show(view, notice('This did not work', error.message, button('Try again', (event) => busy(event.currentTarget, 'Trying', open), { before: 'refresh-cw' }))));
open();
