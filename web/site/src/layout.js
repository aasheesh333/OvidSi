// The frame around every page. bare: the app opens these pages, so they lead nowhere but to each other (contract, hard rule 2).

import { esc } from './html.js';

const LEGAL = [['/help', 'Help'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/delete-account', 'Delete account']];
const links = (list) => list.map(([href, label]) => `<a href="${href}">${label}</a>`).join('');

export const brand = (files, { href } = {}) => {
  const inside = `<img src="${files['mark.webp']}" alt="" width="40" height="40"><span>OvidSi</span>`;
  return href ? `<a class="brand" href="${href}" aria-label="OvidSi, home">${inside}</a>` : `<span class="brand">${inside}</span>`;
};

/** Only for pages the app never opens. */
export const fullFooter = (files) =>
  `<footer class="foot"><div class="foot-in">${brand(files, { href: '/' })}<nav aria-label="More">${links([...LEGAL, ['/refunds', 'Payments and refunds'], ['/account', 'Your account']])}</nav></div></footer>`;

export const bareFooter = () => `<footer class="foot"><div class="foot-in"><nav aria-label="More">${links(LEGAL)}</nav></div></footer>`;

/**
 * files: name -> address of a built file. page: { path, title, description, body, style, script, head, css, index, cls, light }
 */
export function document(files, page) {
  const address = `https://ovidsi.com${page.path}`;
  return `<!doctype html>
<html lang="en"${page.cls ? ` class="${page.cls}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.index === false ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${address}">
<meta property="og:type" content="website">
<meta property="og:url" content="${address}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="https://ovidsi.com${files['share.jpg']}">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="${page.light ? '#faf5ec' : '#2a0712'}">
<link rel="icon" href="${files['favicon.png']}" sizes="48x48">
<link rel="apple-touch-icon" href="${files['touch-icon.png']}">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/_a/fonts/playfair-600-latin.woff2">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/_a/fonts/jakarta-400-latin.woff2">
${page.head ?? ''}<link rel="stylesheet" href="${files[page.style]}">
${page.css ? `<style>${page.css}</style>\n` : ''}${page.script ? `<script type="module" src="${files[page.script]}"></script>\n` : ''}</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
${page.body}
</body>
</html>
`;
}
