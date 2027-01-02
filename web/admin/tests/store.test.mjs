// What the panel writes is what firestore.rules accepts: every built-in template as a changed copy, an imported
// template with its pictures, a category as the engine completes it, and the settings.
import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, normalizeCategory, REGISTRY } from '../src/lib/engine.js';
import { changeOf, listOf } from '../src/lib/catalogue.js';
import { prepare } from '../src/lib/pictures.js';
import { saveTemplate } from '../src/lib/save.js';
import { makeStore, StoreTrouble } from '../src/lib/store.js';
import { readFiles, templateOf } from '../src/lib/template-files.js';
import { clear, database, list, loadRules, PEOPLE, put, read } from './support/emulator.mjs';
import { starter } from './support/zips.mjs';

const storeOf = (person) => makeStore(database(PEOPLE[person]), () => PEOPLE[person].sub);
const codec = { size: async () => ({ width: 780, height: 1120 }), webp: async (bytes) => bytes };
let owner;
before(loadRules);
beforeEach(async () => { await clear(); owner = storeOf('owner'); });

test('the owner is an admin, a helper with a document in admins is one, anybody else is not', async () => {
  assert.equal(await owner.isAdmin(), true);
  assert.equal(await storeOf('guest').isAdmin(), false);
  assert.equal(await storeOf('helper').isAdmin(), false);
  await put('admins/helper', { since: 'today' });
  assert.equal(await storeOf('helper').isAdmin(), true);
  await assert.rejects(() => storeOf('guest').saveSettings({ glassAndroid: 'full', softWebViewHardware: [] }), (error) => error instanceof StoreTrouble && error.kind === 'refused');
});

test('every built-in template can be hidden, made Pro or free, and moved', async () => {
  const entries = listOf([]);
  assert.equal(entries.length, CATALOG.length);
  for (const [i, entry] of entries.entries()) {
    const { spec, status } = changeOf(entry, [{ state: 'hidden' }, { tier: entry.spec.tier === 'free' ? 'pro' : 'free' }, { order: entry.spec.order + 1 }][i % 3]);
    await owner.saveTemplate(spec, status, null);
  }
  const stored = await owner.templates();
  assert.equal(stored.length, CATALOG.length);
  const now = listOf(stored);
  assert.equal(now.filter((entry) => entry.state === 'hidden').length, Math.ceil(CATALOG.length / 3));
  assert.ok(stored.every((document) => document.createdBy === 'chief' && document.createdAt && document.updatedAt));

  // Changing it again keeps who made it and when, and a hidden one comes back.
  const hidden = now.find((entry) => entry.state === 'hidden');
  const back = changeOf(hidden, { state: 'live' });
  await owner.saveTemplate(back.spec, back.status, hidden.stored);
  const after = await read(`templates/${hidden.id}`);
  assert.equal(after.status, 'live');
  assert.ok(after.createdAt.isEqual(hidden.stored.createdAt));
  assert.ok(!after.updatedAt.isEqual(hidden.stored.updatedAt) || after.updatedAt.toMillis() >= hidden.stored.updatedAt.toMillis());
  await owner.removeTemplate(hidden.id);
  assert.equal(await read(`templates/${hidden.id}`), null);
});

test('an imported template is stored with its pictures, and a picture is never written twice', async () => {
  for (const kind of ['scene', 'custom']) {
    const files = readFiles(starter({ id: `paper_${kind}`, kind }));
    const template = templateOf(files);
    const { pictures, problems } = await prepare({ template, pictures: files.pictures, codec });
    assert.deepEqual(problems, []);
    const document = await saveTemplate({ store: owner, template, pictures, status: 'draft', existing: null });
    const stored = await read(`templates/paper_${kind}`);
    assert.equal(stored.status, 'draft');
    assert.equal(stored.kind, kind);
    for (const { src } of document.art.layers) {
      const bytes = await owner.picture(src.slice(3));
      assert.ok(bytes.length > 1000, src);
      assert.equal(await owner.hasPicture(src.slice(3)), true);
    }
    assert.equal(await owner.hasPicture('nothing-here'), false);
    // The same zip again: the pictures are found and only the template is written.
    const again = await saveTemplate({ store: owner, template, pictures, status: 'live', existing: { ...stored, id: stored.id } });
    assert.deepEqual(again, document);
    assert.equal((await read(`templates/paper_${kind}`)).status, 'live');
  }
  assert.equal((await list('template_assets')).length, 4);
  assert.equal(await owner.pictureCount(), 4);
  await assert.rejects(() => storeOf('guest').addPicture('x', { mime: 'image/webp', bytes: new Uint8Array(4), width: 1, height: 1 }), StoreTrouble);
});

test('a category is stored as the engine completes it, built-in ones included', async () => {
  const kitty = normalizeCategory({ id: 'kitty', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'coffee', hosts: ['single'], order: 105 });
  await owner.saveCategory(kitty, 'draft', null);
  for (const category of REGISTRY.categories) await owner.saveCategory(category, 'live', null);
  const stored = await owner.categories();
  assert.equal(stored.length, REGISTRY.categories.length + 1);
  const saved = stored.find((one) => one.id === 'kitty');
  assert.deepEqual([saved.status, saved.label.hi, saved.createdBy], ['draft', 'किटी पार्टी', 'chief']);
  await owner.saveCategory({ ...kitty, order: 106 }, 'live', saved);
  assert.deepEqual((({ status, order }) => [status, order])(await read('categories/kitty')), ['live', 106]);
  await owner.removeCategory('kitty');
  assert.equal(await read('categories/kitty'), null);
  await assert.rejects(() => storeOf('guest').saveCategory(kitty, 'live', null), StoreTrouble);
});

test('the settings are read and written', async () => {
  assert.equal(await owner.settings(), null);
  await owner.saveSettings({ glassAndroid: 'full', softWebViewHardware: ['mt6765', 'exynos850'] });
  assert.deepEqual(await owner.settings(), { glassAndroid: 'full', softWebViewHardware: ['mt6765', 'exynos850'] });
  await assert.rejects(() => owner.saveSettings({ glassAndroid: 'loud', softWebViewHardware: [] }), (error) => error.kind === 'refused');
});
