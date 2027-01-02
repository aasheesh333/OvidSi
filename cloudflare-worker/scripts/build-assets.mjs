// Gathers the files the Worker serves into public/. The folders keep them apart:
//   public/_a/      art, posters, blur, fonts, the built-in catalogue and the website's scripts, styles and pictures, on
//                   every address. Cloudflare answers these without the Worker: they are free and have no daily limit
//   public/_site/   the website, only on ovidsi.com
//   public/_admin/  the admin panel, only on admin.ovidsi.com
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const WORKER = join(import.meta.dirname, '..');
const WEB = join(WORKER, '../web');
const PUBLIC = join(WORKER, 'public');
const CATALOG = join(WORKER, '../mobile/assets/catalog.json');
const ENGINE = join(WEB, 'dist/engine.js');
const allowMissing = process.argv.includes('--allow-missing');

const SOURCES = [
  ...['art', 'posters', 'blur', 'fonts'].map((name) => [`assets/${name}`, `_a/${name}`]),
  ['site/dist', '_site'],
  ['admin/dist', '_admin'],
];

const HEADERS = `/_a/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
/_a/fonts/*
  Access-Control-Allow-Origin: *
/_a/catalog.json
  ! Cache-Control
  Cache-Control: public, max-age=300, stale-while-revalidate=86400
`;

const missing = SOURCES.filter(([from]) => !existsSync(join(WEB, from)));
if (missing.length) {
  const list = missing.map(([from]) => `web/${from}`).join(', ');
  if (!allowMissing) {
    console.error(`Not built yet: ${list}. Build the web part first; deploying now would take those pages offline.`);
    process.exit(1);
  }
  console.warn(`Left out, not built yet: ${list}`);
}

// The Worker draws every page with web/dist/engine.js, which is built from web/engine and web/templates and kept in git.
// File times are all there is to compare, so after a fresh checkout this can ask for a build that was not needed; the
// build is quick then. Files the build writes itself (*.schema.json) do not count.
const changedAt = (path) => statSync(path).mtimeMs;
const engineSources = ['engine', 'templates'].flatMap((folder) => readdirSync(join(WEB, folder), { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.endsWith('.schema.json')).map((entry) => join(entry.parentPath, entry.name));
const newer = existsSync(ENGINE) ? engineSources.filter((path) => changedAt(path) > changedAt(ENGINE)) : engineSources;
if (newer.length) {
  const more = newer.length > 1 ? ` and ${newer.length - 1} more` : '';
  const what = existsSync(ENGINE) ? `web/dist/engine.js is older than ${relative(join(WORKER, '..'), newer[0])}${more}` : 'web/dist/engine.js is missing';
  if (!allowMissing) {
    console.error(`The template engine has to be built again: ${what}. Run "npm run build" in web/ first; deploying now would draw pages the old way.`);
    process.exit(1);
  }
  console.warn(`The built template engine is not up to date: ${what}`);
}

rmSync(PUBLIC, { recursive: true, force: true });
mkdirSync(PUBLIC);
for (const [from, to] of SOURCES) {
  if (existsSync(join(WEB, from))) cpSync(join(WEB, from), join(PUBLIC, to), { recursive: true, filter: (path) => !path.endsWith('.map') && !path.endsWith('.md') });
}
// A folder _a inside the website or the panel belongs to the free files as well.
for (const part of ['_site', '_admin']) {
  const free = join(PUBLIC, part, '_a');
  if (existsSync(free)) cpSync(free, join(PUBLIC, '_a'), { recursive: true });
  rmSync(free, { recursive: true, force: true });
}
writeFileSync(join(PUBLIC, '_a/catalog.json'), JSON.stringify(JSON.parse(readFileSync(CATALOG, 'utf8'))));
writeFileSync(join(PUBLIC, '_headers'), HEADERS);
