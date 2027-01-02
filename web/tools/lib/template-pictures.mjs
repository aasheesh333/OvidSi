// Makes the pictures of a template WebP and small enough (contract section 11.4).
//
// Runs in a browser only, because a browser can read and write pictures: the admin panel calls it, and the command line
// tool opens a page for it. Pictures that are WebP already, of the right size, and fit together are left exactly as they
// are. So a zip packed by the tool passes through the panel unchanged.
import { PACKAGE_LIMITS, shapeProblem, usedSources, WEBP, withPictures } from './template-package.mjs';

/** Tried from the best on, until the pictures fit. Below the last one a picture looks damaged. */
const QUALITIES = [0.9, 0.82, 0.74, 0.66, 0.58, 0.5, 0.42];
const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const problem = (message, fix = '') => ({ level: 'error', message, fix });
const advice = (message, fix = '') => ({ level: 'advice', message, fix });

/** The size a picture is stored in: a layer of a scene as large as the scene, any other picture at most 1600 long. */
function sizeFor(kind, { width, height }) {
  if (kind === 'scene') return PACKAGE_LIMITS.scene;
  const scale = Math.min(1, PACKAGE_LIMITS.longestSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** The picture as WebP bytes, or null in a browser that cannot write WebP. */
async function webpOf(bitmap, { width, height }, quality) {
  const canvas = new OffscreenCanvas(width, height);
  const pen = canvas.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(bitmap, 0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: WEBP, quality });
  return blob.type === WEBP ? new Uint8Array(await blob.arrayBuffer()) : null;
}

/**
 * fitPictures(pack) -> Promise<{ pack, found }>
 *
 * pack: what readPackage() gives. Only the pictures that art.layers uses are looked at.
 *   pack    the same with those pictures as WebP, and their new names in art.layers and in the text of template.json
 *   found   [{ level, message, fix }]: an 'advice' for every picture that was changed, an 'error' for one that cannot be
 *           shown or has the wrong shape, and when the pictures stay too large even at the lowest quality. With an error
 *           the pack comes back as it was.
 */
export async function fitPictures(pack) {
  const kind = pack.template.kind === 'custom' ? 'custom' : 'scene';
  const budget = PACKAGE_LIMITS.usedBytes[kind];
  const used = new Set(usedSources(pack.template));
  const found = [];
  const items = [];
  for (const picture of pack.pictures.filter(({ src, mime }) => mime && used.has(src))) {
    const bitmap = await createImageBitmap(new Blob([picture.bytes], { type: picture.mime })).catch(() => null);
    if (!bitmap) { found.push(problem(`art/${picture.name} cannot be shown.`, 'The file is damaged. Save it again.')); continue; }
    // A photo can say that it lies on its side. Then its real shape is only known here.
    const wrong = shapeProblem(kind, picture.name, bitmap.width, bitmap.height);
    if (wrong) { found.push(wrong); continue; }
    const size = sizeFor(kind, bitmap);
    const fits = picture.mime === WEBP && size.width === bitmap.width && size.height === bitmap.height;
    items.push({ picture, bitmap, size, best: fits ? picture.bytes : null });
  }
  if (found.length) return { pack, found };

  const total = () => items.reduce((sum, { best }) => sum + best.length, 0);
  /** Keeps the picture at this quality when that is smaller than what there is. False in a browser that cannot write WebP. */
  const make = async (item, quality) => {
    const made = await webpOf(item.bitmap, item.size, quality);
    if (made && (!item.best || made.length < item.best.length)) item.best = made;
    return Boolean(made);
  };
  // First only what has to be made anyway, at the best quality. Pictures that are fine are touched only when that is not enough.
  let able = true;
  for (const item of items) if (!item.best) able &&= await make(item, QUALITIES[0]);
  for (const quality of able && total() > budget ? QUALITIES : []) {
    for (const item of items) await make(item, quality);
    if (total() <= budget) break;
  }
  if (!able) return { pack, found: [problem('This browser cannot write WebP pictures.', 'Use Chrome, Edge or Firefox. Or pack the template with the tool, which makes them WebP: node web/tools/template.mjs pack <folder>.')] };
  if (total() > budget) {
    const largest = items.reduce((a, b) => (b.best.length > a.best.length ? b : a));
    return {
      pack,
      found: [problem(`The pictures together have ${kb(total())}, also at the lowest quality. ${kind === 'custom' ? 'A custom template' : 'A scene'} can have ${kb(budget)}.`,
        `art/${largest.picture.name} is the largest with ${kb(largest.best.length)}. Make it simpler or smaller and save it again, or join layers.`)],
    };
  }

  const changed = items.filter(({ best, picture }) => best !== picture.bytes);
  const pictures = changed.map(({ picture, best, size }) => {
    const name = picture.name.replace(/\.[a-z]+$/, '.webp');
    const scaled = size.width !== picture.width || size.height !== picture.height;
    found.push(advice(`art/${picture.name} was ${picture.mime === WEBP ? 'made smaller' : 'made WebP'}: ${kb(picture.bytes.length)} became ${kb(best.length)}${scaled ? `, and ${picture.width} x ${picture.height} became ${size.width} x ${size.height}` : ''}.`,
      'Look at it in the preview. To choose the quality yourself, save it as WebP in its final size.'));
    return { name, src: `${picture.src.slice(0, -picture.name.length)}${name}`, mime: WEBP, bytes: best, ...size };
  });
  return { pack: withPictures(pack, pictures), found };
}
