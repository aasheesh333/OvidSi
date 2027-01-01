// The ready parts of a custom layout. They are the same sections the engine draws on every other page.

import { calendarUrl } from '../dates.js';
import { esc } from '../text.js';
import { icon } from '../page/icons.js';
import { mapUrl } from '../page/links.js';
import { SECTIONS } from '../page/sections.js';
import { layerUrl } from '../page/hero.js';
import { ageCard, card, extraCards, morePlaces } from './cards.js';
import { ageIsSaid, registryOf } from './data.js';

const OUT = 'target="_blank" rel="noopener noreferrer"';
const button = (url, name, label, about = '') =>
  `<a class="ov-btn ov-btn-fill ov-press" href="${esc(url)}" ${OUT}${about && ` aria-label="${esc(about)}"`}>${icon(name, 17)}${esc(label)}</a>`;
const INTRO = ['blessing', 'welcome', 'date', 'time', 'venueName', 'venueQuery'];

/** layoutComponents(c, fit) -> components for renderLayout(). c as in layoutData(), fit from fitNames(). */
export function layoutComponents(c, fit) {
  const { d, s, copy, spec, plainNames, photo } = c;
  const places = () => [d.venueName, d.venueQuery].filter(Boolean).join(', ');

  const names = () => {
    const rows = fit.names.map((lines) => lines.map((line) => `<span>${esc(line)}</span>`).join(''));
    return `<h1 class="ov-name" id="ov-title" tabindex="-1">${rows.join(`<i class="ov-amp">${esc(s.and)}</i>`)}</h1>`;
  };

  const calendar = (options, entry) => {
    if (c.over) return '';
    const event = entry && d.events[entry.index];
    const url = calendarUrl({
      title: event ? `${event.title}, ${plainNames}` : `${plainNames}, ${copy.invitation}`, date: event?.date || d.date, time: event ? event.time : d.time, tz: d.tz,
      hours: event ? 3 : 4, place: [event?.venue, places()].filter(Boolean).join(', '), note: c.canonicalUrl,
    });
    return url && button(url, 'calendar-plus', s.calendar, event && `${s.calendar}: ${event.title}`);
  };

  const map = (options, entry) => {
    const event = entry && d.events[entry.index];
    const query = event ? event.query || (event.venue && [event.venue, d.venueName].filter(Boolean).join(', ')) : d.venueQuery || d.venueName;
    return query && { html: button(mapUrl(query), 'map-pin', s.directions, event && `${s.mapOf} ${event.title}`), shows: [event ? 'events.query' : 'venueQuery'] };
  };

  const picture = ({ number }, entry) => {
    const shown = d.modules.gallery ? d.photos.filter((id) => photo(id)) : [];
    const place = entry ? Number(entry.number) : number;
    const url = photo(place ? shown[place - 1] : d.cover);
    return url && {
      html: `<img src="${esc(url)}" alt="${esc(place ? `${s.photo} ${place}` : plainNames)}" loading="lazy" decoding="async">`, shows: [place ? `photos.${place}` : 'cover'],
    };
  };

  const art = ({ layer }) => {
    const src = spec.art.layers[layer - 1]?.src;
    return src && `<img src="${esc(layerUrl(src, c.assetBase, c.assetUrl))}" alt="" decoding="async">`;
  };

  /** Everything in `missing`, drawn by the section that usually shows it, in the order the occasion uses. */
  function rest(missing) {
    const only = (fields, always = []) => Object.fromEntries(fields.map((id) => [id, missing[id] || always.includes(id) ? d[id] : '']));
    const draw = {
      intro: () => INTRO.some((id) => missing[id]) && SECTIONS.intro({ ...c, d: { ...d, ...only(INTRO, missing.time ? ['date'] : []) } }),
      portrait: () => missing.cover && SECTIONS.portrait(c),
      families: () => SECTIONS.families({ ...c, hosts: c.hosts.map((host, i) => ({ ...host, family: missing[`family${i + 1}`] ? host.family : '' })) }),
      countdown: () => missing.showCountdown && SECTIONS.countdown(c),
      scratch: () => missing.showScratch && SECTIONS.scratch(c),
      events: () => missing.events && SECTIONS.events({ ...c, d: { ...d, events: d.events.filter((_, i) => missing.events.some((piece) => piece.endsWith(`.${i + 1}`))) } }),
      story: () => missing.story && SECTIONS.story(c),
      gallery: () => missing.photos && SECTIONS.gallery({ ...c, d: { ...d, photos: missing.photos.map((piece) => d.photos.filter((id) => photo(id))[piece.split('.')[1] - 1]) } }),
      dress: () => missing.dressCode && SECTIONS.dress(c),
      nearby: () => missing.nearby && SECTIONS.nearby(c) + morePlaces(c),
      film: () => missing.film && SECTIONS.film(c),
      rsvp: () => missing.showRsvp && SECTIONS.rsvp(c),
      // Without a number there is nobody to call, but the name is still shown.
      contact: () => (missing.contactName || missing.contactPhone) && (SECTIONS.contact(c) || card(s.questions, d.contactName)),
      hashtag: () => missing.hashtag && SECTIONS.hashtag(c),
    };
    return [
      (missing.name1 || missing.name2) && card('', plainNames),
      (missing.headline || (missing.age && ageIsSaid(c))) && card('', c.headline),
      missing.age && !ageIsSaid(c) && ageCard(c),
      ...registryOf(c).sections(d.occasion).map((key) => draw[key]?.()),
      extraCards(c, (name) => missing[name]),
    ].filter(Boolean).join('');
  }

  const section = (key) => () => SECTIONS[key](c);
  return {
    'ov-names': () => ({ html: names(), shows: ['name1', 'name2'] }),
    'ov-countdown': section('countdown'), 'ov-scratch-date': section('scratch'), 'ov-events': section('events'), 'ov-gallery': section('gallery'),
    'ov-film': section('film'), 'ov-rsvp': section('rsvp'), 'ov-contact': section('contact'),
    'ov-calendar-button': calendar, 'ov-map-button': map, 'ov-photo': picture, 'ov-art': art, 'ov-rest': rest,
  };
}

/** On the poster only the pictures of the design and the room for the names. */
export function posterComponents(c, fit) {
  const all = layoutComponents(c, fit);
  return { 'ov-names': all['ov-names'], 'ov-art': all['ov-art'] };
}
