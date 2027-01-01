// Valid documents. Each test changes one thing.

import { Bytes, Timestamp, serverTimestamp } from 'firebase/firestore';

export const long = (size) => 'शुभ विवाह के पावन अवसर पर आप सपरिवार सादर आमंत्रित हैं '.repeat(20).slice(0, size);
export const times = (count, make) => Array.from({ length: count }, (_, i) => make(i));
export const EARLIER = Timestamp.fromDate(new Date('2026-01-01T00:00:00Z'));

export const details = (change) => ({
  schema: 2, occasion: 'wedding', hosts: 'couple', name1: 'Ananya', name2: 'Rohan', hostSide: 'both', age: 0, headline: '',
  family1: 'Meera and Rajesh Sharma', family2: '', blessing: 'With the blessings of our elders', welcome: '', story: '',
  date: '2027-12-18', time: '18:30', tz: 'Asia/Kolkata', venueName: 'City Palace, Udaipur', venueQuery: 'City Palace, Udaipur',
  dressCode: '', nearby: '', film: '', hashtag: '', contactName: '', contactPhone: '', photos: [], cover: '',
  language: 'en', reveal: 'doors',
  modules: { countdown: true, scratch: true, rsvp: true, gallery: false, story: false, nearby: false },
  events: [event()],
  ...change,
});

export const event = (change) => ({
  title: 'Haldi', date: '2027-12-17', time: '11:00', venue: 'Marigold Lawn', dress: 'Yellow', query: '', ...change,
});

/** Every field at its limit, in Hindi, with 12 events. */
export const fullDetails = (change) => details({
  occasion: 'savethedate', name1: long(60), name2: long(60), hostSide: 'second', age: 120, headline: long(80),
  family1: long(120), family2: long(120), blessing: long(220), welcome: long(500), story: long(800),
  venueName: long(140), venueQuery: long(250), dressCode: long(300), nearby: long(300),
  film: `https://example.com/${'a'.repeat(280)}`, hashtag: long(40), contactName: long(60), contactPhone: '+91 98765 43210 1234',
  photos: times(6, (i) => `photo_${i}`.padEnd(128, 'x')), cover: 'photo_0'.padEnd(128, 'x'), language: 'hi', reveal: 'jharokha',
  events: times(12, () => event({ title: long(80), venue: long(120), dress: long(60), query: long(200) })),
  extra: Object.fromEntries(times(20, (i) => [`${'answer'.padEnd(37, 'x')}_${i}`, i === 0 ? true : i === 1 ? 7 : long(800)])),
  ...change,
});

export const stamps = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
export const oldStamps = () => ({ createdAt: EARLIER, updatedAt: EARLIER });
export const touched = () => ({ updatedAt: serverTimestamp() });

export const account = (userId, email, change) => ({
  userId, displayName: 'Asha', email, proActive: false, unlockedTemplateIds: [], ...stamps(), ...change,
});

export const invitation = (change, base = details()) => ({
  ...base, userId: 'asha', templateId: 'blush_peony', slug: 'ananya-rohan', paid: false, paidSource: '', ...stamps(), ...change,
});

/** What the old Android app wrote. */
export const legacyInvitation = (change) => ({
  userId: 'asha', templateId: 'ayodhya_mandir_classic', templateTier: 'free', paid: false, slug: 'ananya-rohan', hostSide: 'bride',
  brideName: 'Ananya', groomName: 'Rohan', familyBlessing: 'Together with their families', weddingDateMillis: 1_797_552_000_000,
  weddingDateLabel: '18 December 2026', openingStyle: 'doors', primaryVenueName: 'City Palace Courtyard, Udaipur',
  primaryVenueMapQuery: 'City Palace, Udaipur', welcomeMessage: 'Join us', wardrobeGuide: 'Pastels', nearbyPlaces: 'Lake Pichola',
  videoLink: '', coverPhotoUri: 'content://media/1', showCountdown: true, showScratchDate: true, showRsvpSection: true,
  events: [{ title: 'Haldi', dateLabel: '17 Dec 2026', timeLabel: '11:00 AM', venue: 'Lawn', dressCode: 'Yellow', mapQuery: '' }],
  ...oldStamps(), ...change,
});

