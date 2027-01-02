// From the files of a zip to a template that can be checked, shown and saved (contract section 11.4).
// Nothing here touches the page or the network, so every rule can be tested by itself.
import { compileLayout, normalizeTemplate, templateProblems } from './engine.js';

export const LIMITS = {
  pictures: 12,
  /** One picture in the database, after conversion. */
  pictureBytes: 900 * 1024,
  /** All pictures a template uses, together. */
  scene: 176 * 1024,
  custom: 400 * 1024,
  /** layout.html and layout.css together: above this the server cannot draw the first page in time (contract section 8). */
  layoutBytes: 30 * 1024,
  /** Layers, default events and extra fields together: what the database rules can still check. */
  parts: 16,
};

const ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const PICTURE = /^art\/([A-Za-z0-9_-]+)\.(webp|png|jpe?g)$/i;
// What a Mac, Windows or our own tool leaves in a folder. It means nothing to a template and is quietly left out.
const LITTER = /(^|\/)(__MACOSX\/.*|\.DS_Store|Thumbs\.db|desktop\.ini)$|^preview\.png$/i;
const REASONS = [
  [/\.(m?js|ts|wasm|php|py|sh)$/i, 'A template cannot bring a script. The engine moves and opens the page by itself.'],
  [/\.(woff2?|ttf|otf|eot)$/i, 'A template cannot bring a font. Choose one of the fonts of OvidSi in template.json.'],
  [/\.(mp4|mov|webm|m4v|avi|mkv)$/i, 'A template cannot bring a film. The host adds one through the film link in the form.'],
  [/\.(mp3|wav|ogg|m4a|aac)$/i, 'A template cannot bring sound.'],
  [/^art\/.*\.(gif|svg|avif|bmp|tiff?|heic)$/i, 'Pictures must be WebP, PNG or JPEG.'],
  [/^art\/.+\/.+/, 'Pictures stand straight in art/, not in a folder inside it.'],
  [/^art\//, 'A picture needs a name of letters, digits, - and _ that ends in .webp, .png or .jpg.'],
];
const OTHER = 'Only template.json, layout.html, layout.css and the pictures in art/ belong in a template.';

const problem = (message, fix = '') => ({ message, fix });
const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const starts = (bytes, signature, at = 0) => signature.every((byte, i) => bytes[at + i] === byte);

/** The real kind of a picture from its first bytes; '' for anything but WebP, PNG and JPEG. */
export function pictureType(bytes) {
  if (starts(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && starts(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return '';
}

const textOf = (bytes) => new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');

/** The files without the one folder they may all sit in. */
function unwrapped(files) {
  if (files.some(({ name }) => name === 'template.json')) return files;
  const folders = new Set(files.map(({ name }) => (name.includes('/') ? name.slice(0, name.indexOf('/') + 1) : '')));
  const [folder] = folders;
  return folders.size === 1 && folder && files.some(({ name }) => name === `${folder}template.json`) ? files.map((file) => ({ ...file, name: file.name.slice(folder.length) })) : files;
}

/**
 * readFiles(files) -> { raw, layout, pictures, leftOut, problems }
 *   files     [{ name, bytes }], as the zip reader gives them
 *   raw       what template.json says, or null when it cannot be read
 *   layout    { html, css } when the zip has one of the two files, otherwise null
 *   pictures  [{ name, file, type, bytes }]: name is the file name without its ending
 *   leftOut   names of files that mean nothing to a template
 *   problems  [{ message, fix }]: what must be solved before anything can be saved
 */
export function readFiles(files) {
  const kept = unwrapped(files.filter(({ name }) => !LITTER.test(name)));
  const leftOut = files.filter(({ name }) => LITTER.test(name)).map(({ name }) => name);
  const problems = [];
  const byName = new Map(kept.map((file) => [file.name, file]));
  const pictures = [];
  let raw = null;

  const json = byName.get('template.json');
  if (!json) problems.push(problem('The zip has no template.json.', 'Zip the folder of the template itself: template.json, art/ and, for a page of its own, layout.html and layout.css.'));
  else {
    try {
      const value = JSON.parse(textOf(json.bytes));
      if (value && typeof value === 'object' && !Array.isArray(value)) raw = value;
      else problems.push(problem('template.json must hold one object: { ... }.'));
    } catch (error) {
      problems.push(problem(`template.json cannot be read: ${error.message}.`, 'Open it in an editor that marks mistakes in JSON, such as a missing comma.'));
    }
  }

  for (const { name, bytes } of kept) {
    if (['template.json', 'layout.html', 'layout.css'].includes(name)) continue;
    const picture = PICTURE.exec(name);
    if (!picture) { problems.push(problem(`${name} cannot be part of a template.`, REASONS.find(([shape]) => shape.test(name))?.[1] ?? OTHER)); continue; }
    const type = pictureType(bytes);
    if (!type) { problems.push(problem(`${name} is not a picture.`, 'Save it again as WebP, PNG or JPEG. Giving a file another ending is not enough.')); continue; }
    const twin = pictures.find((other) => other.name.toLowerCase() === picture[1].toLowerCase());
    if (twin) { problems.push(problem(`${twin.file} and ${name} have the same name.`, 'Keep one of them.')); continue; }
    pictures.push({ name: picture[1], file: name, type, bytes });
  }
  if (pictures.length > LIMITS.pictures) problems.push(problem(`The zip has ${pictures.length} pictures.`, `A template can bring ${LIMITS.pictures}. Join layers, or take out what is not used.`));

  const [html, css] = ['layout.html', 'layout.css'].map((name) => byName.get(name));
  const layout = html || css ? { html: html ? textOf(html.bytes) : '', css: css ? textOf(css.bytes) : '' } : null;
  return { raw, layout, pictures, leftOut, problems };
}

/** The template as its author wrote it: template.json, with the layout files when it draws its own page. */
export function templateOf({ raw, layout }) {
  const { $schema, layout: written, ...template } = raw;
  return template.kind === 'custom' ? { ...template, layout: layout ?? { html: '', css: '' } } : template;
}

const layersOf = (template) => (Array.isArray(template.art?.layers) ? template.art.layers : []).map((layer) => layer?.src).filter((src) => typeof src === 'string');

/**
 * Which picture each layer means: [{ src, picture }]. A layer names "<id>/<file>", and the ending may differ from the
 * file's, because every picture becomes WebP here. picture is null for a layer that names something else.
 */
export function layerPictures(template, pictures) {
  const own = `${template.id}/`;
  return [...new Set(layersOf(template))].map((src) => {
    const name = src.startsWith(own) ? src.slice(own.length).replace(/\.[a-z]+$/i, '') : null;
    return { src, picture: pictures.find((picture) => picture.name === name) ?? null };
  });
}

/** The pictures a template shows, in the order of its layers. */
export const usedPictures = (template, pictures) => layerPictures(template, pictures).map(({ picture }) => picture).filter(Boolean);

const bytesOf = (text) => new TextEncoder().encode(text).length;

/**
 * check({ raw, layout, pictures, registry, drafts }) -> { problems, advice }, each [{ message, fix }].
 *   registry  with every category of the database, drafts too
 *   drafts    ids of categories that are not live yet
 * Problems stop a template from being saved. Advice may stay as it is.
 */
export function check({ raw, layout, pictures, registry, drafts = [] }) {
  const template = templateOf({ raw, layout });
  const problems = [];
  const advice = [];
  if (typeof template.id !== 'string' || !ID.test(template.id) || template.id.length > 64) {
    return { problems: [problem('template.json needs an id of lowercase words joined by _, such as "paper_kites".', 'The id names the template for good. It never changes later.')], advice };
  }
  problems.push(...templateProblems(template, registry));

  const own = `${template.id}/`;
  for (const { src, picture } of layerPictures(template, pictures)) {
    if (picture || src.startsWith('db:')) continue;
    const file = src.slice(src.lastIndexOf('/') + 1);
    if (src.startsWith(own)) problems.push(problem(`The picture ${src} is not in the zip.`, `Put it into the folder as art/${file} and zip it again.`));
    else problems.push(problem(`The picture ${src} belongs to another template.`, `Copy it into art/ and write "${own}${file}" in template.json, so that the template brings everything it shows.`));
  }
  const used = usedPictures(template, pictures);
  for (const { file } of pictures.filter((picture) => !used.includes(picture))) advice.push(problem(`${file} is not used by any layer.`, 'It will not be saved.'));

  const spec = normalizeTemplate(template);
  const parts = spec.art.layers.length + spec.defaults.events.length + spec.extraFields.length;
  if (parts > LIMITS.parts) problems.push(problem(`The template has ${parts} layers, default events and extra fields together.`, `The database takes ${LIMITS.parts}. Join layers, or leave some default events to the host.`));

  if (spec.kind === 'custom') {
    const size = bytesOf(`${spec.layout.html}${spec.layout.css}`);
    if (size > LIMITS.layoutBytes) problems.push(problem(`layout.html and layout.css together have ${kb(size)}.`, `Bring them under ${kb(LIMITS.layoutBytes)}. Above that the server cannot draw the first page in time, and nobody could publish an invitation with this template.`));
    const { problems: broken, uses } = compileLayout({ html: spec.layout.html, css: spec.layout.css, extraFields: spec.extraFields });
    if (!broken.length && spec.layout.html.trim()) {
      const has = (...names) => names.some((name) => uses.components.includes(name) || uses.slots.includes(name));
      if (!has('ov-names', 'names', 'name1', 'people.name')) problems.push(problem('The layout shows no names.', 'Put <ov-names></ov-names> where the names belong.'));
      if (!has('ov-rest')) advice.push(problem('The layout has no <ov-rest>.', 'Whatever the layout does not show itself is added at the end of the page.'));
      if (!has('ov-rsvp')) advice.push(problem('The layout has no <ov-rsvp>.', 'The reply form appears with the rest, at the end of the page.'));
    }
  } else if (layout) advice.push(problem('layout.html and layout.css are not used.', 'Only a template with "kind": "custom" draws its own page.'));

  for (const id of spec.occasions.filter((occasion) => drafts.includes(occasion))) {
    advice.push(problem(`The category "${id}" is still a draft.`, 'People see this template there once the category is live.'));
  }
  return { problems, advice };
}

const both = (label) => (label.en === label.hi ? label.en : `${label.en} · ${label.hi}`);

/** What the template is, as rows of [what, value] for a person who has never seen template.json. */
export function describe(spec, registry, lists) {
  const named = (list, id) => list.find((one) => one.id === id)?.label.en ?? id;
  const rows = [
    ['Name', spec.name],
    ['Address name (id)', spec.id],
    ['Made for', spec.occasions.map((id) => (registry.has(id) ? both(registry.category(id).label) : id)).join(', ')],
    ['Names on it', spec.hosts === 'couple' ? 'Two names' : 'One name'],
    ['Kind', spec.kind === 'custom' ? 'Its own page: the template brings layout.html and layout.css' : 'A scene: OvidSi draws the page from the pictures'],
    ['Free or Pro', spec.tier === 'free' ? 'Free' : 'Pro'],
    ['Entrance', named(lists.reveals, spec.reveal)],
    ['In the air', spec.ambient === 'none' ? 'Nothing' : named(lists.ambients, spec.ambient)],
    ['Style', named(lists.styles, spec.style)],
  ];
  if (spec.needs.length) rows.push(['Must be filled in', spec.needs.map((id) => registry.field(id)?.label.en ?? id).join(', ')]);
  if (spec.extraFields.length) rows.push(['Asks also for', spec.extraFields.map((field) => field.label.en).join(', ')]);
  if (spec.hides.length) rows.push(['Leaves out', spec.hides.map(({ field }) => registry.field(field)?.label.en ?? field).join(', ')]);
  return rows;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const WATCHED = [
  ['name', 'The name'], ['subtitle', 'The line under the name'], ['occasions', 'The categories'], ['hosts', 'One or two names'], ['kind', 'The kind'],
  ['palette', 'The colours'], ['fonts', 'The fonts'], ['nameBox', 'Where the names stand'], ['card', 'The cards'], ['reveal', 'The entrance'],
  ['ambient', 'What moves in the air'], ['defaults', 'The words and events it starts with'], ['needs', 'What must be filled in'],
  ['extraFields', 'Its own questions'], ['hides', 'What it leaves out'], ['style', 'The style'],
];

/** What a new version changes, as sentences. before and after are documents as they are stored. */
export function changes(before, after) {
  const said = WATCHED.filter(([key]) => !same(before[key], after[key])).map(([key, what]) => {
    const plain = (value) => (typeof value === 'string' && value.length <= 80 ? `"${value}"` : null);
    const [was, now] = [plain(before[key]), plain(after[key])];
    return was && now ? `${what} changes from ${was} to ${now}.` : `${what} ${/s$/.test(what) && !/ss$/.test(what) ? 'change' : 'changes'}.`;
  });
  const [old, fresh] = [before, after].map((spec) => spec.art.layers.map((layer) => layer.src));
  const added = fresh.filter((src) => !old.includes(src)).length;
  if (added || old.length !== fresh.length) said.push(added === fresh.length ? 'All pictures are new.' : `${added} of ${fresh.length} pictures ${added === 1 ? 'is' : 'are'} new.`);
  else if (!same(before.art, after.art)) said.push('The pictures stay; how they move or are tinted changes.');
  if (!same(before.layout ?? null, after.layout ?? null)) said.push('The page layout changes.');
  return said;
}

/** The document for the database: complete, and with every layer pointing at its saved picture. ids: { pictureName: assetId }. */
export function documentOf(template, pictures, ids) {
  const address = new Map(layerPictures(template, pictures).filter(({ picture }) => picture).map(({ src, picture }) => [src, `db:${ids[picture.name]}`]));
  const layers = (Array.isArray(template.art?.layers) ? template.art.layers : []).map((layer) => (address.has(layer?.src) ? { ...layer, src: address.get(layer.src) } : layer));
  return normalizeTemplate({ ...template, art: { ...template.art, layers } });
}
