// The rules for a template that can be checked by reading its files. Every problem says what is wrong and what to do.
// A plain browser module with nothing of Node in it: the admin panel shows the same list as the command line tool.
// How large the pictures are is judged where they are made small: fitPictures() of template-pictures.mjs.
import { compileLayout, normalizeExtraFields, templateProblems } from '../../engine/index.js';
import { templateSchema } from '../../engine/schema/schemas.js';
import { isObject, list } from '../../engine/schema/shape.js';
import { isLayerSrc } from '../../engine/template.js';
import { textOf } from '../../engine/text.js';
import { PACKAGE_LIMITS, shapeProblem, usedSources } from './template-package.mjs';

const KB = 1024;
const schema = templateSchema();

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

function aboutPictures({ template, pictures }) {
  const out = [];
  const id = textOf(template.id);
  const kind = template.kind === 'custom' ? 'custom' : 'scene';
  const used = usedSources(template);
  const bySrc = new Map(pictures.map((picture) => [picture.src, picture]));
  const fileOf = (src) => src.split('/').pop();
  const stem = (src) => src.replace(/\.[a-z]+$/, '');
  for (const src of used) {
    if (bySrc.has(src) || !isLayerSrc(src)) continue;
    const twin = pictures.find((picture) => stem(picture.src) === stem(src));
    if (src.startsWith('db:')) out.push(advice(`${src} is a picture of the admin panel.`, 'It is not in the zip, and the preview cannot show it.'));
    else if (twin) out.push(problem(`art.layers names ${src}, but the file is art/${twin.name}.`, `Write "${twin.src}".`));
    else if (src.startsWith(`${id}/`) && src.split('/').length > 2) out.push(problem(`The picture ${src} stands in a folder of its own.`, `Put it straight into art/ and write "${id}/${fileOf(src)}".`));
    else if (src.startsWith(`${id}/`)) out.push(problem(`The picture ${src} is missing.`, `Put it into the folder as art/${fileOf(src)}.`));
    else out.push(problem(`The picture ${src} is not in this template.`, `A template brings all its pictures along. Put the file into art/ and write "${id}/${fileOf(src)}".`));
  }
  for (const { name, src, mime, width, height } of pictures) {
    // What is no picture was said when the files were read.
    if (!mime) continue;
    if (!used.includes(src)) out.push(advice(`art/${name} is not used.`, 'Add it to art.layers, or delete it. It does not go into the zip.'));
    else out.push(...[shapeProblem(kind, name, width, height)].filter(Boolean));
  }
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
  const size = new TextEncoder().encode(html + css).length;
  if (size > PACKAGE_LIMITS.layoutBytes) {
    out.push(problem(`layout.html and layout.css together have ${Math.ceil(size / KB)} KB.`,
      `Bring them to ${PACKAGE_LIMITS.layoutBytes / KB} KB or less. The server reads and draws a page in a very short time, and above that no page with this template can go live.`));
  }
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

/**
 * checkFiles(pack, { registry }) -> [{ level: 'error' | 'advice', message, fix }]
 * pack: from readPackage(), or from the tool's readFolder(). registry: createRegistry(categories) of the engine, when the
 * template may be for a category that is not built in. An 'advice' stops nothing.
 */
export function checkFiles(given, { registry } = {}) {
  const { found, template } = sortOut(given.template);
  const { layout, ...spec } = template;
  const out = [...list(given.problems), ...found, ...unknownKeys(spec, schema), ...templateProblems(template, registry).map(({ message, fix }) => problem(message, fix)), ...aboutPictures({ ...given, template })];
  if (template.kind === 'custom') out.push(...aboutLayout(template));
  return out;
}
