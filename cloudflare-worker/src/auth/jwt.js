// RS256 tokens signed by Google: key sets, signature and the claims every token has.

const SKEW_SECONDS = 60;
const REFETCH_SECONDS = 60;
const decoder = new TextDecoder();
const encoder = new TextEncoder();

const fromB64url = (text) => Uint8Array.fromBase64(text, { alphabet: 'base64url' });

export class KeySet {
  #keys = new Map();
  #expiresAt = 0;
  #fetchedAt = 0;

  constructor(url, maxAgeSeconds) {
    this.url = url;
    this.maxAgeSeconds = maxAgeSeconds;
  }

  async #load(now) {
    const response = await fetch(this.url);
    if (!response.ok) throw new Error(`key set ${response.status}: ${this.url}`);
    const stated = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? this.maxAgeSeconds);
    const { keys } = await response.json();
    this.#keys = new Map(await Promise.all(keys.map(async (jwk) =>
      [jwk.kid, await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])])));
    this.#fetchedAt = now;
    this.#expiresAt = now + Math.max(REFETCH_SECONDS, Math.min(stated, this.maxAgeSeconds));
  }

  /** An unknown key id may mean the keys were just rotated, but junk tokens must not make us fetch all day. */
  async get(kid, now) {
    if (now >= this.#expiresAt) await this.#load(now);
    if (!this.#keys.has(kid) && now - this.#fetchedAt > REFETCH_SECONDS) await this.#load(now);
    return this.#keys.get(kid);
  }
}

/** The claims of a valid token, or null. Throws only when the keys cannot be fetched. */
export async function verifyJwt(token, keySet, { issuer, audience, now = Math.floor(Date.now() / 1000) }) {
  if (typeof token !== 'string' || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header, claims, signature;
  try {
    header = JSON.parse(decoder.decode(fromB64url(parts[0])));
    claims = JSON.parse(decoder.decode(fromB64url(parts[1])));
    signature = fromB64url(parts[2]);
  } catch {
    return null;
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims) return null;
  if (claims.iss !== issuer || ![claims.aud].flat().includes(audience)) return null;
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) return null;
  if (!(claims.exp > now - SKEW_SECONDS) || !(claims.iat <= now + SKEW_SECONDS)) return null;

  const key = await keySet.get(header.kid, now);
  if (!key) return null;
  const signed = encoder.encode(`${parts[0]}.${parts[1]}`);
  return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed)) ? claims : null;
}
