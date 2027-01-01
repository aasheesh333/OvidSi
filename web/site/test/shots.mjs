// Pictures of every page and state at 390 and 1280. npm run shots -- <folder> [only these, separated by commas]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from './support/browser.mjs';
import { startServer } from './support/server.mjs';
import { makeWorld, signIn } from './support/world.mjs';

const [folder = join(import.meta.dirname, '../shots'), only = ''] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const choose = async (page) => page.getByRole('button', { name: /Ananya and Rohan/ }).click();
const paid = async (page) => { await signIn(page); await choose(page); await page.getByRole('button', { name: /^Pay/ }).click(); };
const title = (name) => (page) => page.getByRole('heading', { name }).waitFor();

// name: [address, what the world is like, what to do, whether to take the whole page]
const SHOTS = {
  home: ['/', {}, null, true],
  'home-top': ['/', {}, (page) => page.waitForTimeout(4200)],
  'home-noor': ['/', {}, async (page) => { await page.locator('#picker label').nth(3).click(); await page.waitForTimeout(3600); }],
  sample: ['/samples/temple-wedding', {}, (page) => page.waitForTimeout(600)],
  privacy: ['/privacy', {}], terms: ['/terms', {}], refunds: ['/refunds', {}], contact: ['/contact', {}],
  help: ['/help', {}, (page) => page.locator('summary').first().click()],
  'unlock-signin': ['/unlock', {}, title('Make a page Pro')],
  'unlock-wrong': ['/unlock', {}, async (page) => { await signIn(page, 'wrong'); await page.getByText('is not right').waitFor(); }],
  'unlock-off': ['/unlock', { config: { firebase: null, razorpayKeyId: '', price: {} } }, title('Not available yet')],
  'unlock-pages': ['/unlock', {}, async (page) => { await signIn(page); await title('Choose a page')(page); }],
  'unlock-empty': ['/unlock', { pages: [] }, async (page) => { await signIn(page); await title('No pages yet')(page); }],
  'unlock-confirm': ['/unlock', {}, async (page) => { await signIn(page); await choose(page); await page.waitForTimeout(900); }],
  'unlock-confirm-pro': ['/unlock', {}, async (page) => { await signIn(page); await choose(page); await page.getByRole('radio', { name: 'With Pro' }).check(); await page.waitForTimeout(900); }],
  'unlock-success': ['/unlock', {}, async (page) => { await paid(page); await title('is Pro')(page); }],
  'unlock-pending': ['/unlock', { verify: ['confirming'] }, async (page) => { await paid(page); await title('Confirming')(page); await page.waitForTimeout(2600); }],
  'unlock-failed': ['/unlock', { razorpay: 'failed' }, async (page) => { await paid(page); await title('did not go through')(page); }],
  'unlock-closed': ['/unlock', { razorpay: 'closed' }, async (page) => { await paid(page); await title('You closed the payment')(page); }],
  'unlock-unclear': ['/unlock', { verify: ['bad'] }, async (page) => { await paid(page); await title('could not confirm')(page); }],
  'account-signin': ['/account', {}, title('Your account')],
  'account-pages': ['/account', {}, async (page) => { await signIn(page); await title('My pages')(page); }, true],
  'account-down': ['/account', {}, async (page) => { await signIn(page); await page.getByRole('button', { name: 'Take down' }).click(); }],
  'account-guests': ['/account#guests/inv1', {}, async (page) => { await signIn(page); await title('Guests')(page); }, true],
  'account-pro': ['/account#pro', {}, async (page) => { await signIn(page); await title('What Pro gives')(page); }, true],
  'account-payments': ['/account#payments', {}, async (page) => { await signIn(page); await title('Payments')(page); }, true],
  'account-profile': ['/account#profile', {}, async (page) => { await signIn(page); await title('Profile')(page); }, true],
  'account-error': ['/account', { fail: { 'GET /v1/me/pages': [503, 'unavailable', 'The service is busy. Please try again in a moment.'] } }, async (page) => { await signIn(page); await title('did not work')(page); }],
  'delete-signin': ['/delete-account', {}, title('First, sign in'), true],
  'delete-ask': ['/delete-account', {}, async (page) => { await signIn(page); await title('Delete this account?')(page); }],
  'delete-done': ['/delete-account', {}, async (page) => { await signIn(page); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Delete my account' }).click(); await title('is deleted')(page); }],
};

const wanted = Object.entries(SHOTS).filter(([name]) => !only || only.split(',').some((start) => name.startsWith(start)));
const browser = await chromium().launch();
try {
  for (const [width, height, mobile] of [[390, 844, true], [1280, 860, false]]) {
    for (const [name, [address, world, act, whole]] of wanted) {
      const fake = makeWorld(structuredClone(world));
      const server = await startServer(fake.api);
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, reducedMotion: whole ? 'reduce' : 'no-preference' });
      context.setDefaultTimeout(6000);
      await fake.connect(context);
      const page = await context.newPage();
      page.on('pageerror', (error) => console.error(name, width, error.message));
      page.on('console', (message) => message.type() === 'error' && !/status of 400|ERR_FAILED/.test(message.text()) && console.error(name, width, message.text()));
      try {
        await page.goto(server.origin + address, { waitUntil: 'load' });
        await act?.(page);
        if (whole) await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((done) => { setTimeout(done, 90); }); } scrollTo(0, 0); });
        await page.waitForTimeout(900);
        await page.screenshot({ path: join(folder, `${name}-${width}.png`), fullPage: Boolean(whole) });
      } catch (error) {
        console.error(name, width, error.message.split('\n')[0]);
        await page.screenshot({ path: join(folder, `${name}-${width}-broken.png`) });
      }
      await context.close();
      await server.close();
    }
  }
} finally {
  await browser.close();
}
