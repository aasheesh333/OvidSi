// The sign-in form, the same on every page that needs one.

import { busy, button, el, glyph } from './dom.js';

// Google refuses to sign anyone in inside another app's own browser window.
const INSIDE_AN_APP = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(navigator.userAgent);

const GOOGLE = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.3-9H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.3c-.4-1.3-.7-2.8-.7-4.3s.2-2.9.7-4.3V14H4.4C2.9 17 2 20.4 2 24s.9 7 2.4 10l7.3-5.7z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"/></svg>';
function googleMark() {
  const holder = document.createElement('template');
  holder.innerHTML = GOOGLE;
  return holder.content.firstChild;
}

export function passwordField(name, { label = 'Password', complete = 'current-password' } = {}) {
  const input = el('input', { class: 'well', type: 'password', name, autocomplete: complete, required: true });
  const eye = el('button', { type: 'button', class: 'eye', 'aria-label': 'Show password', 'aria-pressed': 'false', onclick: () => {
    const open = input.type === 'password';
    input.type = open ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(open));
    eye.replaceChildren(glyph(open ? 'eye-off' : 'eye', 20));
  } }, glyph('eye', 20));
  return el('div', { class: 'field with-eye' }, el('label', {}, el('span', {}, label), input), eye);
}

/** known: only ask again for the person who is signed in already. done() runs when they have proved who they are. */
export function signInForm(auth, { known, done = () => {} } = {}) {
  const problem = el('p', { class: 'problem', role: 'alert' });
  const attempt = async (node, label, work) => {
    problem.textContent = '';
    problem.classList.remove('is-good');
    try {
      if (await busy(node, label, work)) done();
    } catch (error) {
      problem.textContent = error.message;
    }
  };

  const google = el('button', { type: 'button', class: 'btn paper-btn wide', onclick: () => attempt(google, 'Waiting for Google', known ? auth.againWithGoogle : auth.withGoogle) }, googleMark(), 'Continue with Google');
  const email = el('input', { class: 'well', type: 'email', name: 'email', autocomplete: 'username', inputmode: 'email', required: true, value: known?.email, readonly: Boolean(known) });
  const submit = button('Sign in', null, { type: 'submit', cls: 'amber wide' });
  const form = el('form', { class: 'sign-in-form', onsubmit: (event) => {
    event.preventDefault();
    const { password } = form.elements;
    attempt(submit, 'Signing in', () => (known ? auth.againWithPassword(password.value) : auth.withPassword(email.value.trim(), password.value)));
  } }, el('label', { class: 'field' }, el('span', {}, 'Email'), email), passwordField('password'), submit);

  const forgot = el('button', { type: 'button', class: 'link', onclick: async () => {
    problem.textContent = '';
    problem.classList.remove('is-good');
    if (!email.reportValidity()) return;
    try {
      await busy(forgot, 'Sending', () => auth.reset(email.value.trim()));
      problem.classList.add('is-good');
      problem.textContent = `If ${email.value.trim()} has an account with a password, a link to set a new one is on its way.`;
    } catch (error) {
      problem.textContent = error.message;
    }
  } }, 'Forgot password');

  const ways = known ? [known.password ? [form] : [google]] : [
    INSIDE_AN_APP && el('p', { class: 'note' }, 'Google does not allow signing in inside another app. Open this page in your browser, or use your email below.'),
    google, el('p', { class: 'or' }, el('span', {}, 'or')), form,
  ];
  return el('div', { class: 'sign-in' }, ways, problem, (!known || known.password) && forgot);
}
