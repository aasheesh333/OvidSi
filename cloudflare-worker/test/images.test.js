import { expect, it } from 'vitest';
import { api, db, edit, invitation, publish, put, unique, visit } from './helpers.js';
import { create } from '../src/google/firestore.js';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9]);
const WEBP = new Uint8Array([...new TextEncoder().encode('RIFF'), 9, 0, 0, 0, ...new TextEncoder().encode('WEBPVP8 ')]);
const textBytes = (value) => new TextEncoder().encode(value);
const upload = (user, body, headers) => api('POST', '/v1/photos', { user, body, headers });
const sized = (size) => { const bytes = new Uint8Array(size); bytes.set(JPEG); return bytes; };

it('stores the three kinds of picture and gives back the same bytes, on the page\'s own address too', async () => {
  const inv = await invitation();
  for (const [bytes, type] of [[JPEG, 'image/jpeg'], [PNG, 'image/png'], [WEBP, 'image/webp']]) {
    const { status, body } = await upload(inv.uid, bytes, { 'content-type': 'text/html' });
    expect([status, body.id]).toEqual([201, expect.stringMatching(/^[\w-]{22}$/)]);
    for (const path of [`https://ovidsi.com/v1/photos/${body.id}`, `https://${inv.slug}.ovidsi.com/v1/photos/${body.id}`]) {
      const response = await fetchBytes(path);
      expect(response).toEqual({ type, bytes: [...bytes], sniff: 'nosniff', policy: "default-src 'none'; sandbox" });
    }
  }
});

async function fetchBytes(address) {
  const { send } = await import('./helpers.js');
  const response = await send(address);
  return { type: response.headers.get('content-type'), bytes: [...new Uint8Array(await response.arrayBuffer())], sniff: response.headers.get('x-content-type-options'), policy: response.headers.get('content-security-policy') };
}

it('refuses what is not a picture, whatever it claims to be', async () => {
  for (const body of [textBytes('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), textBytes('<html>'), textBytes('GIF89a....'), textBytes('RIFFxxxxWAVE'), new Uint8Array(0)]) {
    const answer = await upload('someone', body, { 'content-type': 'image/jpeg' });
    expect([answer.status, answer.body.error.code]).toEqual([415, 'not_an_image']);
  }
  expect((await api('POST', '/v1/photos', { body: JPEG })).status).toBe(401);
});

it('takes 400 KB and not a byte more, also when the size is not announced', async () => {
  const user = unique('user');
  expect((await upload(user, sized(400 * 1024))).status).toBe(201);
  expect((await upload(user, sized(400 * 1024 + 1))).status).toBe(413);
  const { send, idToken } = await import('./helpers.js');
  const stream = new ReadableStream({ start(c) { for (let i = 0; i < 9; i += 1) c.enqueue(sized(50 * 1024)); c.close(); } });
  const response = await send('https://ovidsi.com/v1/photos', { method: 'POST', body: stream, duplex: 'half', headers: { authorization: `Bearer ${await idToken(user)}` } });
  expect(response.status).toBe(413);
});

it('keeps 24 photos for an account, even when many arrive together', async () => {
  const user = unique('user');
  await db.commit(Array.from({ length: 22 }, (_, i) => create(db.photo(`${user}-${i}`), { userId: user, mime: 'image/jpeg', bytes: JPEG, createdAt: new Date() })));
  const results = await Promise.all(Array.from({ length: 6 }, () => upload(user, JPEG)));
  expect(results.filter((r) => r.status === 201).length).toBeLessThanOrEqual(2);
  expect(await db.count({ from: 'site_photos', where: { userId: user } })).toBeLessThanOrEqual(24);
  await put(db.photo(`${user}-x`), { userId: user, mime: 'image/jpeg', bytes: JPEG, createdAt: new Date() });
  await put(db.photo(`${user}-y`), { userId: user, mime: 'image/jpeg', bytes: JPEG, createdAt: new Date() });
  expect((await upload(user, JPEG)).body.error.code).toBe('too_many_photos');
});

it('lets only the owner delete a photo, and then it is gone', async () => {
  const user = unique('user');
  const { body: { id } } = await upload(user, PNG);
  expect((await api('GET', `/v1/photos/${id}`)).status).toBe(200);
  expect((await api('DELETE', `/v1/photos/${id}`, { user: unique('user') })).status).toBe(404);
  expect((await api('GET', `/v1/photos/${id}`)).status).toBe(200);
  expect((await api('DELETE', `/v1/photos/${id}`, { user })).body).toEqual({ id });
  expect((await api('GET', `/v1/photos/${id}`)).status).toBe(404);
  expect((await api('DELETE', `/v1/photos/${id}`, { user })).status).toBe(404);
});

it('shows the owner\'s photos on the page', async () => {
  const inv = await invitation();
  const { body: { id } } = await upload(inv.uid, JPEG);
  await edit(inv, { photos: [id], cover: id });
  expect((await publish(inv)).status).toBe(200);
  expect(await (await visit(inv.slug)).text()).toContain(`src="/v1/photos/${id}"`);
});

it('serves art from the admin panel for a long time, and only when it is a picture', async () => {
  const [good, bad] = [unique('asset'), unique('asset')];
  await put(db.templateAsset(good), { mime: 'image/webp', bytes: WEBP, width: 1, height: 1, createdBy: 'a', createdAt: new Date() });
  await put(db.templateAsset(bad), { mime: 'image/png', bytes: textBytes('<svg onload="alert(1)"/>'), createdBy: 'a', createdAt: new Date() });
  const answer = await api('GET', `/v1/assets/${good}`);
  expect([answer.status, answer.headers.get('content-type'), answer.headers.get('cache-control')]).toEqual([200, 'image/webp', 'public, max-age=2592000']);
  expect((await api('GET', `/v1/assets/${bad}`)).status).toBe(404);
  expect((await api('GET', '/v1/assets/nothing')).status).toBe(404);
  expect((await api('GET', '/v1/assets/a%2Fb')).status).toBe(404);
});
