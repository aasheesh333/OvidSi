// Making the pictures of a template small enough, and saving a template so that nothing live ever misses a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../src/lib/pictures.js';
import { assetId, saveTemplate, SaveStopped } from '../src/lib/save.js';
import { LIMITS, readFiles, templateOf } from '../src/lib/template-files.js';
import { starter } from './support/zips.mjs';

const KB = 1024;
const scene = readFiles(starter());
const template = templateOf(scene);
/** A pretend browser: every picture has a size, and packing at a quality gives a share of its bytes. */
const codecOf = ({ sizes = {}, weight = (quality) => quality, webp = true } = {}) => {
  const asked = [];
  return {
    asked,
    size: async (bytes) => (bytes.length ? sizes[bytes.length] ?? { width: 780, height: 1120 } : null),
    webp: async (bytes, type, options) => { asked.push(options); return webp ? new Uint8Array(Math.round(bytes.length * weight(options.quality))) : null; },
  };
};
const picture = (name, size, type = 'image/webp') => ({ name, file: `art/${name}.${type.slice(6)}`, type, bytes: new Uint8Array(size) });
const three = (a, b, c, type) => [picture('back', a, type), picture('lanterns', b, type), picture('front', c, type)];

test('pictures that are WebP, the right size and light enough are saved as they are', async () => {
  const codec = codecOf();
  const made = await prepare({ template, pictures: scene.pictures, codec });
  assert.deepEqual(made.problems, []);
  assert.deepEqual(codec.asked, []);
  assert.deepEqual(made.pictures.map(({ name, width, height, type, changed }) => [name, width, height, type, changed]), [['back', 780, 1120, 'image/webp', false], ['lanterns', 780, 1120, 'image/webp', false], ['front', 780, 1120, 'image/webp', false]]);
  assert.equal(made.pictures[0].bytes, scene.pictures.find((one) => one.name === 'back').bytes);
  assert.equal(made.after, made.before);
  assert.equal(made.limit, LIMITS.scene);
});

test('PNG and JPEG become WebP, and a picture that is too large is made the size of the page', async () => {
  const codec = codecOf({ sizes: { [300 * KB]: { width: 1560, height: 2240 } }, weight: () => 0.1 });
  const made = await prepare({ template, pictures: three(300 * KB, 200 * KB, 100 * KB, 'image/png'), codec });
  assert.deepEqual(made.problems, []);
  assert.deepEqual(codec.asked, [{ width: 780, height: 1120, quality: 0.9 }, { width: 780, height: 1120, quality: 0.9 }, { width: 780, height: 1120, quality: 0.9 }]);
  assert.ok(made.pictures.every((one) => one.type === 'image/webp' && one.changed));
  assert.deepEqual([made.before, made.after], [600 * KB, 60 * KB]);
});

test('pictures that are too heavy together are packed tighter, step by step, until they fit', async () => {
  const codec = codecOf();
  const made = await prepare({ template, pictures: three(120 * KB, 100 * KB, 80 * KB), codec });
  assert.deepEqual(made.problems, []);
  assert.ok(made.after <= LIMITS.scene, `${made.after}`);
  // 300 KB at 0.58 is the first step under 176 KB.
  assert.deepEqual([...new Set(codec.asked.map((options) => options.quality))], [0.82, 0.74, 0.66, 0.58]);
  assert.equal(made.quality, 0.58);
  assert.ok(made.pictures.every((one) => one.changed));
});

test('a custom template may bring more, and its pictures keep their shape', async () => {
  const own = { ...template, kind: 'custom', layout: { html: '<ov-names></ov-names>', css: '' } };
  const codec = codecOf({ sizes: { [350 * KB]: { width: 3200, height: 1000 } } });
  const made = await prepare({ template: own, pictures: three(350 * KB, 10 * KB, 10 * KB), codec });
  assert.deepEqual(made.problems, []);
  assert.equal(made.limit, LIMITS.custom);
  assert.deepEqual(codec.asked[0], { width: 1600, height: 500, quality: 0.9 });
  assert.deepEqual([made.pictures[0].width, made.pictures[0].height], [1600, 500]);
});

