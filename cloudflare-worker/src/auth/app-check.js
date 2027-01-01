// Whether the request comes from our own app (Firebase App Check).

import { ApiError } from '../http.js';
import { KeySet, verifyJwt } from './jwt.js';

const KEYS = new KeySet('https://firebaseappcheck.googleapis.com/v1/jwks', 6 * 3600);

async function isOurApp(request, env) {
  const number = env.FIREBASE_PROJECT_NUMBER;
  const token = request.headers.get('x-firebase-appcheck');
  if (!number || !token) return false;
  const claims = await verifyJwt(token, KEYS, { issuer: `https://firebaseappcheck.googleapis.com/${number}`, audience: `projects/${number}` });
  const apps = (env.FIREBASE_APP_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  return Boolean(claims) && (!apps.length || apps.includes(claims.sub));
}

/** APP_CHECK is 'off', 'monitor' (log only) or 'enforce'. */
export async function checkApp(request, env) {
  if (env.APP_CHECK !== 'monitor' && env.APP_CHECK !== 'enforce') return;
  if (env.APP_CHECK === 'enforce') {
    if (!(await isOurApp(request, env))) throw new ApiError(401, 'app_check_failed', 'Please update the app and try again.');
    return;
  }
  const ours = await isOurApp(request, env).catch(() => false);
  if (!ours) console.warn('app check: no valid token', new URL(request.url).pathname);
}
