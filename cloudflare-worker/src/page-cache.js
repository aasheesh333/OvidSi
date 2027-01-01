// Rendered pages, kept for a minute in this data centre. The key always holds the slug.

const SECONDS = 60;
const keyOf = (slug, env) => new Request(`https://pages.${env.ROOT_DOMAIN}/${encodeURIComponent(slug)}`);

/** The page's HTML with the nonce placeholder still in it, or null. */
export async function recallPage(slug, env) {
  const hit = await caches.default.match(keyOf(slug, env));
  // The slug is stored with the page as well, so even a wrong hit can never show someone else's invitation.
  return hit?.headers.get('x-page') === slug ? hit.text() : null;
}

export const keepPage = (slug, body, env) => caches.default.put(keyOf(slug, env), new Response(body, {
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${SECONDS}`, 'x-page': slug },
}));

/** Only clears this data centre; the others follow within the minute. */
export const forgetPage = (slug, env) => caches.default.delete(keyOf(slug, env));
