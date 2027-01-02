// From the files of a zip to a template: what is read, what is refused by name, and what the check says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AMBIENTS, createRegistry, REGISTRY, REVEALS, STYLES } from '../src/lib/engine.js';
import { changes, check, describe, documentOf, layerPictures, LIMITS, pictureType, readFiles, templateOf, usedPictures } from '../src/lib/template-files.js';
import { readZip } from '../../tools/lib/template-zip.mjs';
import { JPEG, jsonOf, PNG, starter, textFile, withJson, zipOf } from './support/zips.mjs';

const scene = starter();
const custom = starter({ id: 'quiet_lamp', kind: 'custom', category: 'birthday' });
const lists = { reveals: REVEALS, ambients: AMBIENTS, styles: STYLES };
const checked = (files, more) => { const read = readFiles(files); return check({ ...read, registry: REGISTRY, ...more }); };
const says = (list, shape) => assert.ok(list.some(({ message }) => shape.test(message)), `nothing like ${shape} in:\n${list.map(({ message, fix }) => `${message} | ${fix}`).join('\n') || '(none)'}`);

test('a starter template is read whole and has nothing to complain about', async () => {
  const read = readFiles(await readZip(zipOf(scene)));
  assert.deepEqual(read.problems, []);
  assert.equal(read.raw.id, 'paper_kites');
  assert.equal(read.layout, null);
  assert.deepEqual(read.pictures.map(({ name, file, type }) => [name, file, type]), [['back', 'art/back.webp', 'image/webp'], ['front', 'art/front.webp', 'image/webp'], ['lanterns', 'art/lanterns.webp', 'image/webp']]);
  assert.deepEqual(check({ ...read, registry: REGISTRY }), { problems: [], advice: [] });

  const own = readFiles(custom);
  assert.deepEqual(own.problems, []);
  assert.match(own.layout.html, /<ov-names/);
  assert.equal(templateOf(own).layout.css, own.layout.css);
  assert.deepEqual(check({ ...own, registry: REGISTRY }).problems, []);
});

test('the files may sit one folder deep, next to what a Mac or Windows leaves behind', () => {
  const zipped = [
    ...scene.map((file) => ({ ...file, name: `paper_kites/${file.name}` })),
    textFile('__MACOSX/paper_kites/._template.json', 'x'), textFile('paper_kites/.DS_Store', 'x'), textFile('paper_kites/art/Thumbs.db', 'x'),
  ];
  const read = readFiles(zipped);
  assert.deepEqual(read.problems, []);
  assert.equal(read.pictures.length, 3);
  assert.deepEqual(read.leftOut, ['__MACOSX/paper_kites/._template.json', 'paper_kites/.DS_Store', 'paper_kites/art/Thumbs.db']);
  assert.deepEqual(readFiles([...scene, { name: 'preview.png', bytes: PNG }]).problems, []);
  // Two folders are not one template.
  says(readFiles([...zipped, textFile('other/template.json', '{}')]).problems, /no template\.json/);
});

test('whatever is not part of a template is refused by name, with the reason', () => {
  const refused = (name, reason, bytes = PNG) => {
    const { problems } = readFiles([...scene, { name, bytes }]);
    assert.equal(problems.length, 1, name);
    assert.ok(problems[0].message.includes(name), problems[0].message);
    assert.match(problems[0].fix, reason, name);
  };
  refused('script.js', /cannot bring a script/);
  refused('art/run.mjs', /cannot bring a script/);
  refused('fonts/Own.woff2', /cannot bring a font/);
  refused('film.mp4', /film link/);
  refused('song.mp3', /sound/);
  refused('notes.txt', /Only template\.json/);
  refused('art/deep/more.webp', /straight in art/);
  refused('art/moving.gif', /WebP, PNG or JPEG/);
  refused('art/drawing.svg', /WebP, PNG or JPEG/);
  refused('art/my picture.webp', /letters, digits/);
  refused('art/fake.webp', /Save it again/, new TextEncoder().encode('<svg onload=alert(1)>'));
  says(readFiles([...scene, { name: 'art/BACK.png', bytes: PNG }]).problems, /art\/back\.webp and art\/BACK\.png have the same name/);
  const many = Array.from({ length: LIMITS.pictures + 1 }, (_, i) => ({ name: `art/p${i}.png`, bytes: PNG }));
  says(readFiles([scene.find((file) => file.name === 'template.json'), ...many]).problems, /13 pictures/);
});

