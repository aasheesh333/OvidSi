// Details (contract section 4): one shape for the profile, the invitation and the published page.

import { IDS, LANGUAGES } from './vocabulary.js';
import { cleanText, httpsUrl, textOf } from './text.js';
import { DEFAULT_TZ, isDate, isTime, isTimeZone } from './dates.js';
import { isLegacyDetails, fromLegacyDetails } from './legacy.js';
import { GENERAL_ID, ID } from './schema/category.js';
import { normalizeExtraValues } from './schema/extra.js';
import { FIELDS, fieldOf } from './schema/fields.js';
import { REGISTRY } from './schema/registry.js';

const limits = (fields) => Object.fromEntries(fields.filter((field) => field.max && field.type !== 'number').map((field) => [field.id, field.max]));
/** The longest texts and lists, by field. */
export const DETAIL_LIMITS = limits(FIELDS);
const EVENT_LIMITS = limits(fieldOf('events').item);
const MULTILINE = new Set(FIELDS.filter((field) => field.type === 'longtext').map((field) => field.id));
const PHOTO_ID = /^[A-Za-z0-9_-]{1,128}$/;
const MODULES = FIELDS.filter((field) => field.type === 'toggle').map((field) => field.path.split('.')[1]);
const USUAL_OCCASION = 'wedding';

const oneOf = (value, allowed, fallback) => (allowed.has(value) ? value : fallback);
const list = (value) => (Array.isArray(value) ? value : []);
/** One that was never chosen is a wedding. One nobody knows is kept: it may come from the database. */
const occasionId = (value) => (typeof value !== 'string' || !value ? USUAL_OCCASION : ID.test(value) ? value : GENERAL_ID);
const photoId = (value) => (typeof value === 'string' && PHOTO_ID.test(value) ? value : '');

const phone = (value) => {
  const text = cleanText(value, DETAIL_LIMITS.contactPhone).replace(/[^\d+ ()-]/g, '').trim();
  return text.replace(/\D/g, '').length >= 5 ? text : '';
};

const hashtag = (value) => {
  const word = cleanText(value, DETAIL_LIMITS.hashtag + 1).replace(/^#+/, '').replace(/[^\p{L}\p{M}\p{N}_]/gu, '');
  return word ? `#${[...word].slice(0, DETAIL_LIMITS.hashtag - 1).join('')}` : '';
};

function normalizeEvent(raw) {
  const event = Object(raw);
  return {
    title: cleanText(event.title, EVENT_LIMITS.title),
    date: isDate(event.date) ? event.date : '',
    time: isTime(event.time) ? event.time : '',
    venue: cleanText(event.venue, EVENT_LIMITS.venue),
    dress: cleanText(event.dress, EVENT_LIMITS.dress),
    query: cleanText(event.query, EVENT_LIMITS.query),
  };
}

/** Accepts schema 2 and documents of the old app. Never throws; unknown fields are dropped. registry: when it holds more than the built-in categories. */
export function normalizeDetails(raw, registry = REGISTRY) {
  const source = raw && typeof raw === 'object' ? (isLegacyDetails(raw) ? fromLegacyDetails(raw) : raw) : {};
  const occasion = occasionId(source.occasion);
  const text = (key) => cleanText(source[key], DETAIL_LIMITS[key], { lines: MULTILINE.has(key) });
  const hosts = source.hosts === 'single' || source.hosts === 'couple' ? source.hosts : registry.category(occasion).hosts[0];
  const photos = [...new Set(list(source.photos).map(photoId).filter(Boolean))].slice(0, DETAIL_LIMITS.photos);
  const age = Math.trunc(Number(textOf(source.age)));
  return {
    schema: 2,
    occasion,
    hosts,
    name1: text('name1'),
    name2: hosts === 'couple' ? text('name2') : '',
    hostSide: ['both', 'first', 'second'].includes(source.hostSide) ? source.hostSide : 'both',
    age: age > 0 && age <= 120 ? age : 0,
    headline: text('headline'),
    family1: text('family1'),
    family2: text('family2'),
    blessing: text('blessing'),
    welcome: text('welcome'),
    story: text('story'),
    date: isDate(source.date) ? source.date : '',
    time: isTime(source.time) ? source.time : '',
    tz: isTimeZone(source.tz) ? source.tz : DEFAULT_TZ,
    venueName: text('venueName'),
    venueQuery: text('venueQuery'),
    dressCode: text('dressCode'),
    nearby: text('nearby'),
    film: httpsUrl(source.film, DETAIL_LIMITS.film),
    hashtag: hashtag(source.hashtag),
    contactName: text('contactName'),
    contactPhone: phone(source.contactPhone),
    photos,
    cover: photoId(source.cover),
    language: LANGUAGES.includes(source.language) ? source.language : 'en',
    reveal: oneOf(source.reveal, IDS.reveal, ''),
    modules: Object.fromEntries(MODULES.map((key) => [key, Object(source.modules)[key] !== false])),
    events: list(source.events).slice(0, DETAIL_LIMITS.events).map(normalizeEvent).filter((e) => e.title),
    extra: normalizeExtraValues(source.extra),
  };
}

/** The names in the order the host asked for, each with the family that belongs to it. Empty before a name is typed. */
export function hostsOf(details) {
  const first = { name: details.name1, family: details.family1 };
  const second = { name: details.name2, family: details.family2 };
  const order = details.hosts === 'single' ? [first] : details.hostSide === 'second' ? [second, first] : [first, second];
  return order.filter((host) => host.name);
}
