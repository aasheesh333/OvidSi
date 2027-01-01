import { expect, it, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import worker from '../src/index.js';
import { route } from '../src/hosts.js';
import { refusal } from '../src/slugs.js';
import { publish, invitation, send, visit } from './helpers.js';

const kind = (address) => route(new URL(address), 'ovidsi.com').kind;

it('reads the host, and refuses the ones that only look like ours', () => {
  expect(kind('https://ovidsi.com/')).toBe('site');
  expect(kind('https://www.ovidsi.com/')).toBe('site');
  expect(kind('https://ADMIN.ovidsi.com/')).toBe('admin');
  expect(kind('https://ovidsi.com/v1/health')).toBe('api');
  expect(kind('https://asha-rohan.ovidsi.com./')).toBe('page');
  for (const host of ['api.ovidsi.com', 'evilovidsi.com', 'ovidsi.com.evil.com', 'a.b.ovidsi.com', 'ab.ovidsi.com', '-ab-.ovidsi.com', 'api.ovidsi.com.evil.com', 'www.api.ovidsi.com', 'example.com', 'evil-workers.dev']) {
    expect(kind(`https://${host}/`), host).toBe('none');
  }
});

it('passes on what belongs to another service, unchanged', async () => {
  const onward = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('theirs', { headers: { 'x-theirs': '1' } }));
  try {
    for (const address of ['https://api.ovidsi.com/v1/health', 'https://beta.ovidsi.com/', 'https://CDN.ovidsi.com/_a/x.png?y=1']) {
      const request = new Request(address, { headers: { authorization: 'Bearer theirs' } });
      const response = await worker.fetch(request, env, {});
      expect(await response.text()).toBe('theirs');
      expect(response.headers.get('content-security-policy')).toBeNull();
      expect(onward).toHaveBeenLastCalledWith(request);
    }
    onward.mockClear();
    for (const host of ['ovidsi.com', 'cdn-wedding.ovidsi.com', 'x.api.ovidsi.com', 'api.ovidsi.com.evil.com']) {
      await worker.fetch(new Request(`https://${host}/robots.txt`), env, {});
    }
    expect(onward).not.toHaveBeenCalled();
  } finally {
    onward.mockRestore();
  }
});

it('lets nobody claim a name that is passed on', () => {
  const names = env.PASS_THROUGH.split(',').map((name) => name.trim());
  expect(names).toEqual(['api', 'beta', 'cdn']);
  for (const name of names) expect(refusal(name)).toBe('reserved');
});

it('answers by path on workers.dev', () => {
  const on = (path) => route(new URL(`https://ovidsi-subdomain-host.someone.workers.dev${path}`), 'ovidsi.com');
  expect(on('/')).toEqual({ kind: 'site', path: '/' });
  expect(on('/admin')).toEqual({ kind: 'redirect', to: '/admin/' });
  expect(on('/admin/app.js')).toEqual({ kind: 'admin', path: '/app.js' });
  expect(on('/v1/health').kind).toBe('api');
  expect(on('/s/asha-rohan')).toEqual({ kind: 'redirect', to: '/s/asha-rohan/' });
  expect(on('/s/asha-rohan/rsvp')).toEqual({ kind: 'page', slug: 'asha-rohan', path: '/rsvp' });
  expect(on('/s/www/').kind).toBe('none');
});

it('serves the website and the admin panel only on their own hosts', async () => {
  const title = async (address) => /<title>(.*?)<\/title>/.exec(await (await send(address)).text())?.[1];
  expect(await title('https://ovidsi.com/')).toBe('Website home');
  expect(await title('https://ovidsi.com/unlock')).toBe('Unlock');
  expect(await title('https://ovidsi.com/legal')).toBe('Privacy');
  expect(await title('https://ovidsi.com/legal/')).toBe('Privacy');
  expect(await title('https://admin.ovidsi.com/')).toBe('Admin panel');
  expect(await title('https://x.workers.dev/admin/')).toBe('Admin panel');

  const page = await invitation();
  await publish(page);
  for (const path of ['/index.html', '/unlock', '/site.js', '/_site/index.html', '/_admin/index.html', '/admin/', '/%2e%2e/_site/index.html', '/_site%2findex.html', '/v1/health', '/v1/me/pages']) {
    const response = await visit(page.slug, path);
    expect(response.status, path).toBe(404);
    expect(await response.text(), path).not.toMatch(/Website home|Unlock|Admin panel|site"/);
  }
  for (const address of ['https://ovidsi.com/_admin/index.html', 'https://ovidsi.com/_site/index.html', 'https://admin.ovidsi.com/_site/index.html', 'https://ovidsi.com/nothing']) {
    expect((await send(address)).status, address).toBe(404);
  }
});

it('answers a missing shared file without looking for a page', async () => {
  const missing = await visit('any-couple', '/_a/art/none.webp');
  expect(missing.status).toBe(404);
  expect(missing.headers.get('content-type')).toContain('text/plain');
});

it('sends security headers with every kind of page', async () => {
  const site = await send('https://ovidsi.com/');
  expect(site.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  expect(site.headers.get('content-security-policy')).not.toContain('razorpay');
  expect(site.headers.get('permissions-policy')).toContain('payment=()');
  const unlock = await send('https://ovidsi.com/unlock');
  expect(unlock.headers.get('content-security-policy')).toMatch(/script-src [^;]*https:\/\/\*\.razorpay\.com/);
  expect(unlock.headers.get('permissions-policy')).toBeNull();
  const preview = await send('https://admin.ovidsi.com/preview.html');
  expect(preview.headers.get('content-security-policy')).toMatch(/^sandbox allow-scripts;/);
  expect(preview.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
  expect((await send('https://admin.ovidsi.com/')).headers.get('x-robots-tag')).toContain('noindex');
  for (const response of [site, unlock, preview]) {
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('strict-transport-security')).toBeTruthy();
  }
});

it('has a robots.txt for every host', async () => {
  const robots = async (address) => (await send(`${address}/robots.txt`)).text();
  expect(await robots('https://ovidsi.com')).toContain('Disallow: /unlock');
  expect(await robots('https://admin.ovidsi.com')).toMatch(/Disallow: \/\n/);
  expect(await robots('https://asha-rohan.ovidsi.com')).toContain('GPTBot');
});

it('refuses other methods', async () => {
  expect((await send('https://ovidsi.com/', { method: 'POST' })).status).toBe(405);
  expect((await visit('asha-rohan', '/', { method: 'POST' })).status).toBe(405);
  expect((await visit('asha-rohan', '/', { method: 'DELETE' })).status).toBe(405);
});
