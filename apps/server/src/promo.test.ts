import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { schema, type Db } from './db';
import { forgetPromo, mayClip, stateOf } from './promo';

const PW = 'correct horse battery staple', headers = { authorization: `Bearer ${PW}` }, DAY = 864e5;
let db: Db, app: ReturnType<typeof buildApp>;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  app = buildApp({ db, adminPassword: PW });
});
const call = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', path = '', payload?: object) => app.inject({ method, url: `/api/admin/promo${path}`, headers, payload });
const pick = (trackId: string, free = false) => call('POST', '', { trackId, why: 'The bass line', free });
const list = async () => (await call('GET')).json();
const song = async (id: string) => (await list()).songs.find((s: { trackId: string }) => s.trackId === id);
const yes = { answer: 'yes', reply: 'Sure!', channel: 'Instagram', day: '2027-01-08', owns: true, nobodyElse: true, claim: true, file: true };
const none = { reply: '', channel: '', day: '', owns: false, nobodyElse: false, claim: false, file: false };

describe('promotion', () => {
  it('is only for the admin', async () => {
    expect((await app.inject('/api/admin/promo')).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/api/admin/promo', payload: {} })).statusCode).toBe(401);
  });

  it('makes a private tape for the artist, and keeps no name', async () => {
    const r = await pick('aaa'), id = r.json().tapeId;
    expect(r.statusCode).toBe(201);
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ trackId: 'aaa', note: 'The bass line', words: '', fromName: 'mymixtape.fun', toName: 'you', forArtist: true, public: false });
    expect((await app.inject('/api/mixtapes')).json()).toEqual([]);
    expect((await app.inject(`/api/tapes/${id}/preview.png`)).statusCode).toBe(200);
    expect((await pick('aaa')).statusCode).toBe(409);
    expect((await call('POST', '', { trackId: 'aab', why: ' ', free: false })).statusCode).toBe(400);
    // Not one of the visitors' tapes.
    const n = (await app.inject({ url: '/api/admin/numbers', headers })).json();
    expect([n.tapes.ones, n.series.songsSent.total, n.songs]).toEqual([0, 0, []]);
  });

  it('suggests what people play and put on tapes, never a song we had', async () => {
    for (const id of ['aaa', 'bbb']) await app.inject({ method: 'POST', url: '/api/tally', payload: { what: 'song', id } });
    const l = await list();
    expect([l.ideas, l.known]).toEqual([['bbb'], ['aaa']]);
  });

  it('never lets a song through to a clip without the file and a free license or a complete yes', async () => {
    const put = async (p: object) => { expect((await call('PUT', '/aaa/answer', p)).statusCode).toBe(204); return (await song('aaa')).clip; };
    expect((await song('aaa')).clip).toBe(false);
    expect(await put({ ...yes, answer: null })).toBe(false);
    for (const k of ['owns', 'nobodyElse', 'claim', 'file']) expect(await put({ ...yes, [k]: false })).toBe(false);
    for (const k of ['reply', 'channel', 'day']) expect((await call('PUT', '/aaa/answer', { ...yes, [k]: '' })).statusCode).toBe(400);
    expect(await put(yes)).toBe(true);
    expect(await put({ ...yes, answer: 'no' })).toBe(false); // taken back
    await pick('free', true);
    expect((await song('free')).clip).toBe(false);
    await call('PUT', '/free/answer', { answer: null, ...none, file: true });
    expect((await song('free')).clip).toBe(true);
  });

  it('asks again right before a video, and remembers where the music starts', async () => {
    const clip = async (id: string, p: object) => (await call('PUT', `/${id}/clip`, p)).statusCode;
    expect(await clip('aaa', { start: 30, made: false })).toBe(409); // the yes was taken back
    expect(await clip('zzz', { start: 30, made: false })).toBe(404);
    expect(await clip('free', { start: -1, made: false })).toBe(400);
    expect(await clip('free', { start: 42, made: false })).toBe(204);
    expect(await song('free')).toMatchObject({ startAt: 42, clipAt: null });
    expect(await clip('free', { start: 42, made: true })).toBe(204);
    expect((await song('free')).clipAt).toBeTruthy();
    expect((await app.inject({ method: 'PUT', url: '/api/admin/promo/free/clip', payload: { start: 1, made: false } })).statusCode).toBe(401);
  });

  it('closes a song after a week without an answer', () => {
    const now = Date.now(), s = { state: 'sent' as const, free: false, sentAt: new Date(now - 6 * DAY) };
    expect(stateOf(s, none, now)).toBe('sent');
    expect(stateOf({ ...s, sentAt: new Date(now - 8 * DAY) }, none, now)).toBe('silent');
    expect(mayClip({ ...s, free: true, sentAt: new Date(now - 8 * DAY) }, { ...none, file: true }, now)).toBe(true);
  });

  it('forgets everything but the id half a year after a no or no answer', async () => {
    await pick('ccc'); await call('POST', '/ccc/sent'); await pick('ddd'); await call('POST', '/ddd/sent'); await call('PUT', '/ddd/answer', yes);
    const tapeId = (await song('ccc')).tapeId;
    await forgetPromo(db); expect((await song('ccc')).state).toBe('sent');
    await forgetPromo(db, Date.now() + 200 * DAY);
    const l = await list();
    expect(l.songs.map((s: { trackId: string }) => s.trackId).sort()).toEqual(['ddd', 'free']);
    expect(l.known.sort()).toEqual(['aaa', 'ccc', 'ddd', 'free']);
    expect(await db.select().from(schema.promoPermissions).where(eq(schema.promoPermissions.trackId, 'aaa'))).toEqual([]);
    expect((await app.inject(`/api/tapes/${tapeId}`)).statusCode).toBe(404);
  });

  it('takes a song back with its tape', async () => {
    const { tapeId } = await song('ddd');
    expect((await call('DELETE', '/ddd')).statusCode).toBe(204);
    expect((await app.inject(`/api/tapes/${tapeId}`)).statusCode).toBe(404);
    expect((await list()).known).not.toContain('ddd');
  });
});
