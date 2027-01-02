// Template zips for the tests, made from the two starters the tool hands to a new author.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTemplate } from '../../../tools/lib/template-new.mjs';
import { writeZip } from '../../../tools/lib/template-zip.mjs';

/** The files of a fresh template: [{ name, bytes }]. */
export function starter({ id = 'paper_kites', kind = 'scene', category = 'wedding', name, style } = {}) {
  const home = mkdtempSync(join(tmpdir(), 'ovidsi-admin-'));
  try {
    const folder = newTemplate({ id, kind, category, name, style, into: join(home, id) });
    return readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((path) => ({ name: path.slice(folder.length + 1).replaceAll('\\', '/'), bytes: new Uint8Array(readFileSync(path)) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const encoder = new TextEncoder();
export const textFile = (name, text) => ({ name, bytes: encoder.encode(text) });
export const jsonOf = (files) => JSON.parse(new TextDecoder().decode(files.find((file) => file.name.endsWith('template.json')).bytes));
/** The same files with template.json changed by change(json). */
export const withJson = (files, change) => files.map((file) => (file.name === 'template.json' ? textFile('template.json', JSON.stringify(change(jsonOf(files)), null, 2)) : file));
export const zipOf = (files) => writeZip(files);

// The smallest files a browser still reads as a picture: one pixel each.
export const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
export const JPEG = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));
