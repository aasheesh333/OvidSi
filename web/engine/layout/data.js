// The details of an invitation as a layout sees them: words, lists, and what the host has filled in.

import { clockTime, dayNumber, longDate, shortMonth, weekday } from '../dates.js';
import { initial } from '../text.js';
import { SECTIONS } from '../page/sections.js';
import { extraValue, normalizeExtraFields } from '../schema/extra.js';
import { REGISTRY } from '../schema/registry.js';

const monthName = (date, lang) => longDate(date, lang).replace(/[\d\s]+/g, ' ').trim();

/** With categories from the database renderPage() passes its own registry. */
export const registryOf = (c) => c.registry ?? REGISTRY;
export const extrasOf = (spec) => normalizeExtraFields(spec.extraFields);

/** Whether our own wording for this category says the age. The host's line under the names then takes its place. */
export const ageIsSaid = (c) => registryOf(c).headline(c.d.occasion, c.lang, c.d.age) !== registryOf(c).copy(c.d.occasion, c.lang).headline;

// Without these a page is no invitation.
const ALWAYS_SHOWN = new Set(['name1', 'name2', 'date']);
/** The fields a template leaves out on purpose. */
export const hiddenBy = (spec) => (Array.isArray(spec.hides) ? spec.hides : []).map((entry) => entry?.field).filter((id) => !ALWAYS_SHOWN.has(id));

/** What a guest reads for the answer to an extra field; '' when there is none. A switch that is on says its label. */
export function extraText(field, answers, lang) {
  const value = extraValue(answers, field);
  if (value === '' || value === false) return '';
  if (field.type === 'toggle') return field.label[lang];
  if (field.type === 'date') return longDate(value, lang);
  if (field.type === 'time') return clockTime(value, lang);
  if (field.type === 'choice') return field.options.find((option) => option.id === value).label[lang];
  return String(value);
}

/** The places nearby as separate names. */
export const placesOf = (nearby) => [...new Set(nearby.split(/[,\n•|]/).map((place) => place.trim()).filter(Boolean))];

/**
 * layoutData(c) -> data for renderLayout(). c is what renderPage() gives to its sections:
 * { d, s, copy, spec, lang, mode, hosts, names, plainNames, headline, photo, rsvpUrl, over, now, ... }.
 */
export function layoutData(c) {
  const { d, s, copy, spec, lang, hosts, names, headline } = c;
  const [first = {}, second = {}] = hosts;
  const story = d.modules.story ? d.story : '';
  const places = d.modules.nearby ? placesOf(d.nearby) : [];
  const photos = d.modules.gallery ? d.photos.filter((id) => c.photo(id)) : [];
  const cover = d.cover && c.photo(d.cover) ? d.cover : '';
  const extras = extrasOf(spec);
  const said = d.age > 0 && ageIsSaid(c);

  const events = d.events.map((event, i) => {
    const date = event.date || d.date;
    return {
      index: i, number: String(i + 1), title: event.title, date: longDate(date, lang), weekday: weekday(date, lang), day: dayNumber(date), month: date && shortMonth(date, lang),
      time: clockTime(event.time, lang), venue: event.venue, dress: event.dress, query: event.query,
    };
  });

  const values = {
    name1: hosts.length ? first.name : '', name2: second.name ?? '', names: hosts.length ? names.join(` ${s.and} `) : '',
    initials: hosts.length ? names.slice(0, 2).map(initial).join(' & ') : '',
    age: d.age ? String(d.age) : '', headline, family1: first.family ?? '', family2: second.family ?? '',
    blessing: d.blessing, welcome: d.welcome, story,
    'date.long': longDate(d.date, lang), 'date.weekday': weekday(d.date, lang), 'date.day': dayNumber(d.date), 'date.month': monthName(d.date, lang),
    'date.monthShort': shortMonth(d.date, lang), 'date.year': d.date.slice(0, 4), 'date.iso': d.date, time: clockTime(d.time, lang),
    venueName: d.venueName, venueQuery: d.venueQuery, dressCode: d.dressCode, nearby: places.join(', '), film: d.film,
    contactName: d.contactName, contactPhone: d.contactPhone, hashtag: d.hashtag,
    't.invitation': copy.invitation, 't.lead': copy.lead, 't.until': copy.until, 't.families': copy.families, 't.story': copy.story, 't.schedule': copy.schedule,
    't.gallery': copy.gallery, 't.film': copy.film, 't.dress': copy.dress ?? s.dress, 't.nearby': s.nearby, 't.rsvp': copy.rsvp, 't.questions': s.questions,
    't.share': s.share, 't.and': s.and,
    ...Object.fromEntries(extras.map((field) => [`extra.${field.key}`, extraText(field, d.extra, lang)])),
  };

  const is = {
    date: Boolean(d.date), cover: Boolean(cover), 'lang.hi': lang === 'hi',
    showCountdown: Boolean(SECTIONS.countdown(c)), showScratch: Boolean(SECTIONS.scratch(c)), showRsvp: Boolean(SECTIONS.rsvp(c)),
  };

  // Each entry counts by itself: a layout may show the place of one and not of the next.
  const eventPieces = d.events.flatMap((event, i) => {
    const ownDate = event.date && event.date !== d.date;
    const there = [['title', true], ['day', ownDate], ['month', ownDate], ...['time', 'venue', 'dress', 'query'].map((key) => [key, event[key]])];
    return there.filter(([, is]) => is).map(([key]) => `events.${key}.${i + 1}`);
  });
  const simple = ['headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'time', 'venueName', 'venueQuery', 'dressCode', 'film', 'contactName', 'contactPhone', 'hashtag'];
  const filled = {
    ...(values.name1 && { name1: ['name1'] }), ...(values.name2 && { name2: ['name2'] }),
    // Where our own wording says the age, it gives way to the line of the host.
    ...(d.age && !(d.headline && said) && { age: ['age'] }),
    ...Object.fromEntries(simple.filter((id) => (id === 'headline' ? d.headline : values[id])).map((id) => [id, [id]])),
    ...(d.date && { date: ['date.day', 'date.month'] }),
    ...(places.length && { nearby: places.map((_, i) => `nearby.${i + 1}`) }),
    ...(photos.length && { photos: photos.map((_, i) => `photos.${i + 1}`) }),
    ...(cover && { cover: ['cover'] }),
    ...(events.length && { events: eventPieces }),
    ...Object.fromEntries(['showCountdown', 'showScratch', 'showRsvp'].filter((id) => is[id]).map((id) => [id, [id]])),
    ...Object.fromEntries(extras.map((field) => `extra.${field.key}`).filter((name) => values[name]).map((name) => [name, [name]])),
  };

  return {
    values, is, filled, hides: hiddenBy(spec), shows: { headline: said && !d.headline ? ['headline', 'age'] : ['headline'] },
    lists: {
      events,
      photos: photos.map((id, i) => ({ id, number: String(i + 1) })),
      places: places.map((place, i) => ({ place, number: String(i + 1) })),
      people: hosts.map(({ name, family }, i) => ({ slot: i + 1, number: String(i + 1), name, family, initial: initial(name) })),
    },
  };
}

/** For the poster of the gallery: only the pictures and the words written into the layout. The app sets the names. */
export const emptyData = () => ({ values: {}, lists: {}, is: {}, filled: {}, hides: [] });
