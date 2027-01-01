// Reads the documents written by the old Android app (weddings only).

import { parseDateLabel, parseTimeLabel, wallClock } from './dates.js';
import { isKeyOf, textOf } from './text.js';

const LEGACY_DETAIL_KEYS = ['brideName', 'groomName', 'weddingDateLabel', 'weddingDateMillis', 'primaryVenueName'];
const LEGACY_TEMPLATE_KEYS = ['primaryHex', 'artworkKey', 'openingStyle', 'culture', 'fontStyle'];

const has = (raw, keys) => keys.some((key) => key in raw);
export const isLegacyDetails = (raw) => raw.schema !== 2 && !('name1' in raw) && has(raw, LEGACY_DETAIL_KEYS);
export const isLegacyTemplate = (raw) => !raw.palette && !raw.art && has(raw, LEGACY_TEMPLATE_KEYS);

// The old app joined lists with bullets.
const parts = (value, mark) => textOf(value).split(mark).map((part) => part.trim()).filter(Boolean);
const commaList = (value) => parts(value, /[•|]/).join(', ');
const bulletLines = (value) => parts(value, '•').join('\n');

const HOST_SIDE = { bride: 'first', groom: 'second', both: 'both' };
const MOST_EVENTS = 50;
const YEAR_10000 = Date.UTC(10000, 0, 1);
const among = (map, name) => (isKeyOf(map, name) ? map[name] : undefined);

export function fromLegacyDetails(raw) {
  const millis = Number(textOf(raw.weddingDateMillis));
  const date = parseDateLabel(raw.weddingDateLabel) || (millis > 0 && millis < YEAR_10000 ? wallClock(millis).date : '');
  const events = (Array.isArray(raw.events) ? raw.events : []).slice(0, MOST_EVENTS).map((event) => ({
    title: event?.title,
    date: parseDateLabel(event?.dateLabel),
    time: parseTimeLabel(event?.timeLabel),
    venue: event?.venue,
    dress: event?.dressCode,
    query: event?.mapQuery,
  }));
  return {
    occasion: 'wedding',
    hosts: 'couple',
    name1: raw.brideName,
    name2: raw.groomName,
    hostSide: among(HOST_SIDE, raw.hostSide),
    blessing: raw.familyBlessing,
    welcome: raw.welcomeMessage,
    date,
    // The old form never asked for the hour of the wedding; its last function that day is the wedding itself.
    time: events.filter((e) => e.date === date && e.time).at(-1)?.time ?? '',
    venueName: raw.primaryVenueName,
    venueQuery: raw.primaryVenueMapQuery,
    dressCode: bulletLines(raw.wardrobeGuide),
    nearby: commaList(raw.nearbyPlaces),
    film: raw.videoLink,
    reveal: raw.openingStyle,
    modules: { countdown: raw.showCountdown, scratch: raw.showScratchDate, rsvp: raw.showRsvpSection },
    events,
  };
}

const STYLE_BY_CULTURE = { SACRED_TEMPLE: 'temple', ROYAL_INDIAN: 'palace', NIKAH_WALIMA: 'nikah', CLASSIC_FLORAL: 'floral', DESTINATION: 'destination' };

// Each old painting lives on as the art of the template that kept it.
const ART_BY_KEY = {
  royal_indian: { template: 'sacred_mandir_classic', nameBox: { x: 50, y: 55, w: 36, h: 29 }, wash: '#D25E3A' },
  nikah_heritage: { template: 'emerald_noor_nikah', nameBox: { x: 50, y: 50, w: 42, h: 36 }, wash: '#78A574' },
  ivory_floral: { template: 'blush_peony', nameBox: { x: 50, y: 48, w: 62, h: 27 }, wash: '#C9707F' },
  destination_sunset: { template: 'udaipur_lakeside_resort', nameBox: { x: 50, y: 27, w: 72, h: 26 }, wash: '#CC6A48' },
};

export function fromLegacyTemplate(raw) {
  const art = among(ART_BY_KEY, raw.artworkKey) ?? ART_BY_KEY.royal_indian;
  return {
    id: raw.id || raw.templateId,
    name: raw.name || raw.templateName,
    subtitle: raw.subtitle,
    occasions: ['wedding'],
    hosts: 'couple',
    style: among(STYLE_BY_CULTURE, raw.culture),
    tier: raw.tier,
    palette: { ink: raw.primaryHex, accent: raw.accentHex, surface: raw.surfaceHex, wash: art.wash },
    fonts: { display: raw.fontStyle, upper: raw.fontStyle === 'cinzel' },
    art: { layers: [{ src: `${art.template}/back.webp`, depth: 0.15, anim: 'none' }] },
    nameBox: art.nameBox,
    reveal: raw.openingStyle,
    ambient: raw.ambientEffect,
  };
}
