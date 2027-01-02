// Putting a page live (contract section 8). Everything is decided here, from what the database holds;
// the app only says which invitation it means.

import { ApiError, isId, randomId, requireId } from './http.js';
import { create, isConflict, patch, remove, replace, unchanged } from './google/firestore.js';
import { today, takeOne } from './counters.js';
import { isExpired } from './clean-up.js';
import { isGood, registryOf } from './categories.js';
import { checkDetails } from './details.js';
import { normalizeDetails } from './engine.js';
import { hasPro } from './entitlement.js';
import { liveUrl, reachableUrl } from './hosts.js';
import { occupied, refusal } from './slugs.js';
import { assetsOf, chooseTemplate, requireSmallLayout } from './templates.js';
import { forgetPage } from './page-cache.js';

const INTENT_LIFE = 60 * 60_000;
const REWARD_LASTS = 24 * 60 * 60_000;
const NO_AD_PER_DAY = 3;
export const LIVE_PAGES = 25;
// Pages that were taken down keep their address, so those need a limit too.
const ADDRESSES = 60;
// Each one is 7 calls, or 13 when every read has to be repeated, and a request may make 50.
const ATTEMPTS = 3;

const SLUG_MESSAGES = {
  taken: 'This address is taken. Please choose another.',
  yours: 'Another invitation of yours is live at this address. Please choose another.',
};

const photoIds = (details) => [...new Set([...details.photos, details.cover].filter(Boolean))];
const invalid = (fields) => new ApiError(422, 'invalid_details', Object.values(fields)[0], { fields });

/** Reads and checks everything a page needs. Both steps use it, so nobody watches an ad for a page that would be refused. */
async function plan(db, uid, invitationId, now) {
  const [[invitation, user], sites] = await Promise.all([
    db.getAll([db.invitation(uid, invitationId), db.user(uid)]),
    db.query({ from: 'published_sites', where: { userId: uid }, fields: ['invitationId', 'templateId', 'template', 'rewardedAt', 'status', 'views'] }),
  ]);
  if (!invitation) throw new ApiError(404, 'invitation_not_found', 'This invitation was not found.');

  const { templateId } = invitation.data;
  const slug = typeof invitation.data.slug === 'string' ? invitation.data.slug.trim().toLowerCase() : '';
  if (refusal(slug) === 'invalid') throw new ApiError(422, 'invalid_slug', 'Use 3 to 48 letters, numbers or hyphens for the address.');
  if (!isId(templateId)) throw new ApiError(422, 'template_not_found', 'Please choose a template.');

  // What the invitation names, read before it can be checked: its category and its template say what it needs.
  const named = normalizeDetails(invitation.data);
  // The list of fields matters: without it every photo would be downloaded in full.
  const [[site, tombstone, ...photos], [templateDoc, categoryDoc]] = await Promise.all([
    db.getAll([db.site(slug), db.tombstone(slug), ...photoIds(named).filter(isId).map(db.photo)], ['userId', 'invitationId', 'status']),
    db.getAll([db.template(templateId), db.category(named.occasion)]),
  ]);

  const before = sites.filter((other) => other.data.invitationId === invitationId);
  // A category from the database counts when it is live and sound. Any other is read as the built-in list reads it:
  // one nobody knows, for example because it was deleted, is a general invitation (section 11.1).
  const own = [categoryDoc].filter(isGood);
  const registry = registryOf(own);
  const chosen = chooseTemplate({ id: templateId, doc: templateDoc, live: before[0], registry });
  const { details, problems } = checkDetails(invitation.data, { template: chosen?.spec, registry });
  if (Object.keys(problems).length) throw invalid(problems);
  if (!photos.every((photo) => photo?.data.userId === uid)) throw invalid({ photos: 'One of the photos is no longer available. Please add it again.' });
  if (!chosen) throw new ApiError(422, 'template_not_found', 'This template is no longer available. Please choose another.');
  requireSmallLayout(chosen.spec);
  const pro = hasPro({ invitation: invitation.data, user: user?.data, templateId });
  if (chosen.spec.tier === 'pro' && !pro) throw new ApiError(403, 'pro_required', 'This template is available for OvidSi Pro accounts.');

  const taken = occupied({ site, tombstone, uid, invitationId });
  if (taken) throw new ApiError(409, 'slug_taken', SLUG_MESSAGES[taken]);
  if (!site && refusal(slug)) throw new ApiError(422, 'invalid_slug', 'This address cannot be used. Please choose another.');
  const live = sites.filter((other) => other.data.status !== 'down' && other.data.invitationId !== invitationId);
  if (live.length >= LIVE_PAGES) throw new ApiError(409, 'too_many_pages', `An account can have ${LIVE_PAGES} live pages. Please take one down first.`);
  if (!site && !before.length && sites.length >= ADDRESSES) throw new ApiError(409, 'too_many_pages', `An account can keep ${ADDRESSES} addresses.`);

  const rewardedAt = before.map((page) => page.data.rewardedAt).find((at) => at instanceof Date && now - at.getTime() < REWARD_LASTS);
  return {
    invitation, invitationId, slug, details, templateId, snapshot: chosen.snapshot, site, rewardedAt,
    // Like the template, a category from the database is kept with the page, and so are the names of its uploaded
    // pictures: a later change or removal in the admin panel never reaches a page that is live (section 5).
    category: own.length ? registry.category(named.occasion) : undefined, assets: assetsOf(chosen.spec),
    left: before.filter((page) => page.id !== slug),
    views: before.reduce((sum, page) => sum + (page.data.views ?? 0), 0),
    watermark: !pro,
    needsAd: !pro && !rewardedAt,
  };
}

