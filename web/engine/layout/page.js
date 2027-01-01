// The custom part of a page: everything between the backdrop and the footer that other templates fill with hero and cards.

import { cssUrl } from '../text.js';
import { fitNames } from '../page/names.js';
import { layerUrl } from '../page/hero.js';
import { compileLayout } from './compile.js';
import { layoutComponents, posterComponents } from './components.js';
import { emptyData, extrasOf, layoutData } from './data.js';
import { FRAME_ID, ROOT_ID } from './names.js';
import { renderLayout } from './render.js';
import { COMPONENTS } from './slots.js';

const PARTS = `:is(${COMPONENTS.map(({ tag }) => tag).join(',')})`;
const HERO = { width: 390, height: 560 };

// The frame clips, and holds even position: fixed inside, so a layout can never lie over the signature or the entrance.
// Its greatest height is far beyond any real page: a layout cannot push the signature out of reach either.
// Masks inside of masks are drawn again for every shape, which a few of them turn into a page that never appears.
const FRAME = `
#${FRAME_ID}{position:relative;isolation:isolate;contain:layout paint;overflow:clip;max-height:40000px}
#${FRAME_ID}~.ov-end{margin-top:0;padding-top:44px;background:var(--deep)}#${FRAME_ID}~.ov-end::before{display:none}
.ov-page:has(>#${FRAME_ID}){width:100%;box-shadow:none}
:where(#${ROOT_ID}){display:flow-root;color:var(--color-ink);background-color:var(--color-surface);font-family:var(--font-text)}
:where(#${ROOT_ID}) :where(${PARTS}){display:block}
#${ROOT_ID} ${PARTS}{--ink:var(--card-ink);--body:var(--card-text)}
#${ROOT_ID} .ov-disc{color:var(--body)}
#${ROOT_ID} ov-rest{display:flex!important;flex-direction:column;gap:12px;visibility:visible!important;opacity:1!important}
:where(#${ROOT_ID}) :where(ov-rest){width:min(100% - 24px,456px);margin:24px auto}
:where(#${ROOT_ID}) :where(ov-photo,ov-art)>img{width:100%;height:100%;object-fit:cover}
#${ROOT_ID} :is(mask,clipPath,pattern),#${ROOT_ID} :is(mask,clipPath,pattern) *{mask:none!important;clip-path:none!important}
#${ROOT_ID} .ov-intro{opacity:1;transform:none}
:where(#${ROOT_ID} summary){cursor:pointer}`;

/** The variables of slots.js and the measured size of the names. */
function variables(c, fit) {
  const { palette, art, nameBox, fonts } = c.spec;
  const values = {
    'color-ink': palette.ink, 'color-accent': palette.accent, 'color-surface': palette.surface, 'color-wash': palette.wash, 'color-deep': palette.deep, 'color-on-deep': palette.onDeep,
    'font-names': 'var(--display)', 'font-heading': 'var(--heading)', 'font-text': 'var(--sans)', unit: 'var(--u)', 'safe-top': 'var(--sat)', 'safe-bottom': 'var(--sab)',
    'card-ink': 'var(--ink)', 'card-text': 'var(--body)',
    ...Object.fromEntries(art.layers.map(({ src }, i) => [`art-${i + 1}`, cssUrl(layerUrl(src, c.assetBase, c.assetUrl))])),
  };
  const box = `width:calc(${((nameBox.w / 100) * HERO.width).toFixed(1)}*var(--u));max-width:100%;min-height:calc(${((nameBox.h / 100) * HERO.height).toFixed(1)}*var(--u))`;
  return `:where(#${ROOT_ID}){${Object.entries(values).map(([name, value]) => `--${name}:${value}`).join(';')}}
:where(#${ROOT_ID}) :where(ov-names){display:grid;align-content:center;text-align:center;${box}}
:where(#${ROOT_ID}) .ov-name{color:inherit;font-size:calc(${fit.size}*var(--u));line-height:${fit.lineHeight};text-shadow:none;${fonts.upper ? 'text-transform:uppercase;letter-spacing:.02em' : ''}}
:where(#${ROOT_ID}) .ov-amp{color:inherit}${c.poster ? `#${ROOT_ID} ov-names{visibility:hidden}` : ''}`;
}

const KEPT = 6;
const kept = [];
/** The layouts of the last few pages. Most guests of a server open pages of few templates, and reading a layout is the slow part. */
function compiledOnce({ layout, extraFields: given }) {
  const { html = '', css = '' } = layout ?? {};
  const extraFields = extrasOf({ extraFields: given });
  const keys = extraFields.map((field) => field.key).join();
  const at = kept.findIndex((one) => one.html === html && one.css === css && one.keys === keys);
  const [found] = at < 0 ? [{ html, css, keys, compiled: compileLayout({ html, css, extraFields }) }] : kept.splice(at, 1);
  kept.unshift(found);
  kept.length = Math.min(kept.length, KEPT);
  return found.compiled;
}

/**
 * drawLayout(c) -> { html, css, shown, rest, problems }
 *
 * c is the same object renderPage() hands to hero() and SECTIONS; c.spec.layout is { html, css }, as it was written. The
 * layout is always cleaned here, so nothing that reached the database another way can get onto a page.
 * html takes the place of hero and sections; css goes after the style sheet of the engine.
 */
export function drawLayout(c) {
  const compiled = compiledOnce(c.spec);
  const fit = fitNames(c.names, '', c.spec, c.lang);
  const drawn = renderLayout(compiled, c.poster ? emptyData() : layoutData(c), c.poster ? posterComponents(c, fit) : layoutComponents(c, fit));
  return {
    html: `<main class="ov-layout" id="${FRAME_ID}"><div id="${ROOT_ID}">${drawn.html}</div></main>`,
    css: [FRAME, variables(c, fit), compiled.css].join('\n'), shown: drawn.shown, rest: drawn.rest, problems: compiled.problems,
  };
}
