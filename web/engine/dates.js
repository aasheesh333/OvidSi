// Dates are stored as date + time + time zone and only become words here. Intl knows the time zones; asking it is slow, so
// it is asked as seldom as possible: a page may use 10 ms on the server (contract section 7).

import { textOf } from './text.js';

export const DEFAULT_TZ = 'Asia/Kolkata';
const NAMES = {
  en: {
    months: 'January February March April May June July August September October November December'.split(' '),
    weekdays: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '),
  },
  hi: {
    months: 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' '),
    weekdays: 'रविवार सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार'.split(' '),
  },
};
const namesIn = (lang) => (lang === 'hi' ? NAMES.hi : NAMES.en);
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isDate(value) {
  const m = typeof value === 'string' && DATE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && +m[1] >= 1900;
}
export const isTime = (value) => typeof value === 'string' && TIME.test(value);

// India, where most pages are for, has had one time since October 1945. Phones may still call it by its older name.
const INDIA = new Set([DEFAULT_TZ, 'Asia/Calcutta']);
const INDIA_AHEAD = 330;
const INDIA_SINCE = Date.UTC(1946, 0, 1);

const clocks = new Map();
const MOST_CLOCKS = 40;
/** The clock of a zone. Throws when there is no such zone. */
function clockOf(tz) {
  if (!clocks.has(tz)) {
    const clock = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    if (clocks.size >= MOST_CLOCKS) clocks.clear();
    clocks.set(tz, clock);
  }
  return clocks.get(tz);
}

/** Names of the time zone list only. Newer engines also take offsets such as +05:30, which older phones refuse. */
export function isTimeZone(tz) {
  if (INDIA.has(tz)) return true;
  if (typeof tz !== 'string' || !/^[A-Za-z][\w+/-]{1,63}$/.test(tz)) return false;
  try {
    return Boolean(clockOf(tz));
  } catch {
    return false;
  }
}

/** Minutes the zone is ahead of UTC at an instant. */
function offsetAt(ms, tz) {
  if (INDIA.has(tz) && ms >= INDIA_SINCE) return INDIA_AHEAD;
  const parts = clockOf(tz).formatToParts(ms);
  const get = (type) => +parts.find((p) => p.type === type).value;
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((wall - ms) / 60000);
}

/** The instant of a wall-clock time in a zone, in epoch milliseconds. NaN when the date is missing. */
export function instantOf(date, time, tz = DEFAULT_TZ) {
  if (!isDate(date)) return NaN;
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = isTime(time) ? time.split(':').map(Number) : [0, 0];
  const wall = Date.UTC(y, m - 1, d, h, min);
  const guess = wall - offsetAt(wall, tz) * 60000;
  return wall - offsetAt(guess, tz) * 60000;
}

/** The wall-clock date and time of an instant in a zone. */
export function wallClock(ms, tz = DEFAULT_TZ) {
  const iso = new Date(ms + offsetAt(ms, tz) * 60000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function addDays(date, days) {
  if (!isDate(date)) return '';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// A calendar date has no zone, so its weekday is read in UTC.
export const monthName = (date, lang) => (isDate(date) ? namesIn(lang).months[date.slice(5, 7) - 1] : '');
export const weekday = (date, lang) => (isDate(date) ? namesIn(lang).weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()] : '');
export const dayNumber = (date) => (isDate(date) ? String(+date.slice(8)) : '');
export const longDate = (date, lang) => (isDate(date) ? `${dayNumber(date)} ${monthName(date, lang)} ${date.slice(0, 4)}` : '');
// Hindi month names are short already, and their abbreviations look clipped.
export const shortMonth = (date, lang) => (lang === 'hi' ? monthName(date, lang) : monthName(date, lang).slice(0, 3));

const HINDI_DAYPARTS = [[4, 'रात'], [12, 'सुबह'], [16, 'दोपहर'], [20, 'शाम'], [24, 'रात']];

export function clockTime(time, lang) {
  if (!isTime(time)) return '';
  const [h, m] = time.split(':').map(Number);
  const hour = h % 12 || 12;
  const minutes = m ? `:${String(m).padStart(2, '0')}` : '';
  if (lang === 'hi') return `${HINDI_DAYPARTS.find(([end]) => h < end)[1]} ${hour}${minutes} बजे`;
  return `${hour}${minutes || ':00'} ${h < 12 ? 'am' : 'pm'}`;
}

const compactUtc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** A Google Calendar link; the guest saves the event themselves, nothing is downloaded. */
export function calendarUrl({ title, date, time, tz, hours = 3, place = '', note = '' }) {
  if (!isDate(date)) return '';
  const start = instantOf(date, time, tz);
  const dates = isTime(time)
    ? `${compactUtc(start)}/${compactUtc(start + hours * 3600000)}`
    : `${date.replace(/-/g, '')}/${addDays(date, 1).replace(/-/g, '')}`;
  const query = new URLSearchParams({ action: 'TEMPLATE', text: title, dates, ctz: tz });
  if (place) query.set('location', place);
  if (note) query.set('details', note);
  return `https://calendar.google.com/calendar/render?${query}`;
}

const MONTHS = NAMES.en.months.map((name) => name.slice(0, 3).toLowerCase());

/** Reads the labels the old app stored: '18 December 2026', '17 Dec 2026', 'Dec 18, 2026'. */
export function parseDateLabel(label) {
  const text = textOf(label).toLowerCase();
  const year = /\b(19|20)\d{2}\b/.exec(text)?.[0];
  const month = MONTHS.findIndex((m) => new RegExp(`\\b${m}`).test(text)) + 1;
  const day = /\b(\d{1,2})(?:st|nd|rd|th)?\b/.exec(text.replace(year ?? '', ' '))?.[1];
  if (!year || !month || !day) return isDate(text.trim()) ? text.trim() : '';
  const date = `${year}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isDate(date) ? date : '';
}

/** Reads '10:30 AM', '7 PM', '18:30'. */
export function parseTimeLabel(label) {
  const m = /(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?m?/i.exec(textOf(label));
  if (!m) return '';
  let hour = +m[1];
  if (m[3]) hour = (hour % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
  const time = `${String(hour).padStart(2, '0')}:${m[2] ?? '00'}`;
  return isTime(time) ? time : '';
}
