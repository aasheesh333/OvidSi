// Answers, errors and reading request bodies.

import { isOverLimit } from './google/firestore.js';

const BASE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export class ApiError extends Error {
  /** fields: { fieldName: message } when particular details need fixing. */
  constructor(status, code, message, { fields, headers } = {}) {
    super(message);
    Object.assign(this, { status, code, fields, headers });
  }
}

const unavailable = () => new ApiError(503, 'unavailable', 'The service is busy. Please try again in a moment.', { headers: { 'retry-after': '5' } });

/**
 * Firestore's free amounts for a day start again around midnight Pacific time, which is 12:30 or 13:30 in India.
 * People are told 2 pm, India time: 08:30 UTC.
 */
const RESET_MINUTES = 8 * 60 + 30;
export function secondsToReset(now = Date.now()) {
  const day = 86_400;
  return day - Math.floor(now / 1000 - RESET_MINUTES * 60) % day;
}
/** When to come back, in words. From 2 pm to midnight in India the next 2 pm is more than 14 hours away: tomorrow. */
export const whenBack = () => `${secondsToReset() > 14 * 3600 ? 'tomorrow ' : ''}after 2 pm, India time`;
const dailyLimit = () => new ApiError(503, 'daily_limit', `Sorry, OvidSi is full for today and this did not go through. Please try again ${whenBack()}.`, { headers: { 'retry-after': String(secondsToReset()) } });

/** What to tell people when something failed on our side. */
export const outage = (error) => (isOverLimit(error) ? dailyLimit() : unavailable());

export function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { ...BASE_HEADERS, 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...headers } });
}

export function errorResponse(error) {
  const { status, code, message, fields, headers } = error;
  return json({ error: { code, message, ...(fields && { fields }) } }, status, headers);
}

export const text = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { ...BASE_HEADERS, 'content-type': 'text/plain; charset=utf-8', ...headers } });

/** An HTML answer that runs only what carries its nonce and cannot be framed. */
export function html(body, { status = 200, nonce, csp = {}, headers = {} }) {
  const policy = {
    'default-src': "'none'",
    'script-src': `'nonce-${nonce}'`,
    'style-src': `'nonce-${nonce}'`,
    'img-src': "'self' data:",
    'font-src': "'self'",
    'connect-src': "'self'",
    'form-action': "'self'",
    'base-uri': "'none'",
    'frame-ancestors': "'none'",
    ...csp,
  };
  return new Response(body, {
    status,
    headers: {
      ...BASE_HEADERS,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': cspText(policy),
      'x-frame-options': 'DENY',
      'x-robots-tag': 'noindex, nofollow, noarchive',
      'cache-control': 'private, no-cache',
      ...headers,
    },
  });
}

export const cspText = (policy) => Object.entries(policy).map(([name, value]) => `${name} ${value}`.trim()).join('; ');
export const baseHeaders = () => ({ ...BASE_HEADERS });
export const makeNonce = () => crypto.getRandomValues(new Uint8Array(18)).toBase64();
export const randomId = () => crypto.getRandomValues(new Uint8Array(16)).toBase64({ alphabet: 'base64url', omitPadding: true });

/** The whole body as bytes; refuses as soon as it grows past max. */
export async function readBytes(request, max) {
  const tooLarge = new ApiError(413, 'too_large', `This is too large. The limit is ${Math.floor(max / 1024)} KB.`);
  if (Number(request.headers.get('content-length')) > max) throw tooLarge;
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > max) throw tooLarge;
    chunks.push(chunk);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}

export async function readJson(request, max = 4096) {
  const bytes = await readBytes(request, max);
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* answered below */ }
  throw new ApiError(400, 'bad_request', 'The request is not valid JSON.');
}

export const isId = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) && !/^__.*__$/.test(value);

/** An id from a request body, or a clear refusal. */
export function requireId(body, key) {
  if (!isId(body[key])) throw new ApiError(400, 'bad_request', `${key} is missing or not valid.`);
  return body[key];
}
