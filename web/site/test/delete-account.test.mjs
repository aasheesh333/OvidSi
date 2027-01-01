import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signIn } from './support/world.mjs';
import { visits } from './support/visit.mjs';

const open = visits();

test('signing in, confirming and deleting', async () => {
  const { page, sees, state, asked, broken } = await open('/delete-account');
  await sees('First, sign in');
  await signIn(page);
  await sees('Delete this account?');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  assert.equal(state.deleted, false, 'nothing happens without the tick');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await sees('Your account is deleted');
  assert.equal(asked.filter(({ key }) => key === 'POST /v1/account/delete').length, 1);
  assert.deepEqual(broken, []);
});

test('somebody who signed in long ago has to sign in once more', async () => {
  const { page, sees, state, origin } = await open('/account');
  await signIn(page);
  await sees('My pages');
  state.signedInAt -= 3600;
  await page.clock.install({ time: Date.now() + 10 * 60_000 });
  await page.goto(`${origin}/delete-account`);
  await sees('Please sign in once more');
  assert.equal(await page.getByLabel('Email').inputValue(), 'ananya@example.com');
  await page.getByLabel('Password', { exact: true }).fill('right-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await sees('Delete this account?');
});

test('the server asking for a fresh sign-in is understood, and a half finished deletion can be completed', async () => {
  const { page, sees, tells, state } = await open('/delete-account');
  await signIn(page);
  await page.getByRole('checkbox').check();
  state.fail['POST /v1/account/delete'] = [503, 'unavailable', 'The service is busy.'];
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await tells('Pressing the button again completes it.');
  state.fail['POST /v1/account/delete'] = [401, 'recent_sign_in_required', 'Please sign in again.'];
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await sees('Please sign in once more');
});

test('a large account is deleted in steps without asking the person again', async () => {
  const { page, sees, asked } = await open('/delete-account', { world: { deleteSteps: 3 } });
  await signIn(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await sees('Your account is deleted');
  assert.equal(asked.filter(({ key }) => key === 'POST /v1/account/delete').length, 3);
});
