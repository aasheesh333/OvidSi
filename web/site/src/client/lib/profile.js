import { busy, button, el, toast } from './dom.js';

export async function profileView({ session, person, load, forget }) {
  const account = await load('/v1/me/account');
  const save = async (changes) => {
    await session.api('POST', '/v1/me/account', changes);
    forget('/v1/me/account');
  };
  const problem = el('p', { class: 'problem', role: 'alert' });
  const attempt = async (node, label, work, done) => {
    problem.textContent = '';
    try {
      await busy(node, label, work);
      toast(done);
    } catch (error) {
      problem.textContent = error.message;
    }
  };

  const name = el('input', { class: 'well', name: 'name', maxlength: 80, autocomplete: 'name', value: account.displayName || person.name });
  const keep = button('Save', null, { type: 'submit', cls: 'amber small' });
  const names = el('form', { class: 'name-form', onsubmit: (event) => { event.preventDefault(); attempt(keep, 'Saving', () => save({ displayName: name.value }), 'Name saved'); } }, el('label', { class: 'field' }, el('span', {}, 'Your name'), name), keep);

  const news = el('input', { type: 'checkbox', role: 'switch', checked: account.emailUpdates, onchange: async () => {
    problem.textContent = '';
    try {
      await save({ emailUpdates: news.checked });
      toast(news.checked ? 'You will hear from us by email' : 'No more news by email');
    } catch (error) {
      news.checked = !news.checked;
      problem.textContent = error.message;
    }
  } });

  const reset = button('Send a link for a new password', () => attempt(reset, 'Sending', () => session.auth.reset(person.email), `Sent to ${person.email}`), { cls: 'clear small', before: 'mail' });
  const everywhere = button('Sign out everywhere', () => attempt(everywhere, 'Signing out', async () => { await session.api('POST', '/v1/me/sign-out'); await session.auth.signOut(); }, 'Signed out. Other devices follow within an hour.'), { cls: 'clear small' });

  return [
    el('h1', {}, 'Profile'),
    el('div', { class: 'card glass who' }, el('div', { class: 'initial amber', 'aria-hidden': 'true' }, (account.displayName || person.name || person.email || 'O').trim()[0].toUpperCase()),
      el('p', { class: 'who-mail' }, person.email), names, el('label', { class: 'switch' }, el('span', {}, el('strong', {}, 'News by email'), el('span', {}, 'New designs and offers, now and then. Messages about your account come either way.')), news), problem),
    el('div', { class: 'card glass' }, el('h2', {}, 'Signing in'), el('p', { class: 'under' }, person.password ? 'You sign in with your email address and a password.' : 'You sign in with Google.'),
      el('div', { class: 'acts' }, person.password && reset, button('Sign out', () => session.auth.signOut(), { cls: 'clear small', before: 'log-out' }), everywhere)),
    el('p', { class: 'leave-link' }, el('a', { class: 'link', href: '/delete-account' }, 'Delete account')),
  ];
}
