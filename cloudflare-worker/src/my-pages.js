// GET /v1/me/pages: the signed-in person's invitations, for the unlock page of the website.

import { normalizeDetails, resolveTemplate } from './engine.js';
import { hasPro } from './entitlement.js';
import { reachableUrl } from './hosts.js';
import { proPrice } from './payments.js';

const MOST = 100;
const FIELDS = ['schema', 'occasion', 'hosts', 'hostSide', 'name1', 'name2', 'date', 'brideName', 'groomName', 'weddingDateLabel', 'weddingDateMillis', 'primaryVenueName', 'templateId', 'slug', 'paid'];

export async function myPages({ db, env, url, user }) {
  const [invitations, sites, account] = await Promise.all([
    db.query({ under: db.user(user.uid), from: 'invitations', fields: FIELDS, limit: MOST }),
    db.query({ from: 'published_sites', where: { userId: user.uid }, fields: ['invitationId', 'status', 'watermark', 'watermarkEnabled'] }),
    db.get(db.user(user.uid), ['proActive', 'unlockedTemplateIds']),
  ]);
  const pages = invitations.map(({ id, data }) => {
    const details = normalizeDetails(data);
    const names = details.hostSide === 'second' ? [details.name2, details.name1] : [details.name1, details.name2];
    const site = sites.find((page) => page.data.invitationId === id && page.data.status !== 'down');
    return {
      invitationId: id,
      title: names.filter(Boolean).join(' and ') || 'Untitled',
      occasion: details.occasion,
      date: details.date,
      templateName: resolveTemplate(data.templateId)?.name ?? '',
      unlocked: hasPro({ invitation: data, user: account?.data, templateId: data.templateId }),
      live: Boolean(site),
      slug: site?.id ?? (typeof data.slug === 'string' ? data.slug : ''),
      url: site ? reachableUrl(site.id, url, env) : '',
    };
  });
  return { price: { amount: proPrice(env), currency: 'INR' }, proActive: account?.data.proActive === true, pages };
}
