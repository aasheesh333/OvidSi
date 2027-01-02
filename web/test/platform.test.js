// The template platform (contract section 11) as the app, the Worker and the admin panel meet it: through the engine's
// own face, with new categories, questions of one design, and templates that bring their own page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as engine from '../engine/index.js';
import { mount } from '../engine/app.js';

const { CATALOG, createRegistry, GROUPS, normalizeDetails, normalizeTemplate, OCCASIONS, REGISTRY, renderPage, sampleDetails, validateTemplate } = engine;
const NOW = Date.UTC(2027, 0, 1);
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const scene = CATALOG.find((spec) => spec.id === 'neon_nukkad');

const KITTY = {
  id: 'kitty_party', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'coffee', hosts: ['single'], order: 105, status: 'live',
  form: { required: ['name1', 'date'], optional: ['welcome', 'venueName'] },
  copy: {
    en: { headline: 'is pouring the tea', lead: 'Join us on', until: 'Until we meet', today: 'We meet today', invitation: 'Kitty party invitation' },
    hi: { headline: 'किटी पार्टी', lead: 'किटी पार्टी', until: 'मिलने में बचे हैं', today: 'आज किटी पार्टी है', invitation: 'किटी पार्टी का निमंत्रण' },
  },
  sections: ['rsvp', 'intro'],
};
const GIFT = { key: 'returnGift', type: 'text', label: { en: 'Return gift', hi: 'रिटर्न गिफ़्ट' } };
const custom = {
  ...structuredClone(scene), id: 'tea_time', kind: 'custom', art: { layers: [] }, extraFields: [GIFT],
  layout: { html: '<section class="top"><ov-names></ov-names><p>{{welcome}}</p></section><ov-rest></ov-rest>', css: '.top { padding: 40px; color: var(--color-ink); }' },
};
const details = { schema: 2, occasion: 'party', hosts: 'single', name1: 'Nisha', date: '2027-12-18', welcome: 'Come & dance', venueName: 'Rooftop', language: 'en', extra: { returnGift: 'A <plant>' } };
const page = (options) => renderPage({ template: scene, details, slug: 'a', nonce: 'nonce-nonce', assetBase: '/_a', rsvpUrl: 'rsvp', photoUrl: (id) => `/p/${id}`, now: NOW, ...options });
const bodyOf = (html) => html.slice(html.indexOf('<body>'), html.lastIndexOf('<script'));

test('details keep the answers to questions of a design, and a category nobody knows yet', () => {
  assert.deepEqual(normalizeDetails(details).extra, { returnGift: 'A <plant>' });
  assert.deepEqual(normalizeDetails({}).extra, {});
  assert.equal(normalizeDetails({ occasion: 'kitty_party' }).occasion, 'kitty_party');
  for (const missing of [undefined, null, '', 7, {}]) assert.equal(normalizeDetails({ occasion: missing }).occasion, 'wedding', String(missing));
  for (const broken of ['Kitty Party', '<b>', 'x'.repeat(99), '__proto__']) assert.equal(normalizeDetails({ occasion: broken }).occasion, 'invitation', broken);
  assert.deepEqual([normalizeDetails({ occasion: 'kitty_party' }).hosts, normalizeDetails({ occasion: 'wedding' }).hosts], ['single', 'couple']);
  assert.equal(normalizeDetails({ occasion: 'kitty_party' }, createRegistry([{ ...KITTY, hosts: ['couple'] }])).hosts, 'couple');
});

test('a template keeps what it says about fields, its kind and its layout', () => {
  const spec = normalizeTemplate({
    ...custom, specVersion: 1, occasions: ['kitty_party', 'party', 'Not An Id', null], needs: ['photos', 'showRsvp', 'nothing', 'photos'],
    hides: [{ field: 'hashtag', why: 'There is no room for it' }, { field: 'showRsvp' }, { field: 'name1', why: 'x' }, null],
  });
  assert.deepEqual([spec.specVersion, spec.kind, spec.occasions, spec.needs], [1, 'custom', ['kitty_party', 'party'], ['photos']]);
  assert.deepEqual(spec.hides, [{ field: 'hashtag', why: 'There is no room for it' }]);
  assert.deepEqual(spec.layout, custom.layout);
  assert.equal(spec.extraFields[0].max, 120, 'questions are written out in full');
  assert.deepEqual(spec.art.layers, [], 'a custom template needs no picture');
  assert.deepEqual(normalizeTemplate(spec), spec, 'twice is the same as once');
  const plain = normalizeTemplate({ ...scene, layout: custom.layout });
  assert.deepEqual([plain.kind, plain.needs, plain.extraFields, plain.hides, 'layout' in plain], ['scene', [], [], [], false]);
  assert.ok(normalizeTemplate({ ...scene, art: { layers: [] } }).art.layers.length, 'a scene without a picture gets one');
});

