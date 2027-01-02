import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIP_YES } from '@mixedtape/shared';
import { buildApp } from './app';
import { sweepClips } from './clips';
import { schema, type Db } from './db';
import type { Mail } from './mail';

const headers = { authorization: 'Bearer pw' }, DAY = 864e5, sent: Mail[] = [];
let db: Db, app: ReturnType<typeof buildApp>, bio = '';
const tracks: Record<string, object> = { mine: { user: { id: 'bob' } }, two: { user: { id: 'bob' } }, mix: { user: { id: 'bob' }, remix_of: { tracks: [{}] } } };
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  app = buildApp({ db, adminPassword: 'pw', mail: { site: 'https://x.test', post: async (m) => { sent.push(m); } }, ask: async (p) => (p.startsWith('/users/') ? { bio } : (tracks[p.split('/')[2]] as never) ?? null) });
});
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(60_000)]);
const yes = CLIP_YES.map(() => true), one = { trackId: 'mine', email: 'Bob@Example.com', artist: 'Bob', title: 'Mine', city: '', yes };
const offer = (p: object = {}) => app.inject({ method: 'POST', url: '/api/clips', payload: { ...one, ...p } });
const go = (id: string, what: string) => app.inject({ method: 'POST', url: `/api/clips/${id}/${what}` });
const send = (id: string, payload: Buffer = mp4) => app.inject({ method: 'POST', url: `/api/clips/${id}/video`, headers: { 'content-type': 'video/mp4' }, payload });
const admin = (method: 'GET' | 'POST' | 'PUT', path = '', payload?: object) => app.inject({ method, url: `/api/admin/clips${path}`, headers, payload });
const offers = async () => (await admin('GET')).json().offers as { id: string; state: string }[];

describe('videos from artists', () => {
  it('takes nothing until it is switched on', async () => {
    expect((await app.inject('/api/clips/open')).json()).toEqual({ open: false });
    expect((await offer()).statusCode).toBe(409);
    expect((await app.inject({ method: 'PUT', url: '/api/admin/clips/open', payload: { on: true } })).statusCode).toBe(401);
    expect((await admin('PUT', '/open', { on: true })).statusCode).toBe(204);
    expect((await app.inject('/api/clips/open')).json()).toEqual({ open: true });
  });

  it('needs every yes, an email and a song that is theirs alone', async () => {
    expect((await offer({ yes: yes.slice(1) })).statusCode).toBe(400);
    expect((await offer({ yes: [false, ...yes.slice(1)] })).statusCode).toBe(400);
    expect((await offer({ email: 'nope' })).statusCode).toBe(400);
    expect((await offer({ trackId: 'mix' })).statusCode).toBe(409);
    expect((await offer({ trackId: 'gone' })).statusCode).toBe(502);
  });

  it('never reaches us without the proof', async () => {
    const r = (await offer()).json(), { id, code } = r;
    expect((await send(id)).statusCode).toBe(409);
    bio = 'I make music'; expect((await go(id, 'prove')).statusCode).toBe(409);
    expect((await send(id)).statusCode).toBe(409);
    expect(await offers()).toEqual([]);
    bio = `I make music ${code}`; expect((await go(id, 'prove')).statusCode).toBe(204);
    expect((await send(id, Buffer.alloc(60_000))).statusCode).toBe(400);
    expect(sent).toHaveLength(0);
    expect((await send(id)).statusCode).toBe(204);
    expect((await send(id)).statusCode).toBe(409);
    expect(await offers()).toMatchObject([{ id, state: 'waiting', video: true, artist: 'Bob' }]);
    expect(sent[0]).toMatchObject({ to: 'bob@example.com', button: ['Take my yes back', `https://x.test/artists?stop=${id}`] });
    expect((await offer()).statusCode).toBe(409); // the same song again
    const [row] = await db.select().from(schema.clips).where(eq(schema.clips.id, id));
    expect(row.agreed).toBe(CLIP_YES.join('\n'));
  });

  it('shows the video to the admin only, who approves it', async () => {
    const [{ id }] = await offers();
    expect((await app.inject(`/api/admin/clips/${id}/video`)).statusCode).toBe(401);
    expect((await admin('GET', `/${id}/video`)).rawPayload.equals(mp4)).toBe(true);
    expect((await admin('POST', `/${id}`, { yes: true })).statusCode).toBe(204);
    expect((await offers())[0].state).toBe('approved');
  });

  it('lets the artist take it back, and tells us when it may be posted already', async () => {
    const [{ id }] = await offers();
    expect((await go(id, 'stop')).statusCode).toBe(204);
    expect(await offers()).toMatchObject([{ id, state: 'back', email: '', video: false }]);
    expect((await admin('POST', `/${id}`, { yes: true })).statusCode).toBe(404); // never again without a new yes
    expect((await admin('POST', `/${id}`, { yes: false })).statusCode).toBe(204);
    expect(await offers()).toEqual([]);
    const two = (await offer({ trackId: 'two' })).json().id;
    expect((await go(two, 'stop')).statusCode).toBe(204);
    expect(await db.select().from(schema.clips).where(eq(schema.clips.id, two))).toEqual([]);
  });

  it('forgets unfinished offers and old videos', async () => {
    const { id, code } = (await offer({ trackId: 'two' })).json();
    await sweepClips(db, Date.now() + DAY); expect((await go(id, 'prove')).statusCode).toBe(409);
    bio = code; await go(id, 'prove'); await send(id);
    await sweepClips(db, Date.now() + 31 * DAY);
    expect(await offers()).toMatchObject([{ id, video: false }]);
    await offer(); await sweepClips(db, Date.now() + 3 * DAY);
    expect(await db.select({ id: schema.clips.id }).from(schema.clips)).toEqual([{ id }]);
  });

  it('counts videos made and the visits they brought', async () => {
    for (const what of ['clip', 'visit', 'visit']) await app.inject({ method: 'POST', url: '/api/tally', payload: { what, id: 'mine' } });
    expect((await admin('GET')).json()).toMatchObject({ made: { today: 1, week: 1 }, came: { today: 2 }, best: [{ id: 'mine', n: 2 }] });
  });
});
