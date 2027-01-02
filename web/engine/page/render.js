// Puts the page together. One document for the live page, the previews and the poster.

import { normalizeDetails, hostsOf } from '../details.js';
import { normalizeTemplate } from '../template.js';
import { strings } from '../i18n.js';
import { initial, scriptJson, esc } from '../text.js';
import { instantOf, longDate, addDays } from '../dates.js';
import { coloursIn } from '../color.js';
import { CATALOG } from '../catalog.js';
import { REVEAL_MODULES } from '../reveals/index.js';
import { ambientRuntime } from '../ambient.js';
import { RUNTIME_JS } from '../runtime.js';
import { BASE_CSS, NO_SCRIPT_CSS, POSTER_CSS } from './styles.js';
import { themeCss } from './theme.js';
import { fitEndNames, fitNames, sizeForWidth } from './names.js';
import { hero, layerUrl } from './hero.js';
import { leadFile } from '../fonts.js';
import { SECTIONS, closing } from './sections.js';
import { drawLayout } from '../layout/page.js';
import { sceneRest } from '../layout/cards.js';
import { hiddenBy } from '../layout/data.js';
import { normalizeExtraValues } from '../schema/extra.js';
import { fieldOf } from '../schema/fields.js';
import { createRegistry, REGISTRY } from '../schema/registry.js';

const MODES = ['live', 'preview', 'poster'];
const ARCHED = new Set(['temple', 'palace', 'nikah', 'south', 'sikh']);
const safeNonce = (nonce) => (/^[A-Za-z0-9+/=_-]{8,128}$/.test(nonce ?? '') ? nonce : '');
const absolute = (url) => (/^https:\/\//.test(url ?? '') ? url : '');

function head({ lang, title, description, spec, canonicalUrl, ogImage, nonceAttr, css, blurUrl, fontUrls, mode }) {
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    '<meta name="robots" content="noindex,nofollow">',
    '<meta name="format-detection" content="telephone=no">',
    '<meta name="referrer" content="no-referrer">',
    `<meta name="theme-color" content="${spec.palette.deep}">`,
    '<link rel="icon" href="data:,">',
  ];
  if (mode === 'live') {
    meta.push(
      '<meta property="og:type" content="website">',
      `<meta property="og:title" content="${esc(title)}">`,
      `<meta property="og:description" content="${esc(description)}">`,
      `<meta property="og:locale" content="${lang === 'hi' ? 'hi_IN' : 'en_IN'}">`,
    );
    if (canonicalUrl) meta.push(`<meta property="og:url" content="${esc(canonicalUrl)}">`, `<link rel="canonical" href="${esc(canonicalUrl)}">`);
    if (ogImage) meta.push(`<meta property="og:image" content="${esc(ogImage)}">`, '<meta name="twitter:card" content="summary_large_image">');
  }
  for (const url of fontUrls) meta.push(`<link rel="preload" as="font" type="font/woff2" crossorigin href="${esc(url)}">`);
  if (blurUrl) meta.push(`<link rel="preload" as="image" href="${esc(blurUrl)}">`);
  return `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${meta.join('')}<style${nonceAttr}>${css}</style>${mode === 'poster' ? '' : `<noscript><style${nonceAttr}>${NO_SCRIPT_CSS}</style></noscript>`}</head>`;
}

const EMPTY = { number: 0, photos: [], events: [] };
/** A scene draws every section, so what its template hides is taken out before. A layout decides for itself. */
function withoutHidden(d, spec) {
  const fields = spec.kind === 'custom' ? [] : hiddenBy(spec).map(fieldOf).filter((field) => field.type !== 'choice');
  return fields.length ? { ...d, ...Object.fromEntries(fields.map(({ id, type }) => [id, EMPTY[type] ?? ''])) } : d;
}

