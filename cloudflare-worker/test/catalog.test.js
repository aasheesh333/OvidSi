import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import schema from '../../web/engine/schema/template.schema.json';
import { TEMPLATE_FIELDS } from '../src/catalog.js';
import { create, patch } from '../src/google/firestore.js';
import worker from '../src/index.js';
import { forgetPage } from '../src/page-cache.js';
import { REGISTRY, normalizeTemplate } from '../src/engine.js';
import { categoryDoc, ownDatabase, realEngine, recover, refuse, templateDoc, unique, watchFirestore } from './helpers.js';

const { env, db } = ownDatabase('catalog');
const put = (name, data) => db.commit([create(name, data)]);
const MINUTE = 60_000;
const template = (id, over = {}) => ({
  id, name: 'Ours', tier: 'free', status: 'live', occasions: ['party'], kind: 'custom', layout: { html: '<p>{{name1}}</p>', css: 'x'.repeat(5000) },
  createdBy: 'admin-uid', createdAt: new Date(), updatedAt: new Date(), ...over,
});
const category = (id, over = {}) => ({ id, group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, status: 'live', createdBy: 'admin-uid', updatedAt: new Date(), ...over });
const answer = async () => {
  const context = createExecutionContext();
  const response = await worker.fetch(new Request('https://ovidsi.com/v1/catalog'), env, context);
  await waitOnExecutionContext(context);
  return response;
};
const ask = async () => (await answer()).json();
const ids = (list) => list.map(({ id }) => id);

beforeEach(() => forgetPage('_catalog', env));
afterEach(() => vi.useRealTimers());

it('lists what was added in the admin panel in one answer, without drafts, layouts or who made it', async () => {
  const [live, draft, kind] = [unique('live'), unique('draft'), unique('kitty').replace('-', '_')];
  await put(db.template(live), template(live));
  await put(db.template(draft), template(draft, { status: 'draft' }));
  await put(db.category(kind), category(kind));
  await put(db.category(`${kind}_x`), category(`${kind}_x`, { status: 'draft' }));

  const response = await answer();
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('public, max-age=300');
  const body = await response.text();
  expect(body).not.toMatch(/admin-uid|xxxxx|createdAt/);
  const { version, templates, categories } = JSON.parse(body);
  expect(version).toEqual(expect.any(String));
  expect(ids(templates)).toContain(live);
  expect(ids(templates)).not.toContain(draft);
  expect(templates.find(({ id }) => id === live)).toMatchObject({ name: 'Ours', kind: 'custom', occasions: ['party'] });
  expect(ids(categories)).toContain(kind);
  expect(ids(categories)).not.toContain(`${kind}_x`);
  expect(categories.find(({ id }) => id === kind)).toMatchObject({ label: { hi: 'किटी पार्टी' } });
});

it('reads Firestore in full only when something was changed', async () => {
  const id = unique('live');
  await put(db.template(id), template(id));
  const before = await ask();
  const calls = watchFirestore();
  expect(await ask()).toEqual(before);
  expect(calls).toEqual([]);

  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 31 * MINUTE });
  expect(await ask()).toEqual(before);
  // Two counts and the two newest documents.
  expect(calls).toHaveLength(4);
  for (const { verb, body } of calls) if (verb === 'runQuery') expect(body.structuredQuery.limit).toBe(1);

  await db.commit([patch(db.template(id), { name: 'Renamed', updatedAt: new Date() })]);
  vi.setSystemTime(Date.now() + 31 * MINUTE);
  const after = await ask();
  expect(after.version).not.toBe(before.version);
  expect(after.templates.find((spec) => spec.id === id).name).toBe('Renamed');

  await db.commit([{ delete: db.template(id) }]);
  vi.setSystemTime(Date.now() + 31 * MINUTE);
  expect(ids((await ask()).templates)).not.toContain(id);
});

