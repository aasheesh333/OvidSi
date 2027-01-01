import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, calendarUrl, clockTime, instantOf, isDate, longDate, parseDateLabel, parseTimeLabel, wallClock, weekday } from '../engine/dates.js';
import { coloursIn, contrast, readable } from '../engine/color.js';
import { defaultHeadline, occasionCopy } from '../engine/occasions.js';
import { mapUrl, telUrl, whatsappUrl } from '../engine/page/links.js';
import { fitNames, textWidth } from '../engine/page/names.js';
import { AMBIENTS, CATALOG, FONTS, GROUPS, normalizeTemplate, OCCASIONS, REVEALS, STYLES } from '../engine/index.js';

test('a wall clock time is the right instant in every zone', () => {
  assert.equal(instantOf('2027-12-18', '17:30', 'Asia/Kolkata'), Date.UTC(2027, 11, 18, 12, 0));
  assert.equal(instantOf('2027-07-04', '09:00', 'America/New_York'), Date.UTC(2027, 6, 4, 13, 0));
  assert.equal(instantOf('2027-12-04', '09:00', 'America/New_York'), Date.UTC(2027, 11, 4, 14, 0));
  assert.equal(instantOf('2027-03-28', '12:00', 'Europe/London'), Date.UTC(2027, 2, 28, 11, 0), 'the day the clocks change');
  assert.equal(instantOf('2027-01-01', '00:15', 'Pacific/Auckland'), Date.UTC(2026, 11, 31, 11, 15));
  assert.ok(Number.isNaN(instantOf('', '10:00')));
  assert.deepEqual(wallClock(Date.UTC(2027, 11, 18, 20, 0), 'Asia/Kolkata'), { date: '2027-12-19', time: '01:30' });
});

test('dates and times read naturally in both languages', () => {
  assert.equal(longDate('2027-12-18', 'en'), '18 December 2027');
  assert.equal(longDate('2027-12-18', 'hi'), '18 दिसंबर 2027');
  assert.equal(weekday('2027-12-18', 'en'), 'Saturday');
  assert.equal(weekday('2027-12-18', 'hi'), 'शनिवार');
  assert.deepEqual(['00:05', '09:30', '12:00', '17:30'].map((t) => clockTime(t, 'en')), ['12:05 am', '9:30 am', '12:00 pm', '5:30 pm']);
  assert.deepEqual(['05:00', '12:15', '17:30', '21:00', '01:00'].map((t) => clockTime(t, 'hi')), ['सुबह 5 बजे', 'दोपहर 12:15 बजे', 'शाम 5:30 बजे', 'रात 9 बजे', 'रात 1 बजे']);
  assert.ok(isDate('2028-02-29') && !isDate('2027-02-29'));
  assert.equal(addDays('2027-12-31', 1), '2028-01-01');
});

test('labels of the old app are understood', () => {
  assert.deepEqual(['18 December 2026', '17 Dec 2026', 'Dec 7, 2026', '2026-12-18', '5th May 2027', 'soon'].map(parseDateLabel), ['2026-12-18', '2026-12-17', '2026-12-07', '2026-12-18', '2027-05-05', '']);
  assert.deepEqual(['10:30 AM', '12:00 AM', '7 PM', '18:30', 'evening', ''].map(parseTimeLabel), ['10:30', '00:00', '19:00', '18:30', '', '']);
});

test('calendar links carry the hour in UTC, or the whole day', () => {
  const timed = new URL(calendarUrl({ title: 'A & B', date: '2027-12-18', time: '17:30', tz: 'Asia/Kolkata', hours: 4, place: 'X & Y' }));
  assert.equal(timed.searchParams.get('dates'), '20271218T120000Z/20271218T160000Z');
  assert.equal(timed.searchParams.get('text'), 'A & B');
  assert.equal(new URL(calendarUrl({ title: 'A', date: '2027-12-31', time: '', tz: 'Asia/Kolkata' })).searchParams.get('dates'), '20271231/20280101');
  assert.equal(calendarUrl({ title: 'A', date: '' }), '');
});

