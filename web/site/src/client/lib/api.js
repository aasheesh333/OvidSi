// Calls to our own server.

const PATIENCE = 20_000;
export const OFFLINE = 'We could not reach OvidSi. Please check your connection and try again.';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

/** token: () => Promise<string>, or null for what anyone may ask. */
export const makeApi = (token) => async (method, path, body) => {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: { ...(token && { authorization: `Bearer ${await token()}` }), ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(PATIENCE),
    });
  } catch {
    throw new ApiError(0, 'offline', OFFLINE);
  }
  const answer = await response.json().catch(() => null);
  if (response.ok && answer) return answer;
  const { code = 'unavailable', message = 'Something went wrong on our side. Please try again in a moment.' } = answer?.error ?? {};
  throw new ApiError(response.status, code, message);
};
