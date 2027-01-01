// Plain cards for details that no section of the page draws. <ov-rest> uses them, and so does a page without a layout.

import { esc, escLines } from '../text.js';
import { REGISTRY } from '../schema/registry.js';
import { ageIsSaid, extraText, extrasOf, hiddenBy, placesOf } from './data.js';

const DRAWN_PLACES = 12;

export const card = (label, text) => `<section class="ov-card ov-rise ov-story">${label && `<h2 class="ov-h ov-h-s">${esc(label)}</h2>`}<p>${escLines(text)}</p></section>`;

export const ageCard = ({ d, lang }) => card(REGISTRY.field('age').label[lang], d.age);

/** The section of places nearby shows the first twelve. */
export function morePlaces({ d, s }) {
  const more = d.modules.nearby ? placesOf(d.nearby).slice(DRAWN_PLACES) : [];
  return more.length ? card(s.nearby, more.join(', ')) : '';
}

/** One card for each answer to a question of the template. wanted(name) says which, by names such as extra.returnGift. */
export const extraCards = ({ d, spec, lang }, wanted) => extrasOf(spec).filter((field) => wanted(`extra.${field.key}`))
  .map((field) => [field, extraText(field, d.extra, lang)]).filter(([, text]) => text)
  .map(([field, text]) => card(field.type === 'toggle' ? '' : field.label[lang], text)).join('');

/**
 * For a page the engine draws by itself (kind "scene"): what the host filled in and none of its sections shows.
 * It goes after the last section. c is the object renderPage() hands to its sections.
 */
export function sceneRest(c) {
  const { d, s, spec } = c;
  const hidden = hiddenBy(spec);
  const shows = (field) => !hidden.includes(field);
  return [
    d.age > 0 && shows('age') && !ageIsSaid(c) && ageCard(c),
    shows('nearby') && morePlaces(c),
    d.contactName && !d.contactPhone && shows('contactName') && card(s.questions, d.contactName),
    extraCards(c, shows),
  ].filter(Boolean).join('');
}
