// Builds ovidsi.com into dist/. npm run build [-- --strict]
//   dist/*.html           the pages, answered by the Worker
//   dist/_a/site/*        scripts, styles and pictures with a hash in their name; static files that never reach the Worker
// --strict fails while the owner still has to fill in something in owner.json that the law asks for.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import * as esbuild from 'esbuild';
import sharp from 'sharp';

const ROOT = import.meta.dirname;
const DIST = join(ROOT, 'dist');
const FILES = join(DIST, '_a/site');
const POSTERS = join(ROOT, '../assets/posters');
const ENGINE = join(ROOT, '../dist/engine.js');

if (!existsSync(ENGINE)) {
  console.error('web/dist/engine.js is not there yet. Run "npm ci && npm run build" in web/ first.');
  process.exit(1);
}
const { document } = await import('./src/layout.js');
const { home, homeStyles, SAMPLES, TILES, WALL, tileOf } = await import('./src/pages/home.js');
const { catalogue, groups, invitation, specOf } = await import('./src/designs.js');
const { readOwner } = await import('./src/owner.js');
const { privacy } = await import('./src/pages/privacy.js');
const { terms } = await import('./src/pages/terms.js');
const { refunds } = await import('./src/pages/refunds.js');
const { contact } = await import('./src/pages/contact.js');
const { help } = await import('./src/pages/help.js');
const { unlock } = await import('./src/pages/unlock.js');
const { account } = await import('./src/pages/account.js');
const { deleteAccount } = await import('./src/pages/delete-account.js');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(FILES, { recursive: true });
const files = {};

/** Writes a file under a name that changes with its content. */
function keep(name, content) {
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  const named = `${basename(name, extname(name)).replace('@', '-')}-${hash}${extname(name)}`;
  writeFileSync(join(FILES, named), content);
  files[name] = `/_a/site/${named}`;
}

async function code() {
  const folder = (name) => readdirSync(join(ROOT, 'src', name)).filter((file) => /\.(js|css)$/.test(file)).map((file) => join(ROOT, 'src', name, file));
  const common = { bundle: true, minify: true, metafile: true, outdir: FILES, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', legalComments: 'none', logLevel: 'warning', charset: 'utf8' };
  const built = await Promise.all([
    esbuild.build({ ...common, entryPoints: folder('client'), format: 'esm', splitting: true, target: ['es2022', 'chrome107', 'safari16', 'firefox110'], define: { CATALOGUE: JSON.stringify(catalogue()) } }),
    esbuild.build({ ...common, entryPoints: folder('styles').filter((file) => !file.endsWith('base.css')), external: ['/_a/*'], target: ['chrome107', 'safari16', 'firefox110'] }),
  ]);
  for (const { metafile } of built) {
    for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) if (entryPoint) files[basename(entryPoint)] = `/_a/site/${basename(output)}`;
  }
}

/** The posters are made for a phone's full width; cards and thumbnails get copies of their own size. */
async function pictures() {
  for (const file of readdirSync(join(ROOT, 'src/images'))) keep(file, readFileSync(join(ROOT, 'src/images', file)));
  const poster = (id, width, quality) => sharp(join(POSTERS, `${id}.webp`)).resize({ width }).webp({ quality, effort: 5 }).toBuffer();
  const tiles = groups().map((group) => tileOf(group).id);
  const cards = new Set([...WALL, ...tiles, ...Object.values(TILES).map((tile) => tile.id)]);
  const all = [
    ...[...cards].map((id) => [`${id}@card.webp`, id, id === TILES.wedding.id ? 780 : 480, 78]),
    ...SAMPLES.map(({ id }) => [`${id}@thumb.webp`, id, 156, 76]),
  ];
  for (const [name, buffer] of await Promise.all(all.map(async ([name, id, width, quality]) => [name, await poster(id, width, quality)]))) keep(name, buffer);
  // The account area shows whatever design a person chose.
  mkdirSync(join(FILES, 'designs'));
  await Promise.all(Object.keys(catalogue()).map(async (id) => writeFileSync(join(FILES, 'designs', `${id}.webp`), await poster(id, 240, 74))));
}

const write = (path, html) => {
  const file = join(DIST, `${path === '/' ? 'index' : path.slice(1)}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

/** A full invitation that a visitor can open. Its script becomes a file, because this website runs no inline script. */
function sample({ key, id, occasion }) {
  const page = invitation(specOf(id), occasion);
  const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(page);
  if (!script || page.match(/<script/g).length !== 1) throw new Error('An invitation no longer has exactly one script; build.mjs has to follow.');
  keep(`sample-${key}.js`, script[1]);
  write(`/samples/${key}`, page.replace(script[0], () => `<script src="${files[`sample-${key}.js`]}"></script>`).replaceAll(' nonce="sample-page-nonce"', ''));
}

await Promise.all([code(), pictures()]);
keep('home-designs.css', homeStyles());
const owner = readOwner(join(ROOT, 'owner.json'));
for (const page of [home(files), unlock(files), account(files), deleteAccount(files, owner), privacy(files, owner), terms(files, owner), refunds(files, owner), contact(files, owner), help(files, owner)]) write(page.path, document(files, page));
SAMPLES.forEach(sample);
copyFileSync(join(ROOT, 'src/sitemap.xml'), join(DIST, 'sitemap.xml'));

console.log(`Website built into web/site/dist: ${readdirSync(DIST).length} entries, ${readdirSync(FILES).length} files.`);
const open = owner.missing.filter((field) => !field.optional);
if (owner.missing.length) {
  console.warn('\nThe owner still has to fill in web/site/owner.json. Each gap is marked in yellow on the page:');
  for (const { key, label, optional } of owner.missing) console.warn(`  ${key.padEnd(20)} ${label}${optional ? ' (may stay empty)' : ''}`);
}
if (open.length && process.argv.includes('--strict')) process.exit(1);
