// The picture with the names in it.

import { esc } from '../text.js';

export const layerUrl = (src, assetBase, assetUrl) => (src.startsWith('db:') ? assetUrl(src.slice(3)) : `${assetBase}/art/${src}`);
const ANIM_CLASS = { none: '', sway: 'ov-sway', float: 'ov-float-anim', glow: 'ov-glow', twinkle: 'ov-twinkle', drift: 'ov-drift' };

const stage = ({ spec, assetBase, assetUrl, poster }) => {
  const layers = spec.art.layers.map(({ src, anim }, i) =>
    `<div class="ov-layer ov-lag" id="ov-l${i}"><img${ANIM_CLASS[anim] ? ` class="${ANIM_CLASS[anim]}"` : ''} src="${esc(layerUrl(src, assetBase, assetUrl))}" alt="" width="780" height="1120"${i === 0 && !poster ? ' fetchpriority="high"' : ''}></div>`);
  const tint = spec.art.tint && spec.art.tintOpacity ? '<div class="ov-tint"></div>' : '';
  return layers.join('') + tint;
};

function names(fit, headline, s) {
  const rows = fit.names.map((lines) => lines.map((line) => `<span>${esc(line)}</span>`).join(''));
  const joiner = `<i class="ov-amp">${esc(s.and)}</i>`;
  return `<div class="ov-names ov-lag"><div><h1 class="ov-name" id="ov-title" tabindex="-1">${rows.join(joiner)}</h1>${headline ? `<p class="ov-headline">${esc(headline)}</p>` : ''}</div></div>`;
}

export const hero = (c) =>
  `<header class="ov-hero"><div class="ov-stage">${stage(c)}${c.fit ? names(c.fit, c.headline, c.s) : ''}</div></header>`;
