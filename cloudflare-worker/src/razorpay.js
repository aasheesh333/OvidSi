// Razorpay's API and its two signatures. Amounts are whole paise everywhere.

const API = 'https://api.razorpay.com/v1';
const encoder = new TextEncoder();

/** Compared by WebCrypto itself, in constant time. */
async function isSigned(secret, message, hex) {
  if (!secret || typeof hex !== 'string' || !/^[0-9a-f]{64}$/i.test(hex)) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, Uint8Array.fromHex(hex), message);
}

/** orderId must come from our own record, not from the browser. */
export const isCheckoutSigned = (env, { orderId, paymentId, signature }) => isSigned(env.RAZORPAY_KEY_SECRET, encoder.encode(`${orderId}|${paymentId}`), signature);

/** body: the raw bytes. The previous secret still counts while Razorpay repeats older calls after a change. */
export async function isWebhookSigned(env, body, signature) {
  const checks = [env.RAZORPAY_WEBHOOK_SECRET, env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS].map((secret) => isSigned(secret, body, signature));
  return (await Promise.all(checks)).some(Boolean);
}

async function call(env, path, init = {}) {
  const response = await fetch(API + path, {
    ...init,
    headers: { authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`, 'content-type': 'application/json' },
  });
  if (!response.ok) throw new Error(`razorpay ${path.split('/')[1]} ${response.status}`);
  return response.json();
}

export const createOrder = (env, { amount, receipt, notes }) =>
  call(env, '/orders', { method: 'POST', body: JSON.stringify({ amount, currency: 'INR', receipt: receipt.slice(0, 40), notes }) });

export const fetchOrder = (env, id) => call(env, `/orders/${encodeURIComponent(id)}`);
