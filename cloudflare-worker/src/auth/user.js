// Who is asking: the Firebase ID token.

import { ApiError, isId } from '../http.js';
import { KeySet, verifyJwt } from './jwt.js';

const KEYS = new KeySet('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', 6 * 3600);
const RECENT_SECONDS = 5 * 60;

/** { uid, authTime, emailConfirmed } or a 401. */
export async function requireUser(request, env) {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  const project = env.FIREBASE_PROJECT_ID;
  const claims = token && (await verifyJwt(token, KEYS, { issuer: `https://securetoken.google.com/${project}`, audience: project }));
  const now = Date.now() / 1000;
  if (!claims || !isId(claims.sub) || !(claims.auth_time <= now + 60)) throw new ApiError(401, 'sign_in_required', 'Please sign in again.');
  return { uid: claims.sub, authTime: claims.auth_time, emailConfirmed: claims.email_verified === true };
}

/** For actions that cannot be undone, a phone left unlocked must not be enough. */
export function requireRecentSignIn(user) {
  if (Date.now() / 1000 - user.authTime > RECENT_SECONDS) {
    throw new ApiError(401, 'recent_sign_in_required', 'For your safety, please sign in once more and try again.');
  }
}