test('a missing or unreadable template.json is said plainly', () => {
  says(readFiles(scene.filter((file) => file.name !== 'template.json')).problems, /no template\.json/);
  says(readFiles([textFile('template.json', '{ "id": "x", }')]).problems, /cannot be read/);
  says(readFiles([textFile('template.json', '[1, 2]')]).problems, /one object/);
  assert.equal(readFiles([textFile('template.json', '\uFEFF{ "id": "with_mark" }')]).raw.id, 'with_mark');
  const noId = checked(withJson(scene, ({ id, ...rest }) => rest));
  assert.equal(noId.problems.length, 1);
  says(noId.problems, /needs an id/);
  says(checked(withJson(scene, (json) => ({ ...json, id: '../up' }))).problems, /needs an id/);
});

test('pictures are told by their bytes, whatever the file is called', () => {
  assert.equal(pictureType(PNG), 'image/png');
  assert.equal(pictureType(JPEG), 'image/jpeg');
  assert.equal(pictureType(scene.find((file) => file.name === 'art/back.webp').bytes), 'image/webp');
  assert.equal(pictureType(new Uint8Array(40)), '');
  assert.equal(readFiles([...scene, { name: 'art/photo.webp', bytes: JPEG }]).pictures.at(-1).type, 'image/jpeg');
});

test('a layer finds its picture by name, whatever the ending, and every other layer is a problem', () => {
  const png = scene.map((file) => (file.name === 'art/back.webp' ? { name: 'art/back.png', bytes: PNG } : file));
  const read = readFiles(png);
  const template = templateOf(read);
  assert.deepEqual(layerPictures(template, read.pictures).map(({ src, picture }) => [src, picture?.file]), [['paper_kites/back.webp', 'art/back.png'], ['paper_kites/lanterns.webp', 'art/lanterns.webp'], ['paper_kites/front.webp', 'art/front.webp']]);
  assert.deepEqual(usedPictures(template, read.pictures).map((picture) => picture.name), ['back', 'lanterns', 'front']);
  assert.deepEqual(check({ ...read, registry: REGISTRY }).problems, []);

  const missing = checked(scene.filter((file) => file.name !== 'art/front.webp'));
  says(missing.problems, /paper_kites\/front\.webp is not in the zip/);
  assert.match(missing.problems[0].fix, /art\/front\.webp/);
  const borrowed = checked(withJson(scene, (json) => ({ ...json, art: { ...json.art, layers: [{ src: 'sacred_mandir_classic/back.webp', depth: 0.2, anim: 'none' }] } })));
  says(borrowed.problems, /belongs to another template/);
  says(borrowed.advice, /art\/front\.webp is not used/);
  const kept = checked(withJson(scene, (json) => ({ ...json, art: { ...json.art, layers: [...json.art.layers, { src: 'db:paper_kites-0123abcd', depth: 0.2, anim: 'none' }] } })));
  assert.deepEqual(kept.problems, []);
});

