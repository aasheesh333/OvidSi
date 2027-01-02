// A template on disk: a folder with template.json, art/ and, for a custom one, layout.html and layout.css. Or the zip of
// such a folder. Both are read into the same thing, which the rest of the tool calls a pack.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { packageFiles, readPackage } from './template-package.mjs';
import { readZip, writeZip, ZIP_LIMITS, ZipTrouble } from './template-zip.mjs';

export const ZIP_ENDING = '.zip';
const PARTS = ['template.json', 'layout.html', 'layout.css'];
/** What a computer or this tool leaves in a folder, and what is hidden there. It is passed over without a word. */
const PASSED_OVER = /^(?:\..*|preview\.png|Thumbs\.db|desktop\.ini|__MACOSX)$/i;
const LITTER = /^(?:\.DS_Store|\._.*|Thumbs\.db|desktop\.ini)$/i;
/** Ids become names of folders and files, so nothing but words joined by _ gets through. */
export const isTemplateId = (id) => typeof id === 'string' && id.length <= 64 && /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id);

/** Something the person at the keyboard can put right. The command line prints only its message. */
export class Trouble extends Error {}

const problem = (message, fix = '') => ({ level: 'error', message, fix });
const advice = (message, fix = '') => ({ level: 'advice', message, fix });
const kindOf = (path) => lstatSync(path, { throwIfNoEntry: false });

/** Where a template may be written: a folder that is not there yet, or an empty one. */
export function emptyFolder(path, hint) {
  const folder = resolve(path);
  const there = statSync(folder, { throwIfNoEntry: false });
  if (there && !there.isDirectory()) throw new Trouble(`${folder} is a file. ${hint}`);
  if (there && readdirSync(folder).length) throw new Trouble(`${folder} already exists and is not empty. ${hint}`);
  return folder;
}

/** A pack, or the first thing that is wrong with its template.json. */
function usable(pack, where) {
  if (pack.template) return pack;
  const { message, fix } = pack.problems[0];
  throw new Trouble(`${where}: ${message}${fix ? ` ${fix}` : ''}`);
}

/**
 * readFolder(path) -> pack: { folder, template, text, pictures: [{ name, src, mime, bytes, width, height }], problems }
 * As readPackage() of template-package.mjs, for a folder. Links and folders inside art/ are named and not followed.
 */
export function readFolder(path) {
  const folder = resolve(path);
  const spec = join(folder, 'template.json');
  if (!existsSync(spec)) throw new Trouble(`There is no template.json in ${folder}. Make a new template with: node web/tools/template.mjs new my_template`);
  if (!statSync(spec).isFile()) throw new Trouble(`There is no file ${spec}.`);
  const found = [];
  const files = PARTS.filter((name) => kindOf(join(folder, name))?.isFile()).map((name) => ({ name, bytes: readFileSync(join(folder, name)) }));
  const art = join(folder, 'art');
  for (const name of statSync(art, { throwIfNoEntry: false })?.isDirectory() ? readdirSync(art).sort() : []) {
    const kind = kindOf(join(art, name));
    if (LITTER.test(name)) continue;
    if (kind.isSymbolicLink()) found.push(problem(`art/${name} is a link to another file.`, 'Put the file itself into art/.'));
    else if (!kind.isFile()) found.push(problem(`art/${name} is a folder.`, 'Pictures lie straight in art/.'));
    else if (kind.size > ZIP_LIMITS.zipBytes) found.push(problem(`art/${name} has ${Math.round(kind.size / 1024 / 1024)} MB.`, 'That is more than a whole template can have. Save the picture smaller.'));
    else files.push({ name: `art/${name}`, bytes: readFileSync(join(art, name)) });
  }
  const others = readdirSync(folder).filter((name) => ![...PARTS, 'art'].includes(name) && !PASSED_OVER.test(name)).sort();
  if (others.length) found.push(advice(`Not part of the template: ${others.join(', ')}.`, 'Such files stay out of the zip that pack writes. A zip made by hand with them inside is refused.'));
  const pack = usable(readPackage(files), folder);
  return { folder, ...pack, problems: [...pack.problems, ...found] };
}

/** readZipFile(path) -> Promise<pack>, with `file` in the place of `folder`. Nothing is written to disk. */
export async function readZipFile(path) {
  const file = resolve(path);
  const there = statSync(file, { throwIfNoEntry: false });
  if (!there?.isFile()) throw new Trouble(`There is no file ${file}.`);
  const name = basename(file);
  if (there.size > ZIP_LIMITS.zipBytes) throw new Trouble(`${name} has ${Math.round(there.size / 1024 / 1024)} MB. A template's zip can have at most ${ZIP_LIMITS.zipBytes / 1024 / 1024} MB.`);
  const files = await readZip(readFileSync(file)).catch((error) => { throw error instanceof ZipTrouble ? new Trouble(`${name}: ${error.message}`) : error; });
  return { file, ...usable(readPackage(files), name) };
}

/** openTemplate(path) -> Promise<pack>, from a folder, from the template.json inside one, or from a zip. */
export async function openTemplate(path) {
  const given = resolve(path);
  const there = statSync(given, { throwIfNoEntry: false });
  if (there?.isFile()) return basename(given) === 'template.json' ? readFolder(dirname(given)) : readZipFile(given);
  if (!there && given.toLowerCase().endsWith(ZIP_ENDING)) throw new Trouble(`There is no file ${given}.`);
  return readFolder(given);
}

/** The zip of a pack, as bytes: always the same for the same files. */
export const zipOf = (pack) => writeZip(packageFiles(pack));

/** Writes a zip as a folder again and returns the pack that now lies there. Only files with the names of a template are written. */
export async function unpack(file, target) {
  const pack = await readZipFile(file);
  if (!isTemplateId(pack.template.id)) throw new Trouble(`${basename(file)}: the template inside has no usable id. An id is lowercase words joined by _, such as: paper_kites.`);
  const folder = emptyFolder(target ?? pack.template.id, 'Give another place with --out.');
  mkdirSync(join(folder, 'art'), { recursive: true });
  writeFileSync(join(folder, 'template.json'), pack.text);
  if (pack.template.layout) for (const part of ['html', 'css']) writeFileSync(join(folder, `layout.${part}`), pack.template.layout[part]);
  // A file with the name of a picture that is none stays where it is.
  for (const { name, mime, bytes } of pack.pictures) if (mime) writeFileSync(join(folder, 'art', name), bytes);
  return { ...pack, folder };
}
