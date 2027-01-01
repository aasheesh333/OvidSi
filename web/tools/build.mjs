// Builds everything the other parts of the product load (contract section 7). npm run build
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { AMBIENTS, CATALOG, FIELDS, FONTS, FORM_GROUPS, GROUPS, OCCASIONS, REGISTRY, REVEALS, STYLES, sampleDetails, validateTemplate } from '../engine/index.js';
import { writeSchemaFiles } from '../engine/schema/write.mjs';
import { ALIASES } from '../templates/aliases.js';
import { withPage } from './lib/browser.mjs';
import { ASSETS, BAKE_VIEW, bake, missingArt, stale, WEB } from './lib/bake.mjs';

const MOBILE = join(WEB, '../mobile/assets');
const started = performance.now();

// The page's own script and style sheet are strings inside the engine, so the bundler would leave them as written.
const minifyText = {
  name: 'minify-page-text',
  setup(build) {
    const replace = (filter, load) => build.onLoad({ filter }, async ({ path }) => ({ contents: await load(path), loader: 'js' }));
    const small = async (text, loader) => JSON.stringify((await esbuild.transform(text, { loader, minify: true, target: 'es2020' })).code.trim());
    replace(/engine[\\/]runtime\.js$/, async (path) => `export const RUNTIME_JS = ${await small((await import(path)).RUNTIME_JS, 'js')};`);
    replace(/engine[\\/]page[\\/]styles\.js$/, async (path) => {
      const styles = await import(path);
      const entries = await Promise.all(Object.entries(styles).map(async ([name, css]) => `export const ${name} = ${await small(css, 'css')};`));
      return entries.join('\n');
    });
  },
};

async function bundle() {
  const common = { bundle: true, minify: true, legalComments: 'none', charset: 'utf8', plugins: [minifyText], logLevel: 'warning' };
  await Promise.all([
    esbuild.build({ ...common, entryPoints: [join(WEB, 'engine/index.js')], format: 'esm', target: 'es2022', outfile: join(WEB, 'dist/engine.js') }),
    esbuild.build({ ...common, entryPoints: [join(WEB, 'engine/app.js')], format: 'iife', globalName: 'OvidSiEngine', target: 'es2020', outfile: join(MOBILE, 'engine/engine.js') }),
  ]);
  writeFileSync(join(MOBILE, 'engine/preview.html'), [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>OvidSi</title>',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<style>html{background:#2A0712}</style></head><body><script src="engine.js"></script></body></html>', '',
  ].join(''));
}

/** Copies the chosen files of a folder and removes whatever else is in the target. */
function mirror(from, to, keep = () => true) {
  mkdirSync(to, { recursive: true });
  const wanted = existsSync(from) ? readdirSync(from).filter(keep) : [];
  for (const name of readdirSync(to)) if (!wanted.includes(name)) rmSync(join(to, name), { recursive: true });
  for (const name of wanted) {
    const [source, target] = [join(from, name), join(to, name)];
    if (statSync(source).isDirectory()) mirror(source, target);
    else if (!existsSync(target) || !readFileSync(source).equals(readFileSync(target))) cpSync(source, target);
  }
}

function catalogue(specs) {
  const both = (occasion) => ({ en: REGISTRY.headline(occasion, 'en'), hi: REGISTRY.headline(occasion, 'hi') });
  const content = {
    templates: specs.map((spec) => {
      const { name1, name2 } = sampleDetails(spec.occasions[0], spec);
      return { ...spec, sample: { name1, name2 } };
    }),
    occasions: OCCASIONS.map((occasion) => ({ ...occasion, headline: both(occasion.id) })),
    groups: GROUPS, styles: STYLES, reveals: REVEALS, ambients: AMBIENTS,
    // The registry (contract section 11.1), from which the app draws its form.
    formGroups: FORM_GROUPS, fields: FIELDS, categories: REGISTRY.categories, categoryGroups: REGISTRY.groups,
    fonts: Object.fromEntries(Object.values(FONTS).map(({ key, family, category, upperOk, baseScale, devanagariFallback, nativeFiles }) =>
      [key, { family, category, upperOk, baseScale, devanagariFallback, files: nativeFiles }])),
    aliases: ALIASES,
  };
  const text = JSON.stringify(content);
  return `${JSON.stringify({ version: createHash('sha256').update(text).digest('hex').slice(0, 12), ...content })}\n`;
}

const problems = CATALOG.flatMap((spec) => [
  ...validateTemplate(spec).map((problem) => `${spec.id}: ${problem}`),
  ...missingArt(spec).map((src) => `${spec.id}: missing picture web/assets/art/${src}`),
]);
const ids = CATALOG.map((spec) => spec.id);
problems.push(...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${id}: this id is used twice`));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

writeSchemaFiles();
mkdirSync(join(MOBILE, 'engine'), { recursive: true });
await bundle();
const toBake = stale(CATALOG);
if (toBake.length) await withPage(BAKE_VIEW, async (page, open) => { for (const spec of toBake) await bake(page, open, spec); });

const own = new Set(ids.map((id) => `${id}.webp`));
const artFolders = new Set(CATALOG.flatMap((spec) => spec.art.layers.map((layer) => layer.src.split('/')[0])));
mirror(join(ASSETS, 'posters'), join(MOBILE, 'posters'), (name) => own.has(name));
mirror(join(ASSETS, 'blur'), join(MOBILE, 'blur'), (name) => own.has(name));
mirror(join(ASSETS, 'blur'), join(MOBILE, 'engine/blur'), (name) => own.has(name));
mirror(join(ASSETS, 'art'), join(MOBILE, 'engine/art'), (name) => artFolders.has(name));
mirror(join(ASSETS, 'fonts'), join(MOBILE, 'engine/fonts'), (name) => name.endsWith('.woff2'));
writeFileSync(join(MOBILE, 'catalog.json'), catalogue(CATALOG));

const kb = (file) => `${Math.round(statSync(file).size / 1024)} KB`;
console.log(`${CATALOG.length} templates, ${toBake.length} baked; engine.js ${kb(join(WEB, 'dist/engine.js'))}, app engine ${kb(join(MOBILE, 'engine/engine.js'))}; ${((performance.now() - started) / 1000).toFixed(1)} s`);