test('the check uses the rules of the engine, the database and the server', () => {
  says(checked(withJson(scene, (json) => ({ ...json, occasions: ['kitty'] }))).problems, /Unknown category "kitty"/);
  const registry = createRegistry([{ id: 'kitty', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, group: 'party', hosts: ['single'] }]);
  const forKitty = withJson(scene, (json) => ({ ...json, occasions: ['kitty'], hosts: 'single' }));
  assert.deepEqual(checked(forKitty, { registry }).problems, []);
  says(checked(forKitty, { registry, drafts: ['kitty'] }).advice, /"kitty" is still a draft/);

  const event = (i) => ({ title: `Part ${i}`, dayOffset: 0, time: '', venue: '', dress: '' });
  const crowded = checked(withJson(scene, (json) => ({ ...json, defaults: { ...json.defaults, events: Array.from({ length: 12 }, (_, i) => event(i)) }, extraFields: [{ key: 'gift', type: 'text', label: { en: 'Gift', hi: 'उपहार' } }, { key: 'theme', type: 'text', label: { en: 'Theme', hi: 'थीम' } }] })));
  says(crowded.problems, /17 layers, default events and extra fields/);

  const heavy = custom.map((file) => (file.name === 'layout.css' ? textFile('layout.css', `${new TextDecoder().decode(file.bytes)}\n${'.ov-x { color: #123456; }\n'.repeat(1200)}`) : file));
  says(checked(heavy).problems, /layout\.html and layout\.css together have \d+ KB/);
  const nameless = custom.map((file) => (file.name === 'layout.html' ? textFile('layout.html', '<section><p>{{date.long}}</p><ov-rest></ov-rest></section>') : file));
  says(checked(nameless).problems, /shows no names/);
  says(checked(nameless).advice, /no <ov-rsvp>/);
  says(checked([...scene, textFile('layout.html', '<p>unused</p>')]).advice, /layout\.html and layout\.css are not used/);
  says(checked(custom.filter((file) => !file.name.startsWith('layout.'))).problems, /layout\.html is missing or empty/);
});

test('what it is, in words for somebody who has never seen template.json', () => {
  const rows = Object.fromEntries(describe(documentOf(templateOf(readFiles(scene)), [], {}), REGISTRY, lists));
  assert.equal(rows.Name, 'Paper Kites');
  assert.equal(rows['Made for'], 'Wedding · शादी');
  assert.equal(rows['Names on it'], 'Two names');
  assert.match(rows.Kind, /^A scene/);
  assert.equal(rows['Free or Pro'], 'Free');
  assert.equal(rows.Entrance, 'Temple arch');
  assert.match(Object.fromEntries(describe(documentOf(templateOf(readFiles(custom)), [], {}), REGISTRY, lists)).Kind, /^Its own page/);
});

test('the document for the database is complete and points at the saved pictures', () => {
  const read = readFiles(scene);
  const document = documentOf(templateOf(read), read.pictures, { back: 'paper_kites-aaa', lanterns: 'paper_kites-bbb', front: 'paper_kites-ccc' });
  assert.deepEqual(document.art.layers.map((layer) => layer.src), ['db:paper_kites-aaa', 'db:paper_kites-bbb', 'db:paper_kites-ccc']);
  assert.equal(document.art.layers[1].anim, 'sway');
  assert.ok(!('$schema' in document) && !('layout' in document));
  assert.deepEqual([document.specVersion, document.kind, document.id, document.tier], [1, 'scene', 'paper_kites', 'free']);
  const own = readFiles(custom);
  assert.equal(documentOf(templateOf(own), own.pictures, { ball: 'quiet_lamp-ddd' }).layout.html, own.layout.html);
});

test('a new version says what changes', () => {
  const read = readFiles(scene);
  const ids = { back: 'a', lanterns: 'b', front: 'c' };
  const before = documentOf(templateOf(read), read.pictures, ids);
  assert.deepEqual(changes(before, before), []);
  const next = readFiles(withJson(scene, (json) => ({ ...json, name: 'Paper Kites at Dusk', palette: { ...json.palette, ink: '#112233' }, reveal: 'doors' })));
  assert.deepEqual(changes(before, documentOf(templateOf(next), next.pictures, { ...ids, front: 'new' })), [
    'The name changes from "Paper Kites" to "Paper Kites at Dusk".', 'The colours change.', 'The entrance changes from "arch" to "doors".', '1 of 3 pictures is new.',
  ]);
  assert.deepEqual(changes(before, documentOf(templateOf(read), read.pictures, { back: 'x', lanterns: 'y', front: 'z' })), ['All pictures are new.']);
  const own = readFiles(custom);
  const was = documentOf(templateOf(own), own.pictures, { ball: 'a' });
  assert.deepEqual(changes(was, { ...was, layout: { ...was.layout, css: '' } }), ['The page layout changes.']);
  assert.equal(jsonOf(scene).id, 'paper_kites');
});
