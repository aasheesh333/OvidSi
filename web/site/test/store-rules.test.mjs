// The app opens /privacy, /terms, /contact, /help and /delete-account. Google Play does not allow a way from there to
// a payment outside Google Play, so nothing that can be reached from these pages may show a price or lead to one.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { signIn } from './support/world.mjs';
import { visits } from './support/visit.mjs';

const DIST = join(import.meta.dirname, '../dist');
const OPENED_BY_THE_APP = ['/privacy', '/terms', '/contact', '/help', '/delete-account'];
const PRICE = /₹|\bRs\.?\s*\d|\bINR\b|\b\d+\s*rupees|\b149\b/i;
/** An offer or a way to one, in words or as an address. Checked on what a person can read and on where a page can send them. */
const OFFER = /\b(buy|upgrade|checkout|pricing|pay now|make it pro|unlock)\b|remove the (signature|ovidsi line)|without the ovidsi line/i;
const CHECKOUT = /\/(unlock|account|refunds)\b|razorpay\.com/i;
const open = visits();

/** Full addresses, so that #main counts as the page it is on. */
const linksOf = (page) => page.evaluate(() => [...document.querySelectorAll('[href], [action], [formaction]')].filter((node) => node.tagName !== 'LINK').map((node) => new URL(node.getAttribute('href') ?? node.getAttribute('action') ?? node.getAttribute('formaction'), location.href).href));
const addressOf = (href, origin) => {
  const url = new URL(href);
  return url.origin === origin ? url.pathname : url.href;
};

/** Every state these pages can be in, because scripts add links and words too. */
async function states(path, look) {
  const { page, sees, origin } = await open(path);
  for (const summary of await page.locator('summary').all()) await summary.click();
  await look(page, origin);
  if (path !== '/delete-account') return;
  await sees('First, sign in');
  await look(page, origin);
  await signIn(page);
  await sees('Delete this account?');
  await look(page, origin);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await sees('Your account is deleted');
  await look(page, origin);
  const closed = await open(path, { world: { config: { firebase: null, razorpayKeyId: '', price: {} } } });
  await closed.sees('Not available here yet');
  await look(closed.page, closed.origin);
}

test('no price and no way to a payment can be reached from the pages the app opens', async () => {
  const found = new Set(OPENED_BY_THE_APP);
  for (const path of found) {
    await states(path, async (page, origin) => {
      const html = await page.evaluate(() => document.documentElement.outerHTML);
      assert.doesNotMatch(html, PRICE, `${path} shows a price`);
      assert.doesNotMatch(await page.evaluate(() => document.body.innerText), OFFER, `${path} makes an offer`);
      assert.doesNotMatch(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''), CHECKOUT, `${path} names the way to a payment`);
      for (const href of await linksOf(page)) {
        if (!/^(mailto|tel):/.test(href)) found.add(addressOf(href, origin));
      }
    });
  }
  assert.deepEqual([...found].sort(), [...OPENED_BY_THE_APP].sort(), 'these pages lead only to each other');
});

test('their scripts do not fetch the price, pages or orders', async () => {
  for (const path of OPENED_BY_THE_APP) {
    const { asked } = await open(path);
    assert.ok(asked.every(({ key }) => path === '/delete-account' && key === 'GET /v1/site-config'), `${path} asked ${JSON.stringify(asked)}`);
  }
});

test('the Back button appears only for somebody who came from the website', async () => {
  const direct = await open('/terms');
  assert.equal(await direct.page.getByRole('button', { name: 'Back' }).count() + await direct.page.getByRole('link', { name: 'Back' }).count(), 0);
  const website = await open('/refunds');
  await website.page.getByRole('link', { name: 'Terms' }).first().click();
  await website.page.waitForURL('**/terms');
  await website.page.getByRole('button', { name: 'Back' }).click();
  await website.page.waitForURL('**/refunds');
});

test('the home page and the refund page name no price', async () => {
  for (const path of ['/', '/refunds']) {
    const { page } = await open(path);
    assert.doesNotMatch(await page.evaluate(() => document.documentElement.outerHTML), PRICE, path);
  }
});

test('the home page names the Android app without a link that does not exist yet', () => {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.match(html, /Android app/);
  assert.doesNotMatch(html, /play\.google|href="#?"/);
});

test('every link inside the website leads somewhere', async () => {
  const queue = new Set(['/', '/account', '/unlock', ...OPENED_BY_THE_APP]);
  for (const path of queue) {
    const file = join(DIST, path === '/' ? 'index.html' : `${path}.html`);
    assert.ok(existsSync(file), `${path} is linked but not built`);
    if (path.startsWith('/samples/')) continue;
    for (const [, href] of readFileSync(file, 'utf8').matchAll(/<a[^>]* href="(\/[^"#?]*)/g)) queue.add(href);
  }
});
