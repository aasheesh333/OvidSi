// The command line tool: a new template passes at once, mistakes are found, and the zip holds the same template.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withPage } from '../tools/lib/browser.mjs';
import { serveModules } from '../tools/lib/template-fit.mjs';
import { readFolder, unpack, zipOf } from '../tools/lib/template-folder.mjs';
import { newTemplate } from '../tools/lib/template-new.mjs';
import { PACKAGE_LIMITS, pictureInfo } from '../tools/lib/template-package.mjs';
import { checkFiles } from '../tools/lib/template-rules.mjs';
import { readZip } from '../tools/lib/template-zip.mjs';
import { REGISTRY } from '../engine/schema/registry.js';
import { noise, pngOf } from './support/pictures.mjs';
import { zipOf as zipByHand } from './support/zips.mjs';

const room = mkdtempSync(join(tmpdir(), 'ovidsi-tool-'));
after(() => rmSync(room, { recursive: true, force: true }));
const browser = (() => { try { createRequire(import.meta.url)('playwright'); return true; } catch { return false; } })();
const needsBrowser = { skip: !browser && 'playwright is not installed', timeout: 120_000 };
const TOOL = new URL('../tools/template.mjs', import.meta.url).pathname;
const run = (...args) => { const { status, stdout, stderr } = spawnSync(process.execPath, [TOOL, ...args], { cwd: room, encoding: 'utf8' }); return { status, text: stdout + stderr }; };
let count = 0;
const make = (kind, category = 'party') => { const id = `t${++count}`; return newTemplate({ id, kind, category, into: join(room, id) }); };
const change = (folder, name, from, to) => { const file = join(folder, name); const text = readFileSync(file, 'utf8'); assert.ok(text.includes(from), from); writeFileSync(file, text.replace(from, to)); };
const errors = (folder) => checkFiles(readFolder(folder)).filter(({ level }) => level === 'error');
const inZip = async (file) => Object.fromEntries((await readZip(readFileSync(file))).map(({ name, bytes }) => [name, Buffer.from(bytes)]));
/** A band of soft hills with a little grain at the foot of an empty picture: it packs well, as painted art does, and leaves the text alone. */
const painted = (width, height, [red, green, blue] = [150, 190, 150]) => {
  const chance = noise(7);
  return pngOf(width, height, (x, y) => {
    const hill = height * (0.86 + 0.03 * Math.sin(x / (width / 7)));
    return y < hill ? [0, 0, 0, 0] : [red + chance() / 40, green - (60 * (y - hill)) / height, blue + chance() / 40, 255];
  });
};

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

