// Checks that a rewarded ad callback was signed by AdMob. https://developers.google.com/admob/android/ssv

import { secp256k1 } from '@noble/curves/secp256k1.js';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const KEEP_KEYS = 12 * 3_600_000;
const REFETCH_AFTER = 60_000;
const SECP256K1_OID = '06052b8104000a';
const NAMES = new Set(['ad_network', 'ad_unit', 'custom_data', 'reward_amount', 'reward_item', 'timestamp', 'transaction_id', 'user_id']);
const encoder = new TextEncoder();

let cached = { keys: new Map(), at: 0 };

/** Google publishes keys on two curves. The browser's crypto knows only P-256, so the other one goes through a library. */
async function importKey(base64) {
  const spki = Uint8Array.fromBase64(base64);
  if (spki.toHex().includes(SECP256K1_OID)) {
    const point = spki.slice(-65);
    return (der, message) => secp256k1.verify(der, message, point, { format: 'der', lowS: false });
  }
  const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return async (der, message) => {
    const raw = derToRaw(der);
    return Boolean(raw) && crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, message);
  };
}

async function loadKeys() {
  const response = await fetch(KEYS_URL);
  if (!response.ok) throw new Error(`admob keys ${response.status}`);
  const { keys } = await response.json();
  cached = { keys: new Map(keys.map(({ keyId, base64 }) => [String(keyId), base64])), at: Date.now() };
}

async function keyFor(id) {
  const age = Date.now() - cached.at;
  if (age > KEEP_KEYS || (!cached.keys.has(id) && age > REFETCH_AFTER)) await loadKeys();
  return cached.keys.get(id);
}

/** SEQUENCE { INTEGER r, INTEGER s } to the 64 bytes WebCrypto wants; null when it is anything else. */
export function derToRaw(der) {
  const raw = new Uint8Array(64);
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  let at = 2;
  for (const end of [32, 64]) {
    if (der[at] !== 0x02) return null;
    let number = der.subarray(at + 2, at + 2 + der[at + 1]);
    at += 2 + der[at + 1];
    while (number.length > 1 && number[0] === 0) number = number.subarray(1);
    if (!number.length || number.length > 32) return null;
    raw.set(number, end - number.length);
  }
  return at === der.length ? raw : null;
}

/** The parameters of a genuine callback, else null. Throws when the keys cannot be fetched, so that Google tries again. */
export async function verifyCallback(rawUrl) {
  const query = rawUrl.split('#')[0].split('?').slice(1).join('?');
  // The raw text matters: URLSearchParams would already have changed it.
  const match = /^(.+)&signature=([A-Za-z0-9_-]+=*)&key_id=(\d{1,20})$/.exec(query);
  if (!match) return null;
  const [, signed, signature, keyId] = match;
  let message, der;
  try {
    message = encoder.encode(decodeURIComponent(signed));
    der = Uint8Array.fromBase64(signature, { alphabet: 'base64url' });
  } catch {
    return null;
  }
  const key = await keyFor(keyId);
  if (!key) return null;
  const verify = await importKey(key);
  const genuine = await Promise.resolve().then(() => verify(der, message)).catch(() => false);
  return genuine ? readParameters(signed) : null;
}

/** What is signed is the decoded text, in which "a%26b=c" and "a&b=c" look the same. So separators inside a value are refused. */
function readParameters(signed) {
  const parameters = {};
  for (const pair of signed.split('&')) {
    const at = pair.indexOf('=');
    const name = pair.slice(0, at);
    const value = decodeURIComponent(pair.slice(at + 1));
    if (at < 1 || !NAMES.has(name) || name in parameters || /[&=]/.test(value)) return null;
    parameters[name] = value;
  }
  return parameters;
}
