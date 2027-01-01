// Template folders and packed files made by someone careless or with bad intentions, and layouts that hide what a host wrote.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packed, readFolder, unpack } from '../tools/lib/template-folder.mjs';
import { newTemplate } from '../tools/lib/template-new.mjs';
import { checkFiles } from '../tools/lib/template-rules.mjs';
import { makeStage } from '../tools/lib/template-stage.mjs';
import { casesOf, markersFor } from '../tools/lib/template-cases.mjs';

const room = mkdtempSync(join(tmpdir(), 'ovidsi-hostile-'));
after(() => rmSync(room, { recursive: true, force: true }));
const browser = (() => { try { createRequire(import.meta.url)('playwright'); return true; } catch { return false; } })();
const TOOL = new URL('../tools/template.mjs', import.meta.url).pathname;
const run = (...args) => { const { status, stdout, stderr } = spawnSync(process.execPath, [TOOL, ...args], { cwd: room, encoding: 'utf8' }); return { status, text: stdout + stderr }; };
/** The tool gave up with a sentence, not with a stack trace. */
const refuses = (args, message) => { const { status, text } = run(...args); assert.equal(status, 1, text); assert.match(text, message); assert.ok(!text.includes('    at '), text); };
let count = 0;
const make = (kind = 'custom', into = `t${++count}`, category = 'party') => newTemplate({ id: `t${count}`, kind, category, into: join(room, into) });
const append = (folder, name, text) => writeFileSync(join(folder, name), `${readFileSync(join(folder, name), 'utf8')}\n${text}`);
const edit = (folder, change) => { const file = join(folder, 'template.json'); const template = JSON.parse(readFileSync(file, 'utf8')); change(template); writeFileSync(file, JSON.stringify(template)); };

test('no value in any place of template.json stops the check', () => {
  const given = readFolder(make());
  given.template = { ...given.template, needs: ['story'], hides: [{ field: 'hashtag', why: 'There is no room for it' }], defaults: { events: [{ title: 'Tea', dayOffset: 0 }] } };
  assert.deepEqual(checkFiles(given), []);
  const odd = [null, 0, -1, true, '', 'x', [], {}, ['x'], [null], [[]], { length: 3 }, JSON.parse('{"toString":1,"valueOf":1,"__proto__":{"x":1}}')];
  const pathsOf = (value, before = []) => Object.entries(value).flatMap(([key, inner]) => [[...before, key], ...(inner && typeof inner === 'object' ? pathsOf(inner, [...before, key]) : [])]);
  for (const value of odd) {
    const scene = { ...given, template: { ...given.template, kind: 'scene', layout: value } };
    assert.ok(checkFiles(scene).some(({ message }) => /only a custom template/.test(message)), JSON.stringify(value));
  }
  for (const path of pathsOf(given.template).filter(([key]) => key !== 'layout')) {
    for (const value of odd) {
      const template = structuredClone(given.template);
      path.slice(0, -1).reduce((at, key) => at[key], template)[path.at(-1)] = value;
      const where = `${path.join('.')} = ${JSON.stringify(value)}`;
      assert.doesNotThrow(() => checkFiles({ ...given, template }), where);
      // A layout can do without pictures.
      if (path.length === 1 && ['occasions', 'art', 'palette'].includes(path[0]) && where !== 'art = {}') assert.ok(checkFiles({ ...given, template }).some(({ level }) => level === 'error'), where);
      assert.doesNotThrow(() => { casesOf(template); markersFor(template, 'party'); }, where);
    }
  }
});