test('a zip opens as the same template, has the same bytes every time, and a changed one is refused', async () => {
  for (const kind of ['scene', 'custom']) {
    const before = readFolder(make(kind));
    const { id } = before.template;
    writeFileSync(join(before.folder, 'preview.png'), 'the sheet of the preview command');
    writeFileSync(join(before.folder, 'art', 'spare.webp'), readFileSync(join(before.folder, 'art', before.pictures[0].name)));
    const zip = Buffer.from(zipOf(readFolder(before.folder)));
    const file = join(room, `${id}.zip`);
    writeFileSync(file, zip);
    assert.deepEqual(Object.keys(await inZip(file)), ['template.json', ...(kind === 'custom' ? ['layout.html', 'layout.css'] : []), ...before.pictures.map(({ name }) => `art/${name}`)], 'only what the template uses');
    const again = await unpack(file, join(room, `${id}_again`));
    assert.deepEqual(again.template, before.template);
    assert.deepEqual(readFolder(again.folder).pictures, before.pictures);
    assert.equal(readFileSync(join(again.folder, 'template.json'), 'utf8'), readFileSync(join(before.folder, 'template.json'), 'utf8'));
    assert.ok(zip.equals(Buffer.from(zipOf(readFolder(again.folder)))), 'packed again, it is the same file');
    const torn = Buffer.from(zip);
    torn[torn.indexOf('"name"') + 12] ^= 1;
    writeFileSync(file, torn);
    await assert.rejects(() => unpack(file, join(room, 'never')), (error) => error.constructor.name === 'Trouble' && /template\.json" is damaged/.test(error.message));
    assert.ok(!existsSync(join(room, 'never')));
  }
});

test('the command line explains itself', () => {
  assert.match(run().text, /new <id>/);
  for (const [args, message] of [[['foo'], /There is no "foo"/], [['check', 'nowhere'], /no template\.json/], [['check', 'nowhere.zip'], /There is no file .*nowhere\.zip/], [['new', 'Bad Name'], /lowercase/], [['new', 'x', '--category', 'zzz'], /There is no category/],
    [['check'], /Which template/], [['check', '--wrong'], /--wrong/], [['unpack'], /Which zip/], [['check', TOOL], /template\.mjs: This is not a zip file/]]) {
    const { status, text } = run(...args);
    assert.equal(status, 1, args.join(' '));
    assert.match(text, message);
    assert.ok(!text.includes('    at '), 'no stack trace');
  }
  assert.equal(run('new', 'paper_kites', '--category', 'birthday', '--name', 'Paper Kites').status, 0);
  assert.equal(readFolder(join(room, 'paper_kites')).template.name, 'Paper Kites');
  assert.match(run('new', 'paper_kites').text, /already exists/);
  assert.equal(run('check', 'paper_kites', '--quick').status, 0);
  assert.equal(run('check', 'paper_kites/template.json', '--quick').status, 0);

  writeFileSync(join(room, 'paper_kites.zip'), zipOf(readFolder(join(room, 'paper_kites'))));
  assert.match(run('check', 'paper_kites.zip', '--quick').text, /paper_kites is fine/);
  assert.match(run('pack', 'paper_kites.zip').text, /is a zip already/);
  assert.match(run('unpack', 'paper_kites.zip', '--out', 'kites_again').text, /kites_again is ready/);
  assert.equal(run('check', 'kites_again', '--quick').status, 0);
  writeFileSync(join(room, 'kites_again', 'notes.txt'), 'x');
  assert.match(run('check', 'kites_again', '--quick').text, /Worth a look[\s\S]*Not part of the template: notes\.txt\.[\s\S]*paper_kites is fine/);
});

test('a category that is not built in comes from a file', () => {
  const category = {
    id: 'kitty_party', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'coffee', hosts: ['single'], order: 560,
    form: { required: ['name1', 'date', 'venueName'], optional: ['headline', 'welcome', 'time', 'venueQuery', 'dressCode', 'contactName', 'contactPhone', 'events', 'showRsvp'] },
    sections: ['intro', 'events', 'dress', 'rsvp', 'contact'],
    copy: {
      en: { headline: 'invites you to a kitty party', lead: 'The kitty party', until: 'Until the kitty', today: 'The kitty is today', invitation: 'Kitty party invitation' },
      hi: { headline: 'किटी पार्टी का निमंत्रण', lead: 'किटी पार्टी', until: 'किटी में बाकी', today: 'किटी आज है', invitation: 'किटी पार्टी का निमंत्रण' },
    },
  };
  writeFileSync(join(room, 'kitty.json'), JSON.stringify(category));
  assert.match(run('new', 'kitty_night', '--category', 'kitty_party').text, /There is no category "kitty_party"/);
  assert.equal(run('new', 'kitty_night', '--category', 'kitty_party', '--kind', 'custom', '--categories', 'kitty.json').status, 0);
  assert.deepEqual(readFolder(join(room, 'kitty_night')).template.occasions, ['kitty_party']);
  assert.match(run('check', 'kitty_night', '--quick').text, /Unknown category "kitty_party"/);
  assert.match(run('check', 'kitty_night', '--quick', '--categories', 'kitty.json').text, /kitty_night is fine/);
  writeFileSync(join(room, 'bad.json'), JSON.stringify([{ ...category, group: 'nowhere' }]));
  const bad = run('check', 'kitty_night', '--quick', '--categories', 'bad.json');
  assert.equal(bad.status, 1);
  assert.match(bad.text, /bad\.json has a problem:\n {2}kitty_party: Unknown group "nowhere"/);
  assert.match(run('check', 'kitty_night', '--quick', '--categories', 'none.json').text, /none\.json cannot be read as JSON/);
});

test('with a browser: lost details and unreadable text are found, a good template is packed', needsBrowser, async () => {
  const good = make('custom');
  const { id } = readFolder(good).template;
  const packedFile = run('pack', good);
  assert.equal(packedFile.status, 0, packedFile.text);
  assert.match(packedFile.text, new RegExp(`^${id}\\.zip, \\d+ KB\\nIn the admin panel: Templates, Import`));
  assert.deepEqual(Object.keys(await inZip(join(room, `${id}.zip`))), ['template.json', 'layout.html', 'layout.css', 'art/ball.webp']);
  assert.ok(Buffer.from(zipOf(readFolder(good))).equals(readFileSync(join(room, `${id}.zip`))), 'pictures that fit are packed as they are');

  const bad = make('custom');
  writeFileSync(join(bad, 'layout.css'), `${readFileSync(join(bad, 'layout.css'), 'utf8')}\n.hashtag, .welcome { display: none; }\n.venue { color: #F3E3CC; }\n.address { font-size: 9px; }\n.names { top: 0; }\n`);
  const { status, text } = run('check', bad);
  assert.equal(status, 1);
  for (const message of [/does not show: .*\(welcome\)/, /hard to read: .*\.venue/, /smaller than 12 px: .*\.address/, /another place than nameBox/]) assert.match(text, message);
  assert.match(run('pack', bad).text, /was not packed/);
  assert.ok(!existsSync(join(room, `${readFolder(bad).template.id}.zip`)));
});

test('with a browser: PNG and JPEG become WebP, and pictures that are too large become smaller', needsBrowser, async () => {
  const folder = make('scene');
  const { id } = readFolder(folder).template;
  const jpeg = await withPage({ width: 100, height: 100 }, async (page) => Buffer.from(await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(780, 1120);
    const pen = canvas.getContext('2d');
    const sky = pen.createLinearGradient(0, 0, 0, 1120);
    sky.addColorStop(0, '#FFF6EC');
    sky.addColorStop(1, '#F3E4D3');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 780, 1120);
    return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer())];
  })));
  assert.equal(pictureInfo(jpeg).mime, 'image/jpeg');
  rmSync(join(folder, 'art', 'back.webp'));
  rmSync(join(folder, 'art', 'front.webp'));
  writeFileSync(join(folder, 'art', 'back.jpg'), jpeg);
  writeFileSync(join(folder, 'art', 'front.png'), painted(1560, 2240));
  change(folder, 'template.json', `${id}/back.webp`, `${id}/back.jpg`);
  change(folder, 'template.json', `${id}/front.webp`, `${id}/front.png`);
  assert.equal(run('check', folder, '--quick').status, 0);

  const first = run('pack', folder);
  assert.equal(first.status, 0, first.text);
  assert.match(first.text, /art\/back\.jpg was made WebP: \d+ KB became \d+ KB\./);
  assert.match(first.text, /art\/front\.png was made WebP: \d+ KB became \d+ KB, and 1560 x 2240 became 780 x 1120\./);
  const files = await inZip(join(room, `${id}.zip`));
  assert.deepEqual(Object.keys(files), ['template.json', 'art/back.webp', 'art/front.webp', 'art/lanterns.webp']);
  for (const name of ['art/back.webp', 'art/front.webp']) assert.deepEqual(pictureInfo(files[name]), { mime: 'image/webp', width: 780, height: 1120 });
  assert.deepEqual(JSON.parse(files['template.json']).art.layers.map(({ src }) => src), [`${id}/back.webp`, `${id}/lanterns.webp`, `${id}/front.webp`]);
  assert.ok(files['template.json'].toString().includes('"$schema"'), 'the file stays as it was typed');
  const total = Object.entries(files).filter(([name]) => name.startsWith('art/')).reduce((sum, [, bytes]) => sum + bytes.length, 0);
  assert.ok(total <= PACKAGE_LIMITS.usedBytes.scene, `${total} bytes`);
  assert.ok(existsSync(join(folder, 'art', 'front.png')), 'the folder itself is not changed');
  const bytes = readFileSync(join(room, `${id}.zip`));
  assert.equal(run('pack', folder).status, 0);
  assert.ok(bytes.equals(readFileSync(join(room, `${id}.zip`))), 'the same folder gives the same zip');
  // What was packed is fine as it is: nothing is changed a second time.
  const again = run('check', `${id}.zip`);
  assert.equal(again.status, 0, again.text);
  assert.doesNotMatch(again.text, /was made/);

  // A picture that stays large at the best quality: then all of them are made smaller together, also those that were fine.
  const chance = noise(3);
  writeFileSync(join(folder, 'art', 'front.png'), pngOf(780, 1120, (x, y) => (y < 820 ? [0, 0, 0, 0] : [120 + chance() / 2, 150 + chance() / 2, 110, 255])));
  const tight = run('pack', folder, '--out', 'tight.zip');
  assert.equal(tight.status, 0, tight.text);
  assert.match(tight.text, /art\/front\.png was made WebP: \d+ KB became \d+ KB\.[\s\S]*art\/lanterns\.webp was made smaller: \d+ KB became \d+ KB\./);
  const packed = await inZip(join(room, 'tight.zip'));
  assert.ok(Object.entries(packed).filter(([name]) => name.startsWith('art/')).reduce((sum, [, one]) => sum + one.length, 0) <= PACKAGE_LIMITS.usedBytes.scene);

  // Grain in every point cannot be made small: the tool names the picture instead of ruining it.
  writeFileSync(join(folder, 'art', 'front.png'), pngOf(780, 1120, () => [chance(), chance(), chance(), 255]));
  const heavy = run('pack', folder, '--out', 'heavy.zip');
  assert.equal(heavy.status, 1);
  assert.match(heavy.text, /The pictures together have \d+ KB, also at the lowest quality\. A scene can have 176 KB\.\n\s+What to do: art\/front\.png is the largest with \d+ KB/);
  assert.ok(!existsSync(join(room, 'heavy.zip')));
});

