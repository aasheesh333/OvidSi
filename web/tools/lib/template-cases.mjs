// The details a template is tried with: everyday ones, very long ones, Hindi, almost nothing, everything.
import { sampleDetails } from '../../engine/index.js';
import { addDays } from '../../engine/dates.js';
import { normalizeExtraFields, REGISTRY } from '../../engine/schema/registry.js';
import { list } from '../../engine/schema/shape.js';
import { hiddenBy } from '../../engine/layout/data.js';

const LONG = {
  name1: 'Lakshmi Venkatasubramaniam', name2: 'Christopher Featherstonehaugh', headline: 'are celebrating with everyone who has known them since the very first day',
  family1: 'Padmavathi and Venkatanarasimharaju Subramaniam, together with the grandparents', family2: 'Margaret and Christopher Featherstonehaugh, with all the cousins',
  venueName: 'The Grand Ballroom and Terrace Gardens, Suryavanshi Heritage Palace Hotel, Old Lake Road, Udaipur',
};
const HINDI = {
  name1: 'अनन्या', name2: 'रोहन', family1: 'श्रीमती सुनीता एवं श्री राजेश शर्मा', family2: 'श्रीमती नीलम एवं श्री विक्रम मेहरा', blessing: 'बड़ों के आशीर्वाद और आप सबके स्नेह के साथ',
  welcome: 'आपकी उपस्थिति से हमारी खुशियाँ और बढ़ जाएँगी। सपरिवार अवश्य पधारें।', story: 'कुछ दिन ऐसे होते हैं जिन्हें अपनों के साथ ही बिताया जाता है। यह वैसा ही एक दिन है।',
  venueName: 'सूर्या गार्डन, जयपुर', dressCode: 'केसरिया या गुलाबी', nearby: 'हवा महल, आमेर क़िला, जौहरी बाज़ार', contactName: 'कविता', hashtag: 'साथकेपल',
};
const HINDI_EVENTS = [['स्वागत', '18:30', 'मुख्य द्वार'], ['रात्रि भोज', '20:00', 'बग़ीचा'], ['संगीत', '21:30', 'छत']];
const REST = {
  welcome: 'We would love to have you with us.', story: 'Some days are only worth having with the people you like. This is one of them, and it would not be the same without you.',
  blessing: 'Together with our families', dressCode: 'Festive and comfortable, in red, gold or ivory', nearby: 'Hawa Mahal, Amber Fort, Johari Bazaar', film: 'https://example.com/our-film',
  contactName: 'Kavita', contactPhone: '+91 98765 43210', hashtag: 'AForeverThing', family1: 'Sunita and Rajesh Sharma', family2: 'Neelam and Vikram Mehra',
};
const SENTENCE = 'There will be food, music and far too many stories, and we would love to have you with us for all of it. ';
const PHOTOS = [1, 2, 3, 4, 5, 6].map((n) => `photo_${n}`);

/** The category ids a template is for, as far as the registry knows them. registry: with categories that are not built in. */
export const categoriesOf = (template, registry = REGISTRY) => list(template.occasions).filter((id) => registry.has(id));

/** The ids of the fields its form asks for, for one category. */
export const askedBy = (template, category, registry = REGISTRY) =>
  registry.form(category, template.hosts, { needs: template.needs, child: template.style === 'kids' }).sections.flatMap((section) => section.fields.map((field) => field.id));

/** Keeps what the category has a field for. */
function only(details, asked) {
  const keep = (id) => asked.includes(id) || !REGISTRY.field(id);
  return Object.fromEntries(Object.entries(details).filter(([id]) => keep(id)));
}

const extraAnswer = (field, text) => ({
  text, longtext: text, number: 3, date: '2031-10-23', time: '17:45', url: 'https://example.com/more', choice: field.options?.[0]?.id, toggle: true,
})[field.type];
const extras = (template, text) => Object.fromEntries(normalizeExtraFields(template.extraFields).map((field) => [field.key, typeof text === 'function' ? text(field) : extraAnswer(field, text)]));

/** { usual, long, hindi, empty, full }, each { title, details, lang }. For the first category of the template unless one is named. */
export function casesOf(template, { registry = REGISTRY, category = categoriesOf(template, registry)[0], now = Date.now() } = {}) {
  const asked = askedBy(template, category, registry);
  const usual = { ...sampleDetails(category, template, now, registry), occasion: category, hosts: template.hosts, extra: extras(template, 'A plant for every guest'), cover: PHOTOS[3], photos: PHOTOS.slice(0, 3) };
  const single = template.hosts === 'single';
  const fill = (id, text) => text.repeat(9).slice(0, REGISTRY.field(id).max - 1).replace(/\s+\S*$/, '.');
  const event = (i, more) => ({ title: `Part ${i + 1}`, date: addDays(usual.date, Math.floor(i / 4)), time: `${10 + i}:30`, venue: 'Terrace garden', dress: 'Bright colours', query: '', ...more });
  const events = asked.includes('events');
  return {
    usual: { title: 'An everyday invitation', details: only(usual, asked), lang: 'en' },
    long: {
      title: 'Very long names', lang: 'en',
      details: only({ ...usual, ...LONG, ...(single && { name2: '', family2: '' }), events: events ? [event(0, { title: 'Welcome drinks, garlands and a slow walk through the lantern garden', venue: LONG.venueName.slice(0, 118) }), event(1)] : [] }, asked),
    },
    hindi: {
      title: 'In Hindi', lang: 'hi',
      details: only({ ...usual, ...HINDI, ...(single && { name2: '', family2: '' }), headline: '', language: 'hi', events: HINDI_EVENTS.map(([title, time, venue], i) => event(i, { title, time, venue, dress: '', date: usual.date })) }, asked),
    },
    empty: { title: 'Almost nothing filled in', lang: 'en', details: { occasion: category, hosts: template.hosts, name1: usual.name1, name2: usual.name2, date: usual.date } },
    full: {
      title: 'Every field full', lang: 'en',
      details: only({
        ...usual, ...REST, ...(single && { family2: '' }), headline: usual.headline || 'and everyone who loves a good evening', welcome: fill('welcome', SENTENCE), story: fill('story', SENTENCE), blessing: fill('blessing', SENTENCE),
        extra: extras(template, 'A plant for every guest, grown on our own balcony'), photos: PHOTOS, events: Array.from({ length: 12 }, (_, i) => event(i)),
      }, asked),
    },
  };
}

