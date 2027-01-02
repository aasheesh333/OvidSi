// Brings the pictures of a template to what a page can carry: WebP, the size of the page, and light enough together.
import { LIMITS, usedPictures } from './template-files.js';

const HERO = { width: 780, height: 1120 };
const LONGEST = 1600;
const FIRST = 0.9;
const TIGHTER = [0.82, 0.74, 0.66, 0.58, 0.5, 0.42, 0.34];
const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** The size a picture is saved in, or null when a scene cannot use its shape. */
function fitted({ width, height }, custom) {
  if (custom) {
    const scale = Math.min(1, LONGEST / Math.max(width, height));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
  }
  const offShape = Math.abs(width / height - HERO.width / HERO.height) > 0.02;
  if (offShape) return null;
  return width > HERO.width ? HERO : { width, height };
}

/**
 * prepare({ template, pictures, codec }) -> { pictures, before, after, limit, quality, problems }
 *   pictures in  [{ name, file, type, bytes }] as read from the zip; only those a layer shows are prepared
 *   codec        { size(bytes, type) -> { width, height } | null, webp(bytes, type, { width, height, quality }) -> bytes | null }
 *   pictures out [{ name, file, type: 'image/webp', bytes, width, height, changed }]; changed is false for a picture saved as it came
 *   quality      how tightly they had to be packed, or null when none was touched
 */
export async function prepare({ template, pictures, codec }) {
  const custom = template.kind === 'custom';
  const limit = custom ? LIMITS.custom : LIMITS.scene;
  const problems = [];
  const sources = [];
  for (const picture of usedPictures(template, pictures)) {
    const size = await codec.size(picture.bytes, picture.type);
    if (!size) { problems.push({ message: `${picture.file} cannot be opened as a picture.`, fix: 'Save it again from your drawing program.' }); continue; }
    const target = fitted(size, custom);
    if (!target) { problems.push({ message: `${picture.file} is ${size.width} x ${size.height}.`, fix: `Every layer of a scene fills the whole picture: ${HERO.width} x ${HERO.height}, transparent where it is empty.` }); continue; }
    sources.push({ picture, target, asItIs: picture.type === 'image/webp' && target.width === size.width && target.height === size.height });
  }
  const before = sources.reduce((sum, { picture }) => sum + picture.bytes.length, 0);
  if (problems.length) return { pictures: [], before, after: before, limit, quality: null, problems };

  const packed = async (quality, keepGood) => {
    const made = [];
    for (const { picture, target, asItIs } of sources) {
      const bytes = keepGood && asItIs ? picture.bytes : await codec.webp(picture.bytes, picture.type, { ...target, quality });
      if (!bytes) return null;
      made.push({ name: picture.name, file: picture.file, type: 'image/webp', bytes, ...target, changed: bytes !== picture.bytes });
    }
    return made;
  };
  const total = (made) => made.reduce((sum, { bytes }) => sum + bytes.length, 0);
  const noWebp = { message: 'This browser cannot make WebP pictures.', fix: 'Open the panel in Chrome, Edge or Firefox and drop the zip again.' };

  let made = await packed(FIRST, true);
  let quality = made?.some((one) => one.changed) ? FIRST : null;
  for (const next of TIGHTER) {
    if (!made || total(made) <= limit) break;
    made = await packed(next, false);
    quality = next;
  }
  if (!made) return { pictures: [], before, after: before, limit, quality: null, problems: [noWebp] };

  const after = total(made);
  const largest = made.reduce((a, b) => (b.bytes.length > a.bytes.length ? b : a), made[0]);
  if (after > limit) problems.push({ message: `The pictures still have ${kb(after)} after being packed as tightly as looks good. ${largest.file} is the largest.`, fix: `Together they may have ${kb(limit)}. Make the largest one simpler, or join layers, and zip the folder again.` });
  for (const one of made.filter(({ bytes }) => bytes.length > LIMITS.pictureBytes)) problems.push({ message: `${one.file} has ${kb(one.bytes.length)}.`, fix: `One picture may have ${kb(LIMITS.pictureBytes)}.` });
  return { pictures: made, before, after, limit, quality, problems };
}
