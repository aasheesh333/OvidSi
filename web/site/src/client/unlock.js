// /unlock: sign in, choose a page, see what changes, pay, and know how it ended.

import { address, el, show, button, busy, glyph } from './lib/dom.js';
import { money, day, bare } from './lib/format.js';
import { loadCheckout, pay } from './lib/checkout.js';
import { openSession } from './lib/session.js';
import { signInForm } from './lib/sign-in.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const CHECKS = [2, 2, 3, 4, 5, 6, 8, 10, 10, 10];
const wait = (seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); });

let session;
let person = null;
let account = null;

const heading = (title, text) => [el('h1', {}, title), text && el('p', { class: 'under' }, text)];
/** A page in one line: its design, then its address, which never breaks in the middle if it fits. */
const describe = (page, otherwise = '') => {
  const end = page.url ? address(bare(page.url)) : otherwise;
  return [page.templateName && page.templateName + (end && ', '), end && el('span', { class: 'whole' }, end)];
};
const orb = (name, cls = '') => el('div', { class: `orb amber ${cls}`, 'aria-hidden': 'true' }, name ? glyph(name, 40, 2.2) : el('i', { class: 'spin' }));

/** The picture beside the card, and the light in the room, come from the chosen design. */
function paint(page) {
  const id = page?.templateId || 'sacred_mandir_classic';
  const [img] = $('picture').getElementsByTagName('img');
  const address = `/_a/posters/${id}.webp`;
  if (img.getAttribute('src') !== address) img.src = address;
  $('light').src = `/_a/blur/${id}.webp`;
  $('picture').querySelector('.ending')?.remove();
}

/** The end of the page, where the OvidSi line is or is not. */
function ending(page) {
  const line = el('span', { class: 'line' }, el('span', {}, 'Made with OvidSi'));
  $('picture').append(el('div', { class: 'ending' }, el('strong', {}, page.title), line));
  return (pro) => $('picture').querySelector('.ending').classList.toggle('is-pro', pro);
}

function failure(error, again) {
  show(view, orb('circle-alert', 'quiet'), heading('This did not work', error.message), el('div', { class: 'do' }, button('Try again', (event) => busy(event.currentTarget, 'Trying', again), { before: 'refresh-cw' })));
}

function unavailable() {
  paint();
  show(view, orb('clock', 'quiet'), heading('Not available yet', 'OvidSi Pro cannot be paid for on the website at the moment. Your pages keep working as they are. Please look in again later.'), el('div', { class: 'do' }, el('a', { class: 'btn clear', href: '/' }, 'Go to the home page')));
}

function signIn() {
  paint();
  account = null;
  show(view, heading('Make a page Pro', 'Sign in with the same Google or email account as in the app.'), signInForm(session.auth));
}

async function loadPages() {
  show(view, el('p', { class: 'waiting', role: 'status' }, el('i', { class: 'spin', 'aria-hidden': 'true' }), 'Looking for your pages'));
  try {
    account = await session.api('GET', '/v1/me/pages');
  } catch (error) {
    failure(error, loadPages);
    return;
  }
  const wanted = new URLSearchParams(location.search).get('page');
  const page = account.pages.find((candidate) => candidate.invitationId === wanted && !candidate.unlocked);
  if (page) confirm(page); else choose();
}

const stateOf = (page) => ({ live: 'Live', down: 'Taken down', draft: 'Draft' }[page.status]);

function row(page) {
  const inside = [
    el('img', { src: page.templateId ? `/_a/site/designs/${page.templateId}.webp` : '/_a/blur/sacred_mandir_classic.webp', alt: '', width: 56, height: 76, loading: 'lazy' }),
    el('span', { class: 'row-text' }, el('strong', {}, page.title), el('span', {}, describe(page, day(page.date) || stateOf(page)))),
  ];
  return el('li', {}, page.unlocked
    ? el('div', { class: 'row well is-pro' }, inside, el('span', { class: 'tag' }, glyph('crown', 15), 'Pro'))
    : el('button', { type: 'button', class: 'row well', onclick: () => confirm(page) }, inside, glyph('chevron-right', 20)));
}