/**
 * template, details: any accepted shape. assetBase: where art/, blur/, posters/ and fonts/ live ('.' when empty).
 * assetUrl(id): address of a picture uploaded in the admin panel (layers written as db:<id>).
 * categories: documents of categories made in the admin panel; only the one of this invitation is needed.
 */
export function renderPage(options) {
  const { slug = '', watermark = true, photoUrl, rsvpUrl = '', now = Date.now() } = options;
  const mode = MODES.includes(options.mode) ? options.mode : 'live';
  const poster = mode === 'poster';
  const spec = normalizeTemplate(options.template);
  const custom = spec.kind === 'custom';
  const registry = Array.isArray(options.categories) && options.categories.length ? createRegistry(options.categories) : REGISTRY;
  // With more answers than can be kept, those this template asks for come first.
  const given = { ...normalizeDetails(options.details, registry), extra: normalizeExtraValues(options.details?.extra, spec.extraFields) };
  const d = withoutHidden(given, spec);
  const lang = options.lang === 'hi' || options.lang === 'en' ? options.lang : d.language;
  const assetBase = String(options.assetBase || '.').replace(/\/+$/, '');
  const assetUrl = options.assetUrl ?? ((id) => `${assetBase}/db/${encodeURIComponent(id)}`);
  const nonce = safeNonce(options.nonce);
  const nonceAttr = nonce ? ` nonce="${nonce}"` : '';

  const s = strings(lang);
  const copy = registry.copy(d.occasion, lang);
  const hosts = hostsOf(d);
  const names = hosts.length ? hosts.map((host) => host.name) : [copy.invitation];
  const plainNames = names.join(` ${s.andWord} `);
  const headline = hosts.length ? d.headline || registry.headline(d.occasion, lang, d.age) : '';
  const fit = poster ? null : fitNames(names, headline, spec, lang);
  const endNames = poster ? null : fitEndNames(names, plainNames, spec);
  const canonicalUrl = absolute(options.canonicalUrl);
  const backdrop = poster || custom ? null : backdropOf(spec, assetBase, assetUrl);

  // The hours of the page are those of the host, also where a template leaves the time or the plan out.
  const start = instantOf(given.date, given.time, given.tz) || 0;
  const lastDay = [given.date, ...given.events.map((event) => event.date)].sort().pop();
  // Once the last function is over the page thanks its guests and stops asking them anything.
  const over = mode === 'live' && lastDay && now >= instantOf(addDays(lastDay, 1), '05:00', given.tz);

  const c = {
    d, s, copy, spec, lang, mode, hosts, names, plainNames, headline, fit, endNames, poster, assetBase, assetUrl, canonicalUrl, rsvpUrl, watermark, now, start, over, registry,
    photo: (id) => (id && photoUrl ? String(photoUrl(id) ?? '') : ''),
  };

  const sample = [plainNames, headline, d.blessing, d.welcome, d.venueName, d.story, ...Object.values(d.extra)].join(' ');
  const theme = themeCss({ spec, fit, endSize: endNames?.size, hashSize: sizeForWidth(d.hashtag, spec.fonts.heading, 318), assetBase, poster, lang, sample });
  // The two fonts of the closed entrance. Not in the app, where pages from files cannot preload them.
  const fontUrls = mode === 'live' ? [...new Set([spec.fonts.heading, 'jakarta'])].map((key) => `${assetBase}/fonts/${leadFile(key, { hindi: lang === 'hi' })}`) : [];
  const headParts = { fontUrls, lang, spec, canonicalUrl, nonceAttr, blurUrl: backdrop?.url, mode, title: hosts.length ? `${names.join(` ${s.and} `)} | ${copy.invitation}` : copy.invitation, description: d.welcome.replace(/\s+/g, ' ') || s.join(longDate(d.date, lang), d.venueName), ogImage: absolute(options.ogImage) };

  const drawn = custom ? drawLayout(c) : null;
  if (poster) {
    return `<!doctype html><html lang="${lang}">${head({ ...headParts, css: [theme, BASE_CSS, POSTER_CSS, drawn?.css].filter(Boolean).join('\n') })}<body><div class="ov-page">${drawn?.html ?? hero(c)}</div></body></html>`;
  }

  const reveal = REVEAL_MODULES[d.reveal] ?? REVEAL_MODULES[spec.reveal] ?? REVEAL_MODULES.doors;
  const entrance = reveal.render({
    uid: 'page', palette: spec.palette, template: spec, names, lang,
    mono: names.slice(0, 2).map(initial).join(' & '), tapLabel: reveal.id === 'diya' ? s.light : s.tap, openLabel: reveal.id === 'diya' ? s.lightOpen : s.tapOpen,
  });
  const ambient = spec.ambient === 'none' ? null : ambientRuntime(spec.ambient);
  const drops = coloursIn(d.dressCode).map((hex, i) => `#ov-drop${i}{background:${hex}}`).join('');
  const css = [theme, BASE_CSS, entrance.css, ambient?.css, drops, drawn?.css].filter(Boolean).join('\n');

  const data = {
    mode, slug, start, dayEnd: start ? instantOf(addDays(d.date, 1), '05:00', d.tz) : 0, tz: d.tz, rsvpUrl,
    openMs: entrance.openMs, palette: spec.palette,
    t: {
      today: copy.today, past: copy.past, needName: s.needName, failed: s.failed, closed: s.closed, slow: s.slow, sending: s.sending, send: s.send,
      thanks: s.thanks, thanksYes: copy.thanksYes, thanksNo: copy.thanksNo, copied: s.copied, close: s.close, next: s.next, previous: s.previous, photoOf: s.photoOf,
    },
  };
  const script = `var OV=${scriptJson(data)};OV.ambient=${ambient ? `function(canvas,palette,reduced,requestAnimationFrame){${ambient.js}}` : 'null'};${RUNTIME_JS}`;
  const body = drawn?.html ?? `${hero(c)}<main class="ov-main">${registry.sections(d.occasion).map((key) => SECTIONS[key](c)).join('')}${sceneRest(c)}</main>`;
  const float = body.includes('id="ov-rsvp"') && mode === 'live' ? `<nav aria-label="${esc(s.reply)}"><a class="ov-glass ov-float ov-press" id="ov-float" href="#ov-rsvp">${esc(s.reply)}</a><div class="ov-veil"></div></nav>` : '';
  const tint = spec.art.tint && spec.art.tintOpacity ? '<div class="ov-tint"></div>' : '';

  return `<!doctype html><html lang="${lang}"${ARCHED.has(spec.style) ? ' class="ov-arched"' : ''}>${head({ ...headParts, css })}<body>
${backdrop ? `<div class="ov-bg" aria-hidden="true"><img${backdrop.soft ? ' class="ov-soft"' : ''} src="${esc(backdrop.url)}" alt="">${tint}</div>` : ''}
<div class="ov-page" id="ov-page">${body}${closing(c)}</div>
${ambient ? '<canvas class="ov-ambient" id="ov-ambient" aria-hidden="true"></canvas>' : ''}${float}
<div id="ov-reveal" class="ov-reveal" data-reveal="${reveal.id}">${entrance.html}</div>
<script${nonceAttr}>${script}</script></body></html>`;
}

/**
 * The backdrop. Built-in templates have a baked blur under their own id, and so has a template that borrows their art.
 * Anything else, such as a picture uploaded in the admin panel, is blurred by the browser.
 */
function backdropOf(spec, assetBase, assetUrl) {
  const [first] = spec.art.layers;
  const baked = [spec.id, first.src.split('/')[0]].find((id) => CATALOG.some((t) => t.id === id));
  return baked ? { url: `${assetBase}/blur/${baked}.webp` } : { url: layerUrl(first.src, assetBase, assetUrl), soft: true };
}
