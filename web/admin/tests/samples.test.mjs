// The invitations a template is previewed with: every case draws a page, for built-in categories and for one of the database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, createRegistry, REGISTRY, renderPage } from '../src/lib/engine.js';
import { casesOf, SAMPLE_PHOTOS } from '../src/lib/samples.js';

const now = Date.UTC(2027, 0, 2);

test('five cases for every category a template is for, each of them a page', () => {
  for (const template of [CATALOG[0], CATALOG.find((one) => one.hosts === 'single'), CATALOG.find((one) => one.occasions.length > 1)]) {
    for (const category of template.occasions) {
      const cases = casesOf(template, category, REGISTRY, now);
      assert.deepEqual(cases.map((one) => one.id), ['usual', 'long', 'hindi', 'empty', 'full']);
      for (const { details, lang, id } of cases) {
        const html = renderPage({ template, details, lang, mode: 'preview', assetBase: '/_a', photoUrl: (photo) => SAMPLE_PHOTOS[photo] ?? '' });
        assert.ok(html.includes(details.name1.split(' ')[0]), `${template.id} ${category} ${id}`);
        assert.equal(details.occasion, category);
      }
      assert.equal(cases[2].lang, 'hi');
      assert.equal(cases[2].details.name1, 'अनन्या');
      assert.ok(cases[1].details.name1.length > 20);
      assert.deepEqual(Object.keys(cases[3].details), ['occasion', 'hosts', 'name1', 'name2', 'date']);
    }
  }
});

test('a category of the database gets its own words and only the fields it asks for', () => {
  const registry = createRegistry([{
    id: 'kitty', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, hosts: ['single'],
    form: { required: ['name1', 'date'], optional: ['venueName', 'welcome'] },
    copy: { en: { headline: 'invites the kitty', lead: 'The kitty', until: 'Until tea', today: 'Kitty today', invitation: 'Kitty invitation' }, hi: { headline: 'किटी', lead: 'किटी', until: 'चाय तक', today: 'आज किटी', invitation: 'किटी निमंत्रण' } },
  }]);
  const template = { ...CATALOG.find((one) => one.hosts === 'single'), occasions: ['kitty'] };
  const full = casesOf(template, 'kitty', registry, now).at(-1);
  assert.equal(full.details.occasion, 'kitty');
  assert.ok(!('story' in full.details) && !('events' in full.details) && !('dressCode' in full.details));
  const html = renderPage({ template, details: full.details, categories: registry.categories.filter((one) => one.id === 'kitty'), mode: 'preview', assetBase: '/_a' });
  assert.ok(html.includes('Until tea'));
});

test('an answer for every question a template asks itself', () => {
  const template = { ...CATALOG[0], extraFields: [{ key: 'gift', type: 'text', label: { en: 'Gift', hi: 'उपहार' }, hint: '', max: 80, required: false, options: [] }, { key: 'kids', type: 'toggle', label: { en: 'Children welcome', hi: 'बच्चे' }, hint: '', max: 0, required: false, options: [] }] };
  const [usual] = casesOf(template, 'wedding', REGISTRY, now);
  assert.deepEqual(usual.details.extra, { gift: 'A plant for every guest', kids: true });
});
