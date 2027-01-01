import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { schema, type Db } from './db';
import type { Mail } from './mail';
import { checkSongs } from './songcheck';

let db: Db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
});
const PW = 'correct horse battery staple', site = 'https://site.example';
const setup = () => { const sent: Mail[] = []; return { sent, app: buildApp({ db, adminPassword: PW, mail: { site, post: async (m) => { sent.push(m); } } }) }; };
type App = ReturnType<typeof buildApp>;
const send = (app: App, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object, cookie = '', more = {}) => app.inject({ method, url, payload, headers: { ...(cookie && { cookie }), ...more } });
const tokenOf = (m: Mail) => m.button[1].split('#')[1];
async function login(s: ReturnType<typeof setup>, email: string, nickname = 'Nick') {
  expect((await send(s.app, 'POST', '/api/login', { email })).statusCode).toBe(200);
  const r = await send(s.app, 'POST', '/api/login/open', { token: tokenOf(s.sent.at(-1)!), nickname, ageConfirmed: true });
  expect(r.statusCode).toBe(200);
  return String(r.headers['set-cookie']).split(';')[0];
}
const mix = { sleeve: 'kraft', shell: 'cover', words: 'Night bus', fromName: 'Nick', tracks: ['aaa', 'bbb'], ageConfirmed: true };
const draft = { songs: ['aaa'], title: 'Later', nick: 'Nick' };

