import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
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
    const res = await buildApp({ db }).inject({ url: '/api/admin/numbers', headers: auth });
    expect(res.statusCode).toBe(503);
  });

  it('refuses a missing or wrong password', async () => {
    expect((await app().inject('/api/admin/numbers')).statusCode).toBe(401);
    expect((await app().inject({ url: '/api/admin/numbers', headers: { authorization: 'Bearer nope' } })).statusCode).toBe(401);
  });

  it('counts what happens on the site, and keeps private tapes private', async () => {
    const a = app(), get = async (days = 28) => (await a.inject({ url: `/api/admin/numbers?days=${days}`, headers: auth })).json();
    const id = await make(a);
    for (const type of ['opened', 'opened', 'played']) await a.inject({ method: 'POST', url: `/api/tapes/${id}/events`, payload: { type } });
    await a.inject({ method: 'POST', url: '/api/tapes', payload: { ...tape, words: 'Our secret', replyTo: id } });
    const say = (payload: object) => a.inject({ method: 'POST', url: '/api/tally', payload });
    for (const p of [{ what: 'song', id: 'QVkPv' }, { what: 'song', id: 'QVkPv' }, { what: 'like', id: 'QVkPv' }, { what: 'like', id: 'zzz' }, { what: 'like', id: 'zzz', off: true }, { what: 'artist', id: 'bob' }, { what: 'clip', id: 'QVkPv' }, { what: 'visit', id: 'QVkPv' }]) expect((await say(p)).statusCode).toBe(204);
    for (const p of [{ what: 'secret', id: 'a' }, { what: 'song', id: 'a b' }, { what: 'song' }]) expect((await say(p)).statusCode).toBe(400);
    const r = await get(), today = new Date().toISOString().slice(0, 10);
    expect(r.series.songsSent.days).toHaveLength(28);
    expect(r.series.songsSent.days.at(-1)).toEqual([today, 2]);
    expect(r.series).toMatchObject({ opened: { now: 2, before: 0 }, played: { total: 1 }, replied: { total: 1 }, songs: { now: 2 }, likes: { now: 1, total: 1 }, artistLikes: { total: 1 }, mixtapes: { total: 0 } });
    expect(r.songs[0]).toEqual({ id: 'QVkPv', plays: 2, likes: 1, mixtapes: 0, sent: 2 });
    expect(r.songs.some((x: { id: string }) => x.id === 'zzz')).toBe(false); // liked, then not anymore
    expect(r.artists).toEqual([{ id: 'bob', likes: 1 }]);
    expect(r.tapes.funnel).toEqual([2, 1, 1, 1]);
    expect(r.latest.map((l: { what: string }) => l.what)).toContain('played');
    expect(JSON.stringify(r)).not.toMatch(/Our secret|Sam|@/);
    // Earlier days count as the days before.
    await db.update(schema.tapes).set({ createdAt: new Date(Date.now() - 10 * 864e5) }).where(eq(schema.tapes.id, id));
    expect((await get(7)).series.songsSent).toMatchObject({ total: 2, now: 1, before: 1 });
    expect((await get(12345)).days).toBe(28);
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

describe('contact form', () => {
  it('keeps the message for the admin and emails us, never the sender', async () => {
    const sent: { to: string; lines: string[] }[] = [];
    const a = buildApp({ db, adminPassword: PW, mail: { site: 'https://x.test', post: async (m) => { sent.push(m); } } });
    const say = async (payload: object) => (await a.inject({ method: 'POST', url: '/api/contact', payload })).statusCode;
    expect(await say({ email: 'nope', text: 'Hi' })).toBe(400);
    expect(await say({ email: 'ana@example.com', text: '  ' })).toBe(400);
    expect(await say({ name: 'Ana', email: 'ana@example.com', text: 'Hello <b>there</b>' })).toBe(201);
    expect(sent.map((m) => m.to)).toEqual(['hello@mymixtape.fun']);
    expect((await a.inject('/api/admin/messages')).statusCode).toBe(401);
    const list = async () => (await a.inject({ url: '/api/admin/messages', headers: auth })).json();
    const open = async () => (await a.inject({ url: '/api/admin/numbers', headers: auth })).json().health.messages;
    const [m] = await list();
    expect(m).toMatchObject({ name: 'Ana', email: 'ana@example.com', text: 'Hello <b>there</b>', handled: false });
    expect(await open()).toBe(1);
    await a.inject({ method: 'POST', url: `/api/admin/messages/${m.id}/handled`, headers: auth });
    expect(await open()).toBe(0);
    await a.inject({ method: 'DELETE', url: `/api/admin/messages/${m.id}`, headers: auth });
    expect(await list()).toEqual([]);
  });
  it('still takes the message when the email fails', async () => {
    const a = buildApp({ db, adminPassword: PW, mail: { site: 'https://x.test', post: async () => { throw new Error('down'); } } });
    expect((await a.inject({ method: 'POST', url: '/api/contact', payload: { email: 'bo@example.com', text: 'Hi' } })).statusCode).toBe(201);
  });
});

describe('visits from umami', () => {
  it('says it is not set up when the share link is missing', async () => {
    const res = await app().inject({ url: '/api/admin/visits', headers: auth });
    expect(res.json()).toEqual({ configured: false });
  });

  it('turns umami rows into label and number pairs', async () => {
    const { pairs } = await import('./umami');
    expect(pairs([{ x: 'mobile', y: 12 }])).toEqual([['mobile', 12]]);
    expect(pairs(undefined)).toEqual([]);
  });

  it('never shows the secret address of a tape', async () => {
    const { pageNames, siteNames } = await import('./umami');
    expect(pageNames([['/', 5], ['/t/abc', 4], ['/t/def', 3], ['/admin#usage', 9]])).toEqual([['A shared tape', 7], ['Homepage', 5]]);
    expect(siteNames([['l.facebook.com', 1], ['facebook.com', 3], ['last.fm', 2]])).toEqual([['facebook.com', 4], ['last.fm', 2]]);
  });
});
