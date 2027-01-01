import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
/** Playwright is not one of our packages: on a build machine it is installed for the web build, here it is part of the system. */
export function chromium() {
  try {
    return require('playwright').chromium;
  } catch {
    return require('/opt/node22/lib/node_modules/playwright').chromium;
  }
}
