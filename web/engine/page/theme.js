// The per-template part of the style sheet: colours that are checked for contrast, fonts, name size, layer depths.

import { FONTS, fontFaceCss } from '../fonts.js';
import { alpha, luminance, mix, readable, rgb, vivid } from '../color.js';
import { hasDevanagari } from '../text.js';

const CARD_ALPHA = { ivory: [0.9, 0.8], night: [0.76, 0.8] };

function cardColours(spec) {
  const { ink, accent, surface, wash, deep, onDeep } = spec.palette;
  const night = spec.card === 'night';
  const [top, bottom] = CARD_ALPHA[spec.card];
  // A little of a warm wash keeps the lower end of a light card glowing. Green or blue would make the paper look cold.
  const [red, green, blue] = rgb(wash);
  const warmth = red >= green && red >= blue ? 0.16 : 0.04;
  const base = night ? mix(deep, '#000000', 0.15) : mix(surface, vivid(wash), warmth);
  // What lies behind a card is the blurred art under its wash, so text is checked against the worst mix of both.
  const behind = night ? mix(wash, '#FFFFFF', 0.25) : mix(wash, deep, 0.35);
  const worst = mix(behind, base, bottom);
  const backgrounds = [base, worst, ...(night ? [mix(base, '#FFFFFF', 0.1), mix(worst, '#FFFFFF', 0.1)] : [])];
  const onCard = night ? onDeep : ink;
  const fill = night ? mix(accent, '#FFF1CF', 0.3) : readable(ink, ['#FFF6EA']);
  return {
    '--card-a': alpha(night ? base : mix(surface, '#FFFFFF', 0.45), top),
    '--card-b': alpha(base, bottom),
    '--card-solid': night ? mix(deep, '#FFFFFF', 0.06) : mix(surface, '#FFFFFF', 0.5),
    '--ink': readable(onCard, backgrounds),
    '--body': readable(night ? mix(onDeep, deep, 0.16) : mix(ink, '#2B1B16', 0.55), backgrounds, 5.5),
    '--accent': readable(accent, backgrounds, 3),
    '--field': night ? alpha('#FFFFFF', 0.1) : alpha('#FFFFFF', 0.72),
    '--well': night ? alpha('#000000', 0.3) : alpha(mix(ink, '#FFFFFF', 0.25), 0.16),
    '--line': alpha(night ? onDeep : ink, 0.24),
    '--hint': readable(night ? mix(onDeep, deep, 0.35) : mix(ink, '#FFFFFF', 0.3), backgrounds, 5),
    '--fill': fill,
    '--fill-hi': mix(fill, '#FFFFFF', night ? 0.35 : 0.14),
    '--on-fill': readable(night ? deep : '#FFF6EA', [fill]),
    '--error': readable(night ? '#FFB4A6' : '#A3161B', backgrounds),
    '--gloss': night ? alpha('#FFFFFF', 0.28) : '#FFFFFF',
    '--gloss-low': night ? alpha(mix(accent, '#FFFFFF', 0.5), 0.3) : alpha('#FFFFFF', 0.9),
    '--ring-hi': alpha('#FFFFFF', night ? 0.55 : 0.95),
    '--ring-lo': alpha('#FFFFFF', night ? 0.08 : 0.3),
  };
}

function nameColours(spec) {
  const { ink, deep, onDeep, surface, accent, wash } = spec.palette;
  const light = spec.nameBox.tone === 'light';
  // A night palette may keep its dark colours the other way round: dark names still need dark ink on a light glow.
  const paper = luminance(surface) > 0.4 ? surface : onDeep;
  const pen = luminance(ink) < 0.25 ? ink : deep;
  const glow = light ? deep : mix(paper, '#FFFFFF', 0.4);
  // The glow softens the picture behind a letter but does not hide it: the picture leans towards the wash.
  const behind = light ? mix(deep, wash, 0.5) : mix(glow, wash, 0.1);
  return {
    '--name': readable(light ? onDeep : pen, [glow, behind]),
    '--name-accent': readable(light ? mix(accent, '#FFF1CF', 0.3) : accent, [glow, behind], 5),
    '--name-glow': alpha(glow, 0.75),
  };
}