test('validateTemplate knows the whole format', () => {
  assert.deepEqual(validateTemplate(custom), []);
  const says = (change, pattern, registry) => {
    const found = validateTemplate({ ...structuredClone(custom), ...change }, registry);
    assert.ok(found.some((problem) => pattern.test(problem)), `${pattern}: ${found.join(' ')}`);
  };
  says({ specVersion: 2 }, /specVersion/);
  says({ kind: 'page' }, /"scene" or "custom"/);
  says({ layout: undefined }, /layout\.html is missing or empty/);
  says({ layout: { html: ' ', css: '' } }, /layout\.html is missing or empty/);
  says({ layout: { html: '<p>x</p>\n<script>1</script>', css: '' } }, /layout\.html, line 2: .*script/);
  says({ layout: { html: '<p>{{extra.returnGift}} {{extra.seats}}</p>', css: 'p { position: fixed }' } }, /extra\.seats.* not in extraFields/);
  says({ layout: { html: '<p>x</p>', css: 'p { position: fixed }' } }, /layout\.css, line 1: /);
  says({ kind: 'scene' }, /"layout".*only a custom template/);
  says({ kind: 'scene', layout: undefined }, /art needs 1 to 8 layers/);
  says({ extraFields: [{ ...GIFT, key: 'story' }] }, /Extra field 1.*taken/);
  says({ needs: ['shoeSize'] }, /needs names "shoeSize", which is no field/);
  says({ needs: ['showRsvp'] }, /needs names showRsvp, which is a switch/);
  says({ needs: ['name2'] }, /only asked when there are two names/);
  says({ needs: 'story' }, /needs must be a list/);
  says({ hides: [{ field: 'date', why: 'Nobody has to know' }] }, /date cannot be hidden/);
  says({ hides: [{ field: 'film', why: '' }] }, /without a reason/);
  says({ needs: ['film'], hides: [{ field: 'film', why: 'There is no room for it' }] }, /in needs and in hides/);
  says({ occasions: ['kitty_party'] }, /Unknown category "kitty_party"/);
  says({ occasions: ['kitty_party'], hosts: 'couple' }, /kitty_party is not for "couple"/, createRegistry([KITTY]));
  assert.deepEqual(validateTemplate({ ...custom, occasions: ['kitty_party'] }, createRegistry([KITTY])), []);
});

test('only a baby shower may not say he or she: at a naming ceremony the baby is there', () => {
  const baby = (occasion, subtitle) => validateTemplate({ ...structuredClone(scene), occasions: [occasion], hosts: REGISTRY.category(occasion).hosts[0], subtitle }).filter((problem) => /boy or girl/.test(problem));
  assert.equal(baby('babyshower', 'She is on her way').length, 1);
  assert.equal(baby('babyshower', 'A little one is on the way').length, 0);
  assert.equal(baby('naming', 'She has a name').length, 0);
  const naming = structuredClone(REGISTRY.category('naming'));
  naming.sample.welcome = 'He has ten tiny fingers';
  assert.deepEqual(engine.validateCategory(naming), []);
});

