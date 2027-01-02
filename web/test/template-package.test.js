// A template as a handful of files: what belongs to it, what is refused by name, and that the parts the admin panel
// shares with the tool hold nothing of Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { packageFiles, PACKAGE_LIMITS, pictureInfo, readPackage, withPictures } from '../tools/lib/template-package.mjs';
import { checkFiles } from '../tools/lib/template-rules.mjs';
import { ZIP_LIMITS } from '../tools/lib/template-zip.mjs';
import { jpegStart, pngOf } from './support/pictures.mjs';
import { LAYOUT } from '../../cloudflare-worker/src/limits.js';

const starter = (kind) => new URL(`../starters/${kind}/`, import.meta.url);
/** The files of a starter, as a zip would hold them. */
const filesOf = (kind, into = '') => [
  ...['template.json', 'layout.html', 'layout.css'].filter((name) => kind === 'custom' || name === 'template.json').map((name) => ({ name: into + name, bytes: readFileSync(new URL(name, starter(kind))) })),
  ...readdirSync(new URL('art/', starter(kind))).sort().map((name) => ({ name: `${into}art/${name}`, bytes: readFileSync(new URL(`art/${name}`, starter(kind))) })),
];
const file = (name, content = 'x') => ({ name, bytes: Buffer.from(content) });
const messages = (pack) => pack.problems.map(({ message, fix }) => `${message} ${fix}`);

test('the files of a template are read, at the top of a zip or one folder deep', () => {
  for (const kind of ['scene', 'custom']) {
    const flat = readPackage(filesOf(kind));
    assert.deepEqual(flat.problems, [], kind);
    assert.equal(flat.template.id, 'starter');
    assert.equal(Boolean(flat.template.layout), kind === 'custom');
    assert.ok(!('$schema' in flat.template));
    assert.ok(flat.pictures.every(({ mime, width, src, name }) => mime === 'image/webp' && width > 0 && src === `starter/${name}`));
    assert.deepEqual(checkFiles(flat), [], kind);
    const deep = readPackage([file('.DS_Store'), file('__MACOSX/paper/._template.json'), ...filesOf(kind, 'paper/'), file('paper/preview.png'), file('paper/art/.DS_Store'), file('paper/Thumbs.db')]);
    assert.deepEqual(deep.problems, [], kind);
    assert.deepEqual(deep.template, flat.template);
    // What goes into the zip, in its order.
    assert.deepEqual(packageFiles(flat).map(({ name }) => name), [...(kind === 'custom' ? ['template.json', 'layout.html', 'layout.css', 'art/ball.webp'] : ['template.json', 'art/back.webp', 'art/front.webp', 'art/lanterns.webp'])]);
    assert.equal(Buffer.from(packageFiles(flat)[0].bytes).toString(), readFileSync(new URL('template.json', starter(kind)), 'utf8'));
  }
});

test('whatever is no part of a template is refused by name, with the reason', () => {
  const cases = [
    ['script.js', /script\.js does not belong to a template\. A template has no script/], ['art/run.mjs', /art\/run\.mjs cannot be used/], ['fonts/Mine.woff2', /fonts\/Mine\.woff2 does not belong.*brings no font/],
    ['film.mp4', /film\.mp4 does not belong.*link/], ['song.mp3', /song\.mp3 does not belong.*no sound/], ['logo.svg', /logo\.svg does not belong.*<svg>/], ['art/anim.gif', /art\/anim\.gif cannot be used/],
    ['back.webp', /back\.webp does not belong.*straight in art/], ['art/deep/back.webp', /art\/deep\/back\.webp does not belong.*straight in art/], ['art/Back.PNG', /art\/Back\.PNG cannot be used.*small ending/],
    ['art/a b.webp', /art\/a b\.webp cannot be used/], ['index.html', /index\.html does not belong.*Only layout\.html/], ['package.json', /package\.json does not belong.*Only template\.json/],
    ['inner.zip', /inner\.zip does not belong.*not opened/], ['README.md', /README\.md does not belong.*template\.json, pictures in art/], ['layout.js', /layout\.js does not belong/], ['art/', /art\/ does not belong/],
  ];
  for (const [name, message] of cases) {
    const found = messages(readPackage([...filesOf('custom'), file(name)]));
    assert.equal(found.length, 1, name);
    assert.match(found[0], message);
  }
  assert.match(messages(readPackage([...filesOf('custom', 'paper/'), file('notes.txt')]))[0], /notes\.txt lies outside the folder of the template/);
  assert.match(messages(readPackage([file('a/b/template.json', '{}')]))[0], /There is no template\.json\. It lies at the top/);
  assert.match(messages(readPackage([]))[0], /There is no template\.json/);
  assert.match(messages(readPackage([...filesOf('scene', 'a/'), ...filesOf('scene', 'b/')]))[0], /more than one template/);
  assert.match(messages(readPackage(filesOf('scene').concat(file('layout.html', '<p>x</p>'))))[0], /layout\.html is only read for a custom template/);
});