function choose() {
  paint();
  const { pages, proActive } = account;
  if (proActive) {
    show(view, orb('crown'), heading('Pro is active on your account', 'Every page you make can use every design, without the OvidSi line. There is nothing to pay.'));
    return;
  }
  if (!pages.length) {
    show(view, orb('smartphone', 'quiet'), heading('No pages yet', 'Pro belongs to a page, so there has to be one first. Make your invitation in the OvidSi app for Android with this account, then come back.'), el('p', { class: 'small' }, `You are signed in as ${person.email}. If your pages are in another account, sign in with that one.`));
    return;
  }
  show(view, pages.every((page) => page.unlocked)
    ? heading('All your pages are Pro', 'There is nothing left to pay.')
    : heading('Choose a page', 'Pro is for one page at a time.'), el('ul', { class: 'rows' }, [...pages].sort((a, b) => a.unlocked - b.unlocked).map(row)));
}

const CHANGES = [
  ['No OvidSi line', 'The words “Made with OvidSi” at the end of the page go away.'],
  ['Every design', 'This page can use any design, also the ones with a crown, and change as often as you like.'],
  ['No ad', 'You publish and update this page without a video.'],
];

function confirm(page) {
  paint(page);
  const setPro = ending(page);
  if (!session.config.razorpayKeyId) { unavailable(); return; }
  loadCheckout().catch(() => {});
  const price = money(account.price);
  const compare = el('fieldset', { class: 'compare well' }, el('legend', { class: 'sr' }, 'Show the end of the page'),
    [['now', 'Now', true], ['pro', 'With Pro', false]].map(([value, label, checked]) => el('label', {}, el('input', { type: 'radio', name: 'compare', value, checked, onchange: () => setPro(value === 'pro') }), el('span', {}, label))));
  const go = button(`Pay ${price}`, () => checkout(page, go), { cls: 'amber wide' });
  show(view,
    account.pages.length > 1 && el('button', { type: 'button', class: 'link lead-link', onclick: choose }, glyph('arrow-left', 18), 'All pages'),
    el('h1', {}, page.title), el('p', { class: 'under' }, describe(page)),
    compare,
    el('ul', { class: 'changes' }, CHANGES.map(([title, text]) => el('li', {}, glyph('check', 20, 2.2), el('div', {}, el('strong', {}, title), el('span', {}, text))))),
    el('p', { class: 'small' }, 'The address, your details and the replies stay as they are. Your other pages do not change.'),
    el('p', { class: 'total' }, el('span', {}, 'One payment, for this page'), el('strong', {}, price)),
    go,
    el('p', { class: 'small centre' }, 'You pay with Razorpay, by UPI, card or net banking. ', el('a', { href: '/refunds' }, 'Payments and refunds')));
}

async function checkout(page, go) {
  let order;
  let answer;
  await busy(go, 'Opening the payment', async () => {
    try {
      [order] = await Promise.all([session.api('POST', '/v1/orders', { invitationId: page.invitationId }), loadCheckout()]);
    } catch (error) {
      // Paid a moment ago in another window, perhaps.
      if (error.code === 'already_unlocked') { await loadPages(); return; }
      if (error.code === 'payments_unavailable') { unavailable(); return; }
      failure(error.code ? error : new Error('Razorpay could not be opened. Please check your connection, or switch off an ad blocker for this page. Nothing was paid.'), () => confirm(page));
      return;
    }
    answer = await pay({ order, email: person.email, name: person.name, description: `OvidSi Pro for ${page.title}`.slice(0, 120) });
  });
  if (!answer) return;
  if (answer.outcome === 'paid') await settle(page, order, answer);
  else await notPaid(page, answer);
}

