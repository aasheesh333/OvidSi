/* global CATALOGUE */
import { el, glyph } from './dom.js';
import { posterOf } from './my-pages.js';

const GIVES = [['No OvidSi line', 'at the end of the page'], ['Every design', 'also the ones with a crown'], ['No ad', 'when you publish or update']];

const row = (page, end) => [el('img', { src: page.templateId ? posterOf(page.templateId) : '/_a/blur/sacred_mandir_classic.webp', alt: '', width: 56, height: 76, loading: 'lazy' }), el('span', { class: 'row-text' }, el('strong', {}, page.title), el('span', {}, page.templateName)), end];
const tag = () => el('span', { class: 'tag' }, glyph('crown', 15), 'Pro');

export async function proView({ load }) {
  const [{ pages, proActive }, account] = await Promise.all([load('/v1/me/pages'), load('/v1/me/account')]);
  const designs = account.unlockedTemplateIds.map((id) => [id, CATALOGUE[id]]).filter(([, name]) => name);
  const open = pages.filter((page) => !page.unlocked);
  return [
    el('h1', {}, 'Pro'),
    el('div', { class: 'card glass' }, el('h2', {}, proActive ? 'Active on your whole account' : 'What Pro gives a page'),
      proActive && el('p', { class: 'under' }, 'Every page you make has all of this.'),
      el('ul', { class: 'changes' }, GIVES.map(([title, text]) => el('li', {}, glyph('check', 20, 2.2), el('div', {}, el('strong', {}, title), el('span', {}, text)))))),
    designs.length > 0 && el('section', {}, el('h2', {}, 'Designs open to you'), el('ul', { class: 'designs' }, designs.map(([id, name]) => el('li', {}, el('img', { src: posterOf(id), alt: '', width: 240, height: 345, loading: 'lazy' }), el('span', {}, name))))),
    !proActive && el('section', {}, el('h2', {}, 'Your pages'), pages.length ? el('ul', { class: 'rows' }, [...pages].sort((a, b) => b.unlocked - a.unlocked).map((page) => el('li', {}, page.unlocked
      ? el('div', { class: 'row glass' }, row(page, tag()))
      : el('a', { class: 'row glass', href: `/unlock?page=${encodeURIComponent(page.invitationId)}` }, row(page, el('span', { class: 'go' }, 'Make it Pro', glyph('chevron-right', 18)))))))
      : el('p', { class: 'hint' }, 'You have no pages yet. Make one in the OvidSi app for Android.')),
    !proActive && open.length > 0 && el('p', { class: 'small' }, 'Pro is for one page at a time. You see the price and everything that changes before you pay. ', el('a', { href: '/refunds' }, 'Payments and refunds')),
  ];
}
