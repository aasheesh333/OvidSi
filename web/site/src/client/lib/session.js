// What a page needs before it can do anything: the settings from our server, and the person's sign-in.

import { makeApi } from './api.js';

const NOT_SET_UP = { firebase: null, razorpayKeyId: '' };

/** { config, auth, api }. auth is null when signing in is not set up yet. Throws an ApiError when our server cannot be reached. */
export async function openSession() {
  const ask = makeApi(null);
  // A server that does not know the settings yet is the same as one where nothing is set up.
  const settings = ask('GET', '/v1/site-config').catch((error) => { if (error.status !== 404) throw error; return NOT_SET_UP; });
  // The sign-in code is large, so it travels at the same time as the settings.
  const [config, firebase] = await Promise.all([settings, import('./firebase.js').catch(() => null)]);
  if (!firebase) throw new Error('We could not load the sign-in. Please check your connection and try again.');
  const auth = config.firebase ? firebase.startAuth(config.firebase) : null;
  return { config, auth, api: auth && makeApi(auth.token) };
}
