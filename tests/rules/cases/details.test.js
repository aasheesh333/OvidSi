// The shape and the sizes of Details (contract section 4), in the profile and in an invitation.

import { before, test } from 'node:test';
import { doc, setDoc } from 'firebase/firestore';
import { allowed, clear, denied, people } from '../support/emulator.js';
import { EARLIER, details, event, fullDetails, invitation, long, times, touched } from '../support/fixtures.js';

const profile = (data, id = data.occasion) => setDoc(doc(people.owner, `users/asha/profile/${id}`), { ...data, ...touched() });
const saved = (change) => profile(details(change), 'wedding');
const savedEvent = (change) => saved({ events: [event(), event(change)] });

before(clear);

test('full details in Hindi, with 12 events, are accepted', async () => {
  await allowed(profile(fullDetails()));
  await allowed(setDoc(doc(people.owner, 'users/asha/invitations/full'), invitation({}, fullDetails())));
});

test('what is still open may be empty', () => allowed(saved({
  date: '', time: '', reveal: '', blessing: '', venueName: '', venueQuery: '', family1: '', modules: {}, events: [event({ date: '', time: '' })],
})));

test('the profile is filed under its occasion and stamped by the server', async () => {
  await denied(setDoc(doc(people.owner, 'users/asha/profile/wedding'), { ...details(), updatedAt: EARLIER }));
  await denied(profile(details(), 'birthday'));
  await allowed(profile(details({ occasion: 'kitty' }), 'kitty'), 'a category added later');
});

test('text longer than its limit is refused, and every character counts once', async () => {
  const limits = {
    name1: 60, name2: 60, headline: 80, family1: 120, family2: 120, blessing: 220, welcome: 500, story: 800, venueName: 140,
    venueQuery: 250, dressCode: 300, nearby: 300, hashtag: 40, contactName: 60, contactPhone: 20,
  };
  for (const [key, max] of Object.entries(limits)) {
    await allowed(saved({ [key]: '🪔'.repeat(max) }), key);
    await denied(saved({ [key]: long(max + 1) }), key);
  }
});

test('text may have several lines', () => allowed(saved({ welcome: 'One\nTwo', dressCode: 'Red\nGold', name1: 'A\nB' })));

test('wrong types are refused in every field', async () => {
  const wrong = { schema: '2', age: '5', photos: 'p1', modules: [true], events: 'Haldi' };
  for (const key of Object.keys(details())) {
    await denied(saved({ [key]: wrong[key] ?? 7 }), `${key} as another type`);
    await denied(saved({ [key]: null }), `${key} as null`);
    await denied(saved({ [key]: { x: 1 } }), `${key} as a map`);
  }
});

test('a missing field is refused', async () => {
  for (const key of Object.keys(details())) {
    const { [key]: _, ...rest } = details();
    await denied(profile(rest, 'wedding'), key);
  }
});

test('unknown fields are refused', async () => {
  await denied(saved({ watermark: false }));
  await denied(saved({ brideName: 'Ananya' }));
  await denied(setDoc(doc(people.owner, 'users/asha/invitations/x'), invitation({ template: {} })));
});

test('values outside the vocabulary are refused', async () => {
  const wrong = {
    schema: 1, occasion: 'a wedding', hosts: 'three', name1: '', hostSide: 'bride', age: -1, language: 'fr', reveal: 'explosion',
    date: '18 December 2027', time: '6 pm', tz: 'Asia/Kolkata; drop', film: 'http://example.com/a', cover: '../secret',
  };
  for (const [key, value] of Object.entries(wrong)) await denied(saved({ [key]: value }), key);
  for (const date of ['2027-13-01', '2027-00-10', '2027-12-32', '2027-12-18T00:00', ' 2027-12-18']) await denied(saved({ date }), date);
  for (const time of ['24:00', '18:60', '8:30', '18:30:00']) await denied(saved({ time }), time);
  for (const film of ['javascript:alert(1)', 'https://', 'https://example.com/a b', `https://example.com/${'a'.repeat(281)}`]) await denied(saved({ film }), film);
  await denied(saved({ age: 121 }));
  await denied(saved({ age: 5.5 }));
});

test('photos are at most 6 ids', async () => {
  await allowed(saved({ photos: times(6, (i) => `photo_${i}`), cover: 'photo_0' }));
  await denied(saved({ photos: times(7, (i) => `p${i}`) }));
  await denied(saved({ photos: ['https://example.com/a.jpg'] }));
  await denied(saved({ photos: ['p1 p2'] }));
  await denied(saved({ photos: ['x'.repeat(129)] }));
  await denied(saved({ photos: [{ id: 'p1' }] }));
});

test('modules are known switches', async () => {
  await denied(saved({ modules: { countdown: 'yes' } }));
  await denied(saved({ modules: { countdown: true, tracking: true } }));
});

test('extra answers are a flat map of at most 20 short values', async () => {
  const answers = (count) => Object.fromEntries(times(count, (i) => [`answer${i}`, 'yes']));
  await allowed(saved({ extra: {} }));
  await allowed(saved({ extra: { returnGift: 'हाथ से बने दीये\nEach one different', guests: 40, veg: true } }));
  await allowed(saved({ extra: answers(20) }));
  for (const extra of [
    answers(21), { 'bad key': 'x' }, { '1st': 'x' }, { ['k'.repeat(41)]: 'x' }, { nested: { a: 1 } }, { list: ['a'] }, { long: long(1000).repeat(21) },
    'text', ['a'],
  ]) await denied(saved({ extra }), JSON.stringify(extra).slice(0, 80));
});

test('events are checked one by one', async () => {
  await allowed(savedEvent({ title: '🪔'.repeat(80), venue: long(120), dress: long(60), query: long(200) }));
  await denied(saved({ events: times(13, () => event()) }), '13 events');
  const wrong = {
    title: ['', long(81), ['x']], date: ['17 Dec', '2027-02-40', 20271217], time: ['9:30', '25:00'], venue: [long(121), {}],
    dress: [long(61)], query: [long(201), 'a\u001fb'],
  };
  for (const [key, values] of Object.entries(wrong)) {
    for (const value of values) await denied(savedEvent({ [key]: value }), `${key}: ${JSON.stringify(value)}`);
  }
  await denied(savedEvent({ mapQuery: 'x' }), 'an unknown key');
  const { dress, ...noDress } = event();
  await denied(saved({ events: [noDress] }), 'a missing key');
  await denied(saved({ events: [{ ...noDress, mapQuery: '' }] }), 'an unknown key in place of a missing one');
  await denied(saved({ events: ['Haldi'] }));
  for (const place of times(12, (i) => i)) {
    await denied(saved({ events: times(12, (i) => event(i === place ? { time: 'noon' } : {})) }), `event ${place + 1} of 12`);
  }
});

test('an invitation needs a template id and a plain link', async () => {
  const save = (change) => setDoc(doc(people.owner, `users/asha/invitations/${Math.random().toString(36).slice(2)}`), invitation(change));
  await allowed(save({ slug: '' }));
  await denied(setDoc(doc(people.owner, 'users/asha/invitations/a b'), invitation()), 'an id with a space');
  await allowed(save({ templateId: 'aB3xYz09QwErTyUiOp12' }), 'an id from the old admin screen');
  for (const change of [
    { occasion: 'a wedding' }, { templateId: '' }, { templateId: 'a/b' }, { templateId: 'x'.repeat(65) }, { slug: 'Ananya Rohan' }, { slug: 'a.b' },
    { slug: 'x'.repeat(49) }, { slug: 5 },
  ]) await denied(save(change), JSON.stringify(change));
});
