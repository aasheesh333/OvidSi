// Removes a person's sign-in.

import { getAccessToken } from './token.js';

export async function deleteAuthUser(uid, env) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:delete`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await getAccessToken(env)}`, 'content-type': 'application/json' },
    body: JSON.stringify({ localId: uid }),
  });
  if (response.ok) return;
  const { error } = await response.json().catch(() => ({}));
  if (!/USER_NOT_FOUND/.test(error?.message ?? '')) throw new Error(`delete sign-in ${response.status}`);
}
