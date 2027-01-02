import { secp256k1 } from '@noble/curves/secp256k1.js';
import { beforeEach, expect, it } from 'vitest';
import { api, b64url, db, env, http, HttpResponse, invitation, network, read, startPublish } from './helpers.js';
import { derToRaw, verifyCallback } from '../src/admob.js';
import { patch } from '../src/google/firestore.js';
import { deploy } from '../src/publish.js';

// The public test key pair of Google's own verifier (tink-java-apps, RewardedAdsVerifierTest). Not used in production.
const PUBLIC = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEPYnHwS8uegWAewQtlxizmLFynwHcxRT1PK07cDA6/C4sXrVI1SzZCUx8U8S0LjMrT6ird/VW7be3Mz6t/srtRQ==';
const PRIVATE = 'MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgZj/Dldxz8fvKVF5OTeAtK6tY3G1McmvhMppe6ayW6GahRANCAAQ9icfBLy56BYB7BC2XGLOYsXKfAdzFFPU8rTtwMDr8LixetUjVLNkJTHxTxLQuMytPqKt39Vbtt7czPq3+yu1F';
const KEY_ID = '2147483648';
const OTHER_CURVE_ID = '3901585526';
const secret = secp256k1.utils.randomSecretKey();
const otherCurve = Uint8Array.fromHex(`3056301006072a8648ce3d020106052b8104000a034200${secp256k1.Point.fromBytes(secp256k1.getPublicKey(secret)).toHex(false)}`).toBase64();
const signer = await crypto.subtle.importKey('pkcs8', Uint8Array.fromBase64(PRIVATE), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
const bytes = (text) => new TextEncoder().encode(text);

const toDer = (raw) => {
  const integer = (number) => {
    const short = number.slice(number.findIndex((byte, i) => byte || i === 31));
    const body = short[0] & 0x80 ? [0, ...short] : [...short];
    return [2, body.length, ...body];
  };
  const body = [...integer(raw.slice(0, 32)), ...integer(raw.slice(32))];
  return new Uint8Array([0x30, body.length, ...body]);
};
const sign = async (query) => b64url(toDer(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, bytes(decodeURIComponent(query))))));
const queryOf = (over = {}) => Object.entries({
  ad_network: '5450213213286189855', ad_unit: '2747237135', custom_data: 'intent', reward_amount: '1', reward_item: 'deploy', timestamp: '1798830000000', transaction_id: crypto.randomUUID().replaceAll('-', ''), ...over,
}).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}=${value}`).join('&');
const pathOf = async (query, { signature, key = KEY_ID } = {}) => `/v1/ads/ssv?${query}&signature=${signature ?? await sign(query)}&key_id=${key}`;
const callback = async (over, options) => api('GET', await pathOf(queryOf(over), options));

beforeEach(() => network.use(http.get('https://www.gstatic.com/admob/reward/verifier-keys.json', () => HttpResponse.json({ keys: [{ keyId: Number(KEY_ID), base64: PUBLIC, pem: '' }, { keyId: Number(OTHER_CURVE_ID), base64: otherCurve, pem: '' }] }))));

async function pendingIntent() {
  const inv = await invitation();
  const { body } = await startPublish(inv);
  return { ...inv, intentId: body.intentId };
}
const rewarded = async (intentId) => (await read(db.intent(intentId))).rewarded;

/** Production: the word of the app is not enough. */
const deployStrictly = (uid, body) => deploy({ db, env: { ...env, AD_VERIFICATION: 'ssv' }, url: new URL('https://ovidsi.com/v1/deploy'), user: { uid }, body });

it('publishes in production only after AdMob\'s own word', async () => {
  const { uid, slug, intentId } = await pendingIntent();
  expect(await deployStrictly(uid, { intentId, adWatched: true })).toEqual([{ status: 'waiting_for_reward' }, 202]);
  const answer = await callback({ custom_data: intentId, user_id: uid });
  expect([answer.status, answer.body]).toEqual([200, 'rewarded']);
  expect(await deployStrictly(uid, { intentId, adWatched: true })).toMatchObject({ slug, watermark: true });
});

it('counts a callback once, however often it comes', async () => {
  const [first, second] = [await pendingIntent(), await pendingIntent()];
  const transaction = crypto.randomUUID().replaceAll('-', '');
  const path = await pathOf(queryOf({ custom_data: first.intentId, transaction_id: transaction }));
  const answers = await Promise.all(Array.from({ length: 5 }, () => api('GET', path)));
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200]);
  expect(answers.filter(({ body }) => body === 'rewarded')).toHaveLength(1);
  // The same ad cannot pay for another page.
  expect((await callback({ custom_data: second.intentId, transaction_id: transaction })).body).toBe('already counted');
  expect(await rewarded(second.intentId)).toBe(false);
  const kept = await read(db.reward(transaction));
  expect(kept).toEqual({ intentId: first.intentId, adUnit: '2747237135', createdAt: expect.any(Date), expiresAt: expect.any(Date) });
  // Google repeats a callback for a few seconds, so the record is not kept for ever: the daily job removes it.
  expect(kept.expiresAt - kept.createdAt).toBe(2 * 86_400_000);
});

it('accepts a genuine callback for something else without giving a reward', async () => {
  const { uid, intentId } = await pendingIntent();
  for (const over of [{ ad_unit: '1234567890' }, { user_id: 'someone-else' }, { custom_data: 'no-such-intent' }, { custom_data: undefined }, { transaction_id: 'a.b' }]) {
    const answer = await callback({ custom_data: intentId, user_id: uid, ...over });
    expect([answer.status, answer.body === 'rewarded'], JSON.stringify(over)).toEqual([200, false]);
  }
  expect(await rewarded(intentId)).toBe(false);
});

it('gives nothing for an intent that has expired, whether it was cleaned up yet or not', async () => {
  const { uid, intentId } = await pendingIntent();
  await db.commit([patch(db.intent(intentId), { expiresAt: new Date(Date.now() - 1000) })]);
  const answer = await callback({ custom_data: intentId, user_id: uid });
  expect([answer.status, answer.body]).toEqual([200, 'unknown intent']);
  expect(await rewarded(intentId)).toBe(false);
});

it('refuses forged and altered callbacks', async () => {
  const { intentId } = await pendingIntent();
  const query = queryOf({ custom_data: intentId });
  const signature = await sign(query);
  const bad = [
    await pathOf(query.replace('reward_amount=1', 'reward_amount=2'), { signature }),
    await pathOf(query, { signature: await sign(queryOf()) }),
    await pathOf(query, { signature: 'AAAA' }),
    await pathOf(query, { key: '1' }),
    `${await pathOf(query)}&user_id=x`,
    await pathOf(`${query}&custom_data=again`),
    await pathOf(queryOf({ custom_data: `${intentId}%26ad_unit%3D2747237135` })),
    await pathOf(`${query}&extra=1`),
    await pathOf(`${query}&user_id=%E0%A4%A`, { signature }),
    `/v1/ads/ssv?${query}`,
    '/v1/ads/ssv',
  ];
  for (const path of bad) expect((await api('GET', path)).status, path).toBe(403);
  expect(await rewarded(intentId)).toBe(false);
});

it('reads every shape of signature, on both of Google\'s curves', async () => {
  for (let i = 0; i < 200; i += 1) {
    const query = queryOf({ custom_data: `n${i}`, reward_item: 'Free%20page' });
    expect((await verifyCallback(`https://ovidsi.com${await pathOf(query)}`))?.reward_item, String(i)).toBe('Free page');
  }
  const query = queryOf({ custom_data: 'other-curve' });
  const signature = b64url(secp256k1.sign(bytes(query), secret, { format: 'der', lowS: false }));
  expect(await verifyCallback(`https://ovidsi.com${await pathOf(query, { signature, key: OTHER_CURVE_ID })}`)).toMatchObject({ custom_data: 'other-curve' });
  expect(await verifyCallback(`https://ovidsi.com${await pathOf(`${query}&user_id=x`, { signature, key: OTHER_CURVE_ID })}`)).toBeNull();
  for (const broken of [[], [0x30], [0x30, 0], [0x30, 6, 2, 1, 1, 2, 9, 1], [0x31, 6, 2, 1, 1, 2, 1, 1], [0x30, 6, 2, 1, 1, 3, 1, 1]]) expect(derToRaw(new Uint8Array(broken))).toBeNull();
});

it('asks Google to call again when something is down on our side', async () => {
  const { intentId } = await pendingIntent();
  const path = await pathOf(queryOf({ custom_data: intentId }));
  network.use(http.all(`${env.FIRESTORE_EMULATOR}/*`, () => HttpResponse.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 })));
  expect((await api('GET', path)).status).toBe(503);
});