/** Distinct words that no template contains by chance. */
const mark = (n) => `Zq${String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26))}v`;
const letter = (i) => String.fromCharCode(97 + i);
const DAY = '2031-10-29';
const PLAIN = ['name1', 'name2', 'headline', 'family1', 'family2', 'blessing', 'welcome', 'story', 'venueName', 'venueQuery', 'dressCode', 'contactName'];

/**
 * Details with a marker in every field, and where each marker must turn up:
 * [{ field, label, find: [text, ...] }] for words and addresses on the page, or { field, label, selector }. Lists are as
 * long as they can be, because a design may leave out the last ones without anybody noticing.
 * Our own wording with the age only shows while the host has written none, so that is a second set of details.
 */
export function markersFor(template, category, registry = REGISTRY) {
  const asked = askedBy(template, category, registry);
  const labelOf = (id) => REGISTRY.field(id).label.en;
  const wanted = [];
  const details = { occasion: category, hosts: template.hosts, language: 'en', modules: {}, extra: {} };
  const put = (field, value, find, label = labelOf(field)) => { details[field] = value; wanted.push({ field, label, find }); };
  let n = 0;
  for (const id of asked) {
    if (PLAIN.includes(id)) { const word = mark(n++); put(id, word, [word]); }
  }
  if (asked.includes('date')) put('date', DAY, ['29', 'Oct']);
  if (asked.includes('time')) put('time', '17:43', ['5:43']);
  if (asked.includes('nearby')) { const places = Array.from({ length: 14 }, (_, i) => `Zqnb${letter(i)}v`); put('nearby', places.join(', '), places); }
  if (asked.includes('film')) put('film', 'https://example.com/zqfilm', ['zqfilm']);
  if (asked.includes('contactPhone')) put('contactPhone', '98765 12345', ['12345']);
  if (asked.includes('hashtag')) put('hashtag', '#Zqtagv', ['Zqtagv']);
  if (asked.includes('photos')) put('photos', PHOTOS, PHOTOS);
  if (asked.includes('cover')) put('cover', 'photo_7', ['photo_7']);
  if (asked.includes('events')) {
    const word = (part, i) => `Zq${part}${letter(i)}v`;
    details.events = Array.from({ length: REGISTRY.field('events').max }, (_, i) => ({
      title: word('ti', i), date: i ? DAY : '2031-11-28', time: `18:${40 + i}`, venue: word('ve', i), dress: word('dr', i), query: word('qu', i),
    }));
    const every = (find) => details.events.map((_, i) => find(i));
    for (const [part, find] of [['title', every((i) => word('ti', i))], ['date', ['28', 'Nov']], ['time', every((i) => `6:${40 + i}`)], ['venue', every((i) => word('ve', i))], ['dress', every((i) => word('dr', i))], ['query', every((i) => word('qu', i))]]) {
      const { label } = REGISTRY.field('events').item.find((item) => item.id === part);
      wanted.push({ field: 'events', label: `${labelOf('events')}, ${label.en.toLowerCase()}`, find });
    }
  }
  for (const [id, selector] of [['showCountdown', '#ov-count'], ['showScratch', '#ov-scratch'], ['showRsvp', '#ov-form']]) if (asked.includes(id)) wanted.push({ field: id, label: labelOf(id), selector });
  normalizeExtraFields(template.extraFields).forEach((field) => {
    const word = mark(n++);
    const find = { number: ['7319'], date: ['19', 'March'], time: ['7:53'], url: ['zqmore'], choice: [field.options?.[0]?.label?.en], toggle: [field.label?.en] }[field.type] ?? [word];
    details.extra[field.key] = { number: Math.min(7319, field.max || 7319), date: '2032-03-19', time: '07:53', url: 'https://example.com/zqmore', choice: field.options?.[0]?.id, toggle: true }[field.type] ?? word;
    wanted.push({ field: `extra.${field.key}`, label: field.label?.en ?? field.key, find: field.type === 'number' ? [String(details.extra[field.key])] : find });
  });
  const hidden = new Set(hiddenBy(template));
  const sets = [{ details, wanted: wanted.filter(({ field }) => !hidden.has(field)) }];
  if (asked.includes('age') && !hidden.has('age')) sets.push({ details: { ...details, headline: '', age: 97 }, wanted: [{ field: 'age', label: labelOf('age'), find: ['97'] }] });
  return sets;
}
