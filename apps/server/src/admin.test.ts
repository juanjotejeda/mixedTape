import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { schema, type Db } from './db';

let db: Db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
});

const tape = { trackId: 'QVkPv', sleeve: 'rose', shell: 'ocean', note: 'Hi', fromName: 'Juan', toName: 'Sam', ageConfirmed: true };
const PW = 'correct horse battery staple';
const auth = { authorization: `Bearer ${PW}` };
const app = () => buildApp({ db, adminPassword: PW, audiusUsage: async () => null });
const make = async (a: ReturnType<typeof buildApp>) => (await a.inject({ method: 'POST', url: '/api/tapes', payload: tape })).json().id as string;

describe('admin', () => {
  it('is off when no password is set', async () => {
    const res = await buildApp({ db }).inject({ url: '/api/admin/stats', headers: auth });
    expect(res.statusCode).toBe(503);
  });

  it('refuses a missing or wrong password', async () => {
    expect((await app().inject('/api/admin/stats')).statusCode).toBe(401);
    expect((await app().inject({ url: '/api/admin/stats', headers: { authorization: 'Bearer nope' } })).statusCode).toBe(401);
  });

  it('counts made, opened, played and sent back per day and week', async () => {
    const a = app();
    const id = await make(a);
    for (const type of ['opened', 'opened', 'played']) await a.inject({ method: 'POST', url: `/api/tapes/${id}/events`, payload: { type } });
    await a.inject({ method: 'POST', url: '/api/tapes', payload: { ...tape, replyTo: id } });
    const res = await a.inject({ url: '/api/admin/stats', headers: auth });
    expect(res.statusCode).toBe(200);
    const { days, weeks } = res.json();
    const today = new Date().toISOString().slice(0, 10);
    expect(days[0]).toMatchObject({ period: today, opened: 1, played: 1, replied: 1 }); // distinct tapes, not clicks
    expect(days[0].made).toBeGreaterThanOrEqual(2);
    expect(weeks[0].played).toBeGreaterThanOrEqual(1);
  });

  it('lists reports and can disable, mark done and delete', async () => {
    const a = app();
    const id = await make(a);
    await a.inject({ method: 'POST', url: `/api/tapes/${id}/report`, payload: { reason: 'Rude note' } });
    const list = (await a.inject({ url: '/api/admin/reports', headers: auth })).json();
    const r = list.find((x: { tapeId: string }) => x.tapeId === id);
    expect(r).toMatchObject({ reason: 'Rude note', note: 'Hi', fromName: 'Juan', status: 'finished', handled: false });

    expect((await a.inject({ method: 'POST', url: `/api/admin/tapes/${id}/disable`, headers: auth })).statusCode).toBe(204);
    expect((await a.inject(`/api/tapes/${id}`)).statusCode).toBe(404);
    expect((await a.inject({ method: 'POST', url: `/api/admin/reports/${r.id}/handled`, headers: auth })).statusCode).toBe(204);

    expect((await a.inject({ method: 'DELETE', url: `/api/admin/tapes/${id}`, headers: auth })).statusCode).toBe(204);
    expect((await a.inject({ method: 'DELETE', url: `/api/admin/tapes/${id}`, headers: auth })).statusCode).toBe(404);
    const after = (await a.inject({ url: '/api/admin/reports', headers: auth })).json();
    expect(after.some((x: { tapeId: string }) => x.tapeId === id)).toBe(false);
  });

  it('saves wishes and gives them back as a list and a CSV', async () => {
    const a = app();
    expect((await a.inject({ method: 'POST', url: '/api/wishes', payload: { wish: '  ' } })).statusCode).toBe(400);
    expect((await a.inject({ method: 'POST', url: '/api/wishes', payload: { name: 'Ana', wish: 'Mixtapes with 3 songs', why: 'Say "more", =fun', device: 'phone' } })).statusCode).toBe(201);
    expect((await a.inject('/api/admin/wishes')).statusCode).toBe(401);
    const list = (await a.inject({ url: '/api/admin/wishes', headers: auth })).json();
    expect(list[0]).toMatchObject({ name: 'Ana', wish: 'Mixtapes with 3 songs', device: 'phone' });
    const csv = await a.inject({ url: '/api/admin/wishes.csv', headers: auth });
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body.split('\r\n')[0]).toBe('\uFEFFWhen,First name,Wish,Why,Device');
    expect(csv.body).toContain(',Ana,Mixtapes with 3 songs,"Say ""more"", =fun",phone');
  });
});

describe('google analytics', () => {
  it('says it is not set up when the keys are missing', async () => {
    const res = await app().inject({ url: '/api/admin/ga', headers: auth });
    expect(res.json()).toEqual({ configured: false });
  });

  it('turns report rows into label and number pairs', async () => {
    const { pairs } = await import('./ga');
    expect(pairs([{ dimensionValues: [{ value: 'mobile' }], metricValues: [{ value: '12' }] }])).toEqual([['mobile', 12]]);
    expect(pairs(undefined)).toEqual([]);
  });

  it('never echoes a broken key back', async () => {
    const { gaStats } = await import('./ga');
    const r = await gaStats({ GA_PROPERTY_ID: '1', GA_SERVICE_ACCOUNT: 'secret-bits' });
    expect(JSON.stringify(r)).not.toContain('secret');
  });
});