test('with a browser: a zip made by hand is checked and shown like a folder', needsBrowser, async () => {
  const folder = make('custom', 'wedding');
  const { id } = readFolder(folder).template;
  rmSync(join(folder, 'art', 'ball.webp'));
  writeFileSync(join(folder, 'art', 'ball.png'), painted(460, 660, [70, 24, 74]));
  change(folder, 'template.json', 'ball.webp', 'ball.png');
  const entries = ['template.json', 'layout.html', 'layout.css', 'art/ball.png'].map((name) => ({ name: `My Template/${name}`, data: readFileSync(join(folder, name)), descriptor: true }));
  writeFileSync(join(room, 'by-hand.zip'), zipByHand([{ name: 'My Template/', data: '', method: 0 }, ...entries, { name: '__MACOSX/My Template/._template.json', data: 'x' }, { name: 'My Template/.DS_Store', data: 'x' }]));
  const checked = run('check', 'by-hand.zip');
  assert.equal(checked.status, 0, checked.text);
  assert.match(checked.text, new RegExp(`art/ball\\.png was made WebP[\\s\\S]*${id} is fine\\.`));
  const shown = run('preview', 'by-hand.zip');
  assert.equal(shown.status, 0, shown.text);
  assert.match(shown.text, /by-hand\.preview\.png/);
  assert.equal(pictureInfo(readFileSync(join(room, 'by-hand.preview.png'))).mime, 'image/png');

  writeFileSync(join(room, 'with-script.zip'), zipByHand([...entries, { name: 'My Template/confetti.js', data: 'alert(1)' }, { name: 'My Template/fonts/Own.woff2', data: 'x' }]));
  const refused = run('check', 'with-script.zip');
  assert.equal(refused.status, 1);
  assert.match(refused.text, /confetti\.js does not belong to a template\.\n\s+What to do: A template has no script/);
  assert.match(refused.text, /fonts\/Own\.woff2 does not belong to a template\.\n\s+What to do: A template brings no font/);
});