test('a category from the database brings its words, its order and its sample', () => {
  const given = { ...details, occasion: 'kitty_party' };
  const html = page({ details: given, categories: [KITTY] });
  assert.ok(html.includes('is pouring the tea') && html.includes('Kitty party invitation') && html.includes('Until we meet'));
  assert.ok(html.indexOf('id="ov-rsvp"') < html.indexOf('ov-intro"'), 'replies come first here');
  const deleted = page({ details: given });
  assert.ok(deleted.includes(REGISTRY.copy('invitation', 'en').invitation) && !deleted.includes('Wedding'), 'without it the page is a general invitation');
  for (const junk of [null, 'x', [null, 5, { id: 7 }], {}]) assert.ok(page({ details: given, categories: junk }).endsWith('</html>'));
  assert.ok(page({ template: { ...custom, layout: { html: '<p>{{headline}}</p>', css: '' } }, details: given, categories: [KITTY] }).includes('is pouring the tea'));

  const registry = createRegistry([KITTY]);
  const sample = sampleDetails('kitty_party', scene, NOW, registry);
  assert.deepEqual([sample.occasion, sample.hosts], ['kitty_party', 'single']);
  assert.ok(sample.name1 && sample.date > '2027-12');
  assert.equal(sampleDetails('kitty_party', scene, NOW).occasion, 'invitation', 'nobody knows it without the registry');
});

test('a custom template draws its own page, with everything of the engine around it', () => {
  for (const mode of ['live', 'preview']) {
    const html = page({ template: custom, mode });
    const body = bodyOf(html);
    assert.ok(body.includes('<main class="ov-layout" id="ov-layout"><div id="ov-root"><section class="l-top">'), mode);
    assert.ok(body.includes('Come &amp; dance') && body.includes('A &lt;plant&gt;') && body.includes('Rooftop'), 'details and answers are there');
    assert.ok(!body.includes('ov-hero') && !body.includes('class="ov-bg"') && !html.includes('/blur/'), 'no hero and no backdrop');
    assert.ok(body.includes('id="ov-reveal"') && body.includes('id="ov-form"') && body.includes('id="ov-replay"'), 'entrance, replies and replay');
    assert.ok(body.indexOf('ov-sign') > body.indexOf('</main>'), 'the signature stands outside');
    assert.equal(body.includes('id="ov-float"'), mode === 'live');
    assert.match(html, /<style nonce="nonce-nonce">[^<]*\.l-top\{padding:\s*40px/);
    assert.equal(html.match(/<main/g).length, 1);
  }
  const poster = page({ template: custom, mode: 'poster' });
  assert.ok(poster.includes('id="ov-layout"') && !bodyOf(poster).includes('Come') && /#ov-root ov-names\{visibility:hidden\}/.test(poster) && !poster.includes('<script'));
  assert.ok(!page({ template: { ...custom, layout: { html: '<ov-names></ov-names>', css: '' } }, details: { ...details, modules: { rsvp: false } } }).includes('id="ov-float"'));
  assert.ok(page({ template: { kind: 'custom' }, details }).includes('Nisha'), 'a custom template without anything still shows the details');
});

test('a scene shows what its sections have no place for, and leaves out what the template hides', () => {
  const given = { ...details, age: 47, contactName: 'Kavita', contactPhone: '', story: 'Long ago', hashtag: 'TeaTime', nearby: Array.from({ length: 13 }, (_, i) => `Place${i}x`).join(', ') };
  const main = (template) => { const html = page({ template, details: given }); return html.slice(html.indexOf('<main'), html.indexOf('</main>')); };
  const shown = main({ ...scene, extraFields: [GIFT] });
  for (const text of ['A &lt;plant&gt;', 'Return gift', 'Kavita', 'Place12x', '>47<', 'Long ago', 'TeaTime']) assert.ok(shown.includes(text), text);
  assert.ok(!main(scene).includes('plant'), 'an answer shows only where the template asks');
  const why = 'This design has no room for it';
  const hiding = main({ ...scene, extraFields: [GIFT], hides: ['story', 'hashtag', 'age', 'nearby', 'contactName', 'name1', 'date', 'language'].map((field) => ({ field, why })) });
  for (const text of ['Long ago', 'TeaTime', '>47<', 'Place', 'Kavita']) assert.ok(!hiding.includes(text), `${text} is hidden`);
  assert.ok(hiding.includes('18 December 2027') && page({ template: { ...scene, hides: [{ field: 'name1', why }] } }).includes('Nisha'), 'names and the date cannot be hidden');
});

test('what a template hides is not drawn, but the page keeps its hours', () => {
  const given = { ...details, time: '19:30', events: [{ title: 'After party', date: '2027-12-20', time: '21:00' }] };
  const why = 'This design has no room for it';
  const clock = (html) => JSON.parse(html.match(/var OV=(\{.*?\});OV\.ambient/s)[1]);
  const hiding = { ...scene, hides: ['time', 'events'].map((field) => ({ field, why })) };
  const [plain, hidden] = [page({ details: given }), page({ template: hiding, details: given })];
  assert.ok(plain.includes('7:30 pm') && plain.includes('After party') && !hidden.includes('7:30 pm') && !hidden.includes('After party'));
  assert.deepEqual([clock(hidden).start, clock(hidden).dayEnd], [clock(plain).start, clock(plain).dayEnd], 'the countdown still ends at the hour of the host');
  assert.equal(clock(plain).start, Date.UTC(2027, 11, 18, 14));
  // The morning after the main day the after party is still to come.
  const between = Date.UTC(2027, 11, 19, 6);
  assert.ok(page({ template: hiding, details: given, now: between }).includes('id="ov-form"'), 'replies stay open until the last function is over');
  assert.ok(!page({ template: hiding, details: given, now: Date.UTC(2027, 11, 21, 6) }).includes('id="ov-form"'));
});

test('the answers of the template in use stay when there are too many', () => {
  const old = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`aOld${i}`, 'x']));
  assert.ok(page({ template: { ...scene, extraFields: [GIFT] }, details: { ...details, extra: { ...old, returnGift: 'A plant' } } }).includes('A plant'));
});

