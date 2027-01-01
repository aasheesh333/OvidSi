import { brand } from '../layout.js';
import { backdrop, toast, waiting, withoutScript } from './parts.js';

export const unlock = (files) => ({
  path: '/unlock', title: 'OvidSi Pro', index: false, style: 'flow.css', script: 'unlock.js', cls: 'flow-page',
  description: 'Make one of your OvidSi pages Pro.',
  body: `${backdrop('sacred_mandir_classic')}
<header class="flow-top">${brand(files, { href: '/' })}<div id="who"></div></header>
<main id="main" class="flow">
<div class="picture" id="picture" aria-hidden="true"><img src="/_a/posters/sacred_mandir_classic.webp" alt="" width="780" height="1120"></div>
<div class="card glass"><div id="view">${waiting('Opening')}</div>${withoutScript}</div>
</main>
<footer class="flow-foot"><a href="/refunds">Payments and refunds</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/contact">Contact</a></footer>
${toast}`,
});