/** Razorpay says it is paid. Our server decides, and asks again until Razorpay's own books agree. */
async function settle(page, order, { paymentId, signature }) {
  const slow = el('p', { class: 'under', hidden: true }, 'This can take a few minutes with some banks. You can close this page; your page becomes Pro by itself.');
  show(view, orb('', 'quiet'), el('h1', {}, 'Confirming your payment'), el('p', { class: 'under', role: 'status' }, 'Please do not pay again.'), slow, receipt(paymentId));
  for (const seconds of [0, ...CHECKS]) {
    await wait(seconds);
    try {
      const { status } = await session.api('POST', '/v1/payments/verify', { orderId: order.orderId, paymentId, signature });
      if (status === 'paid') { success(page, paymentId); return; }
    } catch (error) {
      if (error.status >= 400 && error.status < 500 && error.status !== 429) { unclear(error, paymentId); return; }
    }
    slow.hidden = false;
  }
  show(view, orb('clock', 'quiet'), heading('Still being confirmed', 'Razorpay has your payment, but it is not confirmed yet. Your page becomes Pro by itself when it is. Please do not pay again.'), receipt(paymentId),
    el('div', { class: 'do' }, button('Check again', () => settle(page, order, { paymentId, signature }), { before: 'refresh-cw' }), el('a', { class: 'btn clear', href: '/account#payments' }, 'My payments')));
}

const receipt = (paymentId) => paymentId && el('p', { class: 'receipt well' }, el('span', {}, 'Receipt number'), el('strong', {}, paymentId));

function success(page, paymentId) {
  Object.assign(account.pages.find((other) => other.invitationId === page.invitationId) ?? {}, { unlocked: true });
  $('picture').querySelector('.ending')?.classList.add('is-pro');
  show(view, orb('check', 'pop'), heading(`${page.title} is Pro`, page.url
    ? 'The OvidSi line leaves your live page within a minute. In the app, every design is now open for this page.'
    : 'In the OvidSi app, every design is now open for this page. It will be published without the OvidSi line.'), receipt(paymentId),
  el('div', { class: 'do' }, page.url && el('a', { class: 'btn amber', href: page.url, target: '_blank', rel: 'noopener' }, 'Open the page', glyph('arrow-up-right', 20, 2)), el('a', { class: `btn ${page.url ? 'clear' : 'amber'}`, href: '/account#payments' }, 'See the receipt')));
}

function unclear(error, paymentId) {
  show(view, orb('circle-alert', 'quiet'), heading('We could not confirm this payment', `${error.message} Please do not pay again. Write to us with the number below and we will sort it out.`), receipt(paymentId), el('div', { class: 'do' }, el('a', { class: 'btn amber', href: '/contact' }, 'Contact us')));
}

/** Closed or refused. A bank app can finish late, so look once more before saying that nothing happened. */
async function notPaid(page, { outcome, reason }) {
  const fresh = await session.api('GET', '/v1/me/pages').catch(() => null);
  if (fresh) account = fresh;
  const now = account.pages.find((other) => other.invitationId === page.invitationId);
  if (now?.unlocked) {
    const orders = await session.api('GET', '/v1/me/orders').catch(() => []);
    success(now, orders.find((order) => order.invitationId === page.invitationId && order.status === 'paid')?.paymentId ?? '');
    return;
  }
  const again = button(outcome === 'failed' ? 'Try again' : 'Back to the payment', () => confirm(page));
  show(view, orb(outcome === 'failed' ? 'circle-alert' : 'x', 'quiet'), outcome === 'failed'
    ? heading('The payment did not go through', `${reason.replace(/[.\s]*$/, '')}. Nothing has changed on your page. If your bank shows that money left your account, it comes back by itself or the page becomes Pro.`)
    : heading('You closed the payment', 'Nothing was paid and nothing has changed. If you did approve it in your UPI app, wait a minute and look again.'),
  el('div', { class: 'do' }, again, outcome === 'failed' ? el('a', { class: 'btn clear', href: '/contact' }, 'Contact us') : button('Look again', (event) => busy(event.currentTarget, 'Looking', loadPages), { cls: 'clear' })));
}

function showPerson() {
  $('who').replaceChildren(...(person ? [el('button', { type: 'button', class: 'link', onclick: () => session.auth.signOut() }, glyph('log-out', 18), 'Sign out')] : []));
}

async function start() {
  session = await openSession();
  if (!session.auth || !session.config.razorpayKeyId) { unavailable(); return; }
  session.auth.watch((user) => {
    person = user;
    showPerson();
    if (user) loadPages(); else signIn();
  });
}
const open = () => start().catch((error) => failure(error, open));
open();
