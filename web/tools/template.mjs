#!/usr/bin/env node
// Makes, checks, shows and packs templates (contract section 11.4). The complete guide is docs/TEMPLATES.md.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createRegistry, validateCategory } from '../engine/index.js';
import { list } from '../engine/schema/shape.js';
import { openTemplate, Trouble, unpack, ZIP_ENDING, zipOf } from './lib/template-folder.mjs';
import { newTemplate } from './lib/template-new.mjs';
import { checkFiles } from './lib/template-rules.mjs';

const HELP = `Make a template for OvidSi. The guide is docs/TEMPLATES.md: read it first.

  node web/tools/template.mjs new <id> --category party --kind scene|custom
        A folder that already works. Also: --name "Paper Kites"  --style floral  --out folder
  node web/tools/template.mjs check <folder or zip>
        Tries every rule and says what to do about each problem. --quick reads the files only and needs no browser.
  node web/tools/template.mjs preview <folder or zip>
        One picture of every state: preview.png in the folder, or next to the zip. --out file.png puts it elsewhere.
  node web/tools/template.mjs pack <folder>
        Checks it and writes one file, <id>${ZIP_ENDING}, for the admin panel. --out folder puts it elsewhere.
  node web/tools/template.mjs unpack <zip>
        Turns a zip into a folder again. --out folder

  PNG and JPEG pictures are made WebP, and pictures that are too large are made smaller, by check, preview and pack.
  For a category that is not built in, add to any command: --categories file.json`;

/** A path as short as it can be said from where the person stands. */
const here = (path) => { const near = relative(process.cwd(), path) || '.'; return near.startsWith('..') ? path : near; };
const say = (text = '') => console.log(text);
const isError = ({ level }) => level === 'error';

/** The categories of a file, for a template made before its category is built in: { registry, categories } or {}. */
function worldOf(file) {
  if (!file) return {};
  let given;
  try { given = JSON.parse(readFileSync(resolve(file), 'utf8')); } catch (error) { throw new Trouble(`${file} cannot be read as JSON: ${error.message}`); }
  const categories = Array.isArray(given) ? given : [given];
  const wrong = categories.flatMap((category) => validateCategory(category).map((message) => `  ${category?.id ?? 'A category'}: ${message}`));
  if (wrong.length) throw new Trouble(`${file} has ${wrong.length === 1 ? 'a problem' : 'problems'}:\n${wrong.join('\n')}`);
  return { categories, registry: createRegistry(categories) };
}

async function needTemplate(path) {
  if (!path) throw new Trouble('Which template? Give its folder or its zip, for example: node web/tools/template.mjs check paper_kites');
  return openTemplate(path);
}

