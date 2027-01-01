// The cards below the hero. Each returns '' when it has nothing to show.

import { calendarUrl, clockTime, dayNumber, instantOf, longDate, shortMonth, weekday } from '../dates.js';
import { coloursIn } from '../color.js';
import { esc, escLines } from '../text.js';
import { icon } from './icons.js';
import { ornament } from './ornament.js';
import { mapUrl, telUrl, whatsappUrl } from './links.js';

const OUT = 'target="_blank" rel="noopener noreferrer"';
const card = (cls, inner, attrs = '') => `<section class="ov-card ov-rise ${cls}"${attrs}>${inner}</section>`;
const heading = (text, small = false) => `<h2 class="ov-h${small ? ' ov-h-s' : ''}">${esc(text)}</h2>`;
const venueQuery = ({ venueName, venueQuery: query }) => query || venueName;

/** Month, day and year between the weekday and the hour, the way printed cards set it. */
function dateLockup({ d, lang, copy }) {
  if (!d.date) return '';
  const [year] = d.date.split('-');
  const month = longDate(d.date, lang).replace(/[\d\s]+/g, ' ').trim();
  const time = clockTime(d.time, lang);
  // Without an hour the year moves up beside the day, so that both sides are filled.
  const [after, below] = time ? [time, year] : [year, ''];
  return `<div class="ov-date"><span class="ov-lead">${esc(copy.lead)}</span><time class="ov-vh" datetime="${d.date}${d.time ? `T${d.time}` : ''}">${esc([weekday(d.date, lang), longDate(d.date, lang), time].filter(Boolean).join(', '))}</time>
<span class="ov-date-side" aria-hidden="true">${esc(weekday(d.date, lang))}</span><span class="ov-date-mid" aria-hidden="true"><span>${esc(month)}</span><b>${dayNumber(d.date)}</b>${below && `<span>${below}</span>`}</span><span class="ov-date-side" aria-hidden="true">${esc(after)}</span></div>`;
}

function intro(c) {
  const { d, s, spec, plainNames, copy } = c;
  const query = venueQuery(d);
  const calendar = calendarUrl({
    title: `${plainNames}, ${copy.invitation}`, date: d.date, time: d.time, tz: d.tz, hours: 4,
    place: [d.venueName, d.venueQuery].filter(Boolean).join(', '), note: c.canonicalUrl,
  });
  const actions = [
    query && `<a class="ov-btn ov-btn-fill ov-press" href="${esc(mapUrl(query))}" ${OUT}>${icon('navigation', 17)}${esc(s.directions)}</a>`,
    calendar && !c.over && `<a class="ov-btn ov-btn-soft ov-press" href="${esc(calendar)}" ${OUT}>${icon('calendar-plus', 17)}${esc(s.calendar)}</a>`,
  ].filter(Boolean).join('');
  const parts = [
    d.blessing && `<p class="ov-blessing">${escLines(d.blessing)}</p>`,
    ornament(spec.style),
    d.welcome && `<p class="ov-welcome">${escLines(d.welcome)}</p>`,
    dateLockup(c),
    d.venueName && `<p class="ov-venue">${icon('map-pin', 18)}${esc(d.venueName)}</p>`,
    d.time && `<p class="ov-label" id="ov-zone" hidden>${esc(s.hostTime)}</p>`,
    actions && `<div class="ov-actions">${actions}</div>`,
  ];
  return `<section class="ov-card ov-intro">${parts.filter(Boolean).join('')}</section>`;
}

function portrait({ d, photo, plainNames }) {
  const src = photo(d.cover);
  return src && card('ov-portrait', `<img src="${esc(src)}" alt="${esc(plainNames)}" width="346" height="432" loading="lazy" decoding="async">`);
}

function families({ d, hosts, copy, spec }) {
  const withFamily = hosts.filter((host) => host.family);
  if (!withFamily.length) return '';
  if (d.hosts === 'single') return card('ov-families', `${heading(copy.families)}<p>${escLines(withFamily[0].family)}</p>`);
  const rows = withFamily.map((host) => `<div class="ov-family"><b>${esc(host.name)}</b><p>${escLines(host.family)}</p></div>`);
  return card('ov-families', heading(copy.families) + rows.join(ornament(spec.style)));
}