test('what cannot be solved by packing is said with the name of the picture', async () => {
  const says = (made, shape) => assert.ok(made.problems.some(({ message }) => shape.test(message)), JSON.stringify(made.problems));
  says(await prepare({ template, pictures: three(900 * KB, 900 * KB, 900 * KB), codec: codecOf() }), /still have \d+ KB.*art\/back\.webp is the largest/);
  says(await prepare({ template, pictures: three(50 * KB, 50 * KB, 50 * KB), codec: codecOf({ sizes: { [50 * KB]: { width: 1000, height: 1000 } } }) }), /art\/back\.webp is 1000 x 1000/);
  says(await prepare({ template, pictures: [picture('back', 0), ...three(1, 2 * KB, 3 * KB).slice(1)], codec: codecOf() }), /art\/back\.webp cannot be opened/);
  says(await prepare({ template, pictures: three(50 * KB, 50 * KB, 50 * KB, 'image/png'), codec: codecOf({ webp: false }) }), /browser cannot make WebP/);
});

// ---- saving ----

const prepared = async () => (await prepare({ template, pictures: scene.pictures, codec: codecOf() })).pictures;
function storeOf({ failAt = 0, has = [] } = {}) {
  const calls = [];
  const kept = new Set(has);
  const step = (name, work) => async (...given) => {
    calls.push(`${name} ${given[0]?.id ?? given[0]}`);
    if (calls.length === failAt) throw Object.assign(new Error('The connection was lost.'), { code: 'unavailable' });
    return work(...given);
  };
  return {
    calls, kept, templates: [],
    hasPicture: step('has', async (id) => kept.has(id)),
    addPicture: step('add', async (id, data) => { assert.deepEqual(Object.keys(data), ['mime', 'bytes', 'width', 'height']); kept.add(id); }),
    async saveTemplate(document, status, existing) { calls.push(`template ${document.id} ${status}`); if (calls.length === failAt) throw new Error('The connection was lost.'); this.templates.push({ document, status, existing }); },
  };
}

test('a picture is named after its own bytes', async () => {
  const [a, b] = [await assetId('paper_kites', new Uint8Array([1, 2, 3])), await assetId('paper_kites', new Uint8Array([1, 2, 4]))];
  assert.match(a, /^paper_kites-[0-9a-f]{24}$/);
  assert.notEqual(a, b);
  assert.equal(a, await assetId('paper_kites', new Uint8Array([1, 2, 3])));
});

test('every picture is saved before the template, which comes last and names them', async () => {
  const store = storeOf();
  const told = [];
  const document = await saveTemplate({ store, template, pictures: await prepared(), status: 'live', existing: null, tell: (step) => told.push(step) });
  assert.equal(store.calls.length, 7);
  assert.deepEqual(store.calls.map((call) => call.split(' ')[0]), ['has', 'add', 'has', 'add', 'has', 'add', 'template']);
  assert.deepEqual(document.art.layers.map((layer) => layer.src.slice(3)), [...store.kept]);
  assert.deepEqual(store.templates, [{ document, status: 'live', existing: null }]);
  assert.deepEqual(told, [{ done: 0, of: 3 }, { done: 1, of: 3 }, { done: 2, of: 3 }, { done: 3, of: 3 }]);
});

test('after a lost connection nothing is half live, and trying again goes on where it stopped', async () => {
  const store = storeOf({ failAt: 4 });
  const pictures = await prepared();
  await assert.rejects(() => saveTemplate({ store, template, pictures, status: 'live', existing: null }), (error) => {
    assert.ok(error instanceof SaveStopped);
    assert.deepEqual([error.done, error.of, error.cause.code], [1, 3, 'unavailable']);
    return true;
  });
  assert.deepEqual(store.templates, []);
  assert.equal(store.kept.size, 1);

  const again = storeOf({ has: [...store.kept] });
  await saveTemplate({ store: again, template, pictures, status: 'draft', existing: null });
  assert.deepEqual(again.calls.map((call) => call.split(' ')[0]), ['has', 'has', 'add', 'has', 'add', 'template']);
  assert.equal(again.templates[0].status, 'draft');

  const last = storeOf({ failAt: 7 });
  await assert.rejects(() => saveTemplate({ store: last, template, pictures, status: 'live', existing: null }), (error) => error instanceof SaveStopped && error.done === 3);
  assert.deepEqual(last.templates, []);
});

test('a new version keeps what the owner decided here, unless told otherwise', async () => {
  const store = storeOf();
  const existing = { id: 'paper_kites', tier: 'pro', order: 7, status: 'live' };
  const document = await saveTemplate({ store, template: withJsonTier(template, 'free'), pictures: await prepared(), status: 'live', existing, keep: { tier: 'pro', order: 7 } });
  assert.deepEqual([document.tier, document.order], ['pro', 7]);
  assert.equal(store.templates[0].existing, existing);
});
const withJsonTier = (given, tier) => ({ ...given, tier });
