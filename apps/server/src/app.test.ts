import { describe, expect, it } from 'vitest';
import { buildApp } from './app';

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
