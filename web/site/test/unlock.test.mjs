import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { signIn } from './support/world.mjs';
import { visits } from './support/visit.mjs';

const open = visits();
const broken = [];
after(() => assert.deepEqual(broken.flat(), [], 'nothing broke and nothing was stopped by the security policy'));

async function confirm(world) {
  const visit = await open('/unlock', { world });
  broken.push(visit.broken);
  await signIn(visit.page);
  await visit.page.getByRole('button', { name: /Ananya and Rohan/ }).click();
  await visit.sees('Ananya and Rohan');
  return visit;
}
async function pay(world) {
  const visit = await confirm(world);
  await visit.page.getByRole('button', { name: /^Pay/ }).click();
  return visit;
}

test('signing in, choosing a page, paying and getting the receipt', async () => {
  const { page, sees, tells, asked } = await confirm();
  await tells('₹149');
  await tells('No OvidSi line');
  await page.getByRole('button', { name: /^Pay/ }).click();
  await sees('Ananya and Rohan is Pro');
  await tells('pay_Test789');
  assert.equal(await page.getByRole('link', { name: 'Open the page' }).getAttribute('href'), 'https://ananya-rohan.ovidsi.com');
  assert.deepEqual(asked.find(({ key }) => key === 'POST /v1/orders').body, { invitationId: 'inv1' });
  assert.deepEqual(asked.find(({ key }) => key === 'POST /v1/payments/verify').body, { orderId: 'order_Test123', paymentId: 'pay_Test789', signature: 'a'.repeat(64) });
  const options = await page.evaluate(() => ({ key: window.razorpayOptions.key, order: window.razorpayOptions.order_id, amount: window.razorpayOptions.amount }));
  assert.deepEqual(options, { key: 'rzp_test_demo', order: 'order_Test123', amount: 14900 });
});

test('Firebase and Razorpay are loaded only when they are needed', async () => {
  const hosts = [];
  const { page, context, origin } = await open('/');
  context.on('request', (request) => hosts.push(request.url()));
  for (const path of ['/', '/help', '/privacy', '/refunds']) await page.goto(origin + path);
  assert.ok(!hosts.some((url) => /firebase|razorpay|google/.test(url)));
  await page.goto(`${origin}/unlock`);
  await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
  assert.ok(hosts.some((url) => /\/_a\/site\/firebase-/.test(url)));
  assert.ok(!hosts.some((url) => /razorpay/.test(url)));
});

test('without keys the page says that it is not available yet', async () => {
  const { sees, page } = await open('/unlock', { world: { config: { firebase: null, razorpayKeyId: '', price: {} } } });
  await sees('Not available yet');
  assert.equal(await page.getByRole('textbox').count(), 0);
  await (await open('/unlock', { world: { config: { firebase: { apiKey: 'a', appId: 'b', projectId: 'c', authDomain: 'd' }, razorpayKeyId: '', price: {} } } })).sees('Not available yet');
});

test('a server that has no settings yet means the same', async () => {
  const fail = { 'GET /v1/site-config': [404, 'not_found', 'There is nothing at this address.'] };
  for (const [path, title] of [['/unlock', 'Not available yet'], ['/account', 'Not available yet'], ['/delete-account', 'Not available here yet']]) {
    await (await open(path, { world: { fail } })).sees(title);
  }
});

test('a wrong password is explained and can be corrected', async () => {
  const { page, tells, sees } = await open('/unlock');
  await signIn(page, 'wrong');
  await tells('The email or the password is not right.');
  await signIn(page);
  await sees('Choose a page');
});

test('somebody without pages is told what to do first', async () => {
  const { page, sees } = await open('/unlock', { world: { pages: [] } });
  await signIn(page);
  await sees('No pages yet');
});

test('a page that is Pro already cannot be paid for again', async () => {
  const { page, sees } = await open('/unlock');
  await signIn(page);
  await sees('Choose a page');
  assert.equal(await page.getByRole('button', { name: /Meera and Arjun/ }).count(), 0);
});

test('closing the payment changes nothing and allows another try', async () => {
  const { page, sees, asked } = await pay({ razorpay: 'closed' });
  await sees('You closed the payment');
  assert.ok(!asked.some(({ key }) => key === 'POST /v1/payments/verify'));
  await page.getByRole('button', { name: 'Back to the payment' }).click();
  await page.getByRole('button', { name: /^Pay/ }).waitFor();
});

test('a refused payment says why', async () => {
  const { sees, tells } = await pay({ razorpay: 'failed' });
  await sees('The payment did not go through');
  await tells('Your bank did not approve the payment');
});

test('a payment that is confirmed late becomes a success by itself', async () => {
  const { sees } = await pay({ verify: ['confirming', 'confirming', 'paid'] });
  await sees('Confirming your payment');
  await sees('Ananya and Rohan is Pro');
});

test('a payment the server does not accept never looks like a success', async () => {
  const { sees, tells } = await pay({ verify: ['bad'] });
  await sees('We could not confirm this payment');
  await tells('Please do not pay again.');
  await tells('pay_Test789');
});

test('Razorpay that does not load and a server that refuses are both explained', async () => {
  const blocked = await pay({ razorpay: 'missing' });
  await blocked.tells('Razorpay could not be opened.');
  const busy = await pay({ fail: { 'POST /v1/orders': [503, 'payments_unavailable', 'Payments are not available at the moment.'] } });
  await busy.sees('Not available yet');
});

test('a link from the account area opens the right page at once', async () => {
  const { page, sees } = await open('/unlock?page=inv2');
  await signIn(page);
  await sees('Kabir');
});
