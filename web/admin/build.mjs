// Builds the admin panel into dist/. npm run build
//   dist/index.html     the panel; the Worker answers it and adds its security policy
//   dist/preview.html   the page inside the preview frame; the Worker serves it as a stranger to the panel
//   dist/_a/admin/*     scripts and the style sheet with a hash in their names: static files that never reach the Worker
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as esbuild from 'esbuild';

const ROOT = import.meta.dirname;
const DIST = join(ROOT, 'dist');
const FILES = join(DIST, '_a/admin');
const ENGINE = join(ROOT, '../dist/engine.js');

if (!existsSync(ENGINE)) {
  console.error('web/dist/engine.js is not there yet. Run "npm ci && npm run build" in web/ first.');
  process.exit(1);
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(FILES, { recursive: true });

const common = { bundle: true, minify: true, metafile: true, outdir: FILES, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', legalComments: 'none', logLevel: 'warning', charset: 'utf8' };
const browsers = ['chrome107', 'safari16', 'firefox110'];
const built = await Promise.all([
  esbuild.build({ ...common, entryPoints: [join(ROOT, 'src/main.js')], format: 'esm', splitting: true, target: ['es2022', ...browsers] }),
  // The frame has no origin of its own, so its script cannot be a module: a browser would refuse to load one for it.
  esbuild.build({ ...common, entryPoints: [join(ROOT, 'src/frame.js')], format: 'iife', target: ['es2022', ...browsers] }),
  esbuild.build({ ...common, entryPoints: [join(ROOT, 'src/styles/admin.css')], external: ['/_a/*'], target: browsers }),
]);
const files = {};
for (const { metafile } of built) {
  for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) if (entryPoint) files[basename(entryPoint)] = `/_a/admin/${basename(output)}`;
}

const head = (title) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow">`;

writeFileSync(join(DIST, 'index.html'), [
  head('OvidSi admin'),
  '<meta name="theme-color" content="#2a0712"><link rel="icon" href="data:,">',
  `<link rel="stylesheet" href="${files['admin.css']}">`,
  '</head><body>',
  '<a class="skip" href="#main">Skip to the content</a>',
  '<div id="app"><p class="boot" role="status">Opening the panel</p></div>',
  '<noscript><p class="boot">This panel needs JavaScript. Please turn it on and load the page again.</p></noscript>',
  `<script type="module" src="${files['main.js']}"></script>`,
  '</body></html>', '',
].join(''));

writeFileSync(join(DIST, 'preview.html'), [
  head('Preview'),
  '<style>html{background:#2A0712}</style></head><body>',
  `<script src="${files['frame.js']}"></script>`,
  '</body></html>', '',
].join(''));

console.log(`Admin panel built into web/admin/dist: ${readdirSync(FILES).length} files.`);
