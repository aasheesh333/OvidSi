import { describe, expect, it, vi } from 'vitest';
import { checkApp } from '../src/auth/app-check.js';
import { api, env, http, HttpResponse, idToken, network, seconds, signToken, unique, WEBSITE } from './helpers.js';
import { getAccessToken } from '../src/google/token.js';

const slugCall = (authorization) => api('GET', '/v1/slug/some-name', { headers: authorization ? { authorization } : {} });

describe('sign-in', () => {
  it('accepts a real token', async () => {
    expect((await slugCall(`Bearer ${await idToken('someone')}`)).status).toBe(200);
  });

  it('refuses everything else with one clear error', async () => {
    const now = seconds();
    const bad = [
      undefined, 'Bearer', 'Bearer a.b', 'Bearer a.b.c', 'Basic abc',
      `Bearer ${await idToken('someone', {}, { forged: true })}`,
      ...await Promise.all([{ aud: 'another-project' }, { iss: 'https://securetoken.google.com/another' }, { sub: '' }, { sub: 'a/b' }, { exp: now - 120 }, { exp: undefined }, { iat: now + 900 }, { auth_time: now + 900 }]
        .map(async (claims) => `Bearer ${await idToken('someone', claims)}`)),
      ...await Promise.all([{ alg: 'none' }, { alg: 'HS256' }, { kid: 'other' }].map(async (header) => `Bearer ${await idToken('someone', {}, { header })}`)),
    ];
    for (const authorization of bad) {
      const { status, body } = await slugCall(authorization);
      expect(status, authorization).toBe(401);
      expect(body).toEqual({ error: { code: 'sign_in_required', message: 'Please sign in again.' } });
    }
  });

  it('does not accept a token whose claims were swapped', async () => {
    const [head, , signature] = (await idToken('someone')).split('.');
    const [, claims] = (await idToken('someone-else')).split('.');
    expect((await slugCall(`Bearer ${head}.${claims}.${signature}`)).status).toBe(401);
  });
});

