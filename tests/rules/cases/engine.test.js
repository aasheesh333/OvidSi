// The rules and the engine must agree: whatever the engine produces can be stored.

import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { doc, setDoc } from 'firebase/firestore';
import { CATALOG, FONTS, OCCASIONS, normalizeDetails, normalizeTemplate, sampleDetails } from '../../../web/engine/index.js';
import { allowed, clear, people } from '../support/emulator.js';
import { legacyInvitation, legacyTemplate, stamps, touched } from '../support/fixtures.js';

const saveDetails = (details) => setDoc(doc(people.owner, `users/asha/profile/${details.occasion}`), { ...details, ...touched() });
const saveTemplate = (spec) => setDoc(doc(people.adminByEmail, `templates/${spec.id}`), {
  ...spec, status: 'draft', createdBy: 'chief', ...stamps(),
});

const { categories: CATEGORIES } = JSON.parse(readFileSync(new URL('../../../web/engine/schema/categories.json', import.meta.url), 'utf8'));

before(clear);

test('details of every occasion', async () => {
  for (const { id } of OCCASIONS) {
    const template = CATALOG.find((spec) => spec.occasions.includes(id)) ?? CATALOG[0];
    await allowed(saveDetails(sampleDetails(id, template)), id);
  }
});

test('every built-in category', async () => {
  for (const category of CATEGORIES) {
    await allowed(setDoc(doc(people.adminByEmail, `categories/${category.id}`), { ...category, status: 'draft' }), category.id);
  }
});

test('an invitation of the old app, read by the engine', () => allowed(saveDetails(normalizeDetails(legacyInvitation()))));

test('every built-in template', async () => {
  for (const spec of CATALOG) await allowed(saveTemplate(spec), spec.id);
});

test('a template of the old app, read by the engine', () =>
  allowed(saveTemplate(normalizeTemplate({ ...legacyTemplate(), id: 'old_gate' }))));

test('every font', async () => {
  const [spec] = CATALOG;
  for (const font of Object.keys(FONTS)) {
    await allowed(saveTemplate({ ...spec, id: `font_${font}`, fonts: { ...spec.fonts, display: font, heading: font } }), font);
  }
});
