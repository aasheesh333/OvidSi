// A person's sign-in: removing it, and ending it on every device.

import { getAccessToken } from './token.js';

const ask = async (action, body, env) => fetch(`https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:${action}`, {
  method: 'POST',
  headers: { authorization: `Bearer ${await getAccessToken(env)}`, 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/** Sessions that began before now can no longer renew their token. */
export async function revokeSignIns(uid, env) {
  const response = await ask('update', { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) }, env);
  if (!response.ok) throw new Error(`end sign-ins ${response.status}`);
}

export async function deleteAuthUser(uid, env) {
  const response = await ask('delete', { localId: uid }, env);
  if (response.ok) return;
  const { error } = await response.json().catch(() => ({}));
  if (!/USER_NOT_FOUND/.test(error?.message ?? '')) throw new Error(`delete sign-in ${response.status}`);
}
