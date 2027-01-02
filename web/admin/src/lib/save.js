// Saves an imported template: every picture first, the template last.
// So a live template never names a picture that is not there, and a save that stopped half way changed nothing anybody sees.
import { documentOf } from './template-files.js';

/** A save that did not finish. done of `of` pictures are safely stored; cause is what went wrong. Trying again goes on from there. */
export class SaveStopped extends Error {
  constructor(done, of, cause) {
    super(cause?.message ?? 'The save did not finish.');
    Object.assign(this, { done, of, cause });
  }
}

const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** The id of a picture, made from its own bytes: the same picture always gets the same id, and a changed one a new id. */
export const assetId = async (templateId, bytes) => `${templateId}-${hex(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 24)}`;

/**
 * saveTemplate({ store, template, pictures, status, existing, keep, tell }) -> the document that was stored
 *   template  as its author wrote it (templateOf)
 *   pictures  prepared ones: [{ name, bytes, width, height }]
 *   existing  the document this id has now, or null
 *   keep      values that stay as the owner set them in the panel, such as { tier, order }
 *   tell      ({ done, of }) after each picture
 * Throws SaveStopped when the connection or the database says no.
 */
export async function saveTemplate({ store, template, pictures, status, existing, keep = {}, tell = () => {} }) {
  const ids = {};
  let done = 0;
  try {
    tell({ done, of: pictures.length });
    for (const { name, bytes, width, height } of pictures) {
      const id = await assetId(template.id, bytes);
      if (!await store.hasPicture(id)) await store.addPicture(id, { mime: 'image/webp', bytes, width, height });
      ids[name] = id;
      done += 1;
      tell({ done, of: pictures.length });
    }
    const document = { ...documentOf(template, pictures, ids), ...keep };
    await store.saveTemplate(document, status, existing);
    return document;
  } catch (error) {
    throw new SaveStopped(done, pictures.length, error);
  }
}