test('maps and phone links', () => {
  assert.equal(mapUrl('City Palace & Lake'), 'https://www.google.com/maps/search/?api=1&query=City%20Palace%20%26%20Lake');
  assert.ok(mapUrl('प'.repeat(250)).length <= 2048);
  assert.doesNotThrow(() => decodeURIComponent(mapUrl('प'.repeat(250)).split('query=')[1]));
  assert.equal(telUrl('098765 43210'), 'tel:+919876543210');
  assert.equal(whatsappUrl('+44 20 7946 0958'), 'https://wa.me/442079460958');
});

test('colour words become drops', () => {
  assert.deepEqual(coloursIn('Saffron, ivory and maroon silk'), ['#E8A33D', '#FFF6E0', '#6B1426']);
  assert.deepEqual(coloursIn('Haldi: sunshine yellow'), ['#F5B83D']);
  assert.deepEqual(coloursIn('केसरिया और लाल'), ['#E8A33D', '#B3262E']);
  assert.deepEqual(coloursIn('Tailored, inspired evening wear'), []);
  assert.ok(contrast(readable('#D9A521', ['#FFFFFF']), '#FFFFFF') >= 4.5);
});

test('every vocabulary entry is labelled in both languages', () => {
  for (const entry of [...OCCASIONS, ...GROUPS, ...STYLES, ...REVEALS, ...AMBIENTS]) {
    assert.ok(entry.label.en && /[\u0900-\u097F]/.test(entry.label.hi), entry.id);
  }
  for (const { id } of OCCASIONS) {
    assert.deepEqual(Object.keys(occasionCopy(id, 'en')).filter((k) => k !== 'dress').sort(), Object.keys(occasionCopy(id, 'hi')).filter((k) => k !== 'dress').sort(), id);
  }
  assert.equal(defaultHeadline('birthday', 'en', 5), 'is turning five');
  assert.equal(defaultHeadline('birthday', 'hi', 1), 'का पहला जन्मदिन');
  assert.equal(defaultHeadline('anniversary', 'en', 25), '25 years together');
  assert.doesNotMatch(JSON.stringify([occasionCopy('babyshower', 'en'), occasionCopy('babyshower', 'hi')]), /\b(boy|girl|son|daughter)\b|बेटा|बेटी/i);
  assert.doesNotMatch(JSON.stringify(OCCASIONS.map(({ id }) => [occasionCopy(id, 'en'), occasionCopy(id, 'hi')])), /!|\u2014/);
});

test('names always fit their box', () => {
  const people = [['Jo', 'Al'], ['Ananya', 'Rohan'], ['Venkatanarasimharajuvari', 'Christopher'], ['Lakshmi Priya Ramanathan Iyer', 'K'], ['लक्ष्मीप्रिया चतुर्वेदी', 'कृष्णकांत'], ['W'.repeat(24)], ['x'.repeat(60), 'y'.repeat(60)], ['Aarav']];
  for (const display of Object.keys(FONTS)) {
    for (const upper of [false, true]) {
      const spec = normalizeTemplate({ ...CATALOG[0], fonts: { display, heading: 'playfair', upper }, nameBox: { x: 50, y: 50, w: 36, h: 29 } });
      for (const names of people) {
        const fit = fitNames(names, 'are getting married', spec, 'en');
        const shown = (line) => (spec.fonts.upper ? line.toUpperCase() : line);
        for (const line of fit.names.flat()) assert.ok(textWidth(shown(line), display, spec.fonts.upper ? 0.02 : 0) * fit.size <= 0.36 * 390 + 0.01, `${display} ${line}`);
        assert.ok(fit.size * fit.lineHeight * fit.names.flat().length <= 0.29 * 560, `${display} ${names}`);
      }
    }
  }
});
