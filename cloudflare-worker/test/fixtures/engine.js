// A tiny stand-in for web/dist/engine.js with the same names, used until the real one is built.

const list = (...ids) => ids.map((id) => ({ id }));
export const OCCASIONS = list('wedding', 'savethedate', 'engagement', 'haldi', 'mehendi', 'sangeet', 'reception', 'anniversary', 'birthday', 'party', 'garba', 'babyshower', 'naming', 'housewarming', 'pooja');
export const REVEALS = list('doors', 'arch', 'envelope', 'curtain', 'lotus', 'jharokha', 'diya', 'scroll');
export const DETAIL_LIMITS = {
  name1: 60, name2: 60, headline: 80, family1: 120, family2: 120, blessing: 220, welcome: 500, story: 800, venueName: 140, venueQuery: 250,
  dressCode: 300, nearby: 300, film: 300, hashtag: 40, contactName: 60, contactPhone: 20, photos: 6, events: 12,
};

const template = (id, tier) => ({ id, name: id.split('_').join(' '), tier, art: { layers: [{ src: `${id}/back.webp` }] } });
export const CATALOG = [template('blush_peony', 'free'), template('sacred_mandir_classic', 'free'), template('udaipur_lakeside_resort', 'pro')];
const ALIASES = { ayodhya_mandir_classic: 'sacred_mandir_classic', destination_sunset_pro: 'udaipur_lakeside_resort' };

export const sampleDetails = (occasion) => ({ schema: 2, occasion, hosts: 'couple', language: 'en', name1: 'Asha', name2: 'Rohan' });
export const resolveTemplate = (id) => CATALOG.find((spec) => spec.id === (ALIASES[id] ?? id)) ?? null;
export const normalizeTemplate = (raw) => ({ id: raw.id, name: raw.name ?? raw.templateName ?? 'Untitled', tier: raw.tier ?? 'pro', art: raw.art ?? { layers: [{ src: 'sacred_mandir_classic/back.webp' }] } });

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const matching = (value, pattern) => (pattern.test(value ?? '') ? value : '');

export function normalizeDetails(raw) {
  const old = 'brideName' in raw;
  const source = old ? { ...raw, name1: raw.brideName, name2: raw.groomName, date: raw.weddingDateMillis > 0 ? new Date(raw.weddingDateMillis).toISOString().slice(0, 10) : '', hosts: 'couple', modules: { rsvp: raw.showRsvpSection } } : raw;
  const modules = Object.fromEntries(['countdown', 'scratch', 'rsvp', 'gallery', 'story', 'nearby'].map((key) => [key, source.modules?.[key] !== false]));
  return {
    schema: 2, occasion: source.occasion ?? 'wedding', hosts: source.hosts ?? 'couple', hostSide: source.hostSide ?? 'both', language: source.language ?? 'en',
    name1: source.name1 ?? '', name2: source.name2 ?? '', welcome: source.welcome ?? '', tz: source.tz === 'Nowhere/Else' ? 'Asia/Kolkata' : source.tz ?? 'Asia/Kolkata',
    date: matching(source.date, /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/), time: matching(source.time, /^([01]\d|2[0-3]):\d{2}$/), film: matching(source.film, /^https:\/\/[^/]+\./),
    contactPhone: matching(source.contactPhone, /^[\d+ ()-]{5,}$/), photos: source.photos ?? [], cover: source.cover ?? '', modules,
    events: (source.events ?? []).map((event) => ({ ...event, date: matching(event.date, /^\d{4}-/), time: matching(event.time, /^\d{2}:\d{2}$/) })),
  };
}

export function renderPage({ template: spec, details, watermark, nonce, photoUrl, rsvpUrl, canonicalUrl, ogImage, assetBase }) {
  const d = normalizeDetails(details);
  const photos = d.photos.map((id) => `<img src="${photoUrl(id)}">`).join('');
  return `<!doctype html><html><head><title>${esc(d.name1)} &amp; ${esc(d.name2)}</title><link rel="canonical" href="${canonicalUrl}"><meta property="og:image" content="${ogImage}"><style nonce="${nonce}"></style></head>`
    + `<body data-template="${spec.id}" data-art="${assetBase}/art/"><h1>${esc(d.name1)}</h1><p>${esc(d.welcome)}</p>${photos}${d.modules.rsvp && rsvpUrl ? '<form id="ov-form"></form>' : ''}`
    + `${watermark ? '<p class="ov-sign">OvidSi</p>' : ''}<script nonce="${nonce}">var OV={"rsvpUrl":"${rsvpUrl}"}</script></body></html>`;
}
