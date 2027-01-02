// A tiny stand-in for web/dist/engine.js with the same names, used until the real one is built.

const list = (...ids) => ids.map((id) => ({ id }));
export const OCCASIONS = list('wedding', 'savethedate', 'engagement', 'haldi', 'mehendi', 'sangeet', 'reception', 'anniversary', 'birthday', 'party', 'garba', 'babyshower', 'naming', 'housewarming', 'pooja');
export const REVEALS = list('doors', 'arch', 'envelope', 'curtain', 'lotus', 'jharokha', 'diya', 'scroll');
export const DETAIL_LIMITS = {
  name1: 60, name2: 60, headline: 80, family1: 120, family2: 120, blessing: 220, welcome: 500, story: 800, venueName: 140, venueQuery: 250,
  dressCode: 300, nearby: 300, film: 300, hashtag: 40, contactName: 60, contactPhone: 20, photos: 6, events: 12,
};

const template = (id, tier) => ({ id, name: id.split('_').join(' '), tier, art: { layers: [{ src: `${id}/back.webp` }] } });
const CATALOG = [template('blush_peony', 'free'), template('sacred_mandir_classic', 'free'), template('udaipur_lakeside_resort', 'pro')];
const ALIASES = { ayodhya_mandir_classic: 'sacred_mandir_classic', destination_sunset_pro: 'udaipur_lakeside_resort' };

export const warmUp = () => {};
export const resolveTemplate = (id) => CATALOG.find((spec) => spec.id === (ALIASES[id] ?? id)) ?? null;
export const normalizeTemplate = (raw) => ({
  id: raw.id, name: raw.name ?? raw.templateName ?? 'Untitled', tier: raw.tier ?? 'pro', art: raw.art ?? { layers: [{ src: 'sacred_mandir_classic/back.webp' }] },
  ...(raw.kind === 'custom' && { kind: 'custom', layout: raw.layout }),
});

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

// The registry, in the smallest form the Worker reads. Tests of what the registry says need the real engine (realEngine in helpers.js).
const field = (id, max, type = 'text') => ({ id, type, max });
const SWITCHES = ['countdown', 'scratch', 'rsvp', 'gallery', 'story', 'nearby'];
export const FIELDS = [
  ...Object.entries(DETAIL_LIMITS).filter(([id]) => !['photos', 'events', 'film', 'contactPhone'].includes(id)).map(([id, max]) => field(id, max)),
  field('film', 300, 'url'), field('contactPhone', 20, 'phone'), field('age', 120, 'number'), field('photos', 6, 'photos'),
  { ...field('events', 12, 'events'), item: [field('title', 80), field('venue', 120), field('dress', 60), field('query', 200)] },
  { id: 'hostSide', type: 'choice', options: list('both', 'first', 'second') }, { id: 'language', type: 'choice', options: list('en', 'hi') },
  { id: 'reveal', type: 'choice', optionsFrom: 'reveals' },
  ...SWITCHES.map((key) => ({ id: key, type: 'toggle', path: `modules.${key}` })),
];

const builtIn = (id) => OCCASIONS.some((occasion) => occasion.id === id);
export function createRegistry(stored = []) {
  const added = new Map(stored.map((category) => [category.id, category]));
  const category = (id) => added.get(id) ?? { id: builtIn(id) ? id : 'invitation', form: { required: ['name1', 'name2', 'date'] } };
  const asked = (id, spec) => [...category(id).form.required, ...(spec?.needs ?? [])];
  return {
    has: (id) => builtIn(id) || added.has(id),
    category,
    requiredMissing: (details, id, spec) => asked(id, spec).filter((key) => !details[key] && (key !== 'name2' || details.hosts === 'couple')).map((key) => ({ field: key, message: `Fill in "${key}".` })),
  };
}
export const REGISTRY = createRegistry();
export const normalizeCategory = ({ id, group, label, form = { required: ['name1', 'date'] }, copy }) => ({ id, group, label, form, copy });
export const validateCategory = (raw) => (raw?.label?.en ? [] : ['The name needs a text in English.']);
export const validateTemplate = (spec) => (spec.name === 'Untitled' ? ['The name must have 2 to 64 characters.'] : []);
export const normalizeExtraValues = (raw) => Object.fromEntries(Object.entries(Object(raw)).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value)).slice(0, 20));
export const validateExtraValues = (values, fields = []) => fields.filter(({ key, required }) => required && !Object(values)[key]).map(({ key }) => ({ field: `extra.${key}`, message: `Fill in "${key}".` }));
