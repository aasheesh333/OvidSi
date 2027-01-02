// The check of an invitation before it goes live, against the one list of fields and categories (contract section 11).
import { describe, expect, it } from 'vitest';
import { checkDetails } from '../src/details.js';
import { FIELDS, REGISTRY, createRegistry, resolveTemplate } from '../src/engine.js';
import { categoryDoc, details, realEngine } from './helpers.js';

const problems = (over, context) => checkDetails(details(over), context).problems;
const template = (over) => ({ ...resolveTemplate('blush_peony'), ...over });
const question = (over) => ({ key: 'returnGift', type: 'text', label: { en: 'Return gift note', hi: 'उपहार' }, ...over });

describe.skipIf(!realEngine)('what the category asks for', () => {
  it('needs the second name when there are two, and not when there is one', () => {
    expect(problems({})).toEqual({});
    expect(problems({ name2: '' })).toEqual({ name2: expect.stringMatching(/^Fill in ".+"\.$/) });
    expect(problems({ name2: '   ' })).toHaveProperty('name2');
    expect(problems({ hosts: 'single', name2: '' })).toEqual({});
  });

  it('always needs a name and a date', () => {
    for (const occasion of REGISTRY.categories.map(({ id }) => id)) {
      expect(Object.keys(problems({ occasion, name1: '', date: '' })), occasion).toEqual(expect.arrayContaining(['name1', 'date']));
    }
  });

  it('reads a missing category as a wedding and one nobody knows as a general invitation', () => {
    expect(checkDetails(details({ occasion: undefined }))).toMatchObject({ details: { occasion: 'wedding' }, problems: {} });
    expect(checkDetails(details({ occasion: 'kitty_party' }))).toMatchObject({ details: { occasion: 'kitty_party' }, problems: {} });
    for (const occasion of ['Kitty Party', '../wedding', 7, ['wedding'], 'x'.repeat(40)]) expect(problems({ occasion }), String(occasion)).toHaveProperty('occasion');
  });

  it('follows a category from the database, also where it differs from the built-in one', () => {
    const optional = REGISTRY.category('party').form.optional.filter((id) => id !== 'venueName');
    const kitty = categoryDoc('kitty_party', { form: { ...REGISTRY.category('party').form, required: ['name1', 'date', 'venueName'], optional } });
    const registry = createRegistry([kitty]);
    const mine = { occasion: 'kitty_party', hosts: 'single', name2: '' };
    expect(problems({ ...mine, venueName: '' }, { registry })).toEqual({ venueName: 'Fill in "Venue".' });
    expect(problems({ ...mine, venueName: '' })).toEqual({});
    expect(problems(mine, { registry })).toEqual({});
    // The built-in parties ask for the second name of two hosts; this one does not.
    expect(problems({ ...mine, hosts: 'couple' }, { registry })).toEqual({});
    expect(problems({ occasion: 'party', name2: '' }, { registry })).toHaveProperty('name2');
  });
});

