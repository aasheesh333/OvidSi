// The server's own check of an invitation before it goes live (contract sections 4 and 11).
// The engine's normalizeDetails() repairs what it can; this says what is wrong, so nothing is cut off unnoticed.
// Which fields there are, how long they may be and which of them a category needs comes from the registry, the one list
// of them (web/engine/schema). None of it is written down here a second time.

import { FIELDS, REGISTRY, REVEALS, normalizeDetails, normalizeExtraValues, validateExtraValues } from './engine.js';
import { isId } from './http.js';

const ofType = (...types) => FIELDS.filter((field) => types.includes(field.type));
const TEXTS = ofType('text', 'longtext', 'url', 'phone');
const NUMBERS = ofType('number');
const LISTS = { reveals: REVEALS };
const CHOICES = ofType('choice').map(({ id, options, optionsFrom }) => [id, new Set((options ?? LISTS[optionsFrom]).map((option) => option.id))]);
const SWITCHES = new Set(ofType('toggle').map((field) => field.path.split('.')[1]));
const [PHOTOS] = ofType('photos');
const [EVENTS] = ofType('events');
const EVENT_TEXTS = EVENTS.item.filter((part) => part.max);

const missing = (value) => value === undefined || value === null || value === '';
const isMap = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const fits = (value, max) => missing(value) || (typeof value === 'string' && [...value.trim()].length <= max);
const isBool = (value) => missing(value) || typeof value === 'boolean';
const tooLong = (max) => `Use at most ${max} characters.`;

function problemsOf(raw, template) {
  const problems = {};
  const check = (ok, key, message) => { if (!ok) problems[key] ??= message; };

  check(raw.schema === 2, 'schema', 'This invitation is in a format we do not know.');
  check(['couple', 'single'].includes(raw.hosts), 'hosts', 'Choose one name or two.');
  for (const [id, allowed] of CHOICES) check(missing(raw[id]) || allowed.has(raw[id]), id, 'Choose one of the listed options.');
  for (const { id, max } of TEXTS) check(fits(raw[id], max), id, tooLong(max));
  for (const { id, max } of NUMBERS) check(missing(raw[id]) || (Number.isInteger(raw[id]) && raw[id] >= 0 && raw[id] <= max), id, `Use a whole number from 0 to ${max}.`);

  const { modules, photos = [], events = [], extra } = raw;
  const validModules = missing(modules) || (isMap(modules) && Object.entries(modules).every(([key, on]) => SWITCHES.has(key) && isBool(on)));
  check(validModules, 'modules', 'One of the page sections is not valid.');
  check(Array.isArray(photos) && photos.length <= PHOTOS.max && photos.every(isId), 'photos', `Use at most ${PHOTOS.max} photos.`);
  check(missing(raw.cover) || isId(raw.cover), 'cover', 'Choose the cover photo again.');
  check(Array.isArray(events) && events.length <= EVENTS.max, 'events', `Use at most ${EVENTS.max} functions.`);
  (Array.isArray(events) ? events : []).forEach((event, i) => {
    const at = (key) => `events.${i}.${key}`;
    for (const { id, max } of EVENT_TEXTS) check(fits(event?.[id], max), at(id), tooLong(max));
    check(typeof event?.title === 'string' && event.title.trim(), at('title'), 'Give this function a name.');
  });

  // What a single design asks for (section 11.2), checked as it was typed: the engine would shorten it without a word.
  check(missing(extra) || isMap(extra), 'extra', 'The answers to this design\'s own questions are not valid.');
  if (isMap(extra) || missing(extra)) for (const { field, message } of validateExtraValues(extra, template?.extraFields)) check(false, field, message);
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
  // A category nobody knows is kept and read as a general invitation. Only an id that could never be one is changed.
  if (!missing(raw.occasion) && raw.occasion !== clean.occasion) problems.occasion = 'Choose an occasion.';
  (raw.events ?? []).forEach((event, i) => {
    if (!missing(event.date) && !clean.events[i]?.date) problems[`events.${i}.date`] = 'Choose the date again.';
    if (!missing(event.time) && !clean.events[i]?.time) problems[`events.${i}.time`] = 'Use a time such as 18:30.';
  });
  return problems;
}

/**
 * { details, problems }. problems is { field: message }, empty when the invitation can go live.
 * template: the chosen design, for the fields it needs and the questions it asks itself. registry: the built-in
 * categories, with the invitation's own one over them when that comes from the database.
 */
export function checkDetails(raw, { template, registry = REGISTRY } = {}) {
  // With more answers than can be kept, those this template asks for stay.
  const details = { ...normalizeDetails(raw, registry), extra: normalizeExtraValues(raw.extra, template?.extraFields) };
  const isOld = raw.schema !== 2 && 'brideName' in raw;
  const problems = isOld ? {} : problemsOf(raw, template);
  if (!isOld && !Object.keys(problems).length) Object.assign(problems, lostValues(raw, details));
  for (const { field, message } of registry.requiredMissing(details, details.occasion, template)) problems[field] ??= message;
  return { details, problems };
}