/** fit comes from fitNames(); null in poster mode. */
export function themeCss({ spec, fit, endSize, hashSize, assetBase, poster, lang, sample }) {
  const { palette, fonts, art, nameBox } = spec;
  const heading = FONTS[fonts.heading];
  const night = spec.card === 'night';
  const glassInk = readable(palette.onDeep, [palette.deep, mix(palette.deep, '#FFFFFF', 0.16)]);
  const variables = {
    '--u': poster ? '1px' : 'calc(min(100vw,480px)/390)',
    '--display': FONTS[fonts.display].stack,
    '--heading': heading.stack,
    '--hs': (heading.baseScale / FONTS.playfair.baseScale).toFixed(2),
    '--sans': FONTS.jakarta.stack,
    '--deep': palette.deep,
    '--aside': alpha(palette.deep, 0.5),
    '--deep-0': alpha(palette.deep, 0),
    '--glass': `linear-gradient(160deg,${alpha(mix(palette.deep, '#FFFFFF', 0.16), 0.9)},${alpha(palette.deep, 0.94)})`,
    '--glass-float': `linear-gradient(160deg,${alpha(mix(palette.deep, '#FFFFFF', 0.14), 0.72)},${alpha(palette.deep, 0.84)})`,
    '--glass-ink': glassInk,
    '--glass-body': readable(mix(glassInk, palette.deep, 0.14), [palette.deep, mix(palette.deep, '#FFFFFF', 0.16)], 5.5),
    '--wash-a': night ? alpha(mix(palette.wash, palette.deep, 0.3), 0.5) : alpha(palette.wash, 0.1),
    '--wash-b': night ? alpha(mix(palette.wash, palette.deep, 0.55), 0.82) : alpha(palette.wash, 0.36),
    ...cardColours(spec),
    ...nameColours(spec),
  };
  const rules = [
    fontFaceCss([...new Set([fonts.display, fonts.heading, 'jakarta'])], assetBase, { hindi: lang === 'hi' }),
    `:root{${Object.entries(variables).map(([key, value]) => `${key}:${value}`).join(';')}}`,
  ];
  if (art.tint && art.tintOpacity) rules.push(`.ov-tint{background:${art.tint};opacity:${art.tintOpacity}}`);
  art.layers.forEach((layer, i) => rules.push(`#ov-l${i}{--k:${travel(layer.depth)}}`));
  // Keeps the automatic dark mode of Android browsers from repainting the page.
  if (!poster) rules.push(`:root{color-scheme:${night ? 'dark' : 'only light'}}`);
  if (fit) {
    rules.push(`:root{--end:${endSize};--hash:${hashSize}}`);
    rules.push(`.ov-names{left:${nameBox.x}%;top:${nameBox.y}%;width:${nameBox.w}%;--k:${travel(nameBox.depth)}}`);
    rules.push(`.ov-name{font-size:calc(${fit.size}*var(--u)/var(--tz,1));line-height:${fit.lineHeight};${fonts.upper ? 'text-transform:uppercase;letter-spacing:.02em;' : ''}}`);
    rules.push(`.ov-headline{font-size:calc(${fit.headlineSize}*var(--u)*min(1,1.35/var(--tz,1)))}`);
  }
  if (lang === 'hi' || hasDevanagari(sample)) rules.push(':root{--lh:1.7;--tight:1.4}');
  rules.push(`.ov-bg{background-color:${mix(palette.wash, palette.surface, 0.3)}}`);
  return rules.join('\n');
}

/** How far a layer lags behind the scroll, as a share of it. Deeper pictures (0) lag most, the nearest (1) run ahead. */
const travel = (depth) => +(0.34 * (1 - 2 * depth)).toFixed(3);