test('with a browser: the admin panel can open, fit and check a zip with the same files, in the browser alone', needsBrowser, async () => {
  const folder = make('scene');
  const { id } = readFolder(folder).template;
  change(folder, 'template.json', `${id}/front.webp`, `${id}/front.png`);
  const files = [['template.json', readFileSync(join(folder, 'template.json'))], ['art/back.webp', readFileSync(join(folder, 'art', 'back.webp'))], ['art/lanterns.webp', readFileSync(join(folder, 'art', 'lanterns.webp'))], ['art/front.png', painted(780, 1120)]];
  const zip = zipByHand(files.map(([name, data]) => ({ name, data }))).toString('base64');
  const result = await withPage({ width: 400, height: 300 }, async (page) => {
    await serveModules(page);
    return page.evaluate(async (base64) => {
      const [{ readZip, writeZip }, { readPackage, packageFiles }, { fitPictures }, { checkFiles }] = await Promise.all(
        ['template-zip', 'template-package', 'template-pictures', 'template-rules'].map((name) => import(`/tools/lib/${name}.mjs`)));
      const opened = readPackage(await readZip(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
      const { pack, found } = await fitPictures(opened);
      const again = await readZip(writeZip(packageFiles(pack)));
      return { before: checkFiles(opened), found, after: checkFiles(pack), layers: pack.template.art.layers.map((layer) => layer.src), names: again.map((file) => file.name), sizes: pack.pictures.map(({ mime, bytes }) => [mime, bytes.length]) };
    }, zip);
  });
  assert.deepEqual(result.before, []);
  assert.deepEqual(result.after, []);
  assert.match(result.found.map(({ level, message }) => `${level}: ${message}`).join('\n'), /^advice: art\/front\.png was made WebP: \d+ KB became \d+ KB\.$/);
  assert.deepEqual(result.layers, [`${id}/back.webp`, `${id}/lanterns.webp`, `${id}/front.webp`]);
  assert.deepEqual(result.names, ['template.json', 'art/back.webp', 'art/front.webp', 'art/lanterns.webp']);
  assert.ok(result.sizes.every(([mime]) => mime === 'image/webp') && result.sizes.reduce((sum, [, size]) => sum + size, 0) <= PACKAGE_LIMITS.usedBytes.scene);
});
