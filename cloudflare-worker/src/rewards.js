// GET /v1/ads/ssv: AdMob says that an ad was watched to the end.

import { verifyCallback } from './admob.js';
import { create, isConflict, patch } from './google/firestore.js';
import { isId, text } from './http.js';
import { isExpired } from './clean-up.js';

const KEPT = 2 * 86_400_000;

/** The number of an ad unit, whether it was written in full (ca-app-pub-1/2) or short. */
const unitNumber = (id) => id.trim().split('/').pop();

async function grant(db, env, callback) {
  // Google's keys are shared by every AdMob account, so a genuine callback can still be for someone else's ad.
  const ours = (env.ADMOB_AD_UNITS ?? '').split(',').map(unitNumber).filter(Boolean);
  const { ad_unit: unit, custom_data: intentId, transaction_id: transactionId, user_id: uid } = callback;
  if (!ours.includes(unit)) return 'not our ad unit';
  if (!isId(intentId) || !isId(transactionId)) return 'not a publishing ad';
  const intent = await db.get(db.intent(intentId));
  if (!intent || isExpired(intent) || (uid && uid !== intent.data.userId)) return 'unknown intent';
  if (intent.data.rewarded || intent.data.usedAt) return 'already counted';
  const now = Date.now();
  try {
    await db.commit([
      // Google repeats a callback for a few seconds only. After that the record is of no use, and the daily job removes it.
      create(db.reward(transactionId), { intentId, adUnit: unit, createdAt: new Date(now), expiresAt: new Date(now + KEPT) }),
      patch(intent, { rewarded: true, transactionId }),
    ]);
    return 'rewarded';
  } catch (error) {
    if (isConflict(error)) return 'already counted';
    throw error;
  }
}

/** 403 only for a bad signature. Anything genuine gets 200, because asking again would not change the answer. */
export async function adCallback({ request, db, env }) {
  const callback = await verifyCallback(request.url);
  if (!callback) return text('bad signature', 403);
  const outcome = await grant(db, env, callback);
  if (outcome !== 'rewarded') console.log('ad callback', outcome);
  return text(outcome);
}