describe.skipIf(!realEngine)('what the template asks for', () => {
  it('needs the fields the design cannot do without', () => {
    const needy = template({ needs: ['venueName', 'story'] });
    expect(problems({ story: '' }, { template: needy })).toEqual({ story: expect.stringContaining('Fill in') });
    expect(problems({ story: 'We met at a wedding.' }, { template: needy })).toEqual({});
    expect(problems({ story: '' }, { template: template() })).toEqual({});
  });

  it('checks the answers to its own questions as they were typed', () => {
    const asking = template({ extraFields: [
      question({ required: true, max: 20 }), question({ key: 'guests', type: 'number', max: 500 }), question({ key: 'plusOne', type: 'toggle' }),
      question({ key: 'theme', type: 'choice', options: [{ id: 'retro', label: { en: 'Retro', hi: 'रेट्रो' } }, { id: 'neon', label: { en: 'Neon', hi: 'नियॉन' } }] }),
      question({ key: 'playlist', type: 'url' }),
    ] });
    const extra = (answers) => problems({ extra: answers }, { template: asking });
    const good = { returnGift: 'A small plant', guests: 120, plusOne: true, theme: 'neon', playlist: 'https://music.example/list' };
    expect(extra(good)).toEqual({});
    expect(extra({})).toEqual({ 'extra.returnGift': 'Fill in "Return gift note".' });
    expect(problems({}, { template: asking })).toHaveProperty(['extra.returnGift']);
    // The engine would cut the first one short and drop the others. Nothing is cut off unnoticed.
    expect(Object.keys(extra({ ...good, returnGift: 'x'.repeat(21), guests: '120', plusOne: 'yes', theme: 'disco', playlist: 'http://music.example' })).sort())
      .toEqual(['extra.guests', 'extra.playlist', 'extra.plusOne', 'extra.returnGift', 'extra.theme']);
  });

  it('keeps at most 20 answers, those of this template first', () => {
    const asking = template({ extraFields: [question()] });
    const old = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`old${i}`, 'kept from another design']));
    const kept = checkDetails(details({ extra: { ...old, returnGift: 'A small plant' } }), { template: asking });
    expect(kept.problems).toEqual({});
    expect(Object.keys(kept.details.extra)).toHaveLength(20);
    expect(Object.keys(kept.details.extra)[0]).toBe('returnGift');
    expect(problems({ extra: { ...old, more: 'x', returnGift: 'A small plant' } }, { template: asking })).toEqual({ extra: 'At most 20 extra answers can be kept.' });
  });

  it('refuses answers that are no set of names and values', () => {
    for (const extra of ['text', 7, ['a'], true]) expect(problems({ extra }), JSON.stringify(extra)).toHaveProperty('extra');
    expect(checkDetails(details({ extra: { note: 'hello', __proto__: 'x', 'a b': 'x', list: ['x'] } })).details.extra).toEqual({ note: 'hello' });
  });
});

describe.skipIf(!realEngine)('the one list of fields', () => {
  const [tooLong, fits] = [(max) => 'x'.repeat(max + 1), (max) => 'x'.repeat(max)];
  const sample = { url: (max) => `https://film.example/${'a'.repeat(max)}`, phone: () => '+91 98765 43210 98765 43210' };

  it('gives every text its longest length', () => {
    const texts = FIELDS.filter(({ type }) => ['text', 'longtext', 'url', 'phone'].includes(type));
    expect(texts.length).toBeGreaterThan(12);
    for (const { id, type, max } of texts) {
      expect(problems({ [id]: (sample[type] ?? tooLong)(max) }), id).toHaveProperty(id);
      if (!sample[type] && id !== 'hashtag') expect(problems({ [id]: fits(max) }), id).toEqual({});
    }
  });

  it('gives the plan and the photos their limits', () => {
    const events = FIELDS.find(({ id }) => id === 'events');
    const event = (over) => ({ title: 'Haldi', date: '2027-12-17', time: '10:30', venue: '', dress: '', query: '', ...over });
    expect(problems({ events: Array.from({ length: events.max }, () => event()) })).toEqual({});
    expect(problems({ events: Array.from({ length: events.max + 1 }, () => event()) })).toHaveProperty('events');
    for (const { id, max } of events.item.filter((part) => part.max)) expect(problems({ events: [event({ [id]: tooLong(max) })] }), id).toHaveProperty(`events.0.${id}`);
    const photos = FIELDS.find(({ id }) => id === 'photos');
    expect(problems({ photos: Array.from({ length: photos.max + 1 }, (_, i) => `p${i}`) })).toHaveProperty('photos');
    expect(problems({ photos: ['__name__'] })).toHaveProperty('photos');
    expect(problems({ cover: '__name__' })).toHaveProperty('cover');
  });

  it('knows every switch and every choice', () => {
    const switches = FIELDS.filter(({ type }) => type === 'toggle').map(({ path }) => path.split('.')[1]);
    expect(problems({ modules: Object.fromEntries(switches.map((key) => [key, false])) })).toEqual({});
    expect(problems({ modules: { payments: true } })).toHaveProperty('modules');
    for (const { id } of FIELDS.filter(({ type }) => type === 'choice')) expect(problems({ [id]: 'none of them' }), id).toHaveProperty(id);
  });
});