it('finds a change that was saved without its date after a day', async () => {
  const id = unique('live');
  await put(db.template(id), template(id));
  await ask();
  await put(db.template(unique('newest')), template('newest', { updatedAt: new Date(Date.now() + 1000) }));
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 31 * MINUTE });
  await ask();
  await db.commit([patch(db.template(id), { name: 'Renamed' })]);
  vi.setSystemTime(Date.now() + 25 * 60 * MINUTE);
  expect((await ask()).templates.find((spec) => spec.id === id).name).toBe('Renamed');
});

it('answers from the last good copy when Firestore refuses', async () => {
  const before = await ask();
  refuse();
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * MINUTE });
  expect(await ask()).toEqual(before);
  await forgetPage('_catalog', env);
  expect((await ask()).error.code).toBe('daily_limit');
  recover();
});

it('knows every part of a template except its layout', () => {
  const parts = Object.keys(schema.properties).filter((key) => !['$schema', 'layout'].includes(key));
  expect([...TEMPLATE_FIELDS].sort()).toEqual(parts.sort());
});

it('says in the log when there are more added templates than one answer has room for', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await ask();
  expect(log).not.toHaveBeenCalled();
  await forgetPage('_catalog', env);
  await db.commit(Array.from({ length: 101 }, (_, i) => create(db.template(unique(`many-${i}`)), template('many'))));
  expect((await ask()).templates.length).toBeGreaterThan(100);
  expect(log.mock.calls.flat().join(' ')).toMatch(/too many templates .* 10[1-9]/);
  log.mockRestore();
});

it.skipIf(!realEngine)('sends templates and categories as the engine cleaned them, never as they were found', async () => {
  const [odd, half, kitty] = [unique('odd'), unique('half'), `kitty_${crypto.randomUUID().slice(0, 8)}`];
  await put(db.template(odd), { ...templateDoc(odd), name: '  Ours  ', order: 'first', note: '<script>alert(1)</script>', palette: { ink: 'red', glow: '#FFFFFF' }, occasions: ['party', 7, 'Not An Id'] });
  await put(db.template(half), { status: 'live', updatedAt: new Date() });
  await put(db.category(kitty), { id: 'another_id', label: 'Kitty party', form: { required: ['nope'], script: 'x' }, note: '<script>alert(1)</script>', status: 'live', updatedAt: new Date() });
  await put(db.category('Not-An-Id'), categoryDoc('Not-An-Id'));

  const body = await (await answer()).text();
  expect(body).not.toMatch(/alert|glow|Not.An.Id|another_id|admin-uid/);
  const { templates, categories } = JSON.parse(body);
  const cleaned = (id) => normalizeTemplate({ ...templates.find((spec) => spec.id === id), id });
  expect(templates.find((spec) => spec.id === odd)).toMatchObject({ name: 'Ours', order: 9999, occasions: ['party'], palette: { ink: expect.stringMatching(/^#[0-9A-F]{6}$/) } });
  // Cleaning twice changes nothing: every part is there and in its place.
  for (const id of [odd, half]) expect(templates.find((spec) => spec.id === id)).toEqual(cleaned(id));
  expect(categories.find(({ id }) => id === kitty)).toMatchObject({
    id: kitty, label: { en: 'Kitty party', hi: 'Kitty party' }, group: 'other', hosts: ['single', 'couple'],
    form: { required: expect.arrayContaining(['name1', 'date']), optional: expect.arrayContaining(['venueName']) }, copy: { en: { invitation: expect.any(String) }, hi: { headline: expect.any(String) } },
  });
});

it.skipIf(!realEngine)('writes a built-in category that was changed in the panel out in full', async () => {
  const garba = REGISTRY.category('garba');
  await put(db.category('garba'), categoryDoc('garba', { ...garba, label: { en: 'Garba night', hi: garba.label.hi } }));
  const { categories } = await ask();
  expect(categories.find(({ id }) => id === 'garba')).toEqual({ ...JSON.parse(JSON.stringify(garba)), label: { en: 'Garba night', hi: garba.label.hi } });
});
