// Categories made in the admin panel (contract section 11.1). Whoever saved the document, the Worker reads it as a
// stranger's: only what the engine made of it is used, stored with a page or sent to anybody.

import { createRegistry, REGISTRY, validateCategory } from './engine.js';

const asStored = ({ id, data }) => ({ ...data, id });

/** The built-in categories with these documents over them, each as the engine cleaned it. One whose name can be no id is left out. */
export const registryOf = (docs) => (docs.length ? createRegistry(docs.map(asStored)) : REGISTRY);

/** Whether a page may go live with this category: it is there, it is no draft, and nothing is wrong with it. */
export function isGood(doc) {
  if (doc?.data.status !== 'live') return false;
  const [problem] = validateCategory(asStored(doc));
  if (problem) console.error('category', doc.id, 'is not used:', problem);
  return !problem;
}
