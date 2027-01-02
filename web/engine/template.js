// Template specs (contract sections 6 and 11): reading one and filling its gaps. template-check.js says what is wrong with one.

import { CARDS, IDS, LAYER_ANIMS, TIERS } from './vocabulary.js';
import { FONTS } from './fonts.js';
import { cleanText, isKeyOf, textOf } from './text.js';
import { hexOr, isHex, mix } from './color.js';
import { isTime } from './dates.js';
import { ID } from './schema/category.js';
import { normalizeExtraFields } from './schema/extra.js';
import { ALWAYS_SHOWN, fieldOf } from './schema/fields.js';
import { uniqueBy } from './schema/shape.js';
import { fromLegacyTemplate, isLegacyTemplate } from './legacy.js';

export const SPEC_VERSION = 1;
// Firestore ids of templates made in the old admin screen are mixed case.
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/;
const LAYER_FILE = /^(?!.*\.\.)[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.(?:webp|png|jpg|jpeg|svg|avif)$/;
const DB_ASSET = /^db:[A-Za-z0-9_-]{1,128}$/;
export const isLayerSrc = (src) => typeof src === 'string' && (LAYER_FILE.test(src) || DB_ASSET.test(src));

const FALLBACK_ART = [{ src: 'sacred_mandir_classic/back.webp', depth: 0.15, anim: 'none' }];
const PALETTE = { ink: '#6E1F12', accent: '#C6922E', surface: '#FBF6EC', onDeep: '#FFF6EA' };
export const MAX_LAYERS = 8;
export const MAX_EVENTS = 12;
const MAX_OCCASIONS = 40;

const finite = (value, min, max, fallback) => {
  const n = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const pick = (value, set, fallback) => (set.has(value) ? value : fallback);
const list = (value) => (Array.isArray(value) ? value : []);

// As long as the form lets a host write them (schema/fields.json).
const longest = (id) => fieldOf(id).max;
const EVENT_LIMITS = Object.fromEntries(fieldOf('events').item.map((part) => [part.id, part.max]));

function normalizeEvent(raw) {
  const event = Object(raw);
  return {
    title: cleanText(event.title, EVENT_LIMITS.title),
    dayOffset: Math.trunc(finite(event.dayOffset, -30, 30, 0)),
    time: isTime(event.time) ? event.time : '',
    venue: cleanText(event.venue, EVENT_LIMITS.venue),
    dress: cleanText(event.dress, EVENT_LIMITS.dress),
  };
}

/** A field that holds something a host types or chooses. A switch turns a part of the page on, which is the host's to say. */
const isContent = (id) => typeof id === 'string' && Boolean(fieldOf(id)) && fieldOf(id).type !== 'toggle';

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
  // A category nobody knows here is kept: it may come from the database.
  const occasions = [...new Set(list(source.occasions).filter((id) => typeof id === 'string' && ID.test(id)))].slice(0, MAX_OCCASIONS);
  const custom = source.kind === 'custom';
  const shown = layers.length || custom ? layers : FALLBACK_ART;

  return {
    specVersion: SPEC_VERSION,
    kind: custom ? 'custom' : 'scene',
    ...(custom && { layout: { html: textOf(source.layout?.html), css: textOf(source.layout?.css) } }),
    needs: [...new Set(list(source.needs).filter(isContent))],
    extraFields: normalizeExtraFields(source.extraFields),
    hides: uniqueBy(list(source.hides).filter((entry) => isContent(entry?.field) && !ALWAYS_SHOWN.has(entry.field)), (entry) => entry.field)
      .map(({ field, why }) => ({ field, why: cleanText(why, 200) })),
    id: typeof source.id === 'string' && DOC_ID.test(source.id) ? source.id : 'custom',
    name: cleanText(source.name, 80) || 'Untitled',
    subtitle: cleanText(source.subtitle, 120),
    occasions: occasions.length ? occasions : ['wedding'],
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
      blessing: cleanText(defaults.blessing, longest('blessing'), { lines: true }),
      welcome: cleanText(defaults.welcome, longest('welcome'), { lines: true }),
      dressCode: cleanText(defaults.dressCode, longest('dressCode'), { lines: true }),
      nearby: cleanText(defaults.nearby, longest('nearby')),
      events: list(defaults.events).slice(0, MAX_EVENTS).map(normalizeEvent).filter((e) => e.title),
    },
  };
}
