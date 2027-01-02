// The list of templates: built-in ones, imported ones, and what the owner changed about a built-in one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, REGISTRY } from '../src/lib/engine.js';
import { changeOf, find, listOf, moved, STATES } from '../src/lib/catalogue.js';

const [first, second, third] = CATALOG;
const stored = (spec, over) => ({ status: 'live', createdBy: 'chief', ...spec, ...over });
const imported = stored({ ...first, id: 'paper_kites', name: 'Paper Kites', order: 9999, occasions: ['party'], tier: 'free' });

test('every built-in template is listed once, in the order of the gallery', () => {
  const list = listOf([]);
  assert.equal(list.length, CATALOG.length);
  assert.deepEqual(list.map((entry) => entry.id), [...CATALOG].sort((a, b) => a.order - b.order).map((spec) => spec.id));
  assert.ok(list.every((entry) => entry.builtIn && !entry.stored && entry.state === 'live'));
});

test('an imported template is live or a draft', () => {
  const list = listOf([imported, stored({ ...imported, id: 'quiet_lamp', status: 'draft' })]);
  assert.equal(list.length, CATALOG.length + 2);
  assert.deepEqual(['paper_kites', 'quiet_lamp'].map((id) => [list.find((entry) => entry.id === id).state, list.find((entry) => entry.id === id).builtIn]), [['live', false], ['draft', false]]);
});

test('a document with the id of a built-in template takes its place: changed when live, hidden as a draft', () => {
  const list = listOf([stored({ ...first, tier: 'pro', order: 500 }), stored({ ...second, status: 'draft' })]);
  assert.equal(list.length, CATALOG.length);
  const [changed, hidden] = [list.find((entry) => entry.id === first.id), list.find((entry) => entry.id === second.id)];
  assert.deepEqual([changed.state, changed.spec.tier, changed.spec.order, changed.builtIn], ['live', 'pro', 500, true]);
  assert.deepEqual([hidden.state, hidden.builtIn], ['hidden', true]);
  assert.deepEqual(STATES.map((state) => state.id), ['live', 'draft', 'hidden']);
});

test('search looks at names, ids, styles and category names in both languages; filters narrow it', () => {
  const list = listOf([imported]);
  const ids = (filter) => find(list, filter, REGISTRY).map((entry) => entry.id);
  assert.deepEqual(ids({ search: 'paper KITES' }), ['paper_kites']);
  assert.deepEqual(ids({ search: 'paper_kites' }), ['paper_kites']);
  assert.ok(ids({ search: 'जन्मदिन' }).length > 0 && ids({ search: 'जन्मदिन' }).every((id) => list.find((entry) => entry.id === id).spec.occasions.includes('birthday')));
  assert.deepEqual(ids({ search: 'nothing like this' }), []);
  assert.ok(ids({ category: 'party' }).includes('paper_kites'));
  assert.ok(ids({ category: 'party' }).every((id) => list.find((entry) => entry.id === id).spec.occasions.includes('party')));
  assert.ok(ids({ tier: 'free' }).every((id) => list.find((entry) => entry.id === id).spec.tier === 'free'));
  assert.equal(ids({ tier: 'free' }).length + ids({ tier: 'pro' }).length, list.length);
  assert.deepEqual(ids({ state: 'draft' }), []);
  assert.equal(ids({}).length, list.length);
});

test('changing a built-in template stores its whole spec with the change, and nothing else', () => {
  const entry = listOf([]).find((one) => one.id === first.id);
  const { spec, status } = changeOf(entry, { tier: 'pro' });
  assert.equal(status, 'live');
  assert.deepEqual(spec, { ...first, tier: 'pro' });
  assert.deepEqual(changeOf(entry, { state: 'hidden' }), { spec: first, status: 'draft' });
  const hidden = listOf([stored({ ...first, status: 'draft' })]).find((one) => one.id === first.id);
  assert.deepEqual(changeOf(hidden, { state: 'live' }).status, 'live');
  assert.deepEqual(changeOf(hidden, { order: 3 }), { spec: { ...first, order: 3 }, status: 'draft' });
});

test('moving a template one place exchanges two order numbers', () => {
  const list = listOf([]);
  assert.deepEqual(moved(list, second.id, -1), [{ id: second.id, order: list[0].spec.order }, { id: list[0].id, order: list[1].spec.order }]);
  assert.deepEqual(moved(list, list[0].id, 1), [{ id: list[1].id, order: list[0].spec.order }, { id: list[0].id, order: list[1].spec.order }]);
  assert.deepEqual(moved(list, list[0].id, -1), []);
  assert.deepEqual(moved(list, list.at(-1).id, 1), []);
  assert.deepEqual(moved(list, 'nobody', 1), []);
});

test('templates with the same order number still move, and those after them make room', () => {
  const at = (id, order) => ({ id, spec: { order, name: id } });
  const list = [at('a', 5), at('b', 9999), at('c', 9999), at('d', 9999), at('e', 10001)];
  // c goes before b: c keeps 9999, b and d follow.
  assert.deepEqual(moved(list, 'c', -1), [{ id: 'b', order: 10000 }, { id: 'd', order: 10001 }, { id: 'e', order: 10002 }]);
  assert.deepEqual(moved(list, 'b', 1), [{ id: 'b', order: 10000 }, { id: 'd', order: 10001 }, { id: 'e', order: 10002 }]);
  assert.deepEqual(moved([at('a', 1), at('b', 1)], 'b', -1), [{ id: 'a', order: 2 }]);
});

test('the list stays sorted by order, then by name', () => {
  const list = listOf([stored({ ...third, order: 0 }), imported, stored({ ...imported, id: 'another_one', name: 'Another One' })]);
  assert.equal(list[0].id, third.id);
  assert.deepEqual(list.slice(-2).map((entry) => entry.id), ['another_one', 'paper_kites']);
});
