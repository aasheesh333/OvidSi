// The rules for a template that can be checked by reading its files. Every problem says what is wrong and what to do.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileLayout, normalizeExtraFields, templateProblems } from '../../engine/index.js';
import { isObject, list } from '../../engine/schema/shape.js';
import { isLayerSrc } from '../../engine/template.js';
import { textOf } from '../../engine/text.js';
import { ASSETS } from './bake.mjs';

const KB = 1024;
const SIZES = { layer: 300, scene: 176, custom: 400, layout: 40 };
const HERO = { width: 780, height: 1120 };
const schema = JSON.parse(readFileSync(new URL('../../engine/schema/template.schema.json', import.meta.url), 'utf8'));

/** problem(what, fix) is an error; advice has level 'advice' and does not stop anything. */
const problem = (message, fix = '') => ({ level: 'error', message, fix });
const advice = (message, fix = '') => ({ level: 'advice', message, fix });

/** Keys that the format does not have, mostly typing mistakes. */
function unknownKeys(value, shape, path = '') {
  if (Array.isArray(value)) return value.flatMap((entry, i) => unknownKeys(entry, shape?.items, `${path}[${i + 1}]`));
  if (!value || typeof value !== 'object' || !shape?.properties) return [];
  return Object.entries(value).flatMap(([key, inner]) => {
    const name = path ? `${path}.${key}` : key;
    if (!Object.hasOwn(shape.properties, key)) return [problem(`template.json has "${name}", which means nothing.`, `Known here: ${Object.keys(shape.properties).filter((known) => known !== '$schema').join(', ')}.`)];
    return unknownKeys(inner, shape.properties[key], name);
  });
}

/** The parts of template.json that other rules go through. One of the wrong kind is reported and left out of them. */
const PARTS = { occasions: Array.isArray, needs: Array.isArray, hides: Array.isArray, extraFields: Array.isArray, palette: isObject, fonts: isObject, art: isObject, nameBox: isObject, defaults: isObject };
function sortOut(given) {
  const found = [];
  const template = { ...given };
  const mustBe = (name, fits) => found.push(problem(`"${name}" must be ${fits === isObject ? 'a set of names and values' : 'a list'}.`, `Write "${name.split('.').pop()}": ${fits === isObject ? '{ ... }' : '[ ... ]'}.`));
  for (const [name, fits] of Object.entries(PARTS)) {
    if (template[name] === undefined || fits(template[name])) continue;
    mustBe(name, fits);
    delete template[name];
  }
  if (template.art?.layers !== undefined && !Array.isArray(template.art.layers)) {
    mustBe('art.layers', Array.isArray);
    template.art = { ...template.art, layers: [] };
  }
  return { found, template };
}

function aboutPictures({ template, pictures, extraFiles }) {
  const out = [];
  const id = textOf(template.id);
  const custom = template.kind === 'custom';
  const used = [...new Set(list(template.art?.layers).map((layer) => layer?.src).filter((src) => typeof src === 'string'))];
  const bySrc = new Map(pictures.map((picture) => [picture.src, picture]));
  for (const src of used) {
    if (bySrc.has(src) || !isLayerSrc(src)) continue;
    if (src.startsWith('db:')) out.push(advice(`${src} is a picture of the admin panel.`, 'It is not in the packed file, and the preview cannot show it.'));
    else if (src.startsWith(`${id}/`) && src.split('/').length > 2) out.push(problem(`The picture ${src} stands in a folder of its own.`, `Put it straight into art/ and write "${id}/${src.split('/').pop()}".`));
    else if (src.startsWith(`${id}/`)) out.push(problem(`The picture ${src} is missing.`, `Put it into the folder as art/${src.slice(id.length + 1)}.`));
    else if (!existsSync(join(ASSETS, 'art', src))) out.push(problem(`The picture ${src} does not exist.`, `For a picture of your own write "${id}/${src.split('/').pop()}" and put the file into art/.`));
    else out.push(problem(`The picture ${src} belongs to another template.`, `Copy it into art/ and write "${id}/${src.split('/').pop()}", so that the packed file is complete.`));
  }
  for (const { name, src, bytes, width, height } of pictures) {
    if (!width) { out.push(problem(`art/${name} is not a WebP picture.`, 'Save it as WebP again. Renaming another format is not enough.')); continue; }
    if (bytes.length > SIZES.layer * KB) out.push(problem(`art/${name} has ${Math.round(bytes.length / KB)} KB.`, `Save it with a lower quality. One picture may have ${SIZES.layer} KB.`));
    if (!custom && (width !== HERO.width || height !== HERO.height)) out.push(problem(`art/${name} is ${width} x ${height}.`, `Every layer of a scene fills the whole picture: ${HERO.width} x ${HERO.height}, transparent where it is empty.`));
    if (custom && Math.max(width, height) > 1600) out.push(problem(`art/${name} is ${width} x ${height}.`, 'Make the longer side 1600 or less. No phone shows more.'));
    if (!used.includes(src)) out.push(advice(`art/${name} is not used.`, 'Add it to art.layers, or delete it. It will not be packed.'));
  }
  const total = pictures.filter(({ src }) => used.includes(src)).reduce((sum, { bytes }) => sum + bytes.length, 0);
  const limit = custom ? SIZES.custom : SIZES.scene;
  if (total > limit * KB) out.push(problem(`The pictures together have ${Math.round(total / KB)} KB.`, `Bring them under ${limit} KB: save with a lower quality, or join layers. Many guests open the page on a slow connection.`));
  for (const name of extraFiles) out.push(problem(`art/${name} cannot be used.`, 'Pictures must be WebP, with names of letters, digits, - and _.'));
  return out;
}

