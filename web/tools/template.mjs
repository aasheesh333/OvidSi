#!/usr/bin/env node
// Makes, checks, shows and packs templates (contract section 11.4). The complete guide is docs/TEMPLATES.md.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { PACK_ENDING, packed, readFolder, Trouble, unpack } from './lib/template-folder.mjs';
import { newTemplate } from './lib/template-new.mjs';
import { checkFiles } from './lib/template-rules.mjs';

const HELP = `Make a template for OvidSi.

  node web/tools/template.mjs new <id> --category party --kind scene|custom
        A folder that already works. Also: --name "Paper Kites"  --style floral  --out folder
  node web/tools/template.mjs check <folder>
        Tries every rule and says what to do about each problem. --quick reads the files only and needs no browser.
  node web/tools/template.mjs preview <folder>
        One picture of every state, preview.png in the folder. --out file.png puts it elsewhere.
  node web/tools/template.mjs pack <folder>
        Checks it and writes one file, <id>${PACK_ENDING}, for the admin panel. --out folder puts it elsewhere.
  node web/tools/template.mjs unpack <file>
        Turns a packed file into a folder again. --out folder

Read docs/TEMPLATES.md first.`;

const here = (path) => relative(process.cwd(), path) || '.';
const say = (text = '') => console.log(text);

function needFolder(path) {
  if (!path) throw new Trouble('Which folder? For example: node web/tools/template.mjs check paper_kites');
  return readFolder(path);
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

async function findProblems(folder, quick) {
  const fromFiles = checkFiles(folder);
  // The engine still shows a page with small faults, but not one without its pictures or names.
  const broken = fromFiles.some(({ level }) => level === 'error');
  if (quick || broken) return { found: fromFiles, looked: false };
  const { checkLook } = await import('./lib/template-look.mjs');
  return { found: [...fromFiles, ...await withBrowser(() => checkLook(folder))], looked: true };
}

function report(found) {
  const errors = found.filter(({ level }) => level === 'error');
  const advice = found.filter(({ level }) => level !== 'error');
  const print = (items, title) => {
    if (!items.length) return;
    say(`\n${title}`);
    items.forEach(({ message, fix }, i) => { say(`\n${String(i + 1).padStart(3)}. ${message}`); if (fix) say(`     What to do: ${fix}`); });
  };
  print(errors, errors.length === 1 ? 'One problem:' : `${errors.length} problems:`);
  print(advice, 'Worth a look, but it may stay as it is:');
  return errors.length;
}

async function check(path, { quick }) {
  const folder = needFolder(path);
  const { found, looked } = await findProblems(folder, quick);
  const errors = report(found);
  if (errors) {
    say(`\n${folder.template.id} is not ready.${looked || quick ? '' : ' The page itself is looked at once these are solved.'}`);
    process.exitCode = 1;
  } else say(`${found.length ? '\n' : ''}${folder.template.id} is fine.${quick ? ' Only the files were read. Run check without --quick before you pack it.' : ''}`);
}

async function preview(path, { out }) {
  const folder = needFolder(path);
  const { makeSheet } = await import('./lib/template-sheet.mjs');
  const file = resolve(out ?? join(folder.folder, 'preview.png'));
  await withBrowser(() => makeSheet(folder, file));
  say(`${here(file)}\nLook at it closely: the names, the small text, the page in Hindi, and the almost empty one.`);
}

async function pack(path, { out }) {
  const folder = needFolder(path);
  const { found } = await findProblems(folder, false);
  if (report(found)) throw new Trouble(`\n${folder.template.id} was not packed. Solve the problems first.`);
  const { makePoster } = await import('./lib/template-sheet.mjs');
  const content = packed(folder, await withBrowser(() => makePoster(folder)));
  const target = resolve(out ?? '.');
  const file = existsSync(target) && statSync(target).isDirectory() ? join(target, `${folder.template.id}${PACK_ENDING}`) : target;
  writeFileSync(file, `${JSON.stringify(content)}\n`);
  say(`${here(file)}, ${Math.round(readFileSync(file).length / 1024)} KB\nImport it in the admin panel under Templates, look at it there, and make it live.`);
}

function create(id, { category, kind, name, style, out }) {
  const folder = here(newTemplate({ id, category, kind, name, style, into: out }));
  say(`${folder} is ready.\n\n  1. Change template.json${kind === 'custom' ? ', layout.html and layout.css' : ' and the pictures in art/'}.`);
  say(`  2. node web/tools/template.mjs preview ${folder}\n  3. node web/tools/template.mjs check ${folder}\n  4. node web/tools/template.mjs pack ${folder}`);
}

const COMMANDS = {
  new: create, check, preview, pack,
  unpack: (file, { out }) => { if (!file) throw new Trouble('Which file?'); say(`${here(unpack(file, out))} is ready.`); },
};

try {
  const { values, positionals: [command, target, ...more] } = parseArgs({
    allowPositionals: true,
    options: {
      category: { type: 'string' }, kind: { type: 'string' }, name: { type: 'string' }, style: { type: 'string' }, out: { type: 'string' },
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
