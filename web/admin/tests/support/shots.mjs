// Pictures of every screen and state at 390 and 1280 wide. npm run shots [-- folder]
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CATALOG } from '../../src/lib/engine.js';
import { changeOf, listOf } from '../../src/lib/catalogue.js';
import { importStarter, KITTY, makeWorld, put, signIn } from './world.mjs';
import { starter, withJson, zipOf } from './zips.mjs';

const out = resolve(process.argv[2] ?? join(import.meta.dirname, '../../shots'));
mkdirSync(out, { recursive: true });
const only = process.argv[3]?.split(',');
const world = await makeWorld();
const { asOwner } = world;

// What an owner might have after a few weeks.
const entries = listOf([]);
const hide = changeOf(entries.find((entry) => entry.id === CATALOG[3].id), { state: 'hidden' });
await asOwner.saveTemplate(hide.spec, hide.status, null);
const free = changeOf(entries.find((entry) => entry.id === CATALOG[1].id), { tier: 'free' });
await asOwner.saveTemplate(free.spec, free.status, null);
await importStarter(asOwner, { id: 'lantern_garden', name: 'Lantern Garden', change: (json) => ({ ...json, order: 9 }) });
await importStarter(asOwner, { id: 'sunrise_ticket', kind: 'custom', category: 'birthday', name: 'Sunrise Ticket', status: 'draft', change: (json) => ({ ...json, order: 12 }) });
await asOwner.saveCategory(KITTY, 'live', null);
await asOwner.saveCategory({ ...KITTY, id: 'farewell', label: { en: 'Farewell', hi: 'विदाई' }, order: 107 }, 'draft', null);
await asOwner.saveSettings({ glassAndroid: 'balanced', softWebViewHardware: ['mt6765', 'sc9863a'] });

const zip = { name: 'paper_kites.zip', mimeType: 'application/zip', buffer: Buffer.from(zipOf(starter({ id: 'paper_kites', name: 'Paper Kites' }))) };
const broken = { name: 'broken.zip', mimeType: 'application/zip', buffer: Buffer.from(zipOf([...withJson(starter({ id: 'broken_one' }), (json) => ({ ...json, occasions: ['weding'], palette: { ...json.palette, ink: 'red' } })).filter((file) => file.name !== 'art/front.webp'), { name: 'script.js', bytes: new Uint8Array(4) }])) };
const again = { name: 'lantern_garden.zip', mimeType: 'application/zip', buffer: Buffer.from(zipOf(withJson(starter({ id: 'lantern_garden', name: 'Lantern Garden at Dusk' }), (json) => ({ ...json, reveal: 'doors', tier: 'pro' })))) };
const settle = (page, ms = 700) => page.waitForTimeout(ms);

