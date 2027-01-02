// A template as a handful of files (contract section 11.4): which files belong to it, what each of them is, and which
// of them go into the zip.
//
// A plain browser module with nothing of Node in it: the admin panel loads this same file, and so does the command line
// tool. readZip() of template-zip.mjs gives the files of a zip; the tool reads a folder into the same list.

const KB = 1024;
/**
 * pictures: files in art/. usedBytes: the pictures of art.layers together, as WebP. layoutBytes: layout.html and layout.css
 * together; above that no page with this template can go live (contract section 8). scene: the size of every layer of a
 * scene. longestSide: of a picture of a custom template.
 */
export const PACKAGE_LIMITS = Object.freeze({
  pictures: 12, pictureBytes: 900 * KB, usedBytes: Object.freeze({ scene: 176 * KB, custom: 400 * KB }), layoutBytes: 30 * KB, jsonBytes: 64 * KB,
  scene: Object.freeze({ width: 780, height: 1120 }), longestSide: 1600,
});

export const WEBP = 'image/webp';
const ENDINGS = { webp: WEBP, png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const KIND = { [WEBP]: ['WebP', 'webp'], 'image/png': ['PNG', 'png'], 'image/jpeg': ['JPEG', 'jpg'] };
const PICTURE = /^([A-Za-z0-9_-]+)\.(webp|png|jpg|jpeg)$/;
const TEXTS = ['template.json', 'layout.html', 'layout.css'];
/** What computers add to a folder by themselves, and the sheet that `preview` writes. None of it is part of a template. */
const LITTER = /(?:^|\/)(?:__MACOSX\/.*|\.DS_Store|\._[^/]*|Thumbs\.db|desktop\.ini)$|^preview\.png$/i;

const WHY_NOT = [
  [/\.(?:js|mjs|cjs|ts|jsx|tsx|wasm|php|py|rb|sh|bat|cmd|exe|dll|jar|apk)$/i, 'A template has no script and no program. What moves on the page is an entrance, an effect or CSS.'],
  [/\.(?:woff2?|ttf|otf|eot)$/i, 'A template brings no font. Choose one of the list with fonts.display and fonts.heading.'],
  [/\.(?:mp4|m4v|mov|webm|mkv|avi)$/i, 'A template brings no film. The host gives the link to one in the form, and the page shows it.'],
  [/\.(?:mp3|wav|ogg|m4a|aac|flac|mid)$/i, 'A template brings no sound.'],
  [/\.(?:svg)$/i, 'Draw it into layout.html as <svg>, or save it as PNG and put it into art/.'],
  [/\.(?:gif|avif|bmp|tiff?|heic|heif|ico|psd|ai|pdf)$/i, 'Pictures are WebP, PNG or JPEG. Save it as one of them and put it into art/.'],
  [/\.(?:webp|png|jpe?g)$/i, 'Pictures lie straight in art/, with a name of letters, digits, - and _ and a small ending: art/back.webp.'],
  [/\.(?:html?|css)$/i, 'Only layout.html and layout.css are read.'],
  [/\.json$/i, 'Only template.json is read.'],
  [/\.zip$/i, 'A zip inside a zip is not opened. Pack one template as one zip.'],
];

const problem = (message, fix = '') => ({ level: 'error', message, fix });
/** Every layer of a scene has the shape of the whole picture, and is at least as large. Returns a problem, or null. */
export function shapeProblem(kind, name, width, height) {
  const { scene } = PACKAGE_LIMITS;
  if (kind === 'custom' || (width * scene.height === height * scene.width && width >= scene.width)) return null;
  return problem(`art/${name} is ${width} x ${height}.`, `Every layer of a scene fills the whole picture: ${scene.width} x ${scene.height}, or larger in the same shape, and transparent where it is empty.`);
}
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const kb = (bytes) => Math.round(bytes / KB);

/** { mime, width, height } of a WebP, PNG or JPEG picture, read from its first bytes; null for anything else. */
export function pictureInfo(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at, length = 4) => String.fromCharCode(...bytes.subarray(at, at + length));
  const sized = (mime, width, height) => (width > 0 && height > 0 ? { mime, width, height } : null);
  if (bytes.length >= 30 && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    const kind = tag(12);
    const u24 = (at) => view.getUint16(at, true) | (view.getUint8(at + 2) << 16);
    if (kind === 'VP8X') return sized(WEBP, u24(24) + 1, u24(27) + 1);
    if (kind === 'VP8 ') return sized(WEBP, view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    if (kind === 'VP8L') { const bits = view.getUint32(21, true); return sized(WEBP, (bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1); }
    return null;
  }
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && tag(12) === 'IHDR') return sized('image/png', view.getUint32(16), view.getUint32(20));
  if (bytes.length >= 4 && view.getUint16(0) === 0xffd8) {
    // A JPEG is a row of parts. The one that starts the picture holds its size.
    for (let at = 2; at + 9 <= bytes.length && bytes[at] === 0xff;) {
      const mark = bytes[at + 1];
      if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) return sized('image/jpeg', view.getUint16(at + 7), view.getUint16(at + 5));
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}

/** The text of a file, or null when it is not UTF-8. */
function textOf(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

/** The folder a zip holds its files in: '' when template.json lies at the top, 'name/' one folder deep, null when there is no template. */
function rootOf(names) {
  if (names.includes('template.json')) return '';
  const inside = names.filter((name) => /^[^/]+\/template\.json$/.test(name));
  return inside.length === 1 ? inside[0].slice(0, -'template.json'.length) : inside.length ? undefined : null;
}

function readSpec(bytes, found) {
  const broken = (why) => { found.push(problem(`template.json is not valid JSON: ${why}`, 'Open it in an editor that shows the mistake. Every name and every text stands in "double quotes", and no comma follows the last entry.')); return null; };
  if (bytes.length > PACKAGE_LIMITS.jsonBytes) { found.push(problem(`template.json has ${kb(bytes.length)} KB.`, `It can have at most ${kb(PACKAGE_LIMITS.jsonBytes)} KB. The page itself belongs into layout.html and layout.css.`)); return null; }
  const text = textOf(bytes);
  if (text === null) return broken('it is not saved as UTF-8.');
  let value;
  try {
    value = JSON.parse(text);
    // Fails when lists are nested without end, which nothing after this could handle either.
    JSON.stringify(value);
  } catch (error) {
    return broken(error.message);
  }
  if (!isObject(value)) { found.push(problem('template.json must hold one object: { ... }.')); return null; }
  return { text, value };
}

/**
 * readPackage(files) -> { template, text, pictures, problems }
 *
 * files: [{ name, bytes }], names with / between folders, as readZip() gives them. They may lie one folder deep.
 *   template   what template.json holds, with layout { html, css } for a custom one; null when it cannot be read
 *   text       template.json as it was written
 *   pictures   [{ name, src, mime, bytes, width, height }] of art/, by name. src is what art.layers calls it: <id>/<name>.
 *              mime is '' for a file that is no picture
 *   problems   [{ level: 'error', message, fix }]: files that do not belong here, by name and with the reason
 * Never throws. What the template itself says is judged by checkFiles() of template-rules.mjs.
 */
export function readPackage(files) {
  const found = [];
  const kept = files.filter(({ name }) => !LITTER.test(name));
  const root = rootOf(kept.map(({ name }) => name));
  if (root === undefined) found.push(problem('The zip holds more than one template.', 'Pack one template as one zip.'));
  if (root === null) found.push(problem('There is no template.json.', 'It lies at the top of the zip, or in the one folder the zip holds, next to art/.'));
  if (root == null) return { template: null, text: '', pictures: [], problems: found };

  const byName = new Map();
  const art = [];
  for (const file of kept) {
    const name = file.name.startsWith(root) ? file.name.slice(root.length) : null;
    if (name === null) { found.push(problem(`${file.name} lies outside the folder of the template.`, `Take it out, or move it into ${root}`)); continue; }
    // The sheet that `preview` writes lies at the top of the template's folder.
    if (LITTER.test(name)) continue;
    if (TEXTS.includes(name)) byName.set(name, file.bytes);
    else if (/^art\/[^/]+$/.test(name) && PICTURE.test(name.slice(4))) art.push({ name: name.slice(4), bytes: file.bytes });
    else if (/^art\/[^/]+$/.test(name)) found.push(problem(`art/${name.slice(4)} cannot be used.`, 'Pictures are WebP, PNG or JPEG, with a name of letters, digits, - and _ and a small ending: back.webp, sky.png, hall.jpg.'));
    else found.push(problem(`${name} does not belong to a template.`, `${WHY_NOT.find(([ending]) => ending.test(name))?.[1] ?? 'A template is template.json, pictures in art/ and, for a custom one, layout.html and layout.css.'} Take it out.`));
  }

  const spec = readSpec(byName.get('template.json'), found);
  if (!spec) return { template: null, text: '', pictures: [], problems: found };
  const template = { ...spec.value };
  delete template.$schema;
  const texts = Object.fromEntries(['layout.html', 'layout.css'].map((name) => {
    const text = byName.has(name) ? textOf(byName.get(name)) : '';
    if (text === null) found.push(problem(`${name} is not saved as UTF-8.`, 'Save it again as UTF-8.'));
    return [name, text ?? ''];
  }));
  const custom = template.kind === 'custom';
  if (Object.hasOwn(template, 'layout') && custom) found.push(problem('template.json has "layout".', 'The page of a custom template is written in layout.html and layout.css. Take "layout" out of template.json.'));
  if (custom) template.layout = { html: texts['layout.html'], css: texts['layout.css'] };
  else for (const name of ['layout.html', 'layout.css']) if (byName.has(name)) found.push(problem(`${name} is only read for a custom template.`, 'Write "kind": "custom" in template.json, or delete layout.html and layout.css.'));

  const id = typeof template.id === 'string' ? template.id : '';
  art.sort((a, b) => (a.name < b.name ? -1 : 1));
  if (art.length > PACKAGE_LIMITS.pictures) found.push(problem(`art/ holds ${art.length} pictures.`, `A template can bring ${PACKAGE_LIMITS.pictures}. Join layers, or take out what art.layers does not use.`));
  const stems = new Map();
  const pictures = art.slice(0, PACKAGE_LIMITS.pictures).map(({ name, bytes }) => {
    const [, stem, ending] = PICTURE.exec(name);
    const info = pictureInfo(bytes);
    const twin = stems.get(stem.toLowerCase());
    if (twin) found.push(problem(`art/${twin} and art/${name} would become the same picture.`, 'Keep one of them, or give one another name.'));
    stems.set(stem.toLowerCase(), name);
    if (!info) found.push(problem(`art/${name} is not a ${KIND[ENDINGS[ending]][0]} picture.`, 'Save it again as WebP, PNG or JPEG. Renaming a file of another kind is not enough.'));
    else if (info.mime !== ENDINGS[ending]) found.push(problem(`art/${name} is a ${KIND[info.mime][0]} picture with the wrong ending.`, `Rename it to ${stem}.${KIND[info.mime][1]}, and write that name in art.layers.`));
    return { name, src: `${id}/${name}`, mime: info?.mime === ENDINGS[ending] ? info.mime : '', bytes, width: info?.width, height: info?.height };
  });
  return { template, text: spec.text, pictures, problems: found };
}

const layersOf = (template) => (Array.isArray(template?.art?.layers) ? template.art.layers : []);
/** The names art.layers uses, each once. */
export const usedSources = (template) => [...new Set(layersOf(template).map((layer) => layer?.src).filter((src) => typeof src === 'string'))];

/**
 * withPictures(pack, pictures) -> pack. Puts other pictures in the place of those with the same name before the ending,
 * as after making them WebP, and writes their new names into art.layers and into the text of template.json.
 */
export function withPictures(pack, pictures) {
  const stem = (name) => name.replace(/\.[a-z]+$/, '');
  const fresh = new Map(pictures.map((picture) => [stem(picture.name), picture]));
  const renamed = new Map(pack.pictures.filter((old) => fresh.has(stem(old.name)) && fresh.get(stem(old.name)).src !== old.src).map((old) => [old.src, fresh.get(stem(old.name)).src]));
  const layers = layersOf(pack.template).map((layer) => (renamed.has(layer?.src) ? { ...layer, src: renamed.get(layer.src) } : layer));
  const template = renamed.size ? { ...pack.template, art: { ...pack.template.art, layers } } : pack.template;
  let text = pack.text;
  for (const [from, to] of renamed) text = text.replaceAll(JSON.stringify(from), JSON.stringify(to));
  // Written in an unusual way, such as with \/ for /: then the whole file is written anew.
  const written = (() => { try { return usedSources(JSON.parse(text)); } catch { return null; } })();
  if (JSON.stringify(written) !== JSON.stringify(usedSources(template))) {
    const { layout, ...spec } = template;
    text = `${JSON.stringify(spec, null, 2)}\n`;
  }
  return { ...pack, template, text, pictures: pack.pictures.map((old) => fresh.get(stem(old.name)) ?? old) };
}

/**
 * packageFiles(pack) -> [{ name, bytes }], the files of the zip in their fixed order: template.json, layout.html and
 * layout.css for a custom template, then the pictures that art.layers uses, by name. Give it to writeZip().
 */
export function packageFiles({ template, text, pictures }) {
  const encoder = new TextEncoder();
  const used = new Set(usedSources(template));
  return [
    { name: 'template.json', bytes: encoder.encode(text) },
    ...(template.kind === 'custom' ? [{ name: 'layout.html', bytes: encoder.encode(template.layout.html) }, { name: 'layout.css', bytes: encoder.encode(template.layout.css) }] : []),
    ...pictures.filter(({ src }) => used.has(src)).map(({ name, bytes }) => ({ name: `art/${name}`, bytes })),
  ];
}
