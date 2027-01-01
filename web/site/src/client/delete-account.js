// /delete-account. Signing in again a moment before is asked for by the server as well.

import './back.js';
import { busy, button, el, glyph, show } from './lib/dom.js';
import { openSession } from './lib/session.js';
import { signInForm } from './lib/sign-in.js';

const view = document.getElementById('view');
// The server wants a sign-in of the last five minutes. One minute is left for reading and pressing.
const FRESH = 4 * 60;
const MOST_STEPS = 40;

let session;
let gone = false;
/** True once somebody has signed in on this very page; the clock of the device is not asked again after that. */
let proved = false;

const heading = (title, text) => [el('h2', {}, title), text && el('p', { class: 'under' }, text)];
const failure = (error, again) => show(view, heading('This did not work', error.message), el('div', { class: 'do' }, button('Try again', (event) => busy(event.currentTarget, 'Trying', again), { before: 'refresh-cw' })));

function signIn() {
  proved = true;
  show(view, heading('First, sign in', 'So that nobody else can delete your account.'), signInForm(session.auth));
}

function provePerson(person) {
  show(view, heading('Please sign in once more', `You are signed in as ${person.email}. For your safety we ask again before deleting.`), signInForm(session.auth, { known: person, done: () => { proved = true; ask(person); } }), other());
}

const other = () => el('button', { type: 'button', class: 'link', onclick: () => session.auth.signOut() }, 'Use another account');

async function begin(person) {
  if (proved || await session.auth.age().catch(() => Infinity) < FRESH) ask(person); else provePerson(person);
}

/** A large account is deleted in steps: the server says not_finished until nothing is left. */
async function deleteAll() {
  for (let step = 0; step < MOST_STEPS; step += 1) {
    try {
      await session.api('POST', '/v1/account/delete');
      return;
    } catch (error) {
      if (error.code !== 'not_finished') throw error;
    }
  }
  throw new Error('There is a lot to delete, and it is taking long.');
}

function ask(person) {
  const sure = el('input', { type: 'checkbox', required: true });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const go = button('Delete my account', null, { type: 'submit', cls: 'danger wide', before: 'trash-2' });
  const form = el('form', { class: 'sure', onsubmit: (event) => {
    event.preventDefault();
    problem.textContent = '';
    busy(go, 'Deleting, please wait', async () => {
      try {
        gone = true;
        await deleteAll();
        await session.auth.signOut().catch(() => {});
        done();
      } catch (error) {
        gone = false;
        if (error.code === 'recent_sign_in_required') provePerson(person);
        else problem.textContent = `${error.message} ${error.code === 'offline' ? 'We cannot tell whether it is finished.' : 'It may be half done.'} Pressing the button again completes it.`;
      }
    });
  } }, el('label', { class: 'tick' }, sure, el('span', {}, 'I understand that my pages, photos and replies are gone for good.')), problem, go);
  show(view, heading('Delete this account?', person.email), form, other());
}

const done = () => show(view, el('div', { class: 'orb amber', 'aria-hidden': 'true' }, glyph('check', 40, 2.2)), heading('Your account is deleted', 'Everything listed on this page under “What is deleted” has been removed. Thank you for celebrating with us.'));

async function start() {
  session = await openSession();
  if (!session.auth) {
    show(view, heading('Not available here yet', 'Signing in on the website is not possible at the moment. You can delete your account in the app, or write to us as described below.'));
    return;
  }
  session.auth.watch((person) => {
    if (gone) return;
    if (person) begin(person); else signIn();
  });
}
const open = () => start().catch((error) => failure(error, open));
open();
