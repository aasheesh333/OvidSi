// Designs as the website shows them: our own pictures with names set in them exactly where the engine sets them.

import { CATALOG, FONTS, GROUPS, OCCASIONS, renderPage, sampleDetails } from '../../dist/engine.js';
import { esc } from './html.js';

const MOTION = new Set(['sway', 'glow', 'drift', 'float', 'twinkle']);

export const occasionLabel = (id) => OCCASIONS.find((occasion) => occasion.id === id)?.label.en ?? '';
export const specOf = (id) => {
  const spec = CATALOG.find((template) => template.id === id);
  if (!spec) throw new Error(`The website shows the design "${id}", which is not in the catalogue any more.`);
  return spec;
};

/** The whole invitation, as a guest would see it. */
export const invitation = (spec, occasion = spec.occasions[0]) => renderPage({
  template: spec, details: sampleDetails(occasion, spec), slug: 'sample', watermark: true, mode: 'preview', assetBase: '/_a', nonce: 'sample-page-nonce', photoUrl: () => '',
});

const pick = (text, pattern, what) => {
  const found = pattern.exec(text);
  if (!found) throw new Error(`The engine no longer says ${what}; src/designs.js has to follow.`);
  return found[1];
};

const looks = new Map();

/** How the engine sets the names of this design: its own size, colours and line breaks. */
function lettering(spec) {
  if (!looks.has(spec.id)) {
    const page = invitation(spec);
    looks.set(spec.id, {
      lines: pick(page, /<h1 class="ov-name"[^>]*>(.*?)<\/h1>/, 'how names are written')
        .replace(/<(\/?)span>/g, '<$1b>').replace(/<i class="ov-amp">/g, '<i>'),
      size: pick(page, /\.ov-name\{font-size:calc\(([\d.]+)\*/, 'how large names are'),
      leading: pick(page, /\.ov-name\{[^}]*line-height:([\d.]+)/, 'the line height of names'),
      colour: pick(page, /--name:([^;}]+)/, 'the colour of names'),
      second: pick(page, /--name-accent:([^;}]+)/, 'the second colour of names'),
      glow: pick(page, /--name-glow:([^;}]+)/, 'the glow of names'),
    });
  }
  return looks.get(spec.id);
}

/** The picture with names in it. lazy: load it only when it comes near the screen. Where the names stand is in nameRules(). */
export function stage(spec, { lazy = true, picture, cls = '' } = {}) {
  const look = lettering(spec);
  const load = lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"';
  const layers = picture
    ? `<img class="layer" src="${picture}" alt="" width="390" height="560"${load}>`
    : spec.art.layers.map(({ src, anim }) => `<img class="layer${MOTION.has(anim) ? ` ${anim}` : ''}" src="/_a/art/${esc(src)}" alt="" width="780" height="1120"${load}>`).join('');
  return `<div class="stage${cls}"><div class="art">${layers}<div class="names" data-design="${esc(spec.id)}" data-height="${spec.nameBox.h ?? 30}" data-size="${look.size}">${look.lines}</div></div></div>`;
}

/** Where and how each design writes its names. A style sheet, because our pages carry no style of their own. */
export function nameRules(specs) {
  return [...new Map(specs.map((spec) => [spec.id, spec])).values()].map((spec) => {
    const look = lettering(spec);
    const { nameBox, fonts } = spec;
    const rules = [
      `left:${nameBox.x}%`, `top:${nameBox.y}%`, `width:${nameBox.w}%`, `font-family:${FONTS[fonts.display].stack}`, `font-size:calc(${look.size} * 100cqw / 390)`,
      `line-height:${look.leading}`, `--name:${look.colour}`, `--name-2:${look.second}`, `--glow:${look.glow}`, ...(fonts.upper ? ['text-transform:uppercase', 'letter-spacing:.02em'] : []),
    ];
    return `.names[data-design="${spec.id}"]{${rules.join(';')}}`;
  }).join('\n');
}

/** The fonts these designs write names in. except: families a style sheet of ours has already. */
export function nameFonts(specs, except = []) {
  return [...new Set(specs.map((spec) => spec.fonts.display))].filter((key) => !except.includes(FONTS[key].family)).map((key) => {
    const { family, files } = FONTS[key];
    const latin = files.filter((file) => file.script === 'latin');
    const best = latin.find((file) => file.weight === 600) ?? latin.at(-1);
    return `@font-face{font-family:'${family}';font-weight:100 900;font-display:swap;src:url(/_a/fonts/${best.file}) format('woff2')}`;
  }).join('\n');
}

/** The groups of the gallery with the celebrations in them, in the product's own order. */
export const groups = () => GROUPS.map(({ id, label, occasions }) => ({
  id, label: label.en, occasions: (occasions ?? OCCASIONS.filter((occasion) => occasion.group === id).map((occasion) => occasion.id)).map((occasion) => ({ id: occasion, label: occasionLabel(occasion) })),
}));

/** For the account area, which shows a small picture and a name for each design. */
export const catalogue = () => Object.fromEntries(CATALOG.map(({ id, name }) => [id, name]));
export const count = CATALOG.length;