describe('app check', () => {
  const token = (claims = {}, options) => signToken({
    iss: 'https://firebaseappcheck.googleapis.com/123456789', aud: ['projects/123456789', 'projects/demo-ovidsi'], sub: '1:123456789:android:abc', iat: seconds() - 5, exp: seconds() + 600, ...claims,
  }, options);
  const ask = async (value, over) => checkApp(new Request('https://ovidsi.com/v1/deploy', { headers: value ? { 'x-firebase-appcheck': value } : {} }), { ...env, APP_CHECK: 'enforce', ...over });

  it('lets our app through and nobody else when enforced', async () => {
    await expect(ask(await token())).resolves.toBeUndefined();
    await expect(ask(await token(), { FIREBASE_APP_IDS: '1:123456789:android:abc, 1:123456789:ios:def' })).resolves.toBeUndefined();
    const refused = { status: 401, code: 'app_check_failed' };
    await expect(ask()).rejects.toMatchObject(refused);
    await expect(ask('junk')).rejects.toMatchObject(refused);
    await expect(ask(await token({}, { forged: true }))).rejects.toMatchObject(refused);
    await expect(ask(await token({ aud: ['projects/1'] }))).rejects.toMatchObject(refused);
    await expect(ask(await token({ exp: seconds() - 120 }))).rejects.toMatchObject(refused);
    await expect(ask(await token(), { FIREBASE_APP_IDS: '1:123456789:ios:def' })).rejects.toMatchObject(refused);
    await expect(ask(await token(), { FIREBASE_PROJECT_NUMBER: '' })).rejects.toMatchObject(refused);
  });

  it('only logs when monitoring, and does nothing when off', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(ask('junk', { APP_CHECK: 'monitor' })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
    await expect(ask('junk', { APP_CHECK: 'off' })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('the API as a whole', () => {
  it('answers our own websites and no other origin', async () => {
    const from = (origin, method = 'GET') => api(method, '/v1/health', { headers: { origin } });
    for (const origin of ['https://ovidsi.com', 'https://www.ovidsi.com', 'https://admin.ovidsi.com']) {
      expect((await from(origin)).headers.get('access-control-allow-origin')).toBe(origin);
      expect((await from(origin, 'OPTIONS')).status).toBe(204);
    }
    for (const origin of ['https://asha-rohan.ovidsi.com', 'https://evil.com', 'http://ovidsi.com', 'null']) {
      expect((await from(origin)).headers.get('access-control-allow-origin'), origin).toBeNull();
      expect((await from(origin, 'OPTIONS')).status).toBe(403);
    }
  });

  it('keeps website calls to the website', async () => {
    const user = unique('user');
    expect((await api('GET', '/v1/me/pages', { user })).status).toBe(403);
    expect((await api('GET', '/v1/me/pages', { user, headers: { origin: 'https://asha-rohan.ovidsi.com' } })).status).toBe(403);
    expect((await api('GET', '/v1/me/pages', { user, ...WEBSITE })).status).toBe(200);
    expect((await api('GET', '/v1/me/pages', { user, host: 'https://ovidsi.com', headers: { 'sec-fetch-site': 'same-origin' } })).status).toBe(200);
    expect((await api('GET', '/v1/me/pages', { user, host: 'https://x.workers.dev', headers: { origin: 'https://x.workers.dev' } })).status).toBe(200);
    expect((await api('GET', '/v1/me/pages', { user, headers: { origin: 'https://x.workers.dev' } })).status).toBe(403);
  });

  it('has the same shape for every error', async () => {
    expect((await api('GET', '/v1/nothing')).body.error.code).toBe('not_found');
    const wrong = await api('PUT', '/v1/photos/abc');
    expect([wrong.status, wrong.headers.get('allow')]).toEqual([405, 'GET, DELETE']);
    expect((await api('POST', '/v1/deploy/intent', { user: 'u', body: '{' })).body.error.code).toBe('bad_request');
    expect((await api('POST', '/v1/deploy/intent', { user: 'u', body: '[]' })).status).toBe(400);
    expect((await api('POST', '/v1/deploy/intent', { user: 'u', body: { invitationId: '../x' } })).status).toBe(400);
    expect((await api('POST', '/v1/deploy/intent', { user: 'u', body: { invitationId: 'x'.repeat(9000) } })).status).toBe(413);
    expect((await api('GET', '/v1/slug/%E0%A4%A')).status).toBe(400);
  });

  it('slows down one person, not everybody', async () => {
    const user = unique('eager');
    let status = 200;
    // Twice the limit, because the minute may turn in between.
    for (let i = 0; i < 125 && status === 200; i += 1) ({ status } = await api('GET', '/v1/slug/ab', { user }));
    expect(status).toBe(429);
    expect((await api('GET', '/v1/me/pages', { user: unique('calm'), ...WEBSITE })).status).toBe(200);
  });

  it('reports what is not set up, by name only', async () => {
    const { body } = await api('GET', '/v1/health');
    expect(body).toEqual({ ok: false, missing: ['FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'] });
  });
});

describe('the service account', () => {
  it('signs with the key as it was pasted, and reuses the token', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
    const key = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toBase64();
    const pem = `-----BEGIN PRIVATE KEY-----\\n${key.match(/.{1,64}/g).join('\\n')}\\n-----END PRIVATE KEY-----\\n`;
    let calls = 0;
    network.use(http.post('https://oauth2.googleapis.com/token', async ({ request }) => {
      calls += 1;
      const assertion = new URLSearchParams(await request.text()).get('assertion');
      const [head, body, signature] = assertion.split('.');
      const url = { alphabet: 'base64url' };
      expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, Uint8Array.fromBase64(signature, url), new TextEncoder().encode(`${head}.${body}`))).toBe(true);
      expect(JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64(body, url)))).toMatchObject({ iss: 'worker@demo', aud: 'https://oauth2.googleapis.com/token' });
      return HttpResponse.json({ access_token: 'token-1', expires_in: 3600 });
    }));
    const account = { FIREBASE_CLIENT_EMAIL: 'worker@demo', FIREBASE_PRIVATE_KEY: pem };
    expect(await Promise.all([getAccessToken(account), getAccessToken(account)])).toEqual(['token-1', 'token-1']);
    expect(await getAccessToken(account)).toBe('token-1');
    expect(calls).toBe(1);
  });
});