describe('logging in', () => {
  it('emails a link to our own address, whatever the request says its host is', async () => {
    const s = setup();
    const r = await send(s.app, 'POST', '/api/login', { email: ' Host@Example.com ' }, '', { host: 'evil.example', 'x-forwarded-host': 'evil.example' });
    expect(r.json()).toEqual({}); // the link is never in the answer
    expect(s.sent[0].to).toBe('host@example.com');
    expect(s.sent[0].button[1]).toMatch(/^https:\/\/site\.example\/login#[\w-]{43}$/);
  });
  it('asks a new person for a nickname first, then works once', async () => {
    const s = setup();
    await send(s.app, 'POST', '/api/login', { email: 'new@example.com' });
    const token = tokenOf(s.sent[0]);
    expect((await send(s.app, 'POST', '/api/login/open', { token })).json()).toEqual({ isNew: true });
    expect((await send(s.app, 'POST', '/api/login/open', { token, nickname: 'Mo' })).statusCode).toBe(400); // age
    const r = await send(s.app, 'POST', '/api/login/open', { token, nickname: 'Mo', ageConfirmed: true }, '', { 'x-forwarded-proto': 'https' });
    expect(r.json().me).toEqual({ email: 'new@example.com', nickname: 'Mo', tellPlayed: true, news: false });
    expect(r.headers['set-cookie']).toMatch(/HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/);
    expect((await send(s.app, 'POST', '/api/login/open', { token, nickname: 'Mo', ageConfirmed: true })).statusCode).toBe(410);
    const cookie = String(r.headers['set-cookie']).split(';')[0];
    expect((await send(s.app, 'GET', '/api/me', undefined, cookie)).json().me.nickname).toBe('Mo');
    await send(s.app, 'POST', '/api/logout', undefined, cookie);
    expect((await send(s.app, 'GET', '/api/me', undefined, cookie)).json().me).toBeNull();
  });
  it('refuses an old link, a wrong one, and a fourth email in an hour', async () => {
    const s = setup();
    for (let i = 0; i < 3; i++) await send(s.app, 'POST', '/api/login', { email: 'old@example.com' });
    expect((await send(s.app, 'POST', '/api/login', { email: 'old@example.com' })).statusCode).toBe(429);
    await db.update(schema.loginLinks).set({ createdAt: new Date(Date.now() - 31 * 60_000) }).where(eq(schema.loginLinks.email, 'old@example.com'));
    expect((await send(s.app, 'POST', '/api/login/open', { token: tokenOf(s.sent[0]), nickname: 'O', ageConfirmed: true })).statusCode).toBe(410);
    expect((await send(s.app, 'POST', '/api/login/open', { token: 'x'.repeat(43) })).statusCode).toBe(410);
    expect((await send(s.app, 'POST', '/api/login', { email: 'nope' })).statusCode).toBe(400);
  });
  it('without an email service: says so, and never gives the link away', async () => {
    const r = await send(buildApp({ db }), 'POST', '/api/login', { email: 'a@example.com' });
    expect(r.statusCode).toBe(503);
    expect(r.body).not.toContain('#');
  });
});

describe('news by email', () => {
  const row = async (email: string) => (await db.select().from(schema.accounts).where(eq(schema.accounts.email, email)))[0];
  it('only for a clear yes, kept with its time and words, and off again at once', async () => {
    const s = setup(), cookie = await login(s, 'quiet@example.com');
    expect((await row('quiet@example.com')).newsAt).toBeNull();
    await send(s.app, 'POST', '/api/login', { email: 'news@example.com' });
    const open = (more: object) => send(s.app, 'POST', '/api/login/open', { token: tokenOf(s.sent.at(-1)!), nickname: 'N', ageConfirmed: true, ...more });
    expect((await open({ news: true })).json().me.news).toBe(true);
    expect(await row('news@example.com')).toMatchObject({ newsAt: expect.any(Date), newsText: 'Email me news about mymixtape.fun' });
    expect((await send(s.app, 'PATCH', '/api/me', { news: true }, cookie)).json().me.news).toBe(true);
    const at = (await row('quiet@example.com')).newsAt;
    await send(s.app, 'PATCH', '/api/me', { news: true, nickname: 'Q' }, cookie);
    expect((await row('quiet@example.com')).newsAt).toEqual(at); // the first yes counts
    expect((await send(s.app, 'PATCH', '/api/me', { news: false }, cookie)).json().me.news).toBe(false);
    expect(await row('quiet@example.com')).toMatchObject({ newsAt: null, newsText: null, nickname: 'Q' });
  });
});

describe('news without an account', () => {
  const who = async (email: string) => (await db.select().from(schema.newsPeople).where(eq(schema.newsPeople.email, email)))[0];
  const answer = (app: App, token: string, on: boolean) => send(app, 'POST', '/api/news/confirm', { token, on });
  it('needs a yes from the email, once asked an hour, and the same link ends it', async () => {
    const s = setup(), ask = (email: string) => send(s.app, 'POST', '/api/news', { email });
    expect((await ask('nope')).statusCode).toBe(400);
    expect((await ask(' Reader@Example.com')).json()).toEqual({}); // never the link
    expect((await ask('reader@example.com')).json()).toEqual({});
    expect(s.sent).toHaveLength(1);
    expect(s.sent[0].button[1]).toMatch(/^https:\/\/site\.example\/news#[\w-]{43}$/);
    expect((await who('reader@example.com')).newsAt).toBeNull();
    expect((await answer(s.app, 'x'.repeat(43), true)).statusCode).toBe(410);
    expect((await answer(s.app, tokenOf(s.sent[0]), true)).statusCode).toBe(204);
    expect(await who('reader@example.com')).toMatchObject({ newsAt: expect.any(Date), newsText: 'Email me news about mymixtape.fun' });
    expect((await answer(s.app, tokenOf(s.sent[0]), false)).statusCode).toBe(204);
    expect(await who('reader@example.com')).toBeUndefined();
  });
  it('moves into the account when they make one, but only a confirmed yes', async () => {
    const s = setup();
    for (const [email, yes] of [['later@example.com', true], ['unsure@example.com', false]] as const) {
      await send(s.app, 'POST', '/api/news', { email });
      if (yes) await answer(s.app, tokenOf(s.sent.at(-1)!), true);
      const cookie = await login(s, email);
      expect((await send(s.app, 'GET', '/api/me', undefined, cookie)).json().me.news).toBe(yes);
      expect(await who(email)).toBeUndefined();
    }
  });
});

describe('what belongs to an account', () => {
  it('needs a log-in', async () => {
    const { app } = setup();
    for (const [m, u] of [['GET', '/api/me/tapes'], ['GET', '/api/me/drafts'], ['PUT', '/api/me/drafts/d1'], ['DELETE', '/api/me'], ['PATCH', '/api/me'], ['POST', '/api/me/tapes']] as const) expect((await send(app, m, u, m === 'GET' ? undefined : {})).statusCode).toBe(401);
  });
  it('lists its own tapes, and only their maker can hide or delete them', async () => {
    const s = setup(), a = await login(s, 'a1@example.com'), b = await login(s, 'b1@example.com');
    const { id } = (await send(s.app, 'POST', '/api/mixtapes', { ...mix, public: true }, a)).json();
    expect((await send(s.app, 'GET', '/api/me/tapes', undefined, a)).json()).toMatchObject([{ id, title: 'Night bus' }]);
    expect((await send(s.app, 'GET', '/api/me/tapes', undefined, b)).json()).toEqual([]);
    expect((await send(s.app, 'DELETE', `/api/mixtapes/${id}`, undefined, b)).statusCode).toBe(404);
    expect((await send(s.app, 'PUT', `/api/mixtapes/${id}/public`, { public: false }, a)).statusCode).toBe(204);
    expect((await send(s.app, 'DELETE', `/api/mixtapes/${id}`, undefined, a)).statusCode).toBe(204);
  });
  it('takes in tapes made before, by their key only', async () => {
    const s = setup(), a = await login(s, 'a2@example.com');
    const song = { trackId: 'aaa', sleeve: 'kraft', shell: 'cover', words: 'One', note: 'Hi', fromName: 'Nick', toName: 'Sam', ageConfirmed: true };
    const one = (await send(s.app, 'POST', '/api/tapes', song)).json(), other = (await send(s.app, 'POST', '/api/tapes', song)).json();
    expect((await send(s.app, 'POST', '/api/me/tapes', [one, { id: other.id, key: 'guess' }], a)).json()).toEqual({ joined: 1 });
    expect((await send(s.app, 'GET', '/api/me/tapes', undefined, a)).json()).toHaveLength(1);
    const b = await login(s, 'b2@example.com');
    expect((await send(s.app, 'POST', '/api/me/tapes', [one], b)).json()).toEqual({ joined: 0 }); // it has an owner
  });
  it('keeps unfinished mixtapes; the newest change wins', async () => {
    const s = setup(), a = await login(s, 'a3@example.com'), b = await login(s, 'b3@example.com'), now = Date.now();
    const put = (at: number, title: string, c = a) => send(s.app, 'PUT', '/api/me/drafts/d1', { at, data: { ...draft, title } }, c);
    expect((await put(now - 1000, 'One')).statusCode).toBe(204);
    await put(now, 'Two'); await put(now - 500, 'Late');
    await put(now, 'Theirs', b);
    expect((await send(s.app, 'GET', '/api/me/drafts', undefined, a)).json()).toEqual([{ ...draft, title: 'Two', id: 'd1', at: now }]);
    expect((await send(s.app, 'PUT', '/api/me/drafts/d2', { at: now, data: { ...draft, songs: ['<b>'] } }, a)).statusCode).toBe(400);
    await send(s.app, 'DELETE', '/api/me/drafts/d1', undefined, a);
    expect((await send(s.app, 'GET', '/api/me/drafts', undefined, a)).json()).toEqual([]);
    expect((await send(s.app, 'GET', '/api/me/drafts', undefined, b)).json()).toHaveLength(1);
  });
  it('is gone with the account, tapes and unfinished mixtapes too', async () => {
    const s = setup(), a = await login(s, 'a4@example.com');
    const { id } = (await send(s.app, 'POST', '/api/mixtapes', mix, a)).json();
    await send(s.app, 'PUT', '/api/me/drafts/d1', { at: 1, data: draft }, a);
    expect((await send(s.app, 'DELETE', '/api/me', undefined, a)).statusCode).toBe(204);
    expect((await send(s.app, 'GET', `/api/tapes/${id}`)).statusCode).toBe(404);
    expect((await send(s.app, 'GET', '/api/me', undefined, a)).json().me).toBeNull();
    expect(await db.select().from(schema.accounts).where(eq(schema.accounts.email, 'a4@example.com'))).toEqual([]);
    expect(await db.select().from(schema.loginLinks).where(eq(schema.loginLinks.email, 'a4@example.com'))).toEqual([]);
  });
});

describe('the email when a tape is played', () => {
  it('comes once, not for its maker, and can be turned off', async () => {
    const s = setup(), a = await login(s, 'a5@example.com'), play = (id: string, c = '') => send(s.app, 'POST', `/api/tapes/${id}/events`, { type: 'played' }, c);
    const { id } = (await send(s.app, 'POST', '/api/mixtapes', { ...mix, toName: 'Sam' }, a)).json(), n = s.sent.length;
    await play(id, a); await new Promise((r) => setTimeout(r, 50));
    expect(s.sent).toHaveLength(n);
    await play(id); await play(id); await new Promise((r) => setTimeout(r, 50));
    expect(s.sent).toHaveLength(n + 1);
    expect(s.sent.at(-1)).toMatchObject({ to: 'a5@example.com', subject: 'Sam played your mixtape “Night bus”' });
    expect((await send(s.app, 'PATCH', '/api/me', { tellPlayed: false }, a)).json().me.tellPlayed).toBe(false);
    const two = (await send(s.app, 'POST', '/api/mixtapes', mix, a)).json();
    await play(two.id); await new Promise((r) => setTimeout(r, 50));
    expect(s.sent).toHaveLength(n + 1);
  });
});

describe('today’s mixes', () => {
  it('are chosen in the admin and come first, in that order', async () => {
    const { app } = setup(), auth = { authorization: `Bearer ${PW}` }, ids: string[] = [];
    const maker = await login(setup(), 'picks@example.com');
    for (let i = 0; i < 3; i++) ids.push((await send(app, 'POST', '/api/mixtapes', { ...mix, public: true }, maker)).json().id);
    const hidden = (await send(app, 'POST', '/api/mixtapes', mix, maker)).json().id;
    expect((await send(app, 'PUT', '/api/admin/picks', { ids: [ids[0]] })).statusCode).toBe(401);
    expect((await send(app, 'PUT', '/api/admin/picks', { ids: [ids[1], ids[0], hidden] }, '', auth)).statusCode).toBe(204);
    const l = (await send(app, 'GET', '/api/mixtapes')).json() as { id: string; pick: number | null }[];
    expect(l.slice(0, 3).map((m) => [m.id, m.pick])).toEqual([[ids[1], 0], [ids[0], 1], [ids[2], null]]);
    expect(l.some((m) => m.id === hidden)).toBe(false);
    expect((await send(app, 'PUT', '/api/admin/picks', { ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, '', auth)).statusCode).toBe(400);
    expect((await send(app, 'PUT', '/api/admin/picks', { ids: [] }, '', auth)).statusCode).toBe(400); // the last choice stays
    expect(((await send(app, 'GET', '/api/mixtapes')).json() as { id: string }[])[0].id).toBe(ids[1]);
  });
  it('and a few we recommend, with a line on why', async () => {
    const { app } = setup(), auth = { authorization: `Bearer ${PW}` }, ids: string[] = [], maker = await login(setup(), 'house@example.com');
    for (let i = 0; i < 5; i++) ids.push((await send(app, 'POST', '/api/mixtapes', { ...mix, public: true }, maker)).json().id);
    const hidden = (await send(app, 'POST', '/api/mixtapes', mix, maker)).json().id;
    const say = async (id: string, why: unknown, h = auth as object) => (await send(app, 'PUT', `/api/admin/mixtapes/${id}/why`, { why }, '', h as never)).statusCode;
    expect(await say(ids[0], 'For late trains.', {})).toBe(401);
    expect(await say(hidden, 'Not public')).toBe(404);
    expect(await say(ids[0], 'x'.repeat(141))).toBe(400);
    for (const id of ids.slice(0, 4)) expect(await say(id, '  For late trains. ')).toBe(204);
    expect(await say(ids[4], 'One too many')).toBe(409);
    expect(await say(ids[0], 'Changed')).toBe(204);
    expect(await say(ids[1], '')).toBe(204);
    const l = (await send(app, 'GET', '/api/mixtapes')).json() as { id: string; why: string | null }[], why = (id: string) => l.find((m) => m.id === id)!.why;
    expect([why(ids[0]), why(ids[1]), why(ids[2])]).toEqual(['Changed', null, 'For late trains.']);
  });
  it('and the admin sees which tapes have songs that no longer play', async () => {
    const { app } = setup(), auth = { authorization: `Bearer ${PW}` }, maker = await login(setup(), 'gone@example.com');
    const id = (await send(app, 'POST', '/api/mixtapes', { ...mix, tracks: ['keep1', 'gone1'] }, maker)).json().id as string;
    const seen = async () => ((await send(app, 'GET', '/api/admin/gone', undefined, '', auth)).json() as { id: string }[]).find((t) => t.id === id);
    await checkSongs(db, async () => null); expect(await seen()).toBeUndefined(); // Audius is down
    await checkSongs(db, async (l) => l.filter((x) => x !== 'gone1')); expect(await seen()).toMatchObject({ songs: 2, gone: 1 });
    await checkSongs(db, async (l) => l); expect(await seen()).toBeUndefined(); // it's back
  });
});