export const legacyTemplate = () => ({
  name: 'Old Gate', subtitle: 'From the old admin screen', culture: 'ROYAL_INDIAN', tier: 'free', artworkKey: 'royal_indian',
  primaryHex: '#5C1124', accentHex: '#C6922E', surfaceHex: '#FAF6F0', openingStyle: 'doors', ambientEffect: 'petals',
  fontStyle: 'playfair', createdBy: 'chief', createdAt: EARLIER,
});

export const layer = (change) => ({ src: 'moonlit_gate/back.webp', depth: 0.15, anim: 'none', ...change });
export const defaultEvent = (change) => ({ title: 'Haldi', dayOffset: -1, time: '10:30', venue: '', dress: '', ...change });

export const extraField = (change) => ({
  key: 'returnGift', type: 'text', label: { en: 'Return gift note', hi: 'उपहार' }, hint: '', max: 120, required: false, options: [], ...change,
});

export const spec = (change) => ({
  id: 'moonlit_gate', name: 'Moonlit Gate', subtitle: 'A quiet arch under stars', occasions: ['wedding', 'engagement'],
  hosts: 'couple', style: 'palace', tier: 'pro', order: 120,
  palette: { ink: '#6E3546', accent: '#B78B4B', surface: '#FBF8F3', wash: '#C9707F', deep: '#3A1420', onDeep: '#FFF6EA' },
  fonts: { display: 'great_vibes', heading: 'playfair', upper: false, scale: 1.45 },
  art: { layers: [layer(), layer({ src: 'db:front_1', depth: 1, anim: 'sway' })], tint: '', tintOpacity: 0 },
  nameBox: { x: 50, y: 48, w: 62 }, card: 'ivory', reveal: 'envelope', ambient: 'petals',
  defaults: { blessing: '', welcome: '', dressCode: '', nearby: '', events: [defaultEvent()] },
  ...change,
});

/** Every optional key and as many layers, events and extra fields as are allowed together. */
export const fullSpec = (change) => spec({
  name: long(64), subtitle: long(120), occasions: ['wedding', 'savethedate', 'engagement', 'haldi', 'mehendi', 'sangeet',
    'reception', 'anniversary', 'birthday', 'party', 'garba', 'babyshower', 'naming', 'housewarming', 'pooja'],
  art: { layers: times(8, (i) => layer({ src: `moonlit_gate/layer-${i}.webp`, anim: 'twinkle' })), tint: '#7C1030', tintOpacity: 0.4 },
  nameBox: { x: 50, y: 48, w: 62, h: 30, depth: 0.3, tone: 'light' },
  defaults: {
    blessing: long(220), welcome: long(500), dressCode: long(300), nearby: long(300),
    events: times(2, () => defaultEvent({ title: long(80), venue: long(120), dress: long(60) })),
  },
  specVersion: 1, kind: 'custom', layout: { html: 'अ'.repeat(61_440), css: 'a'.repeat(61_440) },
  needs: times(20, (i) => `field_${i}`), hides: [{ field: 'story', why: 'No room' }],
  extraFields: times(6, (i) => extraField({ key: `field_${i}` })),
  ...change,
});

export const template = (createdBy, change) => ({ ...spec(), status: 'live', createdBy, ...stamps(), ...change });

export const category = (change) => ({
  id: 'kitty', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'party-popper', hosts: ['single'], order: 400,
  form: { required: ['name1', 'date'], optional: ['dressCode'], labels: { name1: { en: 'Host', hi: 'मेज़बान' } }, hints: {} },
  copy: { en: { title: 'Kitty party' }, hi: { title: 'किटी पार्टी' } }, sections: ['hosts', 'when'],
  eventSuggestions: [{ title: 'Tambola' }], sample: { name1: 'Nisha' }, status: 'live', ...change,
});

export const asset = (createdBy, change) => ({
  mime: 'image/webp', bytes: Bytes.fromUint8Array(new Uint8Array(1000)), width: 780, height: 1120, createdBy,
  createdAt: serverTimestamp(), ...change,
});

export const site = (change) => ({
  userId: 'asha', slug: 'ananya-rohan', liveUrl: 'https://ananya-rohan.ovidsi.com', invitationId: 'inv1', templateId: 'blush_peony',
  watermark: true, status: 'live', details: details(), deployedAt: EARLIER, views: 0, ...change,
});
