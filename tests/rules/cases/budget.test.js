// Firestore refuses a request that evaluates more than 1,000 expressions. This finds out how many the heaviest
// writes use, by adding known work to the rules until they fail.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { connect, loadRules, rulesText } from '../support/emulator.js';
import { account, category, fullDetails, fullSpec, invitation, oldStamps, stamps, template, touched } from '../support/fixtures.js';

const MEASURE = process.env.MEASURE === '1';
const LIMITS = { user: 800, admin: 900 };
const SIGNED_IN = 'return request.auth != null;';

const padding = (calls) => {
  const groups = Array.from({ length: Math.ceil(calls / 20) }, (_, i) => Math.min(20, calls - i * 20));
  return `function one(x) { return x == 1; }
    ${groups.map((n, i) => `function pad${i}() { return ${Array(n).fill('one(1)').join(' && ')}; }`).join('\n')}
    function padding() { return ${['true', ...groups.map((_, i) => `pad${i}()`)].join(' && ')}; }`;
};

const PADDED = rulesText
  .replace('function isSignedIn() {', '/*padding*/\nfunction isSignedIn() {')
  .replace(SIGNED_IN, 'return request.auth != null && padding();');
const TRIVIAL = `rules_version = '2'; service cloud.firestore { match /databases/{d}/documents {
  /*padding*/ match /{any=**} { allow write: if padding(); } } }`;

async function passes(rules, calls, { before, write }) {
  const project = `demo-budget-${Math.random().toString(36).slice(2, 10)}`;
  const where = { project, database: '(default)' };
  await loadRules(project, rules.replace('/*padding*/', padding(calls)));
  const server = connect('owner', where);
  await setDoc(doc(server, 'admins/asha'), {});
  await before?.(server);
  try {
    await write(connect({ sub: 'asha', email: 'asha@example.com' }, where));
    return true;
  } catch (error) {
    assert.match(error.message, /maximum of 1000 expressions/);
    return false;
  }
}

async function mostPadding(rules, write) {
  let low = 0;
  let high = 200;
  assert.ok(await passes(rules, low, write), 'the write is refused without any padding');
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (await passes(rules, middle, write)) low = middle;
    else high = middle;
  }
  return low;
}

const at = (path, data) => (db) => setDoc(doc(db, path), data());
const edit = (path, data) => (db) => updateDoc(doc(db, path), data());
const INVITATION = 'users/asha/invitations/inv1';
const TEMPLATE = 'templates/moonlit_gate';

const WRITES = {
  'account update': { before: at('users/asha', () => account('asha', 'asha@example.com', oldStamps())), write: edit('users/asha', () => ({ displayName: 'A', ...touched() })) },
  'full profile, 12 events': { write: at('users/asha/profile/savethedate', () => ({ ...fullDetails(), ...touched() })) },
  'full invitation create, 12 events': { write: at(INVITATION, () => invitation({}, fullDetails())) },
  'full invitation update, 12 events': {
    before: at(INVITATION, () => invitation(oldStamps(), fullDetails())),
    write: edit(INVITATION, () => ({ ...fullDetails({ name1: 'Zoya' }), ...touched() })),
  },
  'category create': { write: at('categories/kitty', category) },
  'full template create, 16 parts': { write: at(TEMPLATE, () => template('asha', { ...fullSpec(), ...stamps() })) },
  'full template update, 16 parts': {
    before: at(TEMPLATE, () => template('asha', { ...fullSpec(), ...oldStamps() })),
    write: edit(TEMPLATE, () => ({ ...fullSpec(), name: 'New name', ...touched() })),
  },
};

const limitOf = (name) => (/template|category/.test(name) ? LIMITS.admin : LIMITS.user);

// A padding call costs about 7 expressions. Counting 7 leaves the limit slightly stricter than it says.
test('the heaviest writes stay far below the limit of 1,000 expressions', { skip: MEASURE }, async () => {
  for (const [name, write] of Object.entries(WRITES)) {
    const spare = Math.ceil((1000 - limitOf(name)) / 7);
    assert.ok(await passes(PADDED, spare, write), `${name} uses more than ${limitOf(name)} expressions`);
  }
});

test('how many expressions each write uses', { skip: !MEASURE }, async (t) => {
  const perCall = 1000 / await mostPadding(TRIVIAL, { write: at('x/1', () => ({ a: 1 })) });
  for (const [name, write] of Object.entries(WRITES)) {
    const used = Math.round(1000 - (await mostPadding(PADDED, write)) * perCall);
    t.diagnostic(`${name}: about ${used} of 1000`);
  }
});