function countdown({ d, s, copy, now }) {
  if (!d.modules.countdown || !d.date) return '';
  const left = Math.max(0, instantOf(d.date, d.time, d.tz) - now) / 1000;
  const units = [[left / 86400, s.days], [(left / 3600) % 24, s.hours], [(left / 60) % 60, s.minutes], [left % 60, s.seconds]];
  const discs = units.map(([value, label]) =>
    `<div class="ov-disc"><b>${String(Math.floor(value)).padStart(2, '0')}</b><span>${esc(label)}</span></div>`).join('');
  return `<div class="ov-count ov-rise" id="ov-count" role="timer" aria-label="${esc(copy.until)}"><p class="ov-count-label ov-pill ov-card ov-label">${esc(copy.until)}</p>${discs}</div>`;
}

function scratch({ d, s, lang, over }) {
  if (over || !d.modules.scratch || !d.date) return '';
  return card('ov-scratch', `<div class="ov-scratch-under"><span class="ov-label">${esc(s.scratchTitle)}</span><span class="ov-scratch-date">${esc(longDate(d.date, lang))}</span></div><canvas class="ov-foil" aria-hidden="true"></canvas><button type="button" class="ov-foil-btn">${esc(s.scratch)}</button>`, ' id="ov-scratch"');
}

function events({ d, s, copy, lang }) {
  if (!d.events.length) return '';
  const rows = d.events.map((event) => {
    const date = event.date || d.date;
    const chip = date ? `<div class="ov-chip"><b>${dayNumber(date)}</b><span>${esc(shortMonth(date, lang))}</span></div>` : '<div></div>';
    const when = [clockTime(event.time, lang), event.venue].filter(Boolean).join(', ');
    const query = event.query || (event.venue && [event.venue, d.venueName].filter(Boolean).join(', '));
    const map = query ? `<a class="ov-round ov-press" href="${esc(mapUrl(query))}" ${OUT} aria-label="${esc(`${s.mapOf} ${event.title}`)}">${icon('map-pin', 19)}</a>` : '';
    return `<li>${chip}<div class="ov-event"><h3 class="ov-event-t">${esc(event.title)}</h3>${when ? `<p>${esc(when)}</p>` : ''}${event.dress ? `<p>${esc(event.dress)}</p>` : ''}</div>${map}</li>`;
  });
  return card('ov-events', `${heading(copy.schedule)}<ol>${rows.join('')}</ol>`);
}

function story({ d, copy }) {
  if (!d.modules.story || !d.story) return '';
  const paragraphs = d.story.split(/\n{2,}/).map((p) => `<p>${escLines(p)}</p>`).join('');
  return card('ov-story', heading(copy.story) + paragraphs);
}

// Grid spans for one to six photos; a row is six columns wide.
const MOSAIC = [[], ['wide'], ['half', 'half'], ['wide', 'half', 'half'], ['half', 'half', 'half', 'half'], ['half', 'half', 'third', 'third', 'third'], ['wide', 'half', 'half', 'third', 'third', 'third']];
const LAST_ROW_START = [0, 0, 0, 1, 2, 2, 3];

function gallery({ d, s, copy, photo }) {
  const photos = d.modules.gallery ? d.photos.map(photo).filter(Boolean) : [];
  if (!photos.length) return '';
  const shots = photos.map((src, i) =>
    `<button type="button" class="ov-shot ov-shot-${MOSAIC[photos.length][i]}${i === LAST_ROW_START[photos.length] ? ' ov-shot-left' : ''}" aria-label="${esc(`${s.enlarge} ${i + 1}`)}"><img src="${esc(src)}" alt="${esc(`${s.photo} ${i + 1}`)}" loading="lazy" decoding="async"></button>`).join('');
  return card('ov-gallery', `${heading(copy.gallery)}<div class="ov-shots" id="ov-shots">${shots}</div>`);
}

function dress({ d, s, copy }) {
  if (!d.dressCode) return '';
  const colours = coloursIn(d.dressCode);
  const drops = colours.length ? `<div class="ov-drops" aria-hidden="true">${colours.map((_, i) => `<span class="ov-drop" id="ov-drop${i}"></span>`).join('')}</div>` : '';
  return card('ov-dress', `<div>${heading(copy.dress ?? s.dress, true)}<p>${escLines(d.dressCode)}</p></div>${drops}`);
}

function nearby({ d, s }) {
  const places = d.modules.nearby ? [...new Set(d.nearby.split(/[,\n•|]/).map((p) => p.trim()).filter(Boolean))].slice(0, 12) : [];
  if (!places.length) return '';
  const near = venueQuery(d);
  const tags = places.map((place) =>
    `<a class="ov-tag ov-press" href="${esc(mapUrl(near ? `${place} near ${near}` : place))}" ${OUT}>${icon('landmark', 16)}<span>${esc(place)}</span></a>`).join('');
  return card('ov-nearby', `${heading(s.nearby, true)}<div class="ov-tags">${tags}</div>`);
}

