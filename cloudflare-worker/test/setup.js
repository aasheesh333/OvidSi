import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { keySets, network } from './helpers.js';

beforeAll(() => network.enable());
beforeEach(() => network.use(...keySets()));
afterEach(() => network.resetHandlers());
afterAll(() => network.disable());
