// A browser in front of the built panel, with pretend Google sign-in and the Firestore emulator behind the real rules.
// Nothing here leaves the machine.
import { createRequire } from 'node:module';
import { normalizeCategory } from '../../src/lib/engine.js';
import { prepare } from '../../src/lib/pictures.js';
import { saveTemplate } from '../../src/lib/save.js';
import { makeStore } from '../../src/lib/store.js';
import { readFiles, templateOf } from '../../src/lib/template-files.js';
import { clear, database, loadRules, ORIGIN, PEOPLE, put, read } from './emulator.mjs';
import { CONFIG, serve } from './server.mjs';
import { starter } from './zips.mjs';

const require = createRequire(import.meta.url);
function playwright() {
  try { return require('playwright'); } catch { return require('/opt/node22/lib/node_modules/playwright'); }
}

export const PASSWORD = 'right-password';
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const seconds = () => Math.floor(Date.now() / 1000);
const tokenOf = ({ sub, email, email_verified: verified }) => `${part({ alg: 'RS256', typ: 'JWT' })}.${part({
  sub, user_id: sub, email, email_verified: verified, iat: seconds(), exp: seconds() + 3600, auth_time: seconds(), aud: CONFIG.firebase.projectId,
  iss: `https://securetoken.google.com/${CONFIG.firebase.projectId}`, firebase: { identities: { email: [email] }, sign_in_provider: 'password' },
})}.c2lnbmF0dXJl`;
const bySub = (sub) => Object.values(PEOPLE).find((person) => person.sub === sub);
const subOf = (token) => JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString() || '{}').sub;

/** Stands in for Google's sign-in servers, and hands what the panel asks of Firestore to the emulator. */
async function connect(context, state) {
  const reply = (route, body, status = 200) => route.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } });
  const pass = (person) => ({ idToken: tokenOf(person), refreshToken: `refresh-${person.sub}`, expiresIn: '3600', localId: person.sub, email: person.email, registered: true });
  await context.route('https://identitytoolkit.googleapis.com/**', (route) => {
    const url = route.request().url();
    const body = route.request().postDataJSON() ?? {};
    if (url.includes('signInWithPassword')) {
      const person = Object.values(PEOPLE).find((one) => one.email === body.email);
      return person && body.password === PASSWORD ? reply(route, pass(person)) : reply(route, { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400);
    }
    if (url.includes('accounts:lookup')) {
      const person = bySub(subOf(body.idToken));
      return reply(route, { users: [{ localId: person.sub, email: person.email, emailVerified: person.email_verified, lastLoginAt: String(Date.now()), createdAt: '1790000000000', providerUserInfo: [{ providerId: 'password', rawId: person.sub, email: person.email }] }] });
    }
    if (url.includes('sendOobCode')) { state.mails.push(body); return reply(route, { email: body.email ?? 'sent' }); }
    return reply(route, {});
  });
  await context.route('https://securetoken.googleapis.com/**', (route) => {
    const person = bySub(String(new URLSearchParams(route.request().postData() ?? '').get('refresh_token')).replace('refresh-', ''));
    const token = tokenOf(person);
    return reply(route, { access_token: token, id_token: token, refresh_token: `refresh-${person.sub}`, expires_in: '3600', user_id: person.sub });
  });
  await context.route('https://firestore.googleapis.com/**', async (route) => {
    const request = route.request();
    state.asked.push(`${request.method()} ${new URL(request.url()).pathname.split('/documents')[1] ?? ''}`);
    if (state.lost?.(request)) return route.abort('internetdisconnected');
    const response = await fetch(request.url().replace('https://firestore.googleapis.com', ORIGIN), {
      method: request.method(), body: request.postDataBuffer() ?? undefined,
      headers: { 'content-type': 'application/json', ...(request.headers().authorization && { authorization: request.headers().authorization }) },
    });
    return route.fulfill({ status: response.status, body: Buffer.from(await response.arrayBuffer()), headers: { 'content-type': response.headers.get('content-type') ?? 'application/json', 'access-control-allow-origin': '*' } });
  });
  // Anything else on the internet is a mistake.
  await context.route(/^https:\/\/(?!identitytoolkit|securetoken|firestore)/, (route) => { state.strays.push(route.request().url()); return route.abort(); });
}

/**
 * makeWorld() -> { origin, state, open, close, asOwner }
 *   state.lost(request)  return true to cut the connection to the database for that request
 *   open({ person, width, path })  a page, signed in as 'owner', 'helper' or 'guest', or signed out without person
 */
export async function makeWorld({ config = CONFIG } = {}) {
  await loadRules();
  await clear();
  const state = { config, lost: null, asked: [], strays: [], mails: [], picture: async (id) => (await read(`template_assets/${id}`))?.bytes?.toUint8Array() ?? null };
  const site = await serve(state);
  const browser = await playwright().chromium.launch();
  const asOwner = makeStore(database(PEOPLE.owner), () => PEOPLE.owner.sub);

  async function open({ person, width = 1280, height = 900, path = '/', motion = 'reduce' } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion, timezoneId: 'Asia/Kolkata', deviceScaleFactor: 1 });
    await connect(context, state);
    const page = await context.newPage();
    page.troubles = [];
    page.on('pageerror', (error) => page.troubles.push(`error: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error' && !/focus-without-user-activation|Failed to load resource|internetdisconnected|ERR_INTERNET_DISCONNECTED/.test(message.text())) page.troubles.push(`console: ${message.text()}`); });
    await page.goto(`${site.origin}${path}`);
    if (person) await signIn(page, person);
    return page;
  }

  return { origin: site.origin, state, open, asOwner, close: async () => { await browser.close(); await site.close(); } };
}

export async function signIn(page, person, password = PASSWORD) {
  await page.getByLabel('Email').fill(PEOPLE[person].email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

const codec = { size: async () => ({ width: 780, height: 1120 }), webp: async (bytes) => bytes };
/** Puts a template of the starter kind into the database, as the panel itself would. */
export async function importStarter(store, { status = 'live', change = (json) => json, ...options } = {}) {
  const files = readFiles(starter(options));
  const template = change(templateOf(files));
  const { pictures } = await prepare({ template, pictures: files.pictures, codec });
  return saveTemplate({ store, template, pictures, status, existing: null });
}

export const KITTY = normalizeCategory({
  id: 'kitty', group: 'party', label: { en: 'Kitty party', hi: 'किटी पार्टी' }, icon: 'coffee', hosts: ['single'], order: 105,
  copy: {
    en: { headline: 'invites you to the kitty', lead: 'This month at', until: 'Until the cards come out', today: 'The kitty is today', invitation: 'Kitty party invitation' },
    hi: { headline: 'की किटी में आपका स्वागत है', lead: 'इस महीने', until: 'पत्ते खुलने में बचे हैं', today: 'आज किटी है', invitation: 'किटी पार्टी का निमंत्रण' },
  },
});

export { PEOPLE, put, read };
