// Replies from guests, who have no account.

import { ApiError, isId, json, randomId, readJson } from './http.js';
import { increment, put } from './google/firestore.js';
import { counterExpiry, today } from './counters.js';

const PER_DAY = 300;
const LIMITS = { name: 80, message: 400, guests: 20 };
const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

const clean = (value) => (typeof value === 'string' ? value.replace(INVISIBLE, '').trim() : '');

function readReply(body) {
  const guestName = clean(body.guestName);
  const message = clean(body.message);
  const { attending, guestCount = 1, replyId } = body;
  const fields = {};
  if (!guestName || [...guestName].length > LIMITS.name) fields.guestName = `Write a name of at most ${LIMITS.name} characters.`;
  if ([...message].length > LIMITS.message) fields.message = `Use at most ${LIMITS.message} characters.`;
  if (typeof attending !== 'boolean') fields.attending = 'Say whether you are coming.';
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > LIMITS.guests) fields.guestCount = `Choose 1 to ${LIMITS.guests} guests.`;
  if (replyId !== undefined && !(isId(replyId) && replyId.length >= 16 && replyId.length <= 64)) fields.replyId = 'This id is not valid.';
  if (Object.keys(fields).length) throw new ApiError(422, 'invalid_reply', Object.values(fields)[0], { fields });
  return { guestName: guestName.replace(/\s+/g, ' '), attending, guestCount: attending ? guestCount : 1, message, id: replyId ?? randomId() };
}

const SITE_FIELDS = ['status', 'userId', 'invitationId', 'details.modules.rsvp', 'showRsvpSection'];
/** The switch in the details, or the one the old app wrote. Only these fields are read: cleaning a whole page takes too long here. */
const takesReplies = ({ userId, invitationId, details, showRsvpSection }) => isId(userId) && isId(invitationId) && (details?.modules?.rsvp ?? showRsvpSection) !== false;

/** Only the page itself may send replies for its guests. */
function isSamePage(request) {
  const site = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  if (site) return site === 'same-origin';
  return !origin || origin === new URL(request.url).origin;
}

/** POST /rsvp on a page's own address */
export async function receiveReply({ request, env, db }, slug) {
  if (!isSamePage(request)) throw new ApiError(403, 'forbidden', 'Please reply from the invitation page.');
  const visitor = request.headers.get('cf-connecting-ip') ?? '';
  const { success } = await env.RSVP_LIMIT.limit({ key: `${slug}:${visitor}` });
  if (!success) throw new ApiError(429, 'slow_down', 'Please wait a minute and try again.', { headers: { 'retry-after': '60' } });

  const body = await readJson(request);
  // People cannot see this field, so only a program fills it in. It gets a friendly answer and nothing is stored.
  if (body.website) return json({ ok: true }, 201);
  const { id, ...reply } = readReply(body);

  const site = (await db.get(db.site(slug), SITE_FIELDS))?.data;
  if (!site) throw new ApiError(404, 'page_not_found', 'This invitation was not found.');
  if (site.status === 'down') throw new ApiError(410, 'page_down', 'This invitation has been taken down.');
  const { userId, invitationId } = site;
  if (!takesReplies(site)) throw new ApiError(403, 'replies_closed', 'This invitation does not take replies here.');

  const counter = db.counter(`rsvp_${slug}_${today()}`);
  const [invitation, used] = await db.getAll([db.invitation(userId, invitationId), counter], ['count']);
  if (!invitation) throw new ApiError(410, 'page_down', 'This invitation no longer takes replies.');
  if ((used?.data.count ?? 0) >= PER_DAY) throw new ApiError(429, 'too_many_replies', 'This page has had many replies today. Please try again tomorrow.');
  // The same replyId again is the same guest, trying once more or answering differently. Nobody else knows the id.
  await db.commit([
    put(db.rsvp(userId, invitationId, id), { userId, ...reply, createdAt: new Date() }),
    increment(counter, 'count', { userId, expiresAt: counterExpiry() }),
  ]);
  return json({ ok: true }, 201);
}
