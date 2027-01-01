// The server's own check of an invitation before it goes live (contract section 4).
// The engine's normalizeDetails() repairs what it can; this says what is wrong, so nothing is cut off unnoticed.

import { DETAIL_LIMITS, OCCASIONS, REVEALS, normalizeDetails } from './engine.js';

const OCCASION_IDS = new Set(OCCASIONS.map((occasion) => occasion.id));
const REVEAL_IDS = new Set(REVEALS.map((reveal) => reveal.id));
const MODULES = new Set(['countdown', 'scratch', 'rsvp', 'gallery', 'story', 'nearby']);
const TEXT_FIELDS = ['name1', 'name2', 'headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'venueName', 'venueQuery', 'dressCode', 'nearby', 'film', 'hashtag', 'contactName', 'contactPhone'];
const EVENT_TEXT = { title: 80, venue: 120, dress: 60, query: 200 };
const PHOTO_ID = /^[A-Za-z0-9_-]{1,128}$/;

const missing = (value) => value === undefined || value === null || value === '';
const fits = (value, max) => missing(value) || (typeof value === 'string' && [...value.trim()].length <= max);
const isBool = (value) => missing(value) || typeof value === 'boolean';
const tooLong = (max) => `Use at most ${max} characters.`;

function problemsOf(raw) {
  const problems = {};
  const check = (ok, key, message) => { if (!ok) problems[key] ??= message; };
  const among = (key, allowed) => check(missing(raw[key]) || allowed.has(raw[key]), key, 'Choose one of the listed options.');

  check(raw.schema === 2, 'schema', 'This invitation is in a format we do not know.');
  check(OCCASION_IDS.has(raw.occasion), 'occasion', 'Choose an occasion.');
  check(['couple', 'single'].includes(raw.hosts), 'hosts', 'Choose one name or two.');
  among('hostSide', new Set(['both', 'first', 'second']));
  among('language', new Set(['en', 'hi']));
  among('reveal', REVEAL_IDS);
  for (const key of TEXT_FIELDS) check(fits(raw[key], DETAIL_LIMITS[key]), key, tooLong(DETAIL_LIMITS[key]));
  check(missing(raw.age) || (Number.isInteger(raw.age) && raw.age >= 0 && raw.age <= 120), 'age', 'Use an age from 0 to 120.');

  const { modules, photos = [], events = [] } = raw;
  const validModules = missing(modules) || (typeof modules === 'object' && Object.entries(modules).every(([key, on]) => MODULES.has(key) && isBool(on)));
  check(validModules, 'modules', 'One of the page sections is not valid.');
  check(Array.isArray(photos) && photos.length <= DETAIL_LIMITS.photos && photos.every((id) => PHOTO_ID.test(id)), 'photos', `Use at most ${DETAIL_LIMITS.photos} photos.`);
  check(missing(raw.cover) || PHOTO_ID.test(raw.cover), 'cover', 'Choose the cover photo again.');
  check(Array.isArray(events) && events.length <= DETAIL_LIMITS.events, 'events', `Use at most ${DETAIL_LIMITS.events} functions.`);
  (Array.isArray(events) ? events : []).forEach((event, i) => {
    const at = (key) => `events.${i}.${key}`;
    for (const [key, max] of Object.entries(EVENT_TEXT)) check(fits(event?.[key], max), at(key), tooLong(max));
    check(typeof event?.title === 'string' && event.title.trim(), at('title'), 'Give this function a name.');
  });
  return problems;
}

/** What the engine dropped because it was not a real value, compared with what was typed. */
function lostValues(raw, clean) {
  const problems = {};
  const kept = (key, message) => { if (!missing(raw[key]) && !clean[key]) problems[key] = message; };
  kept('time', 'Use a time such as 18:30.');
  kept('film', 'Use a full link that starts with https.');
  kept('contactPhone', 'Check the phone number.');
  if (!missing(raw.tz) && raw.tz !== clean.tz) problems.tz = 'Choose the time zone again.';
  (raw.events ?? []).forEach((event, i) => {
    if (!missing(event.date) && !clean.events[i]?.date) problems[`events.${i}.date`] = 'Choose the date again.';
    if (!missing(event.time) && !clean.events[i]?.time) problems[`events.${i}.time`] = 'Use a time such as 18:30.';
  });
  return problems;
}

/** { details, problems }. problems is { field: message }, empty when the invitation can go live. */
export function checkDetails(raw) {
  const details = normalizeDetails(raw);
  const isOld = raw.schema !== 2 && 'brideName' in raw;
  const problems = isOld ? {} : problemsOf(raw);
  if (!isOld && !Object.keys(problems).length) Object.assign(problems, lostValues(raw, details));
  if (!details.name1) problems.name1 ??= 'Add a name.';
  if (!details.date) problems.date ??= 'Choose the date.';
  return { details, problems };
}
