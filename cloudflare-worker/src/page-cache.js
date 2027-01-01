// Copies kept in this data centre: drawn pages under their slug, and the catalogue of added templates.
// A copy says when Firestore last agreed with it, so it can be used for a minute without asking, and for longer when
// Firestore does not answer. Cloudflare may drop a copy at any time.

const keyOf = (name, env) => new Request(`https://pages.${env.ROOT_DOMAIN}/${encodeURIComponent(name)}`);

/** { body, state, checkedAt, ... } as it was kept, or null. */
export async function recall(name, env) {
  const hit = await caches.default.match(keyOf(name, env));
  const notes = JSON.parse(hit?.headers.get('x-copy') ?? '{}');
  // The name is stored with the copy as well, so even a wrong hit can never show someone else's invitation.
  return notes.name === name ? { ...notes, body: await hit.text() } : null;
}

export const keep = (name, { body = '', ...notes }, seconds, env) => caches.default.put(keyOf(name, env), new Response(body, {
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${seconds}`, 'x-copy': JSON.stringify({ ...notes, name }) },
}));

/**
 * The copy while it is younger than fresh, else what ask(copy) finds out. When that fails, the copy once more, as long as
 * Firestore agreed with it less than lasts ago. Both are in milliseconds.
 */
export async function cached(name, { fresh, lasts }, { env, ctx }, ask) {
  const now = Date.now();
  const copy = await recall(name, env);
  const age = copy ? now - copy.checkedAt : Infinity;
  if (age < fresh) return copy;
  try {
    const found = { ...await ask(copy), checkedAt: now };
    ctx.waitUntil(keep(name, found, lasts / 1000, env));
    return found;
  } catch (error) {
    if (age >= lasts) throw error;
    console.error('last good copy of', name, error.message);
    return copy;
  }
}

/** Only clears this data centre; the others notice within the minute. */
export const forgetPage = (name, env) => caches.default.delete(keyOf(name, env));