/** Runs the browser part, and says what to install when there is no browser. */
async function withBrowser(work) {
  try {
    return await work();
  } catch (error) {
    if (!/Cannot find module|Executable doesn't exist|browserType\.launch/.test(error.message)) throw error;
    throw new Trouble('This step needs a browser. Install it with: npm install --no-save playwright && npx playwright install chromium. To read the files only, use: check --quick');
  }
}

/** { found, looked, pack }: what is wrong or worth a look, whether the page itself was opened, and the template as it would be packed. */
async function examine(pack, quick, world) {
  const fromFiles = checkFiles(pack, world);
  // The engine still shows a page with small faults, but not one without its pictures or names.
  if (quick || fromFiles.some(isError)) return { found: fromFiles, looked: false, pack };
  const { checkLook } = await import('./lib/template-look.mjs');
  const seen = await withBrowser(() => checkLook(pack, world));
  return { found: [...fromFiles, ...seen.found], looked: true, pack: seen.pack };
}

function report(found) {
  const errors = found.filter(isError);
  const print = (items, title) => {
    if (!items.length) return;
    say(`\n${title}`);
    items.forEach(({ message, fix }, i) => { say(`\n${String(i + 1).padStart(3)}. ${message}`); if (fix) say(`     What to do: ${fix}`); });
  };
  print(errors, errors.length === 1 ? 'One problem:' : `${errors.length} problems:`);
  print(found.filter((one) => !isError(one)), 'Worth a look, but it may stay as it is:');
  return errors.length;
}

async function check(path, { quick, categories }) {
  const pack = await needTemplate(path);
  const { found, looked } = await examine(pack, quick, worldOf(categories));
  const { id } = pack.template;
  if (report(found)) {
    say(`\n${id} is not ready.${looked || quick ? '' : ' The page itself is looked at once these are solved.'}`);
    process.exitCode = 1;
  } else say(`${found.length ? '\n' : ''}${id} is fine.${quick ? ' Only the files were read. Run check without --quick before you pack it.' : ''}`);
}

async function preview(path, { out, categories }) {
  const pack = await needTemplate(path);
  const { makeSheet } = await import('./lib/template-sheet.mjs');
  const file = resolve(out ?? (pack.folder ? join(pack.folder, 'preview.png') : pack.file.replace(/(\.zip)?$/i, '.preview.png')));
  report(await withBrowser(() => makeSheet(pack, file, worldOf(categories))));
  say(`${here(file)}\nLook at it closely: the names, the small text, the page in Hindi, and the almost empty one.`);
}

async function pack(path, { out, categories }) {
  const given = await needTemplate(path);
  if (!given.folder) throw new Trouble(`${basename(given.file)} is a zip already. To pack it anew: unpack it, then pack the folder.`);
  const { found, pack: ready } = await examine(given, false, worldOf(categories));
  const { id } = ready.template;
  if (report(found)) throw new Trouble(`\n${id} was not packed. Solve the problems first.`);
  const target = resolve(out ?? '.');
  const file = existsSync(target) && statSync(target).isDirectory() ? join(target, `${id}${ZIP_ENDING}`) : target;
  writeFileSync(file, zipOf(ready));
  say(`${found.length ? '\n' : ''}${here(file)}, ${Math.ceil(statSync(file).size / 1024)} KB\nIn the admin panel: Templates, Import, drop this file. Look at the preview there, then save it as a draft or make it live.`);
}

function create(id, { category, kind, name, style, out, categories }) {
  const folder = here(newTemplate({ id, category, kind, name, style, into: out, ...worldOf(categories) }));
  say(`${folder} is ready.\n\n  1. Change template.json${kind === 'custom' ? ', layout.html and layout.css' : ' and the pictures in art/'}.`);
  say(`  2. node web/tools/template.mjs preview ${folder}\n  3. node web/tools/template.mjs check ${folder}\n  4. node web/tools/template.mjs pack ${folder}`);
}

async function open(file, { out }) {
  if (!file) throw new Trouble('Which zip? For example: node web/tools/template.mjs unpack paper_kites.zip');
  const { folder, problems } = await unpack(file, out);
  report(list(problems));
  say(`${problems.length ? '\n' : ''}${here(folder)} is ready.`);
}

const COMMANDS = { new: create, check, preview, pack, unpack: open };

try {
  const { values, positionals: [command, target, ...more] } = parseArgs({
    allowPositionals: true,
    options: {
      category: { type: 'string' }, kind: { type: 'string' }, name: { type: 'string' }, style: { type: 'string' }, out: { type: 'string' }, categories: { type: 'string' },
      quick: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (!command || values.help) say(HELP);
  else if (!Object.hasOwn(COMMANDS, command)) throw new Trouble(`There is no "${command}". Use new, check, preview, pack or unpack.`);
  else if (more.length) throw new Trouble(`Too many words: ${more.join(' ')}. Put a name with spaces in quotes.`);
  else await COMMANDS[command](target, values);
} catch (error) {
  // A folder that cannot be read or written is nothing the tool can solve, and its message already names the file.
  const fromDisk = /^E[A-Z]+$/.test(error.code) && Boolean(error.syscall);
  if (!(error instanceof Trouble) && !fromDisk && !String(error.code).startsWith('ERR_PARSE_ARGS')) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
