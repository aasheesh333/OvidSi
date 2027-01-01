import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
// The tests must also run before the web part is built, and FAKE_ENGINE=1 asks for that on purpose.
const fake = process.env.FAKE_ENGINE === '1' || !existsSync(path('../web/dist/engine.js'));

export default defineConfig({
  resolve: { alias: fake ? [{ find: /^.*\/web\/dist\/engine\.js$/, replacement: path('./test/fixtures/engine.js') }] : [] },
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.toml' },
    miniflare: {
      assets: { directory: path('./test/fixtures/public') },
      bindings: {
        FIREBASE_PROJECT_ID: 'demo-ovidsi',
        FIRESTORE_DATABASE_ID: 'ovidsi-tests',
        FIREBASE_PROJECT_NUMBER: '123456789',
        FIREBASE_APP_IDS: '',
        FIRESTORE_EMULATOR: process.env.FIRESTORE_EMULATOR ?? '',
        ADMOB_AD_UNITS: 'ca-app-pub-1111111111111111/2747237135, 9990001112',
        RAZORPAY_KEY_ID: 'rzp_test_key',
        RAZORPAY_KEY_SECRET: 'test-key-secret',
        RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret',
      },
    },
  })],
  test: { setupFiles: ['./test/setup.js'], maxWorkers: 2, testTimeout: 20_000 },
});