/** Words written into a layout stay as they are on a page in Hindi. */
const staticWords = (html) => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\{\{#if lang\.hi\}\}[\s\S]*?\{\{\/if\}\}/g, ' ').replace(/\{\{[^}]*\}\}/g, ' ').replace(/<[^>]*>/g, ' ').match(/[A-Za-z]{3,}/g) ?? [];

/** What a layout may leave to the engine but is better off showing itself. */
function aboutLayout(template) {
  const { html, css } = template.layout;
  if (!html.trim()) return [];
  const compiled = compileLayout({ html, css, extraFields: template.extraFields });
  const out = [];
  const { components, slots } = compiled.uses;
  const size = Math.round((html.length + css.length) / KB);
  if (size > SIZES.layout) out.push(advice(`layout.html and layout.css together have ${size} KB.`, `Bring them under ${SIZES.layout} KB. The server has very little time for a page, and reads the layout before the first guest sees it.`));
  const has = (...names) => names.some((name) => components.includes(name) || slots.includes(name));
  if (!components.includes('ov-rest')) out.push(advice('The layout has no <ov-rest>.', 'The engine puts it at the end by itself. Place it where it looks best.'));
  if (!components.includes('ov-rsvp')) out.push(advice('The layout has no <ov-rsvp>.', 'The reply form will appear in <ov-rest>.'));
  if (!components.includes('ov-map-button')) out.push(advice('The layout has no <ov-map-button>.', 'Guests use it more than anything else on the page.'));
  if (!has('ov-names', 'names', 'name1', 'people.name')) out.push(problem('The layout shows no names.', 'Use <ov-names></ov-names>.'));
  for (const field of normalizeExtraFields(template.extraFields)) if (!slots.includes(`extra.${field.key}`)) out.push(advice(`Nothing shows the extra field "${field.key}".`, `Write {{extra.${field.key}}} where it belongs. Until then <ov-rest> shows it.`));
  // With brackets left open the search for words is slow, and that is reported already.
  const words = compiled.problems.length ? [] : staticWords(html);
  if (words.length) out.push(advice(`These words stay in English on a page in Hindi: ${[...new Set(words)].slice(0, 8).join(', ')}.`, 'Use {{t....}} for interface words, or {{#if lang.hi}}...{{else}}...{{/if}}.'));
  return out;
}

/** checkFiles(folder) -> [{ level, message, fix }] */
export function checkFiles(given) {
  const { found: out, template } = sortOut(given.template);
  const { layout, ...spec } = template;
  out.push(...unknownKeys(spec, schema), ...templateProblems(template).map(({ message, fix }) => problem(message, fix)), ...aboutPictures({ ...given, template }));
  if (template.kind === 'custom') out.push(...aboutLayout(template));
  return out;
}
