// A template as a folder: template.json, art/, and for a custom one layout.html and layout.css. And as one packed file.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { isObject, list } from '../../engine/schema/shape.js';
import { textOf } from '../../engine/text.js';

export const SPEC_VERSION = 1;
export const PACK_ENDING = '.ovidsi.json';
const FORMAT = 'ovidsi-template';
const PICTURE = /^[A-Za-z0-9_-]+\.webp$/;
/** Ids become names of folders and files, so nothing but words joined by _ gets through. */
export const isTemplateId = (id) => typeof id === 'string' && id.length <= 64 && /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id);

/** Something the person at the keyboard can put right. The command line prints only its message. */
export class Trouble extends Error {}

/** { width, height } of a WebP file, or null when it is none. */
export function webpSize(bytes) {
  if (bytes.length < 30 || bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP') return null;
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') { const bits = bytes.readUInt32LE(21); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
  return null;
}

const isFile = (file) => Boolean(statSync(file, { throwIfNoEntry: false })?.isFile());
const readText = (file) => readFileSync(file, 'utf8').replace(/^\uFEFF/, '');

function readJson(file) {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Trouble(`There is no file ${file}.`);
  let value;
  try {
    value = JSON.parse(readText(file));
    // Fails when lists are nested without end, which nothing after this could handle either.
    JSON.stringify(value);
  } catch (error) {
    throw new Trouble(`${file} is not valid JSON: ${error.message}`);
  }
  if (!isObject(value)) throw new Trouble(`${file} must hold one object: { ... }.`);
  return value;
}

/** Where a template may be written: a folder that is not there yet, or an empty one. */
export function emptyFolder(path, advice) {
  const folder = resolve(path);
  const there = statSync(folder, { throwIfNoEntry: false });
  if (there && !there.isDirectory()) throw new Trouble(`${folder} is a file. ${advice}`);
  if (there && readdirSync(folder).length) throw new Trouble(`${folder} already exists and is not empty. ${advice}`);
  return folder;
}

/** readFolder(path) -> { folder, template, pictures: [{ name, src, bytes, width, height }], extraFiles }. Parts of template that must be lists may be anything. */
export function readFolder(path) {
  const folder = resolve(path);
  const file = join(folder, 'template.json');
  if (!existsSync(file)) throw new Trouble(`There is no template.json in ${folder}. Make a new template with: node web/tools/template.mjs new my_template`);
  const spec = readJson(file);
  const template = { ...spec };
  delete template.$schema;
  if (template.kind === 'custom') {
    const text = (name) => (isFile(join(folder, name)) ? readText(join(folder, name)) : '');
    template.layout = { html: text('layout.html'), css: text('layout.css') };
  }
  const art = join(folder, 'art');
  const names = statSync(art, { throwIfNoEntry: false })?.isDirectory() ? readdirSync(art).sort() : [];
  const isPicture = (name) => PICTURE.test(name) && isFile(join(art, name));
  const pictures = names.filter(isPicture).map((name) => {
    const bytes = readFileSync(join(art, name));
    return { name, src: `${textOf(template.id)}/${name}`, bytes, ...webpSize(bytes) };
  });
  return { folder, template, pictures, extraFiles: names.filter((name) => !isPicture(name)) };
}

const checksum = (content) => createHash('sha256').update(JSON.stringify(content)).digest('hex');

/** One file with everything: the template, and its pictures in base64 under the name that art.layers uses. */
export function packed({ template, pictures }, poster) {
  const used = new Set(list(template.art?.layers).map((layer) => layer?.src));
  const content = {
    format: FORMAT, specVersion: SPEC_VERSION, template: { ...template, specVersion: SPEC_VERSION },
    pictures: Object.fromEntries(pictures.filter(({ src }) => used.has(src)).map(({ src, bytes, width, height }) => [src, { mime: 'image/webp', width, height, base64: bytes.toString('base64') }])),
    ...(poster && { poster: { mime: 'image/webp', width: 780, height: 1120, base64: poster.toString('base64') } }),
  };
  return { ...content, checksum: checksum(content) };
}

/** The pictures of a packed file as [[name, bytes]]. Its names come from someone else, so they are never used as a path. */
function picturesOf({ pictures = {} }, id) {
  if (!isObject(pictures)) throw new Trouble('The pictures inside cannot be read.');
  const taken = new Set();
  return Object.entries(pictures).map(([src, picture]) => {
    const name = src.startsWith(`${id}/`) ? src.slice(id.length + 1) : '';
    // On Windows and macOS A.webp and a.webp are the same file.
    if (!PICTURE.test(name) || taken.has(name.toLowerCase())) throw new Trouble(`The picture ${JSON.stringify(src)} has no usable name.`);
    taken.add(name.toLowerCase());
    const bytes = Buffer.from(typeof picture?.base64 === 'string' ? picture.base64 : '', 'base64');
    if (!webpSize(bytes)) throw new Trouble(`The picture ${JSON.stringify(src)} is not a WebP picture.`);
    return [name, bytes];
  });
}

/** Writes a packed file as a folder again. Returns the folder. */
export function unpack(file, target) {
  const name = basename(file);
  const { checksum: given, ...content } = readJson(resolve(file));
  if (content.format !== FORMAT) throw new Trouble(`${name} is not a packed template.`);
  if (!Number.isInteger(content.specVersion) || content.specVersion < 1) throw new Trouble(`${name} does not say for which version it was made.`);
  if (content.specVersion > SPEC_VERSION) throw new Trouble(`${name} was made for a newer version (${content.specVersion}). Update this tool first.`);
  if (checksum(content) !== given) throw new Trouble(`${name} is damaged or was changed by hand: the checksum does not match. Ask for the file again, or change the folder and pack it again.`);
  const { layout, ...spec } = Object(content.template);
  if (!isTemplateId(spec.id)) throw new Trouble('The template inside has no usable id.');
  if (layout !== undefined && (typeof layout?.html !== 'string' || typeof layout.css !== 'string')) throw new Trouble('The layout inside cannot be read.');
  const pictures = picturesOf(content, spec.id);
  const folder = emptyFolder(target ?? spec.id, 'Give another place with --out.');
  mkdirSync(join(folder, 'art'), { recursive: true });
  writeFileSync(join(folder, 'template.json'), `${JSON.stringify(spec, null, 2)}\n`);
  if (layout) {
    writeFileSync(join(folder, 'layout.html'), layout.html);
    writeFileSync(join(folder, 'layout.css'), layout.css);
  }
  for (const [picture, bytes] of pictures) writeFileSync(join(folder, 'art', picture), bytes);
  return folder;
}
