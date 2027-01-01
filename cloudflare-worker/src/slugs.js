// The address of a page: which are allowed, which are free, and what to offer instead.

import { isSlug } from './hosts.js';
import { MISLEADING, RESERVED, RUDE } from './reserved.js';
import { isId } from './http.js';
import { today } from './counters.js';

const OFFERED = 3;
const ENDINGS = ['invite', 'celebration', 'family', 'together', 'ki-khushi'];

/** '' when the address may be claimed, else 'invalid' or 'reserved'. */
export function refusal(slug) {
  if (!isSlug(slug) && !RESERVED.has(slug)) return 'invalid';
  if (slug.slice(2, 4) === '--') return 'invalid';
  const words = slug.split('-');
  return RESERVED.has(slug) || words.some((word) => MISLEADING.has(word) || RUDE.has(word)) ? 'reserved' : '';
}

/** The nearest thing to what was typed that could be an address. */
function tidy(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/[^a-z0-9]+/g, '-').split('-').filter((word) => word && !RUDE.has(word) && !MISLEADING.has(word)).join('-').slice(0, 36).replace(/-+$/, '');
}

async function suggest(db, typed) {
  const base = tidy(typed);
  if (!base) return [];
  const year = Number(today().slice(0, 4));
  const options = [base, `${base}-${year}`, `${base}-${year + 1}`, ...ENDINGS.map((ending) => `${base}-${ending}`)].filter((slug) => slug !== typed && !refusal(slug));
  // Each address costs two reads, and the first few are nearly always free.
  const free = [];
  for (let at = 0; at < options.length && free.length < OFFERED; at += OFFERED) {
    const some = options.slice(at, at + OFFERED);
    const held = await db.getAll(some.flatMap((slug) => [db.site(slug), db.tombstone(slug)]), ['userId']);
    free.push(...some.filter((_, i) => !held[i * 2] && !held[i * 2 + 1]));
  }
  return free.slice(0, OFFERED);
}

/**
 * Whether this person may put this invitation at the address. site: the page there now, or null.
 * '' when yes, else 'taken' or 'yours' (another invitation of the same person is live there).
 */
export function occupied({ site, tombstone, uid, invitationId }) {
  if (!site) return tombstone ? 'taken' : '';
  if (site.data.userId !== uid) return 'taken';
  const other = site.data.invitationId;
  const live = site.data.status !== 'down';
  return live && other && invitationId && other !== invitationId ? 'yours' : '';
}

/** GET /v1/slug/:slug?invitationId= */
export async function checkSlug({ db, user, params, url }) {
  const slug = params.slug.trim().toLowerCase();
  const invitationId = url.searchParams.get('invitationId');
  let reason = refusal(slug);
  let mine = false;
  if (isSlug(slug)) {
    const [site, tombstone] = await db.getAll([db.site(slug), db.tombstone(slug)], ['userId', 'invitationId', 'status']);
    mine = site?.data.userId === user.uid;
    if (mine || !reason) reason = occupied({ site, tombstone, uid: user.uid, invitationId: isId(invitationId) ? invitationId : '' });
  }
  return { slug, available: !reason, mine, ...(reason && { reason }), suggestions: reason ? await suggest(db, slug) : [] };
}