test('folders that are not what they should be are explained', () => {
  const folder = make();
  const file = join(folder, 'template.json');
  for (const [text, message] of [['{"id": "x",}', /not valid JSON/], ['', /not valid JSON/], ['null', /one object/], ['[]', /one object/], ['"x"', /one object/], [`{"id":${'['.repeat(200_000)}${']'.repeat(200_000)}}`, /not valid JSON/], [Buffer.from('\u{FEFF}{"id":"x"}', 'utf16le'), /not valid JSON/]]) {
    writeFileSync(file, text);
    refuses(['check', folder, '--quick'], message);
  }
  rmSync(file);
  mkdirSync(file);
  refuses(['check', folder, '--quick'], /There is no file/);

  const noArt = make();
  rmSync(join(noArt, 'art'), { recursive: true });
  writeFileSync(join(noArt, 'art'), 'x');
  refuses(['check', noArt, '--quick'], /ball\.webp is missing/);

  const links = make();
  symlinkSync(join(room, 'nowhere.webp'), join(links, 'art', 'gone.webp'));
  mkdirSync(join(links, 'art', 'more.webp'));
  symlinkSync('/etc/hostname', join(links, 'art', 'host.webp'));
  for (const name of ['a b.webp', '..webp', 'é.webp', 'x.png', 'line\nbreak.webp']) writeFileSync(join(links, 'art', name), 'x');
  rmSync(join(links, 'layout.css'));
  mkdirSync(join(links, 'layout.css'));
  const found = checkFiles(readFolder(links)).map(({ message }) => message);
  for (const name of ['gone.webp', 'more.webp', 'host.webp', 'a b.webp', '..webp', 'é.webp', 'x.png', 'line\nbreak.webp']) assert.ok(found.some((message) => message.startsWith(`art/${name} `)), name);

  writeFileSync(join(room, 'taken'), 'x');
  refuses(['new', 'paper', '--out', 'taken'], /is a file/);
  refuses(['unpack', 'nowhere.json'], /There is no file/);
  refuses(['unpack', room], /There is no file/);
});

test('a template cannot point or write outside its own folder', () => {
  for (const id of ['../../../evil', '/tmp/evil', 'a/b', '..', '.', 'A', 'a\n', 'x'.repeat(65), null, ['a'], JSON.parse('{"toString":1}')]) {
    const folder = make();
    edit(folder, (template) => { template.id = id; });
    assert.throws(() => makeStage(readFolder(folder)), /must be lowercase words/, JSON.stringify(id));
    assert.ok(checkFiles(readFolder(folder)).some(({ message }) => message.startsWith('The id must')));
  }
  const folder = make();
  edit(folder, (template) => { template.id = '../../../evil'; });
  refuses(['preview', folder], /must be lowercase words/);
  for (const src of ['../../../etc/passwd', '/etc/x.webp', 't/../../x.webp', 'https://evil.example/x.webp', 'data:image/webp;base64,AAAA', 'file:///etc/x.webp', 't\\..\\x.webp', 'x") url("//evil.example/x.webp']) {
    edit(folder, (template) => { template.id = 't'; template.art.layers[0].src = src; });
    assert.ok(checkFiles(readFolder(folder)).some(({ message }) => message.startsWith('Layer 1: the picture must be')), src);
  }
  edit(folder, (template) => { template.art.layers[0].src = 't/deep/x.webp'; });
  assert.ok(checkFiles(readFolder(folder)).some(({ message, fix }) => /folder of its own/.test(message) && fix.includes('t/x.webp')));
  edit(folder, (template) => { template.art.layers[0].src = 'db:abc'; });
  assert.ok(checkFiles(readFolder(folder)).some(({ level, message }) => level === 'advice' && /admin panel/.test(message)));
});

