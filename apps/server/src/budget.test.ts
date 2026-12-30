import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { budget, level } from './budget';
import { schema, type Db } from './db';

let db: Db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
});
const used = (n: number) => async () => ({ remaining: 500_000 - n, limit: 500_000 });
const tape = { trackId: 'QVkPv', sleeve: 'rose', shell: 'ocean', note: 'Hi', fromName: 'Juan', toName: 'Sam', ageConfirmed: true };

describe('Audius budget', () => {
  it('warns at 80% and locks at 95%; unknown never locks', () => {
    expect(level({ remaining: 100_001, limit: 500_000 })).toBe('ok');
    expect(level({ remaining: 100_000, limit: 500_000 })).toBe('warn');
    expect(level({ remaining: 25_000, limit: 500_000 })).toBe('locked');
    expect(level(null)).toBe('ok');
  });

  it('asks Audius at most once per 10 minutes', async () => {
    let calls = 0;
    const check = budget(async () => { calls++; return null; });
    await check(); await check();
    expect(calls).toBe(1);
  });

  it('answers within a second when Audius never does, so the home page never waits for it', async () => {
    const t0 = Date.now(), app = buildApp({ db, audiusUsage: () => new Promise(() => {}) });
    expect((await app.inject('/api/status')).json()).toMatchObject({ locked: false });
    expect(Date.now() - t0).toBeLessThan(2000);
  }, 4000);

  it('tells the web app when it is locked, and refuses new tapes then', async () => {
    const open = buildApp({ db, audiusUsage: used(10) });
    expect((await open.inject('/api/status')).json()).toMatchObject({ locked: false });
    expect((await open.inject({ method: 'POST', url: '/api/tapes', payload: tape })).statusCode).toBe(201);

    const shut = buildApp({ db, audiusUsage: used(480_000) });
    const s = (await shut.inject('/api/status')).json();
    expect(s.locked).toBe(true);
    expect(s.back).toMatch(/^\d{4}-\d{2}-01$/);
    expect((await shut.inject({ method: 'POST', url: '/api/tapes', payload: tape })).statusCode).toBe(503);
  });
});