/** POST /v1/deploy/intent */
export async function createIntent({ db, user, body }) {
  const now = Date.now();
  const page = await plan(db, user.uid, requireId(body, 'invitationId'), now);
  const intentId = randomId();
  await db.commit([create(db.intent(intentId), {
    userId: user.uid, invitationId: page.invitationId, needsAd: page.needsAd, rewarded: false, transactionId: '',
    createdAt: new Date(now), expiresAt: new Date(now + INTENT_LIFE),
  })]);
  return { intentId, needsAd: page.needsAd, watermark: page.watermark, slug: page.slug };
}

/** In production only AdMob's own callback counts as watched. */
const isEarned = ({ env, intent, body }) => intent.data.rewarded === true || (env.AD_VERIFICATION === 'client' && body.adWatched === true);

/**
 * How the free page is allowed: { earned } when an ad was watched, { write } for a page without one, null to keep waiting.
 */
async function adDecision({ db, env, uid, intent, body }) {
  if (isEarned({ env, intent, body })) return { earned: true };
  if (body.adUnavailable !== true) return null;
  const write = await takeOne(db, db.counter(`noad_${uid}_${today()}`), NO_AD_PER_DAY, uid);
  if (!write) throw new ApiError(429, 'ad_limit', 'No ad is available right now, and today\'s pages without one are used up. Please try again later.');
  return { write };
}

async function attempt({ db, env, user, body, intentName }) {
  const now = Date.now();
  const intent = await db.get(intentName);
  if (!intent || intent.data.userId !== user.uid) throw new ApiError(404, 'intent_not_found', 'Please start publishing again.');
  if (isExpired(intent, now)) throw new ApiError(410, 'intent_expired', 'This took too long. Please start publishing again.');
  // The app may ask again when an answer was lost on the way; that must not cost another ad.
  if (intent.data.usedAt) return { slug: intent.data.slug, watermark: intent.data.watermark };
  // The app asks every few seconds while an ad is being confirmed. Until it is, one read is enough.
  if (intent.data.needsAd && body.adUnavailable !== true && !isEarned({ env, intent, body })) return null;

  const page = await plan(db, user.uid, intent.data.invitationId, now);
  const ad = page.needsAd ? await adDecision({ db, env, uid: user.uid, intent, body }) : {};
  if (!ad) return null;

  const { slug, watermark } = page;
  const site = {
    userId: user.uid, slug, liveUrl: liveUrl(slug, env), invitationId: page.invitationId, templateId: page.templateId,
    template: page.snapshot, category: page.category, assets: page.assets.length ? page.assets : undefined,
    watermark, status: 'live', details: page.details, deployedAt: new Date(now), views: page.views,
    rewardedAt: ad.earned ? new Date(now) : page.rewardedAt,
  };
  await db.commit([
    page.site ? replace(page.site, site) : create(db.site(slug), site),
    patch(intent, { usedAt: new Date(now), slug, watermark }),
    // The invitation has to be as it was read: two requests that saw different addresses for it cannot both go
    // through, so one invitation never has two pages.
    unchanged(page.invitation),
    ...page.left.map(remove),
    ...(ad.write ? [ad.write] : []),
  ]);
  return { slug, watermark, left: page.left.map((old) => old.id) };
}

/** POST /v1/deploy */
export async function deploy(context) {
  const { db, env, url, body } = context;
  const intentName = db.intent(requireId(body, 'intentId'));
  for (let i = 0; i < ATTEMPTS; i += 1) {
    try {
      const done = await attempt({ ...context, intentName });
      if (!done) return [{ status: 'waiting_for_reward' }, 202];
      const { slug, watermark, left = [] } = done;
      await Promise.all([slug, ...left].map((name) => forgetPage(name, env)));
      return { slug, url: reachableUrl(slug, url, env), watermark };
    } catch (error) {
      // Something changed between reading and writing, perhaps somebody took the address. Look again.
      if (!isConflict(error)) throw error;
    }
  }
  throw new ApiError(409, 'try_again', 'Please try again in a moment.');
}

/** POST /v1/undeploy. The address stays with its owner, so the page can come back. */
export async function undeploy({ db, env, user, body }) {
  const slug = requireId(body, 'slug').toLowerCase();
  for (let i = 0; i < ATTEMPTS; i += 1) {
    const site = await db.get(db.site(slug), ['userId', 'status']);
    if (site?.data.userId !== user.uid) throw new ApiError(404, 'page_not_found', 'This page was not found.');
    try {
      if (site.data.status !== 'down') await db.commit([patch(site, { status: 'down' })]);
      await forgetPage(slug, env);
      return { slug, status: 'down' };
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new ApiError(409, 'try_again', 'Please try again in a moment.');
}