for (const width of [390, 1280]) {
  const shot = async (page, name, full = true) => {
    if (only && !only.some((part) => name.includes(part))) return;
    await page.screenshot({ path: join(out, `${name}-${width}.png`), fullPage: full });
    if (page.troubles.length) console.warn(`${name}-${width}:`, page.troubles.splice(0));
  };
  const height = width === 390 ? 844 : 900;

  const door = await world.open({ width, height });
  await door.getByRole('heading', { name: 'OvidSi admin' }).waitFor();
  await shot(door, 'sign-in');
  await signIn(door, 'owner', 'wrong');
  await door.getByText('The email or the password is not right.').waitFor();
  await shot(door, 'sign-in-wrong');
  await door.context().close();

  const closed = await world.open({ width, height, person: 'guest' });
  await closed.getByRole('heading', { name: 'This door is closed' }).waitFor();
  await shot(closed, 'closed-door');
  await closed.context().close();

  const page = await world.open({ width, height, person: 'owner' });
  await page.getByRole('heading', { name: 'Templates' }).waitFor();
  await page.waitForLoadState('networkidle');
  await settle(page, 1500);
  await shot(page, 'templates');
  await shot(page, 'templates-top', false);
  await page.getByLabel('Search templates').fill('lantern');
  await shot(page, 'templates-search', false);
  await page.getByLabel('Search templates').fill('no such thing');
  await shot(page, 'templates-none', false);
  await page.getByLabel('Search templates').fill('');

  await page.locator('.card[data-id="lantern_garden"]').click();
  await settle(page);
  await shot(page, 'template-sheet-imported', false);
  await page.getByRole('button', { name: 'See it as a page' }).click();
  await settle(page, 2500);
  await shot(page, 'template-sheet-preview', false);
  await page.getByRole('button', { name: 'Delete' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Delete' }).click();
  await settle(page);
  await shot(page, 'template-delete-ask', false);
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.keyboard.press('Escape');
  await page.locator(`.card[data-id="${CATALOG[3].id}"]`).click();
  await settle(page);
  await shot(page, 'template-sheet-hidden', false);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Import a template' }).click();
  await page.getByRole('heading', { name: 'Import a template' }).waitFor();
  await shot(page, 'import-empty');
  await page.locator('input[type=file]').setInputFiles({ name: 'holiday.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip at all, only some words in a file') });
  await page.getByRole('alert').filter({ hasText: /zip/ }).first().waitFor();
  await shot(page, 'import-no-zip');
  await page.locator('input[type=file]').setInputFiles(broken);
  await page.getByText(/problems to solve first/).waitFor();
  await settle(page, 2000);
  await shot(page, 'import-problems');
  await page.locator('input[type=file]').setInputFiles(again);
  await page.getByRole('heading', { name: 'What changes' }).waitFor();
  await settle(page, 2000);
  await shot(page, 'import-new-version');
  await page.locator('input[type=file]').setInputFiles(zip);
  await page.getByText('A new template.').waitFor();
  await settle(page, 2500);
  await shot(page, 'import-review');
  await page.getByLabel('Filled in with').selectOption('hindi');
  await page.locator('.preview').getByText('Open', { exact: true }).click();
  await settle(page, 3500);
  await page.locator('.preview').scrollIntoViewIfNeeded();
  await shot(page, 'import-preview-hindi-open', false);
  await page.locator('.preview').getByText('Desktop', { exact: true }).click();
  await page.locator('.preview').getByText('Scrolled', { exact: true }).click();
  await settle(page, 2500);
  await shot(page, 'import-preview-desktop-scrolled', false);
  world.state.lost = (request) => request.method() === 'POST' && request.url().includes(':commit') && world.state.asked.filter((asked) => asked.includes(':commit')).length > 1;
  await page.getByRole('button', { name: 'Make it live' }).click();
  await page.getByText(/Press the button again/).waitFor();
  await page.getByText(/Press the button again/).scrollIntoViewIfNeeded();
  await shot(page, 'import-stopped', false);
  world.state.lost = null;
  await page.getByRole('button', { name: 'Make it live' }).click();
  await page.getByRole('heading', { name: 'Paper Kites is live' }).waitFor();
  await shot(page, 'import-done');

  await page.getByRole('link', { name: 'Categories' }).click();
  await page.getByRole('heading', { name: 'Categories' }).waitFor();
  await shot(page, 'categories');
  await page.getByRole('link', { name: /Kitty party/ }).click();
  await page.getByRole('heading', { name: 'Kitty party' }).waitFor();
  await settle(page);
  await shot(page, 'category-edit');
  await page.locator('.editor-preview').getByText('हिन्दी').click();
  await page.locator('.editor-preview').scrollIntoViewIfNeeded();
  await shot(page, 'category-form-hindi', false);
  await page.locator('.editor-preview').getByText('A page', { exact: true }).click();
  await settle(page, 3000);
  await page.locator('.editor-preview').scrollIntoViewIfNeeded();
  await shot(page, 'category-page', false);
  await page.getByRole('link', { name: 'Categories' }).first().click();
  await page.getByRole('button', { name: 'Add a category' }).click();
  await page.getByRole('heading', { name: 'A new category' }).waitFor();
  await shot(page, 'category-new');
  await page.getByLabel('Name in English').fill('Retirement');
  await page.getByLabel('Name in Hindi').fill('सेवानिवृत्ति');
  await settle(page);
  await shot(page, 'category-new-filled');

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('heading', { name: 'Glass on Android phones' }).waitFor();
  await shot(page, 'settings');
  await page.getByText('Full', { exact: true }).click();
  await shot(page, 'settings-changed');
  await page.getByRole('button', { name: 'Undo my changes' }).click();
  await page.context().close();

  // The imported template is taken away again, so the second width starts the same way.
  await asOwner.removeTemplate('paper_kites');
}

const unset = await makeWorld({ config: { firebase: null } });
const bare = await unset.open({ width: 390, height: 844 });
await bare.getByRole('heading', { name: 'Sign-in is not set up yet' }).waitFor();
await bare.screenshot({ path: join(out, 'not-set-up-390.png') });
await unset.close();
await world.close();
await put('config/seen', { by: 'shots' }).catch(() => {});
console.log(`Pictures are in ${out}`);
process.exit(0);
