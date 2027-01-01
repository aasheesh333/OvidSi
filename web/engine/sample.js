// Fictional details for previews of a template nobody has filled in yet.

import { occasionOf } from './vocabulary.js';
import { normalizeDetails } from './details.js';
import { normalizeTemplate } from './template.js';
import { addDays, wallClock } from './dates.js';

const COUPLES = {
  temple: ['Ananya', 'Rohan'], palace: ['Meera', 'Arjun'], nikah: ['Zoya', 'Armaan'], sikh: ['Simran', 'Gurbaaz'], south: ['Nila', 'Karthik'],
  textile: ['Ishita', 'Dhruv'], floral: ['Tara', 'Kabir'], modern: ['Aisha', 'Neil'], destination: ['Maya', 'Vivaan'], kids: ['Riya', 'Aman'],
  glam: ['Kiara', 'Veer'], festive: ['Pooja', 'Yash'],
};
const FAMILIES = {
  nikah: ['Farah and Imran Siddiqui', 'Nazia and Salman Qureshi'], sikh: ['Harleen and Jaspreet Gill', 'Manpreet and Kulwant Sandhu'],
  south: ['Revathi and Suresh Raman', 'Lakshmi and Prakash Iyer'],
};
const SINGLES = { birthday: 'Aarav', party: 'Nisha', garba: 'The Patel family', naming: 'The Kapoor family', housewarming: 'The Mehra family', pooja: 'The Trivedi family' };

const COMMON = {
  time: '18:00', venueName: 'Surya Garden, Jaipur', venueQuery: 'Jaipur, Rajasthan', contactName: 'Kavita', contactPhone: '',
};
const BY_OCCASION = {
  wedding: { hashtag: 'AForeverThing', story: 'We met over a shared umbrella and an argument about the best chai in town. Five years later we still do not agree on the chai, but we agree on everything that matters.' },
  savethedate: { hashtag: 'AForeverThing' },
  birthday: { age: 5, family1: 'Mum and Dad', welcome: 'There will be cake, games and far too many balloons. Come and play.' },
  party: { welcome: 'Good music, good food and all the people we like. That is the whole plan.' },
  garba: { welcome: 'Nine beats, one circle and room for everyone. Bring your dandiya and your dancing shoes.' },
  anniversary: { age: 25, welcome: 'Twenty five years, one long conversation. Join us as we raise a glass to the next twenty five.' },
  babyshower: { welcome: 'A little one is on the way. Join us for an afternoon of blessings, bangles and sweets.' },
  naming: { welcome: 'Our family has grown by ten tiny fingers. Join us as we share the name with you.', family1: 'Priya and Nikhil Kapoor' },
  housewarming: { welcome: 'New doors, old friends. Come and bless our home and stay for lunch.', family1: 'Sunita and Anil Mehra' },
  pooja: { welcome: 'Please join us for the pooja and stay for prasad.', family1: 'Hetal and Jayesh Trivedi', time: '10:00' },
};

/** A short plan for an occasion the template's own example was not written for. */
const plan = (...rows) => rows.map(([title, time, venue, dress = '', dayOffset = 0]) => ({ title, time, venue, dress, dayOffset }));
const EVENTS = {
  wedding: plan(['Haldi and mehendi', '11:00', 'Courtyard', 'Yellow and green', -1], ['Wedding ceremony', '18:00', 'Main lawn', 'Festive']),
  savethedate: [],
  engagement: plan(['Ring ceremony', '18:30', 'Garden terrace', 'Pastels'], ['Dinner and dancing', '20:00', 'Main hall']),
  haldi: plan(['Haldi', '10:30', 'Courtyard', 'Yellow'], ['Lunch', '13:00', 'Garden']),
  mehendi: plan(['Mehendi', '15:00', 'Courtyard', 'Green'], ['Songs and chaat', '18:00', 'Terrace']),
  sangeet: plan(['Performances', '19:30', 'Ballroom', 'Festive'], ['Dinner', '21:30', 'Poolside']),
  reception: plan(['Welcome drinks', '19:00', 'Foyer', 'Evening wear'], ['Dinner', '20:30', 'Ballroom']),
  anniversary: plan(['Cake and toasts', '19:00', 'Terrace', 'Evening wear'], ['Dinner', '20:30', 'Dining hall']),
  birthday: plan(['Games', '16:30', 'Play lawn'], ['Cake', '18:00', 'Party room']),
  party: plan(['Doors open', '19:00', 'Rooftop'], ['Dinner', '21:00', 'Terrace']),
  garba: plan(['Aarti', '19:30', 'Main ground', 'Chaniya choli and kediyu'], ['Garba', '20:00', 'Main ground']),
  babyshower: plan(['Blessings', '11:30', 'Living room', 'Pastels'], ['Lunch', '13:00', 'Garden']),
  naming: plan(['Ceremony', '10:30', 'Prayer hall'], ['Lunch', '12:30', 'Garden']),
  housewarming: plan(['Pooja', '09:30', 'Front door'], ['Lunch', '12:30', 'Terrace']),
  pooja: plan(['Pooja', '10:00', 'Prayer hall'], ['Prasad', '12:30', 'Courtyard']),
};

/** The Saturday closest to a year from now. */
function yearAhead(now) {
  const date = addDays(wallClock(now).date, 364);
  return addDays(date, 6 - new Date(`${date}T00:00:00Z`).getUTCDay());
}

export function sampleDetails(occasion, template, now = Date.now()) {
  const spec = normalizeTemplate(template);
  const { id, hosts: usual } = occasionOf(occasion ?? spec.occasions[0]);
  const hosts = spec.occasions.includes(id) ? spec.hosts : usual;
  const date = yearAhead(now);
  const [name1, name2] = COUPLES[spec.style] ?? COUPLES.palace;
  const [family1, family2] = FAMILIES[spec.style] ?? ['Sunita and Rajesh Sharma', 'Neelam and Vikram Mehra'];
  const people = hosts === 'couple'
    ? { name1, name2, ...(id === 'babyshower' ? {} : { family1, family2 }) }
    : { name1: SINGLES[id] ?? name1, name2: '' };
  const own = id === spec.occasions[0];
  const { events, ...words } = own ? spec.defaults : { ...spec.defaults, blessing: '', welcome: '', events: EVENTS[id] ?? [] };
  const given = Object.fromEntries(Object.entries(words).filter(([, value]) => value));
  return normalizeDetails({
    schema: 2, occasion: id, hosts, date, tz: 'Asia/Kolkata', language: 'en', reveal: spec.reveal,
    ...COMMON, ...people, ...BY_OCCASION[id], ...given,
    events: events.map(({ dayOffset, ...event }) => ({ ...event, date: addDays(date, dayOffset), query: '' })),
  });
}