test('a template.json that cannot be read is said so, and nothing else is tried', () => {
  const broken = [['{"id": "x",}', /not valid JSON/], ['', /not valid JSON/], ['null', /one object/], ['[]', /one object/], [Buffer.from('\u{FEFF}{"id":"x"}', 'utf16le'), /not valid JSON: it is not saved as UTF-8/],
    [`{"id":${'['.repeat(20_000)}${']'.repeat(20_000)}}`, /not valid JSON/], [`{"id":"${'x'.repeat(PACKAGE_LIMITS.jsonBytes)}"}`, /template\.json has 6\d KB/]];
  for (const [content, message] of broken) {
    const pack = readPackage([file('template.json', content), file('art/a.webp')]);
    assert.equal(pack.template, null);
    assert.match(messages(pack)[0], message);
  }
  const inline = readPackage(filesOf('custom').map((one) => (one.name === 'template.json' ? file(one.name, JSON.stringify({ ...JSON.parse(one.bytes), layout: { html: '<p>x</p>', css: '' } })) : one)));
  assert.match(messages(inline)[0], /template\.json has "layout"/);
  assert.equal(inline.template.layout.html, readFileSync(new URL('layout.html', starter('custom')), 'utf8'));
  assert.equal(readPackage([file('template.json', '\u{FEFF}{"id":"x"}')]).template.id, 'x');
});

test('pictures are known by what they are, not by their name', () => {
  assert.deepEqual(pictureInfo(pngOf(30, 20)), { mime: 'image/png', width: 30, height: 20 });
  assert.deepEqual(pictureInfo(jpegStart(640, 480)), { mime: 'image/jpeg', width: 640, height: 480 });
  assert.deepEqual(pictureInfo(readFileSync(new URL('art/back.webp', starter('scene')))), { mime: 'image/webp', width: 780, height: 1120 });
  for (const junk of ['', 'x', 'GIF89a', 'RIFF1234WEBPVP8 ', '\x89PNG\r\n\x1a\n', '\xff\xd8\xff', '\xff\xd8\xff\xe0\xff\xff'.repeat(9), 'RIFF\0\0\0\0WEBPALPH' + '\0'.repeat(20)]) assert.equal(pictureInfo(Buffer.from(junk, 'latin1')), null, JSON.stringify(junk));

  const png = pngOf(780, 1120);
  const scene = (art) => readPackage([filesOf('scene')[0], ...art]);
  const wrong = messages(scene([{ name: 'art/back.webp', bytes: png }, file('art/front.png'), { name: 'art/lanterns.jpg', bytes: jpegStart(780, 1120) }]));
  assert.match(wrong[0], /art\/back\.webp is a PNG picture with the wrong ending\. Rename it to back\.png/);
  assert.match(wrong[1], /art\/front\.png is not a PNG picture/);
  assert.equal(wrong.length, 2);
  assert.match(messages(scene([{ name: 'art/back.png', bytes: png }, { name: 'art/back.webp', bytes: filesOf('scene')[1].bytes }]))[0], /art\/back\.png and art\/back\.webp would become the same picture/);
  assert.match(messages(scene([{ name: 'art/Sky.png', bytes: png }, { name: 'art/sky.png', bytes: png }]))[0], /would become the same picture/);
  const many = scene(Array.from({ length: 13 }, (_, i) => ({ name: `art/p${String(i).padStart(2, '0')}.png`, bytes: pngOf(4, 4) })));
  assert.match(messages(many)[0], /art\/ holds 13 pictures\. A template can bring 12/);
  assert.equal(many.pictures.length, 12);
});

