// Runs fitPictures() of template-pictures.mjs for the command line tool. It needs a browser to read and write pictures,
// so the page of the tool loads that module the way the admin panel does, and the pictures travel there and back as text.
import { readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { WEB } from './bake.mjs';

const HOME = 'https://tool.ovidsi.invalid';
const TYPES = { mjs: 'text/javascript', js: 'text/javascript', json: 'application/json' };

/** Shows the files of web/ to the page under an address that exists nowhere else, and goes there. */
export async function serveModules(page) {
  await page.route(`${HOME}/**`, (route) => {
    const path = normalize(new URL(route.request().url()).pathname);
    const type = TYPES[path.split('.').pop()];
    if (!type) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>OvidSi</title>' });
    try {
      return route.fulfill({ contentType: type, body: readFileSync(join(WEB, path)) });
    } catch {
      return route.fulfill({ status: 404, body: '' });
    }
  });
  await page.goto(`${HOME}/`);
}

/** Runs in the page. */
async function fitInPage({ template, text, pictures }) {
  const { fitPictures } = await import('/tools/lib/template-pictures.mjs');
  const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const base64Of = (bytes) => { let out = ''; for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(out); };
  const { pack, found } = await fitPictures({ template, text, pictures: pictures.map((picture) => ({ ...picture, bytes: bytesOf(picture.bytes) })) });
  return { found, template: pack.template, text: pack.text, pictures: pack.pictures.map((picture) => ({ ...picture, bytes: base64Of(picture.bytes) })) };
}

/** fitIn(page, pack) -> { pack, found }: the pack with its pictures as WebP within the budget, and what was done or is wrong. */
export async function fitIn(page, pack) {
  await serveModules(page);
  const sent = { template: pack.template, text: pack.text, pictures: pack.pictures.map((picture) => ({ ...picture, bytes: Buffer.from(picture.bytes).toString('base64') })) };
  const { found, template, text, pictures } = await page.evaluate(fitInPage, sent);
  return { found, pack: { ...pack, template, text, pictures: pictures.map((picture) => ({ ...picture, bytes: Buffer.from(picture.bytes, 'base64') })) } };
}
