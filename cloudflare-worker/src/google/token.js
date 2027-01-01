// The service account's access token, made from the two Firebase secrets.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit';
const encoder = new TextEncoder();
const b64url = (bytes) => new Uint8Array(bytes).toBase64({ alphabet: 'base64url', omitPadding: true });

let memo = null;
let pending = null;

async function signAssertion(email, pem, now) {
  const der = Uint8Array.fromBase64(pem.replace(/\\n/g, '\n').replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/[\s"]/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const part = (value) => b64url(encoder.encode(JSON.stringify(value)));
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  return `${unsigned}.${b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(unsigned)))}`;
}

async function exchange(env) {
  const { FIREBASE_CLIENT_EMAIL: email, FIREBASE_PRIVATE_KEY: pem } = env;
  if (!email || !pem) throw new Error('FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY is not set');
  const now = Math.floor(Date.now() / 1000);
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await signAssertion(email, pem, now) }),
  });
  if (!response.ok) throw new Error(`service account token ${response.status}`);
  const { access_token: token, expires_in: seconds } = await response.json();
  memo = { token, email, expiresAt: now + seconds };
  return token;
}

/** Kept for the life of the isolate and renewed five minutes early. */
export async function getAccessToken(env) {
  if (memo && memo.email === env.FIREBASE_CLIENT_EMAIL && memo.expiresAt - 300 > Date.now() / 1000) return memo.token;
  pending ??= exchange(env).finally(() => { pending = null; });
  return pending;
}
