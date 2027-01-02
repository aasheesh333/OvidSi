import { address, busy, button, el, glyph, toast } from './dom.js';
import { bare, day, many } from './format.js';

export const posterOf = (id) => `/_a/site/designs/${id}.webp`;
const STATE = { live: 'Live', down: 'Taken down', draft: 'Draft' };

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Link copied');
  } catch {
    toast(`Copy it from here: ${text}`);
  }
}

async function share(page) {
  const text = `${page.title}. Opens in your browser. Nothing to install.`;
  if (!navigator.share) { copy(page.url); return; }
  await navigator.share({ title: page.title, text, url: page.url }).catch(() => {});
}

/** Asks once more in place, because guests would find the page closed. */
function takeDown(page, actions, change) {
  const before = [...actions.childNodes];
  const keep = button('Keep it', () => { actions.replaceChildren(...before); actions.querySelector('.away')?.focus(); }, { cls: 'clear small' });
  const go = button('Take it down', () => change(go, false), { cls: 'amber small' });
  actions.replaceChildren(el('p', { class: 'ask' }, 'Guests who open the link will see that the page has been put away. You can put it back at any time.'), go, keep);
  keep.focus();
}

function card(page, { session, forget, again }) {
  const change = (node, live) => busy(node, live ? 'Putting it back' : 'Taking it down', async () => {
    try {
      await session.api('POST', `/v1/me/pages/${encodeURIComponent(page.invitationId)}/live`, { live });
      forget('/v1/me/pages');
      await again();
      toast(live ? `${page.title} is live again` : `${page.title} has been taken down`);
    } catch (error) {
      toast(error.message);
    }
  });
  const guests = page.status !== 'draft' && el('a', { class: 'btn clear small', href: `#guests/${encodeURIComponent(page.invitationId)}` }, glyph('users-round', 18), 'Guests');
  const actions = el('div', { class: 'acts' });
  if (page.status === 'live') {
    actions.append(
      button('Share', () => share(page), { cls: 'amber small', before: 'share-2' }),
      button('Copy link', () => copy(page.url), { cls: 'clear small', before: 'copy' }),
      el('a', { class: 'btn clear small', href: page.url, target: '_blank', rel: 'noopener' }, glyph('external-link', 18), 'Open'), guests,
      el('button', { type: 'button', class: 'link away', onclick: () => takeDown(page, actions, change) }, 'Take down'),
    );
  } else if (page.status === 'down') {
    const back = button('Put it back', () => change(back, true), { cls: 'amber small' });
    actions.append(back, guests);
  } else {
    actions.append(el('p', { class: 'ask' }, 'Not published yet. Publish it from the app.'));
  }
  const facts = [page.status !== 'draft' && page.templateName, day(page.date), page.status === 'live' && page.views > 0 && `about ${many(page.views, 'visit', 'visits')}`].filter(Boolean);
  return el('li', { class: 'page glass' },
    el('div', { class: 'page-art' }, page.templateId ? el('img', { src: posterOf(page.templateId), alt: '', width: 240, height: 345, loading: 'lazy' }) : el('img', { src: '/_a/blur/sacred_mandir_classic.webp', alt: '', width: 48, height: 69 }),
      el('span', { class: `state ${page.status}` }, el('i', { 'aria-hidden': 'true' }), STATE[page.status])),
    el('div', { class: 'page-text' },
      el('h2', {}, page.title),
      el('p', { class: 'page-address' }, page.status === 'draft' ? page.templateName : el('span', {}, address(page.url ? bare(page.url) : `${page.slug}.ovidsi.com`))),
      el('p', { class: 'small' }, facts.map((fact, i) => [i > 0 && ' ', el('span', { class: 'whole' }, fact + (i < facts.length - 1 ? ',' : ''))])),
      page.unlocked && el('p', { class: 'tag' }, glyph('crown', 15), 'Pro'),
      actions));
}

export async function pagesView(context) {
  const { pages } = await context.load('/v1/me/pages');
  const order = { live: 0, down: 1, draft: 2 };
  const head = el('h1', {}, 'My pages');
  const hint = el('p', { class: 'hint' }, glyph('smartphone', 18), 'To make or change an invitation, use the OvidSi app for Android.');
  if (!pages.length) {
    return [head, el('div', { class: 'card glass' }, el('h2', {}, 'Nothing here yet'), el('p', { class: 'under' }, `Invitations you make in the app with ${context.person.email || 'this account'} appear here. If you expected some, you may have used another account there.`)), hint];
  }
  return [head, el('ul', { class: 'pages' }, [...pages].sort((a, b) => order[a.status] - order[b.status]).map((page) => card(page, context))), hint];
}
