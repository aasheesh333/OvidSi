import { after, before } from 'node:test';
import { chromium } from './browser.mjs';
import { startServer } from './server.mjs';
import { makeWorld } from './world.mjs';

/** One browser for a test file. open(address, { world, ...context options }) gives a page with its own pretend world. */
export function visits() {
  let browser;
  const closers = [];
  before(async () => { browser = await chromium().launch(); });
  after(async () => { await browser.close(); await Promise.all(closers.map((close) => close())); });

  return async function open(address, { world: over, ...options } = {}) {
    const world = makeWorld(over);
    const server = await startServer(world.api);
    closers.push(server.close);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
    context.setDefaultTimeout(8000);
    await world.connect(context);
    const page = await context.newPage();
    const broken = [];
    page.on('pageerror', (error) => broken.push(error.message));
    page.on('console', (message) => /Content Security Policy|Refused to/.test(message.text()) && broken.push(message.text()));
    await page.goto(server.origin + address);
    return { ...world, page, context, origin: server.origin, broken, sees: (text, role = 'heading') => page.getByRole(role, { name: text }).first().waitFor(), tells: (text) => page.getByText(text).first().waitFor() };
  };
}
