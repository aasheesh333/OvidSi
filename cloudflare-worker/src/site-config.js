// GET /v1/site-config: what the website needs before anybody has signed in. All of it is public by design.

import { json } from './http.js';
import { proPrice } from './payments.js';

/** firebase is null and razorpayKeyId is '' while they are not set up; the website then says so. */
export function siteConfig({ env }) {
  const { FIREBASE_WEB_API_KEY: apiKey, FIREBASE_WEB_APP_ID: appId, FIREBASE_PROJECT_ID: projectId } = env;
  return json({
    firebase: apiKey ? { apiKey, appId: appId ?? '', projectId, authDomain: `${projectId}.firebaseapp.com` } : null,
    razorpayKeyId: env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET ? env.RAZORPAY_KEY_ID : '',
    price: { amount: proPrice(env), currency: 'INR' },
  }, 200, { 'cache-control': 'public, max-age=300' });
}
