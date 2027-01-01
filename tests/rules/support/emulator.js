// Talks to the Firestore emulator as different people, on the database the app uses.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, initializeFirestore, setLogLevel } from 'firebase/firestore';

const root = new URL('../../../', import.meta.url);
export const rulesText = readFileSync(new URL('firestore.rules', root), 'utf8');
export const DATABASE = JSON.parse(readFileSync(new URL('firebase.json', root), 'utf8')).firestore.database;
export const PROJECT = 'demo-ovidsi';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8085').split(':');
const admin = `http://${host}:${port}/emulator/v1/projects`;

setLogLevel('silent');
let count = 0;

/** token: undefined for signed out, 'owner' to bypass the rules, or ID token claims with `sub`. */
export function connect(token, { project = PROJECT, database = DATABASE } = {}) {
  const app = initializeApp({ projectId: project, apiKey: 'demo' }, `client-${count++}`);
  const db = initializeFirestore(app, {}, database);
  connectFirestoreEmulator(db, host, Number(port), token ? { mockUserToken: token } : {});
  return db;
}

// Read from the rules so the address is written down in one place only.
const ADMIN_EMAIL = rulesText.match(/token\.email == '([^']+)'/)[1];
const person = (sub, email, verified = true) => connect({ sub, email, email_verified: verified });

export const server = connect('owner');
export const people = {
  signedOut: connect(),
  owner: person('asha', 'asha@example.com'),
  other: person('ravi', 'ravi@example.com'),
  unverifiedAdminEmail: person('mallory', ADMIN_EMAIL, false),
  adminByEmail: person('chief', ADMIN_EMAIL),
  adminByDocument: person('helper', 'helper@example.com'),
};

export async function clear() {
  const response = await fetch(`${admin}/${PROJECT}/databases/${DATABASE}/documents`, { method: 'DELETE' });
  assert.ok(response.ok, 'could not clear the emulator');
}

/** Loads rules for the (default) database of a throwaway project, which is the only one this address covers. */
export async function loadRules(project, content) {
  const response = await fetch(`${admin}/${project}:securityRules`, {
    method: 'PUT',
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }),
  });
  assert.ok(response.ok, await response.text());
}

export const allowed = (promise, note) => assert.doesNotReject(promise, note);

export const denied = (promise, note) => assert.rejects(promise, (error) => {
  assert.equal(error.code, 'permission-denied', `${note ?? ''} ${error.message}`);
  return true;
}, note);
