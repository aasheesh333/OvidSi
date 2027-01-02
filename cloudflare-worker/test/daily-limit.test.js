import { afterEach, expect, it, vi } from 'vitest';
import { FirestoreError } from '../src/google/firestore.js';
import { outage, secondsToReset } from '../src/http.js';
import { screen } from '../src/screens.js';
import { recover, refuse, unique, visit } from './helpers.js';

const usedUp = new FirestoreError(429, 'RESOURCE_EXHAUSTED', 'Quota exceeded.');
const at = (utc) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`2027-03-10T${utc}:00Z`) });
afterEach(() => vi.useRealTimers());

it('says today while 2 pm in India is still to come, and tomorrow after that', async () => {
  // 11:30 in the morning in India.
  at('06:00');
  expect(secondsToReset()).toBe(2.5 * 3600);
  expect(outage(usedUp).message).toBe('Sorry, OvidSi is full for today and this did not go through. Please try again after 2 pm, India time.');
  expect(await screen('full').text()).toContain('Please try again after 2 pm, India time, or ask');

  // Half past three in the afternoon: the free amounts of the new day are gone already.
  at('10:00');
  expect(secondsToReset()).toBe(22.5 * 3600);
  expect(outage(usedUp).message).toBe('Sorry, OvidSi is full for today and this did not go through. Please try again tomorrow after 2 pm, India time.');
  expect(await screen('full').text()).toContain('Please try again tomorrow after 2 pm, India time, or ask');
});

it('tells a guest when to come back, and how long a program should wait', async () => {
  at('10:00');
  refuse();
  const response = await visit(unique('never-seen'));
  recover();
  expect([response.status, response.headers.get('retry-after')]).toEqual([503, String(22.5 * 3600)]);
  expect(await response.text()).toContain('tomorrow after 2 pm, India time');
});

it('does not blame a daily limit for a fault that passes', () => {
  const { code, message, headers } = outage(new FirestoreError(503, 'UNAVAILABLE', ''));
  expect([code, message, headers['retry-after']]).toEqual(['unavailable', 'The service is busy. Please try again in a moment.', '5']);
});