test('a packed file from a stranger writes nothing but a template', () => {
  const given = packed(readFolder(make()));
  const file = join(room, 'stranger.json');
  const [src, picture] = Object.entries(given.pictures)[0];
  const id = given.template.id;
  // The checksum finds damage. It is no signature: whoever writes the file can write it too.
  const offer = (change) => {
    const { checksum: old, ...content } = structuredClone(given);
    const changed = change(content) ?? content;
    writeFileSync(file, JSON.stringify({ ...changed, checksum: createHash('sha256').update(JSON.stringify(changed)).digest('hex') }));
  };
  const before = readdirSync(room).length + 1;
  const cases = [
    ...[`../${src}`, `${id}/../../x.webp`, `${id}/..\\x.webp`, `/tmp/x.webp`, `${id}/x.js`, `${id}/.webp`, `other/x.webp`, `${id}/a/b.webp`, `${id}/x.webp\n`, 'constructor'].map((name) => [(c) => { c.pictures = { [name]: picture }; }, /no usable name/]),
    [(c) => { c.pictures[src.replace('ball', 'BALL')] = picture; }, /no usable name/],
    ...[{ base64: 'R0lGODlh' }, { base64: 5 }, {}, null, 'x'].map((value) => [(c) => { c.pictures[src] = value; }, /is not a WebP picture/]),
    ...[[], 'x', 5].map((value) => [(c) => { c.pictures = value; }, /cannot be read/]),
    ...['../evil', '', null, 5, ['t'], '__proto__'].map((value) => [(c) => { c.template.id = value; }, /no usable id/]),
    ...[null, 'x', 5, []].map((value) => [(c) => { c.template = value; }, /no usable id/]),
    ...[null, 'x', { html: 5, css: '' }, { html: '' }].map((value) => [(c) => { c.template.layout = value; }, /layout inside/]),
    ...[null, 0, -3, 0.5, '1', [], true].map((value) => [(c) => { c.specVersion = value; }, /for which version/]),
    [(c) => { c.specVersion = 2; }, /newer version/], [(c) => { c.format = 'zip'; }, /not a packed template/], [() => ({}), /not a packed template/],
  ];
  for (const [change, message] of cases) {
    offer(change);
    assert.throws(() => unpack(file, join(room, 'never')), (error) => error.constructor.name === 'Trouble' && message.test(error.message), `${change} ${message}`);
  }
  assert.ok(!existsSync(join(room, 'never')));
  assert.equal(readdirSync(room).length, before);
  offer(() => {});
  assert.equal(readFolder(unpack(file, join(room, 'fine'))).template.id, id);
  refuses(['unpack', 'stranger.json', '--out', 'taken'], /is a file/);
});

test('fields that the form would never ask are refused in needs and hides', () => {
  const folder = make('scene');
  edit(folder, (template) => { Object.assign(template, { hosts: 'single', needs: ['family2', 'showRsvp'], hides: [{ field: 'showScratch', why: 'It does not fit the design' }, { field: 'name2', why: 'It does not fit the design' }] }); });
  const found = checkFiles(readFolder(folder)).map(({ message }) => message).join('\n');
  for (const message of [/needs names family2, which is only asked when/, /needs names showRsvp, which is a switch/, /hides names showScratch, which is a switch/, /hides names name2/]) assert.match(found, message);
});

test('with a browser: no trick of the CSS hides a detail from the check, in a folder with an odd name', { skip: !browser && 'playwright is not installed', timeout: 120_000 }, () => {
  const sly = make('custom', "it's 100% #1 ? & \"Ü\" -x");
  append(sly, 'layout.css', `@media (min-width: 800px) { .hot { display: none; } }
@media (prefers-color-scheme: dark) { .hashtag { visibility: hidden; } }
@media (prefers-reduced-motion: no-preference) { .welcome { animation: away 1s forwards; } } @keyframes away { to { opacity: 0; } }
:root:lang(hi) .blessing, .blessing:lang(hi) { display: none; }
ov-rest { height: 0; overflow: hidden; }`);
  const slyly = run('check', sly).text;
  for (const message of [/On a tablet.*\(dressCode\)/, /left to it: .*\(photos\)/, /left to it: .*\(film\)/, /dark mode.*\(hashtag\)/, /with movement.*\(welcome\)/, /In Hindi.*\(blessing\)/, /<ov-rest> does not show what is left to it/]) assert.match(slyly, message);

  const open = make('custom', 'open', 'wedding');
  append(open, 'layout.css', '.plan li:nth-child(n+4) { display: none; } .near li:nth-child(13) { position: absolute; left: -900px; } .portrait { clip-path: inset(50%); } .photos button:last-child { width: 1px; height: 1px; }\n.venue { clip-path: circle(0); } .address { mask: linear-gradient(transparent, transparent); }');
  const openly = run('check', open).text;
  for (const message of [/does not show: .*The plan, .*\(events\)/, /does not show: .*\(nearby\)/, /does not show: .*\(photos\)/, /cannot be seen: .*\.venue/, /cannot be seen: .*\.address/, /a photo is cut away: .*<ov-photo>/]) assert.match(openly, message);

  const torn = make('scene');
  writeFileSync(join(torn, 'art', 'back.webp'), readFileSync(join(torn, 'art', 'back.webp')).subarray(0, 60));
  assert.match(run('check', torn).text, /back\.webp cannot be shown/);
});
