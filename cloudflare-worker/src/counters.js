// Daily limits that must hold across all of Cloudflare's locations, which the rate limiter does not promise.

import { create, patch } from './google/firestore.js';

const DAY = 86_400_000;
const INDIA_OFFSET = 5.5 * 3_600_000;

/** Days turn at midnight in India, where the users are. */
export const today = (now = Date.now()) => new Date(now + INDIA_OFFSET).toISOString().slice(0, 10);
export const counterExpiry = (now = Date.now()) => new Date(now + 2 * DAY);

/** The write that uses up one of max, or null when all are used. Two at once cannot both take the last one. */
export async function takeOne(db, name, max, userId) {
  const counter = await db.get(name);
  const used = counter?.data.count ?? 0;
  if (used >= max) return null;
  const data = { userId, count: used + 1, expiresAt: counterExpiry() };
  return counter ? patch(counter, data) : create(name, data);
}
