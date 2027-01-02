// What the panel reads and writes in the database. The rules of the database decide what is allowed; this only asks.
import {
  Bytes, collection, deleteDoc, doc, documentId, getCount, getDoc, getDocs, limit, query, serverTimestamp, setDoc, where,
} from '@firebase/firestore/lite';

/** Something the database or the connection said no to, in words for the owner. kind: 'refused', 'offline', 'full' or 'other'. */
export class StoreTrouble extends Error {
  constructor(kind, message, cause) {
    super(message);
    Object.assign(this, { kind, cause, code: cause?.code });
  }
}

const TROUBLE = {
  'permission-denied': ['refused', 'The database did not accept this. Load the page again; if it happens once more, this account may no longer be an admin.'],
  unauthenticated: ['refused', 'You are signed out. Sign in again and try once more.'],
  'resource-exhausted': ['full', 'The free amount of the database is used up for today. Nothing was changed. Try again after 2 pm, India time.'],
  unavailable: ['offline', 'The database could not be reached. Nothing was changed. Check your connection and try again.'],
  'deadline-exceeded': ['offline', 'The database took too long to answer. Check your connection and try again.'],
};

async function ask(work) {
  try {
    return await work();
  } catch (error) {
    const [kind, message] = TROUBLE[error?.code] ?? (navigator.onLine === false ? TROUBLE.unavailable : ['other', 'That did not work just now. Nothing was changed. Please try again.']);
    throw new StoreTrouble(kind, message, error);
  }
}

/** db: a Firestore instance. uid: () => the id of the person signed in. */
export function makeStore(db, uid) {
  const [templates, categories, pictures] = ['templates', 'categories', 'template_assets'].map((name) => collection(db, name));
  const settings = doc(db, 'config', 'app');
  const all = async (from) => (await getDocs(from)).docs.map((found) => ({ ...found.data(), id: found.id }));
  const one = async (from, id) => { const found = await getDoc(doc(from, id)); return found.exists() ? { ...found.data(), id } : null; };
  // Who made a document and when never changes; whoever saves says when (contract section 11.6).
  const stamps = (existing) => ({
    ...(existing ? Object.fromEntries(['createdBy', 'createdAt'].filter((key) => existing[key] !== undefined).map((key) => [key, existing[key]])) : { createdBy: uid(), createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp(),
  });

  return {
    /** Only an admin may look for drafts, so the answer to this question says who is asking. */
    isAdmin: async () => {
      try {
        await getDocs(query(templates, where('status', '==', 'draft'), limit(1)));
        return true;
      } catch (error) {
        if (error?.code === 'permission-denied') return false;
        return ask(() => { throw error; });
      }
    },

    templates: () => ask(() => all(templates)),
    template: (id) => ask(() => one(templates, id)),
    /** existing: the document as it was read, or null for a new one. */
    saveTemplate: (document, status, existing) => ask(() => setDoc(doc(templates, document.id), { ...document, status, ...stamps(existing) })),
    removeTemplate: (id) => ask(() => deleteDoc(doc(templates, id))),

    hasPicture: (id) => ask(async () => (await getCount(query(pictures, where(documentId(), '==', id)))).data().count > 0),
    /** A picture is never changed: a new picture gets a new id. */
    addPicture: (id, { mime, bytes, width, height }) => ask(() => setDoc(doc(pictures, id), { mime, bytes: Bytes.fromUint8Array(bytes), width, height, createdBy: uid(), createdAt: serverTimestamp() })),
    picture: (id) => ask(async () => (await getDoc(doc(pictures, id))).data()?.bytes?.toUint8Array() ?? null),
    pictureCount: () => ask(async () => (await getCount(pictures)).data().count),

    categories: () => ask(() => all(categories)),
    category: (id) => ask(() => one(categories, id)),
    saveCategory: (category, status, existing) => ask(() => setDoc(doc(categories, category.id), { ...category, status, ...stamps(existing) })),
    removeCategory: (id) => ask(() => deleteDoc(doc(categories, id))),

    settings: () => ask(async () => (await getDoc(settings)).data() ?? null),
    saveSettings: ({ glassAndroid, softWebViewHardware }) => ask(() => setDoc(settings, { glassAndroid, softWebViewHardware })),
  };
}
