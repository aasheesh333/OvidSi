// The quiet pages: privacy, terms, contact, help, refunds. Reading comes first, so they are paper, not glass.

import { icon } from '../icons.js';
import { bareFooter, brand, fullFooter } from '../layout.js';
import { esc } from '../html.js';

const anchor = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** sections: [[title, html], ...]. linked: for a page the app never opens, which may lead back to the website. */
export function textPage(files, { path, title, description, lead, sections, linked = false, contents = true }) {
  const list = sections.map(([name]) => `<li><a href="#${anchor(name)}">${esc(name)}</a></li>`).join('');
  return {
    path, title: `${title} | OvidSi`, description, style: 'text.css', light: true, cls: 'light-page', script: linked ? undefined : 'back.js',
    body: `<header class="text-top">${brand(files, linked ? { href: '/' } : {})}${linked ? '' : `<button type="button" class="back" id="back" hidden>${icon('arrow-left', 18)}Back</button>`}</header>
<main id="main" class="text${contents ? '' : ' narrow'}">
<div class="text-head"><h1>${esc(title)}</h1><p class="lead">${lead}</p></div>
${contents ? `<nav class="contents" aria-label="On this page"><ul>${list}</ul></nav>` : ''}
<div class="prose">${sections.map(([name, html]) => `<section id="${anchor(name)}"><h2>${esc(name)}</h2>${html}</section>`).join('\n')}</div>
</main>
${linked ? fullFooter(files) : bareFooter()}`,
  };
}
