// A pretend OvidSi API, Google sign-in and Razorpay. Nothing here leaves the machine.

export const PRICE = { amount: 14900, currency: 'INR' };
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const seconds = () => Math.floor(Date.now() / 1000);
const token = (uid, signedInAt) => `${part({ alg: 'RS256' })}.${part({ sub: uid, user_id: uid, iat: seconds(), exp: seconds() + 3600, auth_time: signedInAt })}.c2lnbmF0dXJl`;
const error = (status, code, message) => Response.json({ error: { code, message } }, { status });

const page = (id, over) => ({ invitationId: id, title: 'Ananya and Rohan', occasion: 'wedding', date: '2027-12-18', templateId: 'sacred_mandir_classic', templateName: 'Sacred Mandir Classic', unlocked: false, status: 'live', live: true, slug: 'ananya-rohan', url: 'https://ananya-rohan.ovidsi.com', signature: true, views: 340, ...over });
export const PAGES = () => [
  page('inv1'),
  page('inv2', { title: 'Kabir', occasion: 'birthday', date: '2027-08-09', templateId: 'gubbara_gali', templateName: 'Gubbara Gali', status: 'draft', live: false, slug: '', url: '', views: 0 }),
  page('inv3', { title: 'Meera and Arjun', date: '2028-02-06', templateId: 'chandni_mahal', templateName: 'Chandni Mahal', unlocked: true, status: 'down', live: false, slug: 'meera-arjun', url: '', signature: false, views: 90 }),
];
const GUESTS = () => [
  ['Kavita Rao', true, 4, 'So happy for you both. We land on the 17th and will come straight to the mehendi.'],
  ['Imran and Farah', true, 2, ''],
  ['दादी जी', true, 1, 'बहुत बहुत आशीर्वाद'],
  ['=HYPERLINK("http://x")', false, 1, 'Sending love from Toronto, we are sorry to miss it.'],
].map(([guestName, attending, guestCount, message], i) => ({ id: `g${i}`, guestName, attending, guestCount, message, createdAt: new Date(Date.UTC(2027, 10, 20 - i, 9, 30)).toISOString() }));

