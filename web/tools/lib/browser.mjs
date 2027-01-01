// One Chromium page for the tools. Pages are opened from a file so that relative fonts and pictures load.
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

const require = createRequire(import.meta.url);
const CACHE = fileURLToPath(new URL('../../.cache/', import.meta.url));

function playwright() {
  try {
    return require('playwright');
  } catch {
    return require('/opt/node22/lib/node_modules/playwright');
  }
}

/** Runs work(page, open) and always closes the browser. open(html) shows a document and waits for its fonts. */
export async function withPage({ width, height, scale = 1, reducedMotion = 'no-preference', mobile = false }, work) {
  const browser = await playwright().chromium.launch({ args: ['--allow-file-access-from-files'] });
  const file = `${CACHE}page-${randomUUID()}.html`;
  try {
    const page = await browser.newPage({
      viewport: { width, height }, deviceScaleFactor: scale, reducedMotion, timezoneId: 'Asia/Kolkata', hasTouch: mobile, isMobile: mobile,
    });
    page.on('pageerror', (error) => console.error(`page error: ${error.message}`));
    page.on('console', (message) => message.type() === 'error' && console.error(`console: ${message.text()}`));
    const open = async (html) => {
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(file, html);
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready.then(() => true));
    };
    return await work(page, open);
  } finally {
    await browser.close();
    rmSync(file, { force: true });
  }
}
