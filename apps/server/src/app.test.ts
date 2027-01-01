import { describe, expect, it } from 'vitest';
import { urlFor } from '@mixedtape/shared';
import { buildApp, withStart } from './app';

describe('server', () => {
  it('answers the health check', async () => {
    const res = await buildApp().inject('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
  });
  it('sends security headers', async () => {
    const res = await buildApp().inject('/api/health');
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['content-security-policy']).toContain("font-src 'self';");
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
  it('answers 501 for routes not built yet', async () => {
    const res = await buildApp().inject({ method: 'POST', url: '/api/tapes' });
    expect(res.statusCode).toBe(501);
  });
});

describe('staging login', () => {
  const app = () => buildApp({ sitePassword: 'pw' });
  const basic = (s: string) => ({ authorization: `Basic ${Buffer.from(s).toString('base64')}` });
  it('asks for a login when SITE_PASSWORD is set', async () => {
    const res = await app().inject('/');
    expect(res.statusCode).toBe(401);
    expect(res.headers['www-authenticate']).toContain('Basic');
  });
  it('turns the wrong password away', async () => {
    expect((await app().inject({ url: '/', headers: basic('any:nope') })).statusCode).toBe(401);
  });
  it('lets the right password in, with any user name', async () => {
    expect((await app().inject({ url: '/api/health', headers: basic('me:pw') })).statusCode).toBe(200);
  });
  it('leaves the health check and admin calls open (admin checks its own password)', async () => {
    expect((await app().inject('/api/health')).statusCode).toBe(200);
    expect((await app().inject({ url: '/api/admin/x', headers: { authorization: 'Bearer t' } })).statusCode).not.toBe(401);
  });
  it('keeps staging out of search engines', async () => {
    expect((await app().inject({ url: '/api/health', headers: basic('me:pw') })).headers['x-robots-tag']).toBe('noindex');
  });
  it('is off in production (no SITE_PASSWORD)', async () => {
    const res = await buildApp().inject('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-robots-tag']).toBeUndefined();
  });
});

describe('home page', () => {
  it('arrives with its list picked and already being fetched, from the same address the page uses', () => {
    const html = withStart('<head></head>', 'genre:R&B/Soul');
    expect(html).toContain('<meta name="start" content="genre:R&amp;B/Soul">');
    expect(withStart('<head></head>', '')).toBe('<head>\n    <meta name="start" content=""></head>'); // the home page: open, nothing to fetch yet
    expect(html.match(/href="([^"]+)"/)![1].replace(/&amp;/g, '&')).toBe(urlFor('genre:R&B/Soul'));
  });
});
