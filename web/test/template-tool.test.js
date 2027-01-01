// The command line tool: a new template passes at once, mistakes are found, and a packed file is the same template.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packed, readFolder, unpack, webpSize } from '../tools/lib/template-folder.mjs';
import { newTemplate } from '../tools/lib/template-new.mjs';
import { checkFiles } from '../tools/lib/template-rules.mjs';
import { REGISTRY } from '../engine/schema/registry.js';

const room = mkdtempSync(join(tmpdir(), 'ovidsi-tool-'));
after(() => rmSync(room, { recursive: true, force: true }));
const browser = (() => { try { createRequire(import.meta.url)('playwright'); return true; } catch { return false; } })();
const TOOL = new URL('../tools/template.mjs', import.meta.url).pathname;
const run = (...args) => { const { status, stdout, stderr } = spawnSync(process.execPath, [TOOL, ...args], { cwd: room, encoding: 'utf8' }); return { status, text: stdout + stderr }; };
let count = 0;
const make = (kind, category = 'party') => { const id = `t${++count}`; return newTemplate({ id, kind, category, into: join(room, id) }); };
const change = (folder, name, from, to) => { const file = join(folder, name); const text = readFileSync(file, 'utf8'); assert.ok(text.includes(from), from); writeFileSync(file, text.replace(from, to)); };
const errors = (folder) => checkFiles(readFolder(folder)).filter(({ level }) => level === 'error');

test('a new template for any category follows every rule about its files', () => {
  for (const { id } of REGISTRY.categories) for (const kind of ['scene', 'custom']) assert.deepEqual(checkFiles(readFolder(make(kind, id))), [], `${id} ${kind}`);
});

test('mistakes are found, and each one says what to do', () => {
  const cases = [
    ['custom', 'template.json', '"order"', '"ordr"', /"ordr"/], ['custom', 'template.json', '"specVersion": 1', '"specVersion": 7', /specVersion/], ['custom', 'template.json', 'ball.webp', 'bell.webp', /bell\.webp is missing/],
    ['custom', 'layout.html', '{{headline}}', '{{headlne}}', /layout\.html, line \d+: .*headlne/], ['custom', 'layout.css', '.ball { position: absolute', '.ball { position: fixed', /layout\.css, line \d+: /],
    ['custom', 'template.json', '"order"', '"hides": [{ "field": "story", "why": "" }], "order"', /without a reason/], ['custom', 'template.json', '"order"', '"hides": [{ "field": "name1", "why": "It looks better without" }], "order"', /cannot be hidden/],
    ['scene', 'template.json', '"order"', '"needs": ["shoeSize"], "order"', /shoeSize/],
  ];
  for (const [kind, file, from, to, message] of cases) {
    const folder = make(kind);
    change(folder, file, from, to);
    const found = errors(folder);
    assert.ok(found.some((one) => message.test(one.message)), `${message} in ${JSON.stringify(found)}`);
  }
  const baby = make('scene', 'babyshower');
  change(baby, 'template.json', 'Paper lanterns', 'For a little prince, paper lanterns');
  assert.ok(errors(baby).some(({ message }) => /boy or girl/.test(message)));
  const fake = make('scene');
  writeFileSync(join(fake, 'art', 'back.webp'), 'GIF89a');
  assert.ok(errors(fake).some(({ message }) => /not a WebP/.test(message)));
});

test('a packed file opens as the same template, and a changed one is refused', () => {
  for (const kind of ['scene', 'custom']) {
    const before = readFolder(make(kind));
    const file = join(room, `${before.template.id}.ovidsi.json`);
    const content = packed(before);
    assert.deepEqual(webpSize(Buffer.from(Object.values(content.pictures)[0].base64, 'base64')), { width: 780, height: 1120 });
    writeFileSync(file, JSON.stringify(content));
    const again = readFolder(unpack(file, join(room, `${before.template.id}_again`)));
    assert.deepEqual(again.template, before.template);
    assert.deepEqual(again.pictures, before.pictures);
    writeFileSync(file, JSON.stringify({ ...content, template: { ...content.template, name: 'Other' } }));
    assert.throws(() => unpack(file, join(room, 'never')), /checksum/);
  }
});

test('the command line explains itself', () => {
  assert.match(run().text, /new <id>/);
  for (const [args, message] of [[['foo'], /There is no "foo"/], [['check', 'nowhere'], /no template\.json/], [['new', 'Bad Name'], /lowercase/], [['new', 'x', '--category', 'zzz'], /There is no category/], [['check'], /Which folder/], [['check', '--wrong'], /--wrong/]]) {
    const { status, text } = run(...args);
    assert.equal(status, 1, args.join(' '));
    assert.match(text, message);
    assert.ok(!text.includes('    at '), 'no stack trace');
  }
  assert.equal(run('new', 'paper_kites', '--category', 'birthday', '--name', 'Paper Kites').status, 0);
  assert.equal(readFolder(join(room, 'paper_kites')).template.name, 'Paper Kites');
  assert.match(run('new', 'paper_kites').text, /already exists/);
  assert.equal(run('check', 'paper_kites', '--quick').status, 0);
});

test('with a browser: lost details and unreadable text are found, a good template is packed', { skip: !browser && 'playwright is not installed' }, () => {
  const good = make('custom');
  const packedFile = run('pack', good);
  assert.equal(packedFile.status, 0, packedFile.text);
  const { poster, checksum } = JSON.parse(readFileSync(join(room, `${readFolder(good).template.id}.ovidsi.json`), 'utf8'));
  assert.ok(poster.base64.length > 5000 && /^[0-9a-f]{64}$/.test(checksum));

  const bad = make('custom');
  writeFileSync(join(bad, 'layout.css'), `${readFileSync(join(bad, 'layout.css'), 'utf8')}\n.hashtag, .welcome { display: none; }\n.venue { color: #F3E3CC; }\n.address { font-size: 9px; }\n.names { top: 0; }\n`);
  const { status, text } = run('check', bad);
  assert.equal(status, 1);
  for (const message of [/does not show: .*\(welcome\)/, /hard to read: .*\.venue/, /smaller than 12 px: .*\.address/, /another place than nameBox/]) assert.match(text, message);
});
