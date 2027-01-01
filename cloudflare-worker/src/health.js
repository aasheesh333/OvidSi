// GET /v1/health: whether everything is set up. Names only, never a value.

const ALWAYS = ['FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'];

export function health({ env }) {
  const needed = [
    ...ALWAYS,
    ...(env.AD_VERIFICATION === 'ssv' ? ['ADMOB_AD_UNITS'] : []),
    ...(['monitor', 'enforce'].includes(env.APP_CHECK) ? ['FIREBASE_PROJECT_NUMBER'] : []),
  ];
  const missing = needed.filter((name) => !env[name]);
  return { ok: !missing.length, missing };
}
