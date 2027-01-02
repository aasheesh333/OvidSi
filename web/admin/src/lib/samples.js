// The invitations a template is tried with before it goes live: an everyday one, long names, Hindi, almost nothing, everything.
import { sampleDetails } from './engine.js';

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

// Six quiet pictures of hills and a low sun, so that a preview needs no photo of anyone.
const TONES = [['#F7B267', '#D1495B', '#6B2D5C'], ['#9BD1C6', '#3E7C8B', '#1F4E5F'], ['#F9D5A7', '#E58C6A', '#8C4A52'], ['#B8C0FF', '#7B6FB0', '#3C2E6B'], ['#FCE7B2', '#A3B18A', '#4A6B4F'], ['#FFC9C4', '#D9738A', '#7A3350']];
const photo = (place) => {
  const [sky, far, near] = TONES[place % 6];
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="${sky}"/><circle cx="${90 + ((place * 67) % 220)}" cy="190" r="58" fill="#fff" opacity=".75"/><path d="M0 300q90-90 200-30t200-40v270H0z" fill="${far}"/><path d="M0 390q120-70 230-10t170-30v150H0z" fill="${near}"/></svg>`)}`;
};
/** { photoId: address } for the sample photos. */
export const SAMPLE_PHOTOS = Object.fromEntries(PHOTOS.map((id, i) => [id, photo(i)]));

const day = (date, add) => new Date(Date.parse(`${date}T00:00:00Z`) + add * 86_400_000).toISOString().slice(0, 10);
const answer = (field, text) => ({ text, longtext: text, number: 3, date: '2031-10-23', time: '17:45', url: 'https://example.com/more', choice: field.options?.[0]?.id, toggle: true })[field.type];

/**
 * casesOf(template, category, registry, now) -> [{ id, label, details, lang }]
 * Only what the form of this category asks for is filled in, as it would be for a real host.
 */
export function casesOf(template, category, registry, now = Date.now()) {
  const asked = registry.form(category, template.hosts, { needs: template.needs, child: template.style === 'kids' }).sections.flatMap((section) => section.fields.map((field) => field.id));
  const only = (details) => Object.fromEntries(Object.entries(details).filter(([id]) => asked.includes(id) || !registry.field(id)));
  const extras = (text) => Object.fromEntries(template.extraFields.map((field) => [field.key, answer(field, text)]));
  const usual = { ...sampleDetails(category, template, now, registry), occasion: category, hosts: template.hosts, extra: extras('A plant for every guest'), cover: PHOTOS[3], photos: PHOTOS.slice(0, 3) };
  const single = template.hosts === 'single';
  const fill = (id, text) => text.repeat(9).slice(0, registry.field(id).max - 1).replace(/\s+\S*$/, '.');
  const event = (i, more) => ({ title: `Part ${i + 1}`, date: day(usual.date, Math.floor(i / 4)), time: `${10 + i}:30`, venue: 'Terrace garden', dress: 'Bright colours', query: '', ...more });
  const plan = asked.includes('events');
  return [
    { id: 'usual', label: 'Everyday', lang: 'en', details: only(usual) },
    { id: 'long', label: 'Long names', lang: 'en', details: only({ ...usual, ...LONG, ...(single && { name2: '', family2: '' }), events: plan ? [event(0, { title: 'Welcome drinks, garlands and a slow walk through the lantern garden', venue: LONG.venueName.slice(0, 118) }), event(1)] : [] }) },
    { id: 'hindi', label: 'Hindi', lang: 'hi', details: only({ ...usual, ...HINDI, ...(single && { name2: '', family2: '' }), headline: '', language: 'hi', events: HINDI_EVENTS.map(([title, time, venue], i) => event(i, { title, time, venue, dress: '', date: usual.date })) }) },
    { id: 'empty', label: 'Almost empty', lang: 'en', details: { occasion: category, hosts: template.hosts, name1: usual.name1, name2: usual.name2, date: usual.date } },
    { id: 'full', label: 'Everything', lang: 'en', details: only({
      ...usual, ...REST, ...(single && { family2: '' }), headline: usual.headline || 'and everyone who loves a good evening', welcome: fill('welcome', SENTENCE), story: fill('story', SENTENCE), blessing: fill('blessing', SENTENCE),
      extra: extras('A plant for every guest, grown on our own balcony'), photos: PHOTOS, events: Array.from({ length: 12 }, (_, i) => event(i)),
    }) },
  ];
}
