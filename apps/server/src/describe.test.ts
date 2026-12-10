import { describe, expect, it } from 'vitest';
import { buildApp } from './app';
import type { Interpret } from './describe';

const ask = (a: ReturnType<typeof buildApp>, text: unknown) =>
  a.inject({ method: 'POST', url: '/api/describe', payload: { text } });

describe('describe', () => {
  it('is off without an AI key', async () => {
    expect((await ask(buildApp(), 'rainy sunday')).statusCode).toBe(503);
  });

  it('refuses empty or too long text', async () => {
    const a = buildApp({ interpret: async () => ({ query: 'x' }) });
    expect((await ask(a, '  ')).statusCode).toBe(400);
    expect((await ask(a, 'x'.repeat(201))).statusCode).toBe(400);
  });

  it('returns search terms, dropping a genre or mood Audius does not know', async () => {
    const interpret: Interpret = async () => ({ query: 'rain', genre: 'Lo-Fi', mood: 'Gloomy' });
    const res = await ask(buildApp({ interpret }), 'music for a rainy sunday');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ query: 'rain', genre: 'Lo-Fi' });
  });

  it('answers 502 when the AI fails', async () => {
    const a = buildApp({ interpret: async () => { throw new Error('down'); } });
    expect((await ask(a, 'rainy sunday')).statusCode).toBe(502);
  });

  it('stops at the daily cap', async () => {
    const a = buildApp({ interpret: async () => ({ query: 'rain' }), describeCap: 1 });
    expect((await ask(a, 'one')).statusCode).toBe(200);
    expect((await ask(a, 'two')).statusCode).toBe(429);
  });
});
