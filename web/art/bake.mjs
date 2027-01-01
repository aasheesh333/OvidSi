#!/usr/bin/env node
// Turns a scene into WebP layers:  node web/art/bake.mjs <templateId> [--layer name] [--look file.png] [--png folder] [--out folder]
//   --look    also saves the finished hero with sample names and the details card on top, to judge it as a guest sees it
//   --png     also saves every layer as a lossless PNG
//   --out     writes the WebP files somewhere else than web/assets/art/<templateId>
//   --budget  total size in KB (170)

import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.woff2': 'font/woff2',
  '.html': 'text/html',
  '.json': 'application/json',
  '.webp': 'image/webp',
};
const QUALITY = { best: 88, lowest: 58 };
const LOWEST_CONTRAST = 4.5;

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    return createRequire(`${execFileSync('npm', ['root', '-g']).toString().trim()}/`)('playwright');
  }
}

function loadSharp() {
  try {
    return createRequire(import.meta.url)('sharp');
  } catch {
    throw new Error('The WebP encoder is missing. Run: npm install --prefix web/art');
  }
}

// One quality for all layers, as high as the budget allows; opaque ones, mostly smooth sky, get a little more. Alpha stays close to lossless or soft edges would show steps.
async function encode(images, budget) {
  const sharp = loadSharp();
  const solid = await Promise.all(images.map(async (png) => (await sharp(png).stats()).isOpaque));
  const pack = (quality) =>
    Promise.all(
      images.map((png, i) =>
        sharp(png)
          .webp({ quality: Math.min(92, quality + (solid[i] ? 12 : 0)), alphaQuality: Math.round(quality * 0.9), effort: 5 })
          .toBuffer(),
      ),
    );
  const size = (files) => files.reduce((sum, f) => sum + f.length, 0);
  let quality = QUALITY.best;
  let files = await pack(quality);
  if (size(files) <= budget) return { quality, files };
  quality = QUALITY.lowest;
  files = await pack(quality);
  for (let low = QUALITY.lowest, high = QUALITY.best; high - low > 2 && size(files) <= budget;) {
    const mid = Math.round((low + high) / 2);
    const next = await pack(mid);
    if (size(next) <= budget) {
      low = mid;
      quality = mid;
      files = next;
    } else high = mid;
  }
  return { quality, files };
}

function readArgs(argv) {
  const args = { budget: 170 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[++i];
    else args.id = argv[i];
  }
  if (!args.id)
    throw new Error('Usage: node web/art/bake.mjs <templateId> [--layer name] [--look file.png] [--png folder] [--out folder] [--budget KB]');
  return args;
}

async function openStudio(browser) {
  const page = await browser.newPage({ viewport: { width: 400, height: 570 } });
  page.on('console', (m) => console.log('  page:', m.text()));
  page.on('pageerror', (e) => console.error('  page error:', e.message));
  await page.route('http://art.local/**', async (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname);
    if (name === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body></body>' });
    try {
      return route.fulfill({ contentType: TYPES[path.extname(name)] ?? 'application/octet-stream', body: await fs.readFile(path.join(WEB, name)) });
    } catch {
      return route.fulfill({ status: 404, body: name });
    }
  });
  await page.goto('http://art.local/');
  return page;
}

const toBuffer = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

async function main() {
  const args = readArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const page = await openStudio(browser);
    page.setDefaultTimeout(180000);
    const names = await page.evaluate(async (id) => {
      window.studio = await import('/art/studio.js');
      return window.studio.open(id);
    }, args.id);
    const wanted = args.layer ? names.filter((n) => n === args.layer) : names;
    if (!wanted.length) throw new Error(`No layer "${args.layer}". This scene has: ${names.join(', ')}`);
    for (const name of wanted) {
      const ms = await page.evaluate((n) => window.studio.draw(n), name);
      console.log(`drew ${name} in ${(ms / 1000).toFixed(1)} s`);
    }

    const share = args.layer ? (args.budget * 1024) / names.length : args.budget * 1024;
    const images = [];
    for (const name of wanted) images.push(toBuffer(await page.evaluate((n) => window.studio.png(n), name)));
    const { quality, files } = await encode(images, share);
    const out = path.resolve(args.out ?? path.join(WEB, 'assets/art', args.id));
    await fs.mkdir(out, { recursive: true });
    for (const [i, name] of wanted.entries()) {
      await fs.writeFile(path.join(out, `${name}.webp`), files[i]);
      console.log(`${name}.webp  ${(files[i].length / 1024).toFixed(1)} KB`);
    }
    const total = files.reduce((sum, f) => sum + f.length, 0);
    console.log(`total ${(total / 1024).toFixed(1)} KB at quality ${quality}, ${out}`);
    if (total > share) console.warn(`Over the ${Math.round(share / 1024)} KB budget: simplify texture or merge layers.`);
    if (args.png) {
      await fs.mkdir(args.png, { recursive: true });
      for (const [i, name] of wanted.entries()) await fs.writeFile(path.join(args.png, `${name}.png`), images[i]);
    }
    if (args.look && !args.layer) {
      const { url, contrast } = await page.evaluate(() => window.studio.look());
      await fs.writeFile(args.look, toBuffer(url));
      console.log(`look ${args.look}`);
      if (contrast)
        console.log(
          `names: contrast ${contrast.toFixed(1)}:1 in the worst spot behind them${contrast < LOWEST_CONTRAST ? ', TOO LOW, aim for 4.5:1' : ''}`,
        );
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
