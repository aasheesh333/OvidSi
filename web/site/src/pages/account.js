import { icon } from '../icons.js';
import { brand } from '../layout.js';
import { backdrop, toast, waiting, withoutScript } from './parts.js';

const TABS = [['pages', 'book-heart', 'My pages'], ['pro', 'crown', 'Pro'], ['payments', 'receipt-text', 'Payments'], ['profile', 'user-round', 'Profile']];

export const account = (files) => ({
  path: '/account', title: 'Your account | OvidSi', index: false, style: 'account.css', script: 'account.js', cls: 'flow-page',
  description: 'Your OvidSi pages, guests, payments and profile.',
  body: `${backdrop('sacred_mandir_classic')}
<header class="flow-top">${brand(files, { href: '/' })}</header>
<div class="desk">
<nav class="tabs glass" id="tabs" aria-label="Account" hidden><span class="thumb clear" id="thumb" aria-hidden="true"></span>${TABS.map(([id, glyph, label]) => `<a href="#${id}" data-tab="${id}">${icon(glyph, 22)}<span>${label}</span></a>`).join('')}</nav>
<main id="main" class="desk-main"><div id="view">${waiting('Opening your account')}</div>${withoutScript}</main>
</div>
<footer class="flow-foot"><a href="/help">Help</a><a href="/refunds">Payments and refunds</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/contact">Contact</a></footer>
${toast}`,
});