function film({ d, s, copy }) {
  if (!d.film) return '';
  return `<a class="ov-glass ov-film ov-rise ov-press" href="${esc(d.film)}" ${OUT}><span class="ov-vh">${esc(s.play)}. </span><span class="ov-gold ov-play">${icon('play', 26, 2)}</span><span><span class="ov-h ov-h-s">${esc(copy.film)}</span><p>${esc(copy.filmText)}</p></span></a>`;
}

function rsvp({ d, s, copy, rsvpUrl, mode, over }) {
  if (over || !d.modules.rsvp || (mode === 'live' && !rsvpUrl)) return '';
  return card('ov-rsvp', `${heading(copy.rsvp)}<form class="ov-form" id="ov-form" novalidate>
<label class="ov-field"><span class="ov-label">${esc(s.name)}</span><input name="guestName" maxlength="80" autocomplete="name" enterkeyhint="next" placeholder="${esc(s.nameHint)}" aria-required="true" aria-describedby="ov-error"></label>
<fieldset class="ov-switch"><legend class="ov-vh">${esc(s.answer)}</legend><input type="radio" name="attending" id="ov-yes" value="yes" checked><input type="radio" name="attending" id="ov-no" value="no"><span class="ov-thumb" aria-hidden="true"></span><label for="ov-yes">${esc(s.yes)}</label><label for="ov-no">${esc(s.no)}</label></fieldset>
<div class="ov-guests" id="ov-guests"><div><span class="ov-label" id="ov-guests-l">${esc(s.guests)}</span><div class="ov-step" role="group" aria-labelledby="ov-guests-l"><button type="button" class="ov-round ov-press" data-step="-1" aria-label="${esc(s.fewer)}" aria-disabled="true">${icon('minus', 18, 2)}</button><output aria-live="polite">1</output><button type="button" class="ov-round ov-press" data-step="1" aria-label="${esc(s.more)}">${icon('plus', 18, 2)}</button></div></div></div>
<label class="ov-field"><span class="ov-label">${esc(copy.message)} <small>(${esc(s.optional)})</small></span><textarea name="message" rows="2" maxlength="400" placeholder="${esc(copy.messageHint)}"></textarea></label>
<p class="ov-error" id="ov-error" role="alert" tabindex="-1"></p><button type="submit" class="ov-btn ov-btn-fill ov-press">${esc(s.send)}</button></form>
<div class="ov-thanks" id="ov-thanks" tabindex="-1" role="status" hidden><span class="ov-gold ov-tick">${icon('check', 28, 2.2)}</span><h3 class="ov-h"></h3><p class="ov-thanks-t"></p><div class="ov-note" hidden><b></b><p></p></div><button type="button" class="ov-link">${esc(s.change)}</button></div>`, ' id="ov-rsvp"');
}

function contact({ d, s }) {
  if (!d.contactPhone) return '';
  return card('ov-contact', `<div>${heading(s.questions)}${d.contactName ? `<p>${esc(d.contactName)}</p>` : ''}</div><div class="ov-actions"><a class="ov-btn ov-btn-soft ov-press" href="${esc(telUrl(d.contactPhone))}">${icon('phone', 17)}${esc(s.call)}</a><a class="ov-btn ov-btn-soft ov-press" href="${esc(whatsappUrl(d.contactPhone))}" ${OUT}>${icon('message-circle', 17)}${esc(s.whatsapp)}</a></div>`);
}

function hashtag({ d, s }) {
  if (!d.hashtag) return '';
  return card('ov-tag-line', `<p class="ov-label">${esc(s.share)}</p><button type="button" class="ov-hash ov-press" id="ov-hash" aria-label="${esc(`${s.copy} ${d.hashtag}`)}">${esc(d.hashtag)}</button><p class="ov-vh" role="status" id="ov-said"></p>`);
}

export const SECTIONS = { intro, portrait, families, countdown, scratch, events, story, gallery, dress, nearby, film, rsvp, contact, hashtag };

/** The quiet end of the page, on the template's deepest colour. */
export function closing({ s, spec, names, plainNames, endNames, watermark }) {
  const shown = endNames.stacked ? names.map((name) => `<span>${esc(name)}</span>`).join(`<i>${esc(s.and)}</i>`) : esc(plainNames);
  return `<footer class="ov-end">${ornament(spec.style)}<p class="ov-end-names">${shown}</p><button type="button" class="ov-link ov-replay" id="ov-replay">${icon('rotate-ccw', 16)}${esc(s.replay)}</button>${watermark ? `<p class="ov-sign">${esc(s.signature)}</p>` : ''}</footer>`;
}