test('the rules name a picture that is missing, misnamed or of the wrong shape', () => {
  const [spec, ...art] = filesOf('scene');
  const said = (files) => checkFiles(readPackage(files)).map(({ level, message, fix }) => `${level}: ${message} ${fix}`);
  assert.match(said([spec, ...art.slice(1)])[0], /error: The picture starter\/back\.webp is missing\. Put it into the folder as art\/back\.webp/);
  const asPng = [spec, { name: 'art/back.png', bytes: pngOf(1560, 2240) }, ...art.slice(1)];
  assert.match(said(asPng)[0], /error: art\.layers names starter\/back\.webp, but the file is art\/back\.png\. Write "starter\/back\.png"/);
  const named = [file('template.json', Buffer.from(spec.bytes).toString().replace('starter/back.webp', 'starter/back.png')), ...asPng.slice(1)];
  assert.deepEqual(said(named), [], 'a layer may be a PNG, also larger in the same shape');
  for (const [width, height] of [[780, 1000], [800, 1149], [390, 560], [1120, 780]]) {
    assert.match(said([named[0], { name: 'art/back.png', bytes: pngOf(width, height) }, ...art.slice(1)])[0], new RegExp(`error: art/back\\.png is ${width} x ${height}\\. Every layer of a scene fills the whole picture: 780 x 1120`));
  }
  assert.match(said([...filesOf('scene'), { name: 'art/spare.png', bytes: pngOf(5, 5) }])[0], /advice: art\/spare\.png is not used\..*does not go into the zip/);
  const other = file('template.json', Buffer.from(spec.bytes).toString().replace('starter/back.webp', 'blush_peony/back.webp'));
  assert.match(said([other, ...art])[0], /error: The picture blush_peony\/back\.webp is not in this template\..*write "starter\/back\.webp"/);
  // A custom template takes a picture of any shape, and a layout of at most 30 KB.
  const custom = filesOf('custom');
  assert.deepEqual(said(custom.map((one) => (one.name === 'art/ball.webp' ? { name: 'art/ball.png', bytes: pngOf(300, 90) } : one.name === 'template.json' ? file(one.name, Buffer.from(one.bytes).toString().replace('ball.webp', 'ball.png')) : one))), []);
  const heavy = custom.map((one) => (one.name === 'layout.css' ? file(one.name, Buffer.from(one.bytes) + '\n.filler { color: #000000; }'.repeat(600)) : one));
  assert.match(said(heavy)[0], /error: layout\.html and layout\.css together have 3\d KB\. Bring them to 30 KB or less/);
});

test('new names of pictures are written into art.layers and into template.json as it was typed', () => {
  const [spec, ...art] = filesOf('scene');
  const typed = Buffer.from(spec.bytes).toString().replace('starter/back.webp', 'starter/back.png').replace('starter/front.webp', 'starter/front.jpg');
  const pack = readPackage([file('template.json', typed), { name: 'art/back.png', bytes: pngOf(780, 1120) }, { name: 'art/front.jpg', bytes: jpegStart(780, 1120) }, art[2]]);
  const webp = (name) => ({ name, src: `starter/${name}`, mime: 'image/webp', bytes: art[0].bytes, width: 780, height: 1120 });
  const after = withPictures(pack, [webp('back.webp'), webp('front.webp')]);
  assert.deepEqual(after.template.art.layers.map((layer) => layer.src), ['starter/back.webp', 'starter/lanterns.webp', 'starter/front.webp']);
  assert.equal(after.text, Buffer.from(spec.bytes).toString());
  assert.deepEqual(after.pictures.map(({ name }) => name), ['back.webp', 'front.webp', 'lanterns.webp']);
  assert.deepEqual(pack.template.art.layers[0].src, 'starter/back.png', 'the pack given is left as it was');
  const escaped = withPictures({ ...pack, text: typed.replace('starter/back.png', 'starter\\/back.png') }, [webp('back.webp')]);
  assert.deepEqual(JSON.parse(escaped.text).art.layers[0].src, 'starter/back.webp');
  assert.equal(withPictures(pack, []).text, typed);
});

test('the limits are those of the contract, and the parts shared with the admin panel hold nothing of Node', () => {
  const contract = readFileSync(new URL('../../docs/ARCHITECTURE.md', import.meta.url), 'utf8');
  const KB = 1024;
  assert.ok(contract.includes('20 MB as a zip, 12 pictures, each at most 900 KB after conversion; the pictures a template uses at most 176 KB together for a scene and 400 KB for a custom one'));
  assert.ok(contract.includes('zips that unpack to more than 60 MB are refused'));
  assert.deepEqual([ZIP_LIMITS.zipBytes, ZIP_LIMITS.unpackedBytes], [20 * KB * KB, 60 * KB * KB]);
  assert.deepEqual([PACKAGE_LIMITS.pictures, PACKAGE_LIMITS.pictureBytes, PACKAGE_LIMITS.usedBytes.scene, PACKAGE_LIMITS.usedBytes.custom], [12, 900 * KB, 176 * KB, 400 * KB]);
  assert.equal(PACKAGE_LIMITS.layoutBytes, LAYOUT.bytes, 'what the Worker lets go live');
  for (const name of ['template-zip.mjs', 'template-package.mjs', 'template-pictures.mjs', 'template-rules.mjs']) {
    const source = readFileSync(new URL(`../tools/lib/${name}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    assert.ok(!/from 'node:|\brequire\(|\bBuffer\b|\bprocess\./.test(source), name);
    for (const [, from] of source.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\/template-(?:zip|package|pictures)\.mjs$|^\.\.\/\.\.\/engine\//, `${name} loads ${from}`);
  }
});