/** state can be changed by a test at any time. asked: every API call in order. */
export function makeWorld(over = {}) {
  const state = {
    config: { firebase: { apiKey: 'demo-key', appId: '1:1:web:1', projectId: 'ovidsi-app', authDomain: 'ovidsi-app.firebaseapp.com' }, razorpayKeyId: 'rzp_test_demo', price: PRICE },
    pages: PAGES(), proActive: false, guests: GUESTS(), fail: {},
    account: { displayName: 'Ananya', email: 'ananya@example.com', pro: false, unlockedTemplateIds: ['temple_border_silk', 'kailash_divine_union'], emailUpdates: false },
    orders: [
      { orderId: 'order_Nb3Yk81pQz', invitationId: 'inv3', pageName: 'Meera and Arjun', ...PRICE, status: 'paid', paymentId: 'pay_Nb3Zq72LmA', createdAt: '2027-11-02T10:12:00.000Z' },
      { orderId: 'order_Mz1Pq09aBc', invitationId: 'inv1', pageName: 'Ananya and Rohan', ...PRICE, status: 'created', paymentId: '', createdAt: '2027-10-30T18:40:00.000Z' },
    ],
    /** What POST /v1/payments/verify says, one after the other; the last one stays. */
    verify: ['paid'], razorpay: 'paid', signedInAt: seconds(), deleted: false, deleteSteps: 1, providers: ['password'], ...over,
  };
  const asked = [];

  const routes = {
    'GET /v1/site-config': () => state.config,
    'GET /v1/me/pages': () => ({ price: PRICE, proActive: state.proActive, pages: state.pages }),
    'GET /v1/me/account': () => state.account,
    'POST /v1/me/account': (body) => Object.assign(state.account, body),
    'GET /v1/me/orders': () => state.orders,
    'POST /v1/me/sign-out': () => ({ signedOut: true }),
    'POST /v1/orders': () => ({ orderId: 'order_Test123', ...PRICE, keyId: state.config.razorpayKeyId }),
    'POST /v1/payments/verify': (body) => {
      const status = state.verify.length > 1 ? state.verify.shift() : state.verify[0];
      if (status === 'bad') return error(400, 'bad_signature', 'This payment could not be confirmed.');
      if (status === 'paid') {
        state.pages[0].unlocked = true;
        state.orders.unshift({ orderId: body.orderId, invitationId: 'inv1', pageName: 'Ananya and Rohan', ...PRICE, status: 'paid', paymentId: body.paymentId, createdAt: new Date().toISOString() });
      }
      return Response.json({ status, invitationId: 'inv1' }, { status: status === 'paid' ? 200 : 202 });
    },
    'POST /v1/account/delete': () => {
      state.deleteSteps -= 1;
      if (state.deleteSteps > 0) return error(503, 'not_finished', 'Your account is being deleted, but there is more to remove. Please ask once more.');
      state.deleted = true;
      return { deleted: true };
    },
  };
  async function api(request) {
    const { pathname, search } = new URL(request.url);
    const key = `${request.method} ${pathname}`;
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : undefined;
    asked.push({ key: key + search, body });
    if (state.fail[key]) return error(...state.fail[key]);
    if (key !== 'GET /v1/site-config' && !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(request.headers.get('authorization') ?? '')) return error(401, 'sign_in_required', 'Please sign in again.');
    const id = /^\/v1\/me\/pages\/([^/]+)\/(live|rsvps)$/.exec(pathname);
    if (id?.[2] === 'rsvps') return Response.json({ rsvps: id[1] === 'inv1' ? state.guests : [], next: '' });
    if (id) {
      const changed = state.pages.find((candidate) => candidate.invitationId === id[1]);
      Object.assign(changed, { status: body.live ? 'live' : 'down', live: body.live, url: body.live ? `https://${changed.slug}.ovidsi.com` : '' });
      return Response.json({ status: changed.status, slug: changed.slug, url: changed.url });
    }
    if (!routes[key]) return error(404, 'not_found', 'There is nothing at this address.');
    const answer = routes[key](body);
    return answer instanceof Response ? answer : Response.json(answer);
  }

  /** Stands in for Google's servers and for Razorpay's script. */
  async function connect(context) {
    const uid = 'person1';
    const reply = (route, body, status = 200) => route.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } });
    const pass = () => ({ idToken: token(uid, state.signedInAt), refreshToken: 'refresh', expiresIn: '3600', localId: uid, email: 'ananya@example.com', registered: true });
    await context.route('https://identitytoolkit.googleapis.com/**', (route) => {
      const url = route.request().url();
      asked.push({ key: `google ${/accounts:(\w+)/.exec(url)?.[1] ?? new URL(url).pathname}`, body: route.request().postDataJSON() });
      if (url.includes('signInWithPassword')) {
        if (route.request().postDataJSON().password !== 'right-password') return reply(route, { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400);
        state.signedInAt = seconds();
        return reply(route, pass());
      }
      if (url.includes('accounts:lookup')) return reply(route, { users: [{ localId: uid, email: 'ananya@example.com', displayName: 'Ananya', emailVerified: true, lastLoginAt: String(Date.now()), createdAt: '1790000000000', providerUserInfo: state.providers.map((providerId) => ({ providerId, rawId: uid, email: 'ananya@example.com', displayName: 'Ananya' })) }] });
      if (url.includes('sendOobCode')) return reply(route, { email: 'ananya@example.com' });
      return reply(route, {});
    });
    await context.route('https://securetoken.googleapis.com/**', (route) => {
      const pass = token(uid, state.signedInAt);
      return reply(route, { access_token: pass, id_token: pass, refresh_token: 'refresh', expires_in: '3600', user_id: uid });
    });
    await context.route('https://checkout.razorpay.com/**', (route) => (state.razorpay === 'missing' ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: `(${fakeRazorpay})(${JSON.stringify(state.razorpay)})` })));
    await context.route(/^https:\/\/(?!checkout\.razorpay|identitytoolkit|securetoken)/, (route) => route.abort());
  }
  return { state, asked, api, connect };
}

/** Runs in the browser. Only the parts of Razorpay's object that the website uses. */
function fakeRazorpay(ends) {
  window.Razorpay = class {
    constructor(options) { this.options = options; window.razorpayOptions = options; this.on = (name, tell) => { this.failed = tell; }; }
    open() {
      const { options } = this;
      setTimeout(() => {
        if (ends === 'paid') { options.handler({ razorpay_payment_id: 'pay_Test789', razorpay_order_id: options.order_id, razorpay_signature: 'a'.repeat(64) }); return; }
        if (ends === 'failed') this.failed({ error: { description: 'Your bank did not approve the payment', reason: 'payment_failed' } });
        options.modal.ondismiss();
      }, 60);
    }
  };
}

/** Signs in with the form that is on the page. */
export async function signIn(page, password = 'right-password') {
  await page.getByLabel('Email').fill('ananya@example.com');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
