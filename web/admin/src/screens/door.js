// Before the panel: signing in, and the closed door for whoever is not an admin.
import { busy, button, el, icon } from '../lib/dom.js';

const GOOGLE = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.3-9H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.3c-.4-1.3-.7-2.8-.7-4.3s.2-2.9.7-4.3V14H4.4C2.9 17 2 20.4 2 24s.9 7 2.4 10l7.3-5.7z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"/></svg>';
const MARK = '<svg aria-hidden="true" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="31" fill="#3a0d19" stroke="#f0cf8e" stroke-width="1.4"/><circle cx="32" cy="32" r="25.5" fill="none" stroke="#f0cf8e" stroke-width=".8" stroke-dasharray="1.6 3.2"/><ellipse cx="32" cy="32" rx="10.5" ry="14" fill="none" stroke="#ffe3ae" stroke-width="3.4"/><circle cx="32" cy="10.6" r="1.7" fill="#f0cf8e"/><circle cx="32" cy="53.4" r="1.7" fill="#f0cf8e"/></svg>';

const markup = (html) => { const holder = document.createElement('template'); holder.innerHTML = html; return holder.content.firstChild; };
export const mark = () => markup(MARK);

const door = (...content) => el('main', { id: 'main', class: 'door', tabindex: '-1' }, el('div', { class: 'door-card glass' }, mark(), content));

export function signInScreen(auth) {
  const problem = el('p', { class: 'problem', role: 'alert' });
  const attempt = async (node, label, work) => {
    problem.textContent = '';
    problem.classList.remove('is-good');
    try {
      await busy(node, label, work);
    } catch (error) {
      problem.textContent = error.message;
    }
  };
  const google = el('button', { type: 'button', class: 'btn wide paper', onclick: () => attempt(google, 'Waiting for Google', auth.withGoogle) }, markup(GOOGLE), 'Continue with Google');
  const email = el('input', { class: 'well', type: 'email', name: 'email', autocomplete: 'username', inputmode: 'email', required: true });
  const password = el('input', { class: 'well', type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const submit = button('Sign in', null, { type: 'submit', cls: 'amber wide' });
  const form = el('form', { class: 'stack', onsubmit: (event) => { event.preventDefault(); attempt(submit, 'Signing in', () => auth.withPassword(email.value.trim(), password.value)); } },
    el('label', { class: 'field' }, el('span', {}, 'Email'), email), el('label', { class: 'field' }, el('span', {}, 'Password'), password), submit);
  const forgot = el('button', { type: 'button', class: 'link', onclick: async () => {
    problem.textContent = '';
    if (!email.reportValidity()) return;
    await attempt(forgot, 'Sending', () => auth.reset(email.value.trim()));
    if (!problem.textContent) { problem.classList.add('is-good'); problem.textContent = `If ${email.value.trim()} has an account with a password, a link to set a new one is on its way.`; }
  } }, 'Forgot password');
  return door(el('h1', {}, 'OvidSi admin'), el('p', { class: 'soft' }, 'Sign in to look after templates, categories and settings.'),
    google, el('p', { class: 'or' }, el('span', {}, 'or')), form, problem, forgot);
}

/** Signed in, but the database says this person is no admin. */
export function closedDoor(auth, person) {
  const said = el('p', { class: 'problem is-good', role: 'status' });
  const confirm = !person.verified && el('div', { class: 'stack' },
    el('p', { class: 'soft' }, 'This address has not been confirmed yet. If it is the owner\'s address, open the confirmation email from OvidSi, then sign in again.'),
    button('Send the confirmation email again', async (event) => {
      try {
        await busy(event.currentTarget, 'Sending', auth.confirmEmail);
        said.textContent = `Sent to ${person.email}.`;
      } catch (error) {
        said.classList.remove('is-good');
        said.textContent = error.message;
      }
    }, { cls: 'small' }), said);
  return door(icon('door-closed', 30, 1.5), el('h1', {}, 'This door is closed'),
    el('p', { class: 'soft' }, `You are signed in as ${person.email || 'a person without an email address'}. This panel is only for the people who look after OvidSi, and this account is not one of them.`),
    confirm,
    el('div', { class: 'stack' }, button('Sign in with another account', () => auth.signOut(), { cls: 'amber wide' }), el('a', { class: 'link', href: 'https://ovidsi.com' }, 'Go to ovidsi.com')));
}

/** The panel cannot start. tryAgain may be missing when trying again would not help. */
export const stuck = (title, text, tryAgain) => door(el('h1', {}, title), el('p', { class: 'soft', role: 'alert' }, text), tryAgain && button('Try again', tryAgain, { cls: 'amber wide' }));
