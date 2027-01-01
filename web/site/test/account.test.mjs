import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { signIn } from './support/world.mjs';
import { visits } from './support/visit.mjs';

const open = visits();
const broken = [];
after(() => assert.deepEqual(broken.flat(), []));

async function enter(tab = '', options) {
  const visit = await open(`/account${tab}`, options);
  broken.push(visit.broken);
  await signIn(visit.page);
  await visit.page.getByRole('navigation', { name: 'Account', exact: true }).waitFor();
  return visit;
}

test('my pages: address, state, copying and opening', async () => {
  const { page, sees } = await enter('', { permissions: ['clipboard-read', 'clipboard-write'] });
  await sees('My pages');
  const cards = page.locator('.page');
  assert.equal(await cards.count(), 3);
  const live = cards.filter({ hasText: 'Ananya and Rohan' });
  await live.getByText('ananya-rohan.ovidsi.com').waitFor();
  await live.getByText('Live').waitFor();
  assert.equal(await live.getByRole('link', { name: 'Open' }).getAttribute('href'), 'https://ananya-rohan.ovidsi.com');
  await live.getByRole('button', { name: 'Copy link' }).click();
  await page.getByText('Link copied').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'https://ananya-rohan.ovidsi.com');
  await cards.filter({ hasText: 'Kabir' }).getByText('Publish it from the app.').waitFor();
  await page.getByText('To make or change an invitation, use the OvidSi app for Android.').waitFor();
});

test('a page is taken down only after a second question, and can be put back', async () => {
  const { page, tells, asked } = await enter();
  const changes = () => asked.filter(({ key }) => key === 'POST /v1/me/pages/inv1/live').map(({ body }) => body.live);
  const card = page.locator('.page').filter({ hasText: 'Ananya and Rohan' });
  await card.getByRole('button', { name: 'Take down' }).click();
  await card.getByRole('button', { name: 'Keep it' }).click();
  await card.getByRole('button', { name: 'Take down' }).click();
  assert.deepEqual(changes(), []);
  await card.getByRole('button', { name: 'Take it down' }).click();
  await tells('Ananya and Rohan has been taken down');
  await card.getByRole('button', { name: 'Put it back' }).click();
  await tells('Ananya and Rohan is live again');
  assert.deepEqual(changes(), [false, true]);
});

test('guests: counts, filter and a table that no spreadsheet runs', async () => {
  const { page, sees } = await enter();
  await page.locator('.page').filter({ hasText: 'Ananya' }).getByRole('link', { name: 'Guests' }).click();
  await sees('Guests');
  assert.deepEqual(await page.locator('.count strong').allTextContents(), ['7', '3', '1']);
  await page.getByRole('radio', { name: 'Not coming' }).check();
  assert.equal(await page.locator('.guests li').count(), 1);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a table' }).click()]);
  assert.equal(download.suggestedFilename(), 'guests-ananya-rohan.csv');
  const csv = await readFile(await download.path(), 'utf8');
  assert.ok(csv.startsWith('\uFEFF"Name","Reply","People","Message","Received"\r\n"Kavita Rao","Coming","4"'));
  assert.match(csv, /दादी जी/);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)","Not coming","0"/);
});

test('Pro says what it gives and starts the payment of one page', async () => {
  const { page, sees, origin } = await enter('#pro');
  await sees('What Pro gives a page');
  await page.getByText('Temple Border Silk').waitFor();
  assert.equal(await page.getByRole('link', { name: /Meera and Arjun/ }).count(), 0, 'a Pro page is not for sale');
  await page.getByRole('link', { name: /Kabir/ }).click();
  await page.waitForURL(`${origin}/unlock?page=inv2`);
});

test('payments show the receipt number and print on paper', async () => {
  const { page, tells } = await enter('#payments');
  await tells('pay_Nb3Zq72LmA');
  await tells('Not completed');
  await page.evaluate(() => { window.print = () => { window.printed = true; }; });
  await page.getByRole('button', { name: 'Print receipt' }).click();
  assert.equal(await page.evaluate(() => window.printed), true);
  await page.emulateMedia({ media: 'print' });
  assert.deepEqual(await page.locator('.payment').evaluateAll((items) => items.map((item) => getComputedStyle(item).display !== 'none')), [true, false]);
  await tells('Ananya, ananya@example.com');
});

test('profile: name, news, password and signing out', async () => {
  const { page, tells, sees, asked } = await enter('#profile');
  await page.getByLabel('Your name').fill('Ananya Rao');
  await page.getByRole('button', { name: 'Save' }).click();
  await tells('Name saved');
  await page.getByRole('switch').check();
  await tells('You will hear from us by email');
  assert.deepEqual(asked.filter(({ key }) => key === 'POST /v1/me/account').map(({ body }) => body), [{ displayName: 'Ananya Rao' }, { emailUpdates: true }]);
  await page.getByRole('button', { name: 'Send a link for a new password' }).click();
  await tells('Sent to ananya@example.com');
  assert.equal(await page.getByRole('link', { name: 'Delete account' }).getAttribute('href'), '/delete-account');
  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await sees('Your account');
  assert.ok(asked.some(({ key }) => key === 'POST /v1/me/sign-out'));
});

test('a switch that could not be saved goes back', async () => {
  const { page, tells } = await enter('#profile', { world: { fail: { 'POST /v1/me/account': [503, 'unavailable', 'The service is busy.'] } } });
  await page.getByRole('switch').click();
  await tells('The service is busy.');
  assert.equal(await page.getByRole('switch').isChecked(), false);
});

test('going between the tabs asks the server only once for each answer', async () => {
  const { page, sees, asked } = await enter();
  for (const tab of ['Pro', 'Payments', 'My pages', 'Pro', 'My pages']) {
    await page.getByRole('navigation', { name: 'Account', exact: true }).getByRole('link', { name: tab, exact: true }).click();
    await sees(tab === 'Pro' ? 'What Pro gives' : tab);
  }
  assert.equal(asked.filter(({ key }) => key === 'GET /v1/me/pages').length, 1);
});

test('an error can be tried again', async () => {
  const fail = { 'GET /v1/me/pages': [503, 'unavailable', 'The service is busy.'] };
  const { page, sees, state } = await enter('', { world: { fail } });
  await sees('This did not work');
  state.fail = {};
  await page.getByRole('button', { name: 'Try again' }).click();
  await sees('My pages');
});
