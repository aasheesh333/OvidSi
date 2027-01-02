// The signed-in person's invitations, for the account area and the unlock page of the website.

import { normalizeDetails, resolveTemplate } from './engine.js';
import { hasPro } from './entitlement.js';
import { isConflict, patch } from './google/firestore.js';
import { reachableUrl } from './hosts.js';
import { ApiError } from './http.js';
import { forgetPage } from './page-cache.js';
import { proPrice } from './payments.js';
import { LIVE_PAGES } from './publish.js';
import { tierOf } from './templates.js';

const MOST = 100;
const FIELDS = ['schema', 'occasion', 'hosts', 'hostSide', 'name1', 'name2', 'date', 'brideName', 'groomName', 'weddingDateLabel', 'weddingDateMillis', 'primaryVenueName', 'templateId', 'slug', 'paid'];

/** 'Rohan and Asha', in the order the page shows them. details: as normalizeDetails() gives them, which is the slow part. */
export const titleOf = ({ hostSide, name1, name2 }) => (hostSide === 'second' ? [name2, name1] : [name1, name2]).filter(Boolean).join(' and ') || 'Untitled';

/** GET /v1/me/pages */
export async function myPages({ db, env, url, user }) {
  const [invitations, sites, account] = await Promise.all([
    db.query({ under: db.user(user.uid), from: 'invitations', fields: FIELDS, limit: MOST }),
    db.query({ from: 'published_sites', where: { userId: user.uid }, fields: ['invitationId', 'status', 'watermark', 'views'] }),
    db.get(db.user(user.uid), ['proActive', 'unlockedTemplateIds']),
  ]);
  const pages = invitations.map(({ id, data }) => {
    const details = normalizeDetails(data);
    const site = sites.find((page) => page.data.invitationId === id);
    const live = Boolean(site) && site.data.status !== 'down';
    const template = resolveTemplate(data.templateId);
    return {
      invitationId: id,
      title: titleOf(details),
      occasion: details.occasion,
      date: details.date,
      templateId: template?.id ?? '',
      templateName: template?.name ?? '',
      unlocked: hasPro({ invitation: data, user: account?.data, templateId: data.templateId }),
      status: live ? 'live' : site ? 'down' : 'draft',
      live,
      slug: site?.id ?? (typeof data.slug === 'string' ? data.slug : ''),
      url: live ? reachableUrl(site.id, url, env) : '',
      signature: site?.data.watermark !== false,
      views: site?.data.views ?? 0,
    };
  });
  return { price: { amount: proPrice(env), currency: 'INR' }, proActive: account?.data.proActive === true, pages };
}

/** A page with a Pro design was taken down when its payment went back. It returns only with Pro, like a new one. */
async function requirePro(db, uid, { invitationId, templateId }) {
  const [invitation, account] = await db.getAll([db.invitation(uid, invitationId), db.user(uid)], ['paid', 'proActive', 'unlockedTemplateIds']);
  if (!hasPro({ invitation: invitation?.data ?? {}, user: account?.data, templateId })) throw new ApiError(403, 'pro_required', 'This template is available for OvidSi Pro accounts.');
}

/**
 * POST /v1/me/pages/:invitationId/live { live }. Takes a published page down, or puts the same page back as it was.
 * Nothing new is published here, so it needs no advertisement; a changed invitation is published from the app.
 */
export async function setLive({ db, env, url, user, params, body }) {
  if (typeof body.live !== 'boolean') throw new ApiError(400, 'bad_request', 'live is missing or not valid.');
  const status = body.live ? 'live' : 'down';
  const sites = await db.query({ from: 'published_sites', where: { userId: user.uid }, fields: ['invitationId', 'status', 'templateId', 'template.tier'] });
  const site = sites.find((page) => page.data.invitationId === params.invitationId);
  if (!site) throw new ApiError(404, 'page_not_found', 'This page has not been published yet.');
  if (site.data.status !== status) {
    if (body.live && sites.filter((page) => page.data.status !== 'down').length >= LIVE_PAGES) throw new ApiError(409, 'too_many_pages', `An account can have ${LIVE_PAGES} live pages. Please take one down first.`);
    if (body.live && tierOf(site.data) === 'pro') await requirePro(db, user.uid, site.data);
    try {
      await db.commit([patch(site, { status })]);
    } catch (error) {
      if (!isConflict(error)) throw error;
      throw new ApiError(409, 'try_again', 'Please try again in a moment.');
    }
    await forgetPage(site.id, env);
  }
  return { status, slug: site.id, url: body.live ? reachableUrl(site.id, url, env) : '' };
}
