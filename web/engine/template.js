// Template specs (contract section 6): filling gaps, and saying plainly what is wrong with one.

import { AMBIENTS, CARDS, IDS, LAYER_ANIMS, OCCASIONS, TIERS } from './vocabulary.js';
import { FONTS } from './fonts.js';
import { cleanText, isKeyOf, quoted } from './text.js';
import { contrast, hexOr, isHex, mix } from './color.js';
import { isTime } from './dates.js';
import { fromLegacyTemplate, isLegacyTemplate } from './legacy.js';

const ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
// Firestore ids of templates made in the old admin screen are mixed case.
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/;
const LAYER_FILE = /^(?!.*\.\.)[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.(?:webp|png|jpg|jpeg|svg|avif)$/;
const DB_ASSET = /^db:[A-Za-z0-9_-]{1,128}$/;
export const isLayerSrc = (src) => typeof src === 'string' && (LAYER_FILE.test(src) || DB_ASSET.test(src));

const FALLBACK_ART = [{ src: 'sacred_mandir_classic/back.webp', depth: 0.15, anim: 'none' }];
const PALETTE = { ink: '#6E1F12', accent: '#C6922E', surface: '#FBF6EC', onDeep: '#FFF6EA' };
const MAX_LAYERS = 8;
const MAX_EVENTS = 12;

const finite = (value, min, max, fallback) => {
  const n = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const pick = (value, set, fallback) => (set.has(value) ? value : fallback);
const list = (value) => (Array.isArray(value) ? value : []);

function normalizeEvent(raw) {
  const event = Object(raw);
  return {
    title: cleanText(event.title, 80),
    dayOffset: Math.trunc(finite(event.dayOffset, -30, 30, 0)),
    time: isTime(event.time) ? event.time : '',
    venue: cleanText(event.venue, 120),
    dress: cleanText(event.dress, 60),
  };
}

/** Accepts schema 2 and templates of the old app. Fills every gap and never throws. */
export function normalizeTemplate(raw) {
  const given = raw && typeof raw === 'object' ? raw : {};
  const source = isLegacyTemplate(given) ? { ...fromLegacyTemplate(given) } : given;
  const palette = Object(source.palette);
  const fonts = Object(source.fonts);
  const art = Object(source.art);
  const box = Object(source.nameBox);
  const defaults = Object(source.defaults);

  const ink = hexOr(palette.ink, PALETTE.ink);
  const display = isKeyOf(FONTS, fonts.display) ? fonts.display : 'playfair';
  const heading = isKeyOf(FONTS, fonts.heading) ? fonts.heading : 'playfair';
  const layers = list(art.layers).filter((layer) => isLayerSrc(layer?.src)).slice(0, MAX_LAYERS).map((layer) => ({
    src: layer.src,
    depth: finite(layer.depth, 0, 1, 0.3),
    anim: LAYER_ANIMS.includes(layer.anim) ? layer.anim : 'none',
  }));
  const occasions = list(source.occasions).filter((id) => IDS.occasion.has(id));
  const shown = layers.length ? layers : FALLBACK_ART;

  return {
    id: typeof source.id === 'string' && DOC_ID.test(source.id) ? source.id : 'custom',
    name: cleanText(source.name, 80) || 'Untitled',
    subtitle: cleanText(source.subtitle, 120),
    occasions: occasions.length ? [...new Set(occasions)] : ['wedding'],
    hosts: source.hosts === 'single' ? 'single' : 'couple',
    style: pick(source.style, IDS.style, 'palace'),
    tier: TIERS.includes(source.tier) ? source.tier : 'pro',
    order: Math.trunc(finite(source.order, 0, 1e6, 9999)),
    palette: {
      ink,
      accent: hexOr(palette.accent, PALETTE.accent),
      surface: hexOr(palette.surface, PALETTE.surface),
      wash: hexOr(palette.wash, mix(ink, '#FFFFFF', 0.35)),
      deep: hexOr(palette.deep, mix(ink, '#000000', 0.45)),
      onDeep: hexOr(palette.onDeep, PALETTE.onDeep),
    },
    fonts: {
      display,
      heading,
      upper: fonts.upper === true && FONTS[display].upperOk !== false,
      scale: finite(fonts.scale, 0.5, 2.5, FONTS[display].baseScale ?? 1),
    },
    art: {
      layers: shown,
      tint: isHex(art.tint) ? art.tint.toUpperCase() : '',
      tintOpacity: finite(art.tintOpacity, 0, 1, 0),
    },
    nameBox: {
      x: finite(box.x, 10, 90, 50),
      y: finite(box.y, 8, 80, 48),
      w: finite(box.w, 20, 96, 62),
      h: finite(box.h, 10, 60, 30),
      depth: finite(box.depth, 0, 1, shown.length === 1 ? shown[0].depth : 0.3),
      tone: box.tone === 'light' || box.tone === 'dark' ? box.tone : source.card === 'night' ? 'light' : 'dark',
    },
    card: CARDS.includes(source.card) ? source.card : 'ivory',
    reveal: pick(source.reveal, IDS.reveal, 'doors'),
    ambient: pick(source.ambient, IDS.ambient, 'none'),
    defaults: {
      blessing: cleanText(defaults.blessing, 220, { lines: true }),
      welcome: cleanText(defaults.welcome, 500, { lines: true }),
      dressCode: cleanText(defaults.dressCode, 300, { lines: true }),
      nearby: cleanText(defaults.nearby, 300),
      events: list(defaults.events).slice(0, MAX_EVENTS).map(normalizeEvent).filter((e) => e.title),
    },
  };
}

/** Problems a person can act on; [] when the spec is fine. Takes any value, however large, and never throws. */
export function validateTemplate(spec) {
  if (!spec || typeof spec !== 'object') return ['The template is empty.'];
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); };
  const inRange = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const text = (value, min, max) => typeof value === 'string' && value.trim().length >= min && [...value].length <= max;
  const [palette, fonts, art, nameBox, defaults] = [spec.palette, spec.fonts, spec.art, spec.nameBox, spec.defaults].map(Object);
  const occasions = list(spec.occasions);

  check(typeof spec.id === 'string' && ID.test(spec.id) && spec.id.length <= 64, 'The id must be lowercase words joined by underscores, at most 64 characters.');
  check(text(spec.name, 2, 64), 'The name must have 2 to 64 characters.');
  check(text(spec.subtitle, 2, 120), 'The subtitle must have 2 to 120 characters.');
  check(occasions.length > 0, 'Choose at least one occasion.');
  for (const id of occasions.slice(0, OCCASIONS.length)) check(IDS.occasion.has(id), `Unknown occasion ${quoted(id)}. Use one of: ${OCCASIONS.map((o) => o.id).join(', ')}.`);
  check(['couple', 'single'].includes(spec.hosts), 'Hosts must be "couple" or "single".');
  check(IDS.style.has(spec.style), `Unknown style ${quoted(spec.style)}.`);
  check(TIERS.includes(spec.tier), 'The tier must be "free" or "pro".');
  check(inRange(spec.order, 0, 1e6), 'The order must be a number from 0.');

  const colours = ['ink', 'accent', 'surface', 'wash', 'deep', 'onDeep'];
  for (const key of colours) check(isHex(palette[key]), `The ${key} colour must look like #6E3546.`);
  if (colours.every((key) => isHex(palette[key]))) {
    check(contrast(palette.ink, palette.surface) >= 4.5, 'The ink colour is hard to read on the surface colour. Aim for a contrast of 4.5 to 1.');
    check(contrast(palette.onDeep, palette.deep) >= 4.5, 'The onDeep colour is hard to read on the deep colour. Aim for a contrast of 4.5 to 1.');
  }

  check(isKeyOf(FONTS, fonts.display), `Unknown display font ${quoted(fonts.display)}.`);
  check(isKeyOf(FONTS, fonts.heading), `Unknown heading font ${quoted(fonts.heading)}.`);
  check(typeof fonts.upper === 'boolean', 'Say whether the names are in capitals (fonts.upper).');
  check(!(fonts.upper && isKeyOf(FONTS, fonts.display) && FONTS[fonts.display].upperOk === false), 'This display font is not readable in capitals.');
  check(fonts.scale === undefined || inRange(fonts.scale, 0.5, 2.5), 'The font scale must be between 0.5 and 2.5.');

  const layers = list(art.layers);
  check(layers.length >= 1 && layers.length <= MAX_LAYERS, `The art needs 1 to ${MAX_LAYERS} layers.`);
  layers.slice(0, MAX_LAYERS).forEach((layer, i) => {
    check(isLayerSrc(layer?.src), `Layer ${i + 1}: the picture must be a file under art/ or an uploaded image.`);
    check(inRange(layer?.depth, 0, 1), `Layer ${i + 1}: the depth must be between 0 and 1.`);
    check(LAYER_ANIMS.includes(layer?.anim), `Layer ${i + 1}: unknown movement ${quoted(layer?.anim)}.`);
  });
  check(!art.tint || isHex(art.tint), 'The tint must be empty or a colour like #7C1030.');
  check(art.tintOpacity === undefined || inRange(art.tintOpacity, 0, 1), 'The tint opacity must be between 0 and 1.');

  const { x, y, w } = nameBox;
  check(inRange(x, 0, 100) && inRange(y, 0, 80) && inRange(w, 20, 96), 'The name box needs x from 0 to 100, y from 0 to 80 and w from 20 to 96, in percent.');
  check(!(inRange(x, 0, 100) && inRange(w, 20, 96)) || (x - w / 2 >= 1 && x + w / 2 <= 99), 'The name box reaches outside the picture.');
  check(nameBox.h === undefined || inRange(nameBox.h, 10, 60), 'The name box height must be between 10 and 60 percent.');
  check(nameBox.depth === undefined || inRange(nameBox.depth, 0, 1), 'The name box depth must be between 0 and 1.');
  check(nameBox.tone === undefined || ['light', 'dark'].includes(nameBox.tone), 'The name tone must be "light" or "dark".');
  check(CARDS.includes(spec.card), 'The card must be "ivory" or "night".');
  check(IDS.reveal.has(spec.reveal), `Unknown entrance ${quoted(spec.reveal)}.`);
  check(IDS.ambient.has(spec.ambient), `Unknown effect ${quoted(spec.ambient)}. Use one of: ${AMBIENTS.map((a) => a.id).join(', ')}.`);

  for (const [key, max] of [['blessing', 220], ['welcome', 500], ['dressCode', 300], ['nearby', 300]]) {
    check(defaults[key] === undefined || text(defaults[key], 0, max), `The default ${key} can have at most ${max} characters.`);
  }
  check(list(defaults.events).length <= MAX_EVENTS, `A template can have at most ${MAX_EVENTS} default events.`);
  list(defaults.events).slice(0, MAX_EVENTS).forEach((event, i) => {
    check(text(event?.title, 1, 80), `Default event ${i + 1} needs a title of at most 80 characters.`);
    check(Number.isInteger(event?.dayOffset) && Math.abs(event.dayOffset) <= 30, `Default event ${i + 1}: the day must be a whole number from -30 to 30.`);
    check(!event?.time || isTime(event.time), `Default event ${i + 1}: the time must look like 18:30.`);
  });
  if (occasions.includes('babyshower')) {
    check(!/\b(boys?|girls?|sons?|daughters?|princes?|princess(?:es)?)\b|बेटा|बेटी|लड़का|लड़की/iu.test(JSON.stringify(normalizeTemplate(spec))), 'A baby shower template must not mention or hint at boy or girl.');
  }
  return problems;
}
