// Google's Firestore emulator with the real firestore.rules, and ways to talk to it as different people.
import { readFileSync } from 'node:fs';
import { initializeApp } from '@firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getDocs, collection, getFirestore, setDoc } from '@firebase/firestore/lite';

export const PROJECT = 'ovidsi-app';
export const ORIGIN = process.env.FIRESTORE_EMULATOR;
const ROOT = new URL('../../../../', import.meta.url);
export const rulesText = () => readFileSync(new URL('firestore.rules', ROOT), 'utf8');
/** Read from the rules, so the owner's address stands in one place only. */
export const OWNER_EMAIL = rulesText().match(/token\.email == '([^']+)'/)[1];

export const PEOPLE = {
  owner: { sub: 'chief', email: OWNER_EMAIL, email_verified: true },
  helper: { sub: 'helper', email: 'helper@example.com', email_verified: true },
  guest: { sub: 'ravi', email: 'ravi@example.com', email_verified: true },
};

const base = `${ORIGIN}/emulator/v1/projects/${PROJECT}`;
export async function loadRules() {
  const response = await fetch(`${base}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rulesText() }] } }) });
  if (!response.ok) throw new Error(`firestore.rules could not be loaded: ${await response.text()}`);
}
export async function clear() {
  const response = await fetch(`${base}/databases/(default)/documents`, { method: 'DELETE' });
  if (!response.ok) throw new Error('The emulator could not be emptied.');
}

let count = 0;
/** A database as seen by one person: claims of an ID token, or 'owner' to write past the rules. */
export function database(token) {
  const db = getFirestore(initializeApp({ projectId: PROJECT, apiKey: 'demo' }, `test-${count += 1}`));
  const { hostname, port } = new URL(ORIGIN);
  connectFirestoreEmulator(db, hostname, Number(port), { mockUserToken: token });
  return db;
}

let past;
const server = () => (past ??= database('owner'));
/** Writes past the rules, as the server and the Firebase console do. */
export const put = (path, data) => setDoc(doc(server(), path), data);
export const read = async (path) => (await getDoc(doc(server(), path))).data() ?? null;
export const list = async (path) => (await getDocs(collection(server(), path))).docs.map((one) => ({ ...one.data(), id: one.id }));
