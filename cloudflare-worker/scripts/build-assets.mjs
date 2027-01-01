// Gathers the files the Worker serves into public/. The folders keep them apart:
//   public/_a/      art, posters, blur and fonts, on every address
//   public/_site/   the website, only on ovidsi.com
//   public/_admin/  the admin panel, only on admin.ovidsi.com
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const WORKER = join(import.meta.dirname, '..');
const WEB = join(WORKER, '../web');
const PUBLIC = join(WORKER, 'public');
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

rmSync(PUBLIC, { recursive: true, force: true });
mkdirSync(PUBLIC);
for (const [from, to] of SOURCES) {
  if (existsSync(join(WEB, from))) cpSync(join(WEB, from), join(PUBLIC, to), { recursive: true, filter: (path) => !path.endsWith('.map') && !path.endsWith('.md') });
}
writeFileSync(join(PUBLIC, '_headers'), HEADERS);