test('the app gives mount() its own categories', (t) => {
  let shown = '';
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  globalThis.window = {};
  globalThis.document = { open() {}, close() {}, write(html) { shown = html; } };
  mount({ template: custom, details: { ...details, occasion: 'kitty_party' }, categories: [KITTY] });
  assert.ok(shown.includes('Until we meet') && shown.includes('id="ov-layout"'));
  mount({ template: scene, occasion: 'kitty_party', categories: [KITTY] });
  assert.ok(shown.includes('is pouring the tea'));
  mount({ template: scene, details, categories: 'junk' });
  assert.ok(shown.includes('Nisha'));
});

test('the words of an occasion can still be asked for the old way', async () => {
  const old = await import('../engine/occasions.js');
  assert.equal(old.defaultHeadline('birthday', 'en', 5), REGISTRY.headline('birthday', 'en', 5));
  assert.deepEqual(old.occasionCopy('haldi', 'hi'), REGISTRY.copy('haldi', 'hi'));
  assert.deepEqual(old.sectionOrder('party'), REGISTRY.sections('party'));
});

test('everything other parts need is exported', () => {
  for (const name of ['createRegistry', 'validateCategory', 'normalizeCategory', 'normalizeExtraFields', 'validateExtraFields', 'normalizeExtraValues', 'validateExtraValues', 'extraValue',
    'compileLayout', 'drawLayout', 'sceneRest', 'templateProblems']) assert.equal(typeof engine[name], 'function', name);
  for (const name of ['FIELDS', 'FORM_GROUPS', 'SLOTS', 'LISTS', 'CONDITIONS', 'WORDS', 'COMPONENTS', 'VARIABLES']) assert.ok(Array.isArray(engine[name]) && engine[name].length, name);
  assert.deepEqual(OCCASIONS.map(({ id }) => id), REGISTRY.categories.map(({ id }) => id));
  assert.deepEqual(GROUPS.map(({ id, occasions }) => [id, occasions]), REGISTRY.groups.map(({ id, categories }) => [id, categories]));
});

// ---- one list ----

const filesIn = (folder) => (existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }) : [])
  .filter((entry) => entry.isFile() && /\.(?:js|mjs)$/.test(entry.name)).map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/')).filter((path) => !path.includes('node_modules'));

test('categories are listed once: nowhere outside the registry are three of them named', () => {
  const ids = REGISTRY.categories.map(({ id }) => id);
  const files = ['web/engine', 'web/tools', 'web/admin', 'cloudflare-worker/src'].flatMap((folder) => filesIn(REPO + folder)).filter((path) => !path.includes('/engine/schema/'));
  assert.ok(files.length > 50);
  const lists = files.map((path) => {
    const text = readFileSync(path, 'utf8');
    return [path, ids.filter((id) => new RegExp(`['"\`]${id}['"\`]|[{,]\\s*${id}\\s*:`).test(text))];
  }).filter(([, named]) => named.length >= 3);
  assert.deepEqual(lists, []);
});
