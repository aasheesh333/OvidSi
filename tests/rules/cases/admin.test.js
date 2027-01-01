// What the admin panel may save: template specs (contract section 6), pictures and config/app.

import { before, test } from 'node:test';
import { Bytes, deleteField, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { allowed, clear, denied, people, server } from '../support/emulator.js';
import { EARLIER, asset, category, defaultEvent, extraField, fullSpec, layer, legacyTemplate, long, oldStamps, spec, template, times, touched } from '../support/fixtures.js';

const admin = people.adminByEmail;
const PATH = 'templates/moonlit_gate';
const saved = (change) => setDoc(doc(admin, PATH), {
  ...template('chief', { createdAt: EARLIER, ...touched() }), ...change,
});

before(async () => {
  await clear();
  await setDoc(doc(server, PATH), template('chief', oldStamps()));
});

test('a complete spec is accepted', async () => {
  await allowed(saved());
  await allowed(saved(fullSpec()));
  await allowed(setDoc(doc(admin, 'templates/new_one'), template('chief', { id: 'new_one' })));
});

test('a wrong value is refused in every part of the spec', async () => {
  const { palette, fonts, art, nameBox, defaults } = spec();
  const wrong = {
    id: ['another_id', 5], name: ['', long(65), 5], subtitle: [long(121), null],
    occasions: [[], ['a wedding'], 'wedding', times(41, () => 'wedding'), [{}]], hosts: ['solo'], style: ['goth'], tier: ['gold', null],
    order: ['12', null], card: ['paper'], reveal: ['', 'explosion'], ambient: ['rain'], status: ['published', ''],
    palette: [{ ...palette, ink: 'red' }, { ...palette, ink: '#FFF' }, { ...palette, extra: '#FFFFFF' }, { ink: '#FFFFFF' }, '#FFFFFF'],
    fonts: [{ ...fonts, display: '../x' }, { ...fonts, upper: 'no' }, { ...fonts, scale: '1' }, { ...fonts, weight: 1 }, { display: 'playfair' }],
    art: [
      { ...art, layers: times(9, () => layer()) }, { ...art, tint: 'red' }, { ...art, tintOpacity: 'half' },
      { ...art, url: 'x' }, { ...art, layers: ['back.webp'] },
      ...[
        { src: 'https://example.com/a.webp' }, { src: '../back.webp' }, { src: 'a/../b.webp' }, { src: '/back.webp' }, { src: 'back.html' },
        { src: 'db:' }, { src: 'db:a/b' }, { anim: 'spin' }, { onclick: 'x' },
      ].map((change) => ({ ...art, layers: [layer(), layer(change)] })),
    ],
    nameBox: [{ x: 50, y: 48 }, { ...nameBox, x: '50' }, { ...nameBox, tone: 'grey' }, { ...nameBox, z: 1 }, { ...nameBox, h: 'tall' }],
    specVersion: ['1'], kind: ['page'], needs: ['story', ['a b'], [{}]], hides: ['story', times(41, () => ({}))],
    layout: [{ html: '', css: '' }],
    extraFields: [
      'x', ['x'], times(9, () => extraField()), ...[{ key: 'a b' }, { type: 'file' }].map((change) => [extraField(), extraField(change)]),
    ],
    defaults: [
      { ...defaults, blessing: long(221) }, { ...defaults, welcome: long(501) }, { ...defaults, dressCode: long(301) },
      { ...defaults, nearby: long(301) }, { ...defaults, extra: '' }, { ...defaults, events: times(13, () => defaultEvent()) },
      ...[
        { title: '' }, { title: long(81) }, { dayOffset: 31 }, { dayOffset: 0.5 }, { time: '9 am' }, { venue: long(121) }, { dress: long(61) },
        { query: '' },
      ].map((change) => ({ ...defaults, events: [defaultEvent(), defaultEvent(change)] })),
    ],
  };
  for (const [key, values] of Object.entries(wrong)) {
    for (const value of values) await denied(saved({ [key]: value }), `${key}: ${JSON.stringify(value).slice(0, 90)}`);
  }
});

test('unknown and missing keys are refused', async () => {
  await denied(saved({ script: 'x' }));
  for (const key of Object.keys(spec())) await denied(updateDoc(doc(admin, PATH), { [key]: deleteField(), ...touched() }), key);
});

test('who made a template is recorded once', async () => {
  const create = (data) => setDoc(doc(admin, 'templates/second_one'), data);
  await denied(create(template('someone', { id: 'second_one' })));
  await denied(create(template('chief', { id: 'second_one', createdAt: EARLIER })));
  await denied(create(template('chief', { id: 'second_one', updatedAt: EARLIER })));
  await denied(create(template('chief', { id: 'second_one', card: 'paper' })), 'a wrong value in a new template');
  await denied(saved({ updatedAt: EARLIER }));
  await denied(saved({ createdBy: 'helper' }));
  await denied(setDoc(doc(admin, 'templates/Bad-Id'), template('chief', { id: 'Bad-Id' })));
});

test('every layer and every default event is checked', async () => {
  const { art, defaults } = spec();
  for (const place of times(8, (i) => i)) {
    await denied(saved({ extraFields: times(8, (i) => extraField(i === place ? { type: 'file' } : {})) }), `extra field ${place + 1} of 8`);
  }
  for (const place of times(8, (i) => i)) {
    const layers = times(8, (i) => layer(i === place ? { anim: 'spin' } : {}));
    await denied(saved({ art: { ...art, layers } }), `layer ${place + 1} of 8`);
  }
  for (const place of times(12, (i) => i)) {
    const events = times(12, (i) => defaultEvent(i === place ? { time: 'noon' } : {}));
    await denied(saved({ defaults: { ...defaults, events } }), `default event ${place + 1} of 12`);
  }
});

test('layers, default events and extra fields are capped together', async () => {
  const { art, defaults } = spec();
  const of = (layers, events, extraFields = 0) => ({
    extraFields: times(extraFields, () => extraField()),
    art: { ...art, layers: times(layers, () => layer()) }, defaults: { ...defaults, events: times(events, () => defaultEvent()) },
  });
  await allowed(saved(of(4, 12)));
  await allowed(saved(of(8, 8)));
  await allowed(saved(of(4, 4, 8)));
  await denied(saved(of(8, 9)));
  await denied(saved(of(5, 4, 8)));
});

test('a template of the old app opens by id and can be saved in the new shape', async () => {
  const path = 'templates/aB3xYz09';
  await setDoc(doc(server, path), legacyTemplate());
  await allowed(getDoc(doc(people.owner, path)));
  await allowed(setDoc(doc(admin, path), { ...spec({ id: 'aB3xYz09' }), status: 'live', createdBy: 'chief', createdAt: EARLIER, ...touched() }));
});

test('a custom template brings its own layout', async () => {
  const layout = { html: '<ov-names></ov-names>', css: 'h1 { color: red }' };
  await allowed(saved({ kind: 'custom', layout }));
  await allowed(saved({ kind: 'scene' }));
  await denied(saved({ kind: 'scene', layout }), 'a layout on a scene');
  await denied(saved({ kind: 'custom' }), 'no layout');
  for (const change of [{ html: 5 }, { css: null }, { html: 'x'.repeat(122_881) }, { html: 5, css: 5 }, { script: 'x' }]) {
    await denied(saved({ kind: 'custom', layout: { ...layout, ...change } }), Object.keys(change)[0]);
  }
});

test('a category has the shape of the registry', async () => {
  const save = (change) => setDoc(doc(admin, 'categories/kitty'), category(change));
  const { form } = category();
  await allowed(save());
  await allowed(save({ group: 'other', hosts: ['couple', 'single'], createdBy: 'chief', ...touched() }));
  for (const change of [
    { id: 'other_id' }, { group: 'a b' }, { label: { en: 'Kitty' } }, { label: { en: '', hi: '' } }, { label: { en: 'Kitty', hi: 'किटी', fr: 'Kitty' } }, { label: { en: long(61), hi: 'x' } },
    { label: 'Kitty' }, { icon: '<svg>' }, { hosts: [] }, { hosts: ['trio'] }, { order: 'first' }, { form: {} }, { form: 'x' }, { uses: ['a b'] },
    { form: { ...form, required: ['a b'] } }, { form: { ...form, optional: 'name2' } },
    { form: { ...form, ...Object.fromEntries(times(20, (i) => [`key${i}`, {}])) } },
    { copy: { fr: {} } }, { sections: [{}] }, { eventSuggestions: {} }, { eventSuggestions: times(21, () => ({})) }, { sample: 'x' },
    { status: 'published' }, { price: 499 },
  ]) await denied(save(change), JSON.stringify(change).slice(0, 90));
});

test('pictures are real images of at most 900 KB', async () => {
  const save = (change) => setDoc(doc(admin, `template_assets/${Math.random().toString(36).slice(2)}`), asset('chief', change));
  const bytes = (size) => Bytes.fromUint8Array(new Uint8Array(size));
  await allowed(save({ bytes: bytes(900 * 1024) }));
  await denied(setDoc(doc(admin, 'template_assets/a b'), asset('chief')), 'an id with a space');
  for (const change of [
    { bytes: bytes(900 * 1024 + 1) }, { bytes: bytes(0) }, { bytes: 'text' }, { mime: 'image/svg+xml' }, { mime: 'text/html' },
    { width: 0 }, { height: 1.5 }, { createdBy: 'helper' }, { createdAt: EARLIER }, { name: 'x' },
  ]) await denied(save(change), Object.keys(change)[0]);
});

test('config/app takes its two settings only', async () => {
  const save = (data) => setDoc(doc(admin, 'config/app'), data);
  await allowed(save({ glassAndroid: 'full', softWebViewHardware: ['mt6855'] }));
  for (const data of [
    { glassAndroid: 'max' }, { glassAndroid: 'full', softWebViewHardware: 'mt6855' }, { glassAndroid: 'full', price: 499 },
    { glassAndroid: 'full', softWebViewHardware: [{ x: 1 }] }, { glassAndroid: 'full', softWebViewHardware: times(201, () => 'x') },
  ]) await denied(save(data), JSON.stringify(data).slice(0, 80));
});
