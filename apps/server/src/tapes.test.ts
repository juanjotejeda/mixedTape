import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { withTags } from './tapes';
import { eq } from 'drizzle-orm';
import { schema, type Db } from './db';

let db: Db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
});

const tape = { trackId: 'QVkPv', sleeve: 'rose', shell: 'ocean', words: 'Summer song', note: 'Made me think of you', fromName: 'Juan', toName: 'Sam', ageConfirmed: true };
const make = (app: ReturnType<typeof buildApp>, body: object = tape) => app.inject({ method: 'POST', url: '/api/tapes', payload: body });

describe('tapes', () => {
  it('saves a tape and gives back an unguessable id', async () => {
    const res = await make(buildApp({ db }));
    expect(res.statusCode).toBe(201);
    expect(res.json().id).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });

  it('shows the tape to anyone with the link, without emails', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, fromEmail: 'juan@example.com', toEmail: 'sam@example.com' })).json();
    const got = await app.inject(`/api/tapes/${id}`);
    expect(got.json()).toMatchObject({ id, trackId: 'QVkPv', note: 'Made me think of you', toName: 'Sam' });
    expect(got.body).not.toContain('example.com');
  });

  it('keeps the stickers and words on the cassette', async () => {
    const app = buildApp({ db });
    const decor = [{ k: 't', v: 'road trip', x: 30, y: 70, r: 8, s: 1.2 }];
    const { id } = (await make(app, { ...tape, decor, label: 'sky' })).json();
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ decor, label: 'sky' });
    const { id: plain } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${plain}`)).json().decor).toEqual([]);
  });

  it('keeps the colour chosen on the slider, and none when it was not moved', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, hue: 200 })).json();
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ hue: 200 });
    const { id: plain } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${plain}`)).json()).toMatchObject({ hue: null });
    expect((await make(app, { ...tape, hue: 361 })).statusCode).toBeLessThan(300); // white
    expect((await make(app, { ...tape, hue: 362 })).statusCode).toBe(400);
  });

  it('keeps how see-through the tape is and whether it has a label; the usual look when neither is said', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, clear: 80, sticker: false })).json();
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ clear: 80, sticker: false });
    expect((await app.inject(`/api/tapes/${id}/preview.png`)).statusCode).toBe(200);
    const { id: plain } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${plain}`)).json()).toMatchObject({ clear: null, sticker: true });
    expect((await make(app, { ...tape, clear: 101 })).statusCode).toBe(400);
  });

  it('refuses a last name with the reason', async () => {
    const res = await make(buildApp({ db }), { ...tape, toName: 'Sam Smith' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'First name only, no last name', field: 'toName' });
  });

  it('answers 404 for unknown or malformed ids', async () => {
    const app = buildApp({ db });
    expect((await app.inject('/api/tapes/nope1234nope1234')).statusCode).toBe(404);
    expect((await app.inject('/api/tapes/%3Cscript%3E')).statusCode).toBe(404);
  });

  it('counts opens and plays, and remembers the first play', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${id}`)).json().played).toBe(false);
    const ev = (type: string) => app.inject({ method: 'POST', url: `/api/tapes/${id}/events`, payload: { type } });
    expect((await ev('opened')).statusCode).toBe(204);
    expect((await ev('played')).statusCode).toBe(204);
    expect((await ev('played')).statusCode).toBe(204);
    expect((await ev('replied')).statusCode).toBe(400); // only the server records replies
    expect((await app.inject(`/api/tapes/${id}`)).json().played).toBe(true);
    const events = await db.select().from(schema.tapeEvents).where(eq(schema.tapeEvents.tapeId, id));
    expect(events.map((e) => e.type).sort()).toEqual(['opened', 'played', 'played']);
    const [t] = await db.select().from(schema.tapes).where(eq(schema.tapes.id, id));
    expect(t.firstPlayedAt).toBeInstanceOf(Date);
  });

  it('refuses events for a tape that is not there', async () => {
    const res = await buildApp({ db }).inject({ method: 'POST', url: '/api/tapes/nope1234nope1234/events', payload: { type: 'played' } });
    expect(res.statusCode).toBe(404);
  });

  it('records a reply on the tape it answers', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    const back = await make(app, { ...tape, fromName: 'Sam', toName: 'Juan', replyTo: id });
    expect(back.statusCode).toBe(201);
    const events = await db.select().from(schema.tapeEvents).where(eq(schema.tapeEvents.tapeId, id));
    expect(events.map((e) => e.type)).toEqual(['replied']);
    const lost = await make(app, { ...tape, replyTo: 'nope1234nope1234' });
    expect(lost.statusCode).toBe(201); // a reply to a missing tape is still a tape
  });

  it('takes a report with a reason', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    const rep = (reason: string) => app.inject({ method: 'POST', url: `/api/tapes/${id}/report`, payload: { reason } });
    expect((await rep('')).statusCode).toBe(400);
    expect((await rep('Spam')).statusCode).toBe(201);
    const rows = await db.select().from(schema.reports).where(eq(schema.reports.tapeId, id));
    expect(rows.map((r) => r.reason)).toEqual(['Spam']);
  });

  it('limits how many tapes one address can make', async () => {
    const app = buildApp({ db });
    const codes = [];
    for (let i = 0; i < 21; i++) codes.push((await make(app)).statusCode);
    expect(codes.slice(0, 20).every((c) => c === 201)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('draws a PNG preview', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    const res = await app.inject(`/api/tapes/${id}/preview.png`);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.rawPayload.subarray(1, 4).toString()).toBe('PNG');
    // Chat apps (WhatsApp on the Mac and web) show it from their own site.
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  }, 20000);
});

describe('link preview tags', () => {
  it('swaps the home page preview for the tape\'s own', () => {
    const home = '<head><title>x</title>\n<!-- og: home -->\n<meta property="og:image" content="/og.jpg">\n<!-- /og -->\n</head>';
    const out = withTags(home, '<meta property="og:image" content="/tape.png">');
    expect(out).not.toContain('/og.jpg');
    expect(out.match(/og:image/g)).toHaveLength(1);
    expect(out).toContain('/tape.png');
  });
});

describe('voice message', () => {
  // A tiny fake WebM: the real magic bytes, then filler.
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000, 7)]);
  const voice = { data: webm.toString('base64'), secs: 12.4 };

  it('keeps a recorded message with the tape and plays it back', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, voice })).json();
    expect((await app.inject(`/api/tapes/${id}`)).json().voice).toBe(12.4);
    const got = await app.inject(`/api/tapes/${id}/voice`);
    expect(got.statusCode).toBe(200);
    expect(got.headers['content-type']).toBe('audio/webm');
    expect(got.rawPayload.equals(webm)).toBe(true);
  });

  it('answers byte ranges, which Safari needs to play audio', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app, { ...tape, voice })).json();
    const got = await app.inject({ url: `/api/tapes/${id}/voice`, headers: { range: 'bytes=0-3' } });
    expect(got.statusCode).toBe(206);
    expect(got.headers['content-range']).toBe(`bytes 0-3/${webm.length}`);
    expect(got.rawPayload.equals(webm.subarray(0, 4))).toBe(true);
  });

  it('tapes without a message have none', async () => {
    const app = buildApp({ db });
    const { id } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${id}`)).json().voice).toBeNull();
    expect((await app.inject(`/api/tapes/${id}/voice`)).statusCode).toBe(404);
  });

  it('takes a message of up to a minute', async () => {
    const app = buildApp({ db });
    expect((await make(app, { ...tape, voice: { ...voice, secs: 45 } })).statusCode).toBe(201);
  });

  it('refuses anything that is not audio, or longer than a minute', async () => {
    const app = buildApp({ db });
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(2000)]).toString('base64');
    expect((await make(app, { ...tape, voice: { data: png, secs: 5 } })).statusCode).toBe(400);
    expect((await make(app, { ...tape, voice: { ...voice, secs: 75 } })).statusCode).toBe(400);
  });

  it('stays, and only its sender can take it off the tape', async () => {
    const app = buildApp({ db }), { id, key } = (await make(app, { ...tape, voice })).json();
    const old = (days: number, keep: boolean) => db.update(schema.voices).set({ keep, createdAt: new Date(Date.now() - days * 864e5) }).where(eq(schema.voices.tapeId, id));
    const has = async () => (await app.inject(`/api/tapes/${id}`)).json().voice !== null;
    await old(400, true); expect(await has()).toBe(true);
    // Recorded under the old promise: deleted after 60 days.
    await old(59, false); expect(await has()).toBe(true);
    await old(61, false); expect(await has()).toBe(false);
    expect((await app.inject(`/api/tapes/${id}/voice`)).statusCode).toBe(404);
    await old(1, true);
    const off = (k: string) => app.inject({ method: 'DELETE', url: `/api/mixtapes/${id}/voice`, headers: { 'x-tape-key': k } });
    expect((await off('guess')).statusCode).toBe(404); expect(await has()).toBe(true);
    expect((await off(key)).statusCode).toBe(204); expect(await has()).toBe(false);
    expect((await app.inject(`/api/tapes/${id}`)).statusCode).toBe(200); // the tape itself stays
  });
});

describe('mixtapes', () => {
  const mix = { tracks: ['aaa', 'bbb', 'ccc'], sleeve: 'kraft', shell: 'cover', words: 'Late drive', fromName: 'DJ Nobody', ageConfirmed: true };
  let cookie = ''; // a maker who is logged in
  beforeAll(async () => {
    const app = buildApp({ db, mail: { site: 'https://x.example', show: true } }), { link } = (await app.inject({ method: 'POST', url: '/api/login', payload: { email: 'maker@example.com' } })).json();
    cookie = String((await app.inject({ method: 'POST', url: '/api/login/open', payload: { token: link.split('#')[1], nickname: 'Maker', ageConfirmed: true } })).headers['set-cookie']).split(';')[0];
  });
  const post = (app: ReturnType<typeof buildApp>, body: object, as = cookie) => app.inject({ method: 'POST', url: '/api/mixtapes', payload: body, headers: as ? { cookie: as } : {} });
  const listed = async (app: ReturnType<typeof buildApp>, id: string) => (await app.inject('/api/mixtapes')).json().find((t: { id: string }) => t.id === id);
  it('needs an account to make one, but not to send one song', async () => {
    const app = buildApp({ db });
    expect((await post(app, { sleeve: 'kraft', shell: 'cover', words: 'Mine', fromName: 'Nick', tracks: ['a1'], ageConfirmed: true }, '')).statusCode).toBe(401);
    expect((await make(app)).statusCode).toBe(201);
  });

  it('keeps the songs in order and never gives the key away', async () => {
    const app = buildApp({ db }), { id, key } = (await post(app, mix)).json(), got = await app.inject(`/api/tapes/${id}`);
    expect(got.json()).toMatchObject({ trackId: 'aaa', tracks: ['aaa', 'bbb', 'ccc'], public: false, fromName: 'DJ Nobody', toName: '' });
    expect(key).toHaveLength(32);
    expect(got.body).not.toMatch(/key/i);
    expect(await listed(app, id)).toBeUndefined(); // link only
    expect((await app.inject(`/api/tapes/${id}/preview.png`)).statusCode).toBe(200);
  });
  it('refuses no songs, repeats, too many songs, no title and no nickname', async () => {
    const app = buildApp({ db });
    for (const bad of [{ tracks: [] }, { tracks: ['aaa', 'aaa'] }, { tracks: Array.from({ length: 121 }, (_, i) => `t${i}`) }, { words: ' ' }, { fromName: '' }, { tracks: ['a/b', 'c'] }])
      expect((await post(app, { ...mix, ...bad })).statusCode).toBe(400);
  });
  it('a public one is listed, without anything meant for one person', async () => {
    const app = buildApp({ db }), { id } = (await post(app, { ...mix, public: true, toName: 'Sam', note: 'only for you', voice: { data: 'x', secs: 5 } })).json();
    expect(await listed(app, id)).toEqual({ id, title: 'Late drive', by: 'DJ Nobody', trackId: 'aaa', tracks: ['aaa', 'bbb', 'ccc'], shell: 'cover', label: 'cream', hue: null, clear: null, sticker: true, style: null, decor: [], pick: null, why: null, at: expect.any(String), sent: 0, plays: 0 });
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ toName: '', note: '', voice: null });
  });
  it('sends a public one on as a private copy for one friend, and counts it', async () => {
    const app = buildApp({ db }), pub = (await post(app, { ...mix, public: true })).json().id, own = (await post(app, mix)).json().id;
    const send = (id: string, body = {}) => app.inject({ method: 'POST', url: `/api/mixtapes/${id}/send`, payload: { fromName: 'Etanislao', toName: 'Sam', note: 'For the drive', ageConfirmed: true, tracks: ['X9'], words: 'Mine', ...body } });
    const r = await send(pub); expect(r.statusCode).toBe(201);
    const t = (await app.inject({ url: `/api/tapes/${r.json().id}` })).json(), was = (await app.inject({ url: `/api/tapes/${pub}` })).json();
    expect(t).toMatchObject({ tracks: was.tracks, words: was.words, hue: was.hue, public: false, madeBy: was.fromName, fromName: 'Etanislao', toName: 'Sam', note: 'For the drive' });
    expect(await listed(app, r.json().id)).toBeUndefined();
    await app.inject({ method: 'POST', url: `/api/tapes/${pub}/events`, payload: { type: 'played' } });
    expect(await listed(app, pub)).toMatchObject({ sent: 1, plays: 1 });
    expect((await send(own)).statusCode).toBe(404); // a private one can't be passed on
    expect((await send(pub, { toName: '' })).statusCode).toBe(400);
  });
  it('only its key can publish, hide or delete it', async () => {
    const app = buildApp({ db }), { id, key } = (await post(app, mix)).json();
    const pub = (on: boolean, k: string) => app.inject({ method: 'PUT', url: `/api/mixtapes/${id}/public`, payload: { public: on }, headers: { 'x-tape-key': k } });
    const del = (k: string) => app.inject({ method: 'DELETE', url: `/api/mixtapes/${id}`, headers: { 'x-tape-key': k } });
    expect((await pub(true, 'wrong')).statusCode).toBe(404);
    expect((await pub(true, key)).statusCode).toBe(204);
    expect(await listed(app, id)).toBeTruthy();
    expect((await pub(false, key)).statusCode).toBe(204);
    expect(await listed(app, id)).toBeUndefined();
    expect((await del('wrong')).statusCode).toBe(404);
    expect((await del(key)).statusCode).toBe(204);
    expect((await app.inject(`/api/tapes/${id}`)).statusCode).toBe(404);
  });
  const webm = (n: number) => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000, n)]);
  const say = async (app: ReturnType<typeof buildApp>, n: number, as = cookie) => (await app.inject({ method: 'POST', url: '/api/me/voices', payload: { data: webm(n).toString('base64'), secs: n }, headers: { cookie: as } }));
  const get = (app: ReturnType<typeof buildApp>, url: string, as = cookie) => app.inject({ url, headers: { cookie: as } });
  it('has as many voice messages as its maker likes, at their place between the songs', async () => {
    const app = buildApp({ db }), [a, b, c] = [(await say(app, 5)).json().id, (await say(app, 6)).json().id, (await say(app, 7)).json().id];
    expect((await say(app, 5, '')).statusCode).toBe(401);
    expect((await get(app, `/api/me/voices/${a}`)).rawPayload.equals(webm(5))).toBe(true);
    expect((await get(app, `/api/me/voices/${a}`, '')).statusCode).toBe(404); // nobody else's ears, not even logged out
    const { id } = (await post(app, { ...mix, voices: [{ id: b, after: 0 }, { id: c, after: 2 }, { id: a, after: 2 }] })).json();
    const t = (await app.inject(`/api/tapes/${id}`)).json();
    expect(t.voices).toEqual([{ id: b, secs: 6, after: 0 }, { id: c, secs: 7, after: 2 }, { id: a, secs: 5, after: 2 }]);
    expect((await app.inject(`/api/tapes/${id}/voice?m=${a}`)).rawPayload.equals(webm(5))).toBe(true);
    // on a tape now: not on a second one, and not deleted with the unfinished mixtape
    expect((await post(app, { ...mix, voices: [{ id: a, after: 0 }] })).statusCode).toBe(409);
    await app.inject({ method: 'DELETE', url: `/api/me/voices/${a}`, headers: { cookie } });
    expect((await app.inject(`/api/tapes/${id}`)).json().voices).toHaveLength(3);
    const copy = (await app.inject({ method: 'POST', url: `/api/me/tapes/${id}/voices`, headers: { cookie } })).json();
    expect(copy.map((v: { secs: number; after: number }) => [v.secs, v.after])).toEqual([[6, 0], [7, 2], [5, 2]]);
    expect((await post(app, { ...mix, voices: copy.map((v: { id: string }) => ({ id: v.id, after: 0 })) })).statusCode).toBe(201);
  });
  it('keeps the name, the note and the messages to itself while it is public', async () => {
    const app = buildApp({ db }), m = (await say(app, 9)).json().id, { id, key } = (await post(app, { ...mix, toName: 'Sam', note: 'hi', voices: [{ id: m, after: 1 }] })).json();
    const pub = (on: boolean) => app.inject({ method: 'PUT', url: `/api/mixtapes/${id}/public`, payload: { public: on }, headers: { 'x-tape-key': key } });
    expect((await pub(true)).statusCode).toBe(204);
    const open = await app.inject(`/api/tapes/${id}`);
    expect(open.json()).toMatchObject({ public: true, toName: '', note: '', voice: null, voices: [] });
    expect((await app.inject(`/api/tapes/${id}/voice?m=${m}`)).statusCode).toBe(404);
    expect((await get(app, `/api/me/tapes/${id}`)).json()).toMatchObject({ toName: 'Sam', note: 'hi', voices: [{ id: m }] });
    expect((await get(app, `/api/me/tapes/${id}`, '')).statusCode).toBe(404);
    expect((await pub(false)).statusCode).toBe(204);
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ toName: 'Sam', note: 'hi', voice: 9 });
  });
  it('search engines get a mixtape only while it is public, and never its friend or note', async () => {
    const app = buildApp({ db }), { id, key } = (await post(app, { ...mix, toName: 'Bobbie', note: 'only for you' })).json();
    const pub = (on: boolean) => app.inject({ method: 'PUT', url: `/api/mixtapes/${id}/public`, payload: { public: on }, headers: { 'x-tape-key': key } });
    const seen = async () => { const r = await app.inject(`/t/${id}`), list = (await app.inject('/?see=mixtapes')).body + (await app.inject('/sitemap.xml')).body; return { hidden: r.headers['x-robots-tag'] === 'noindex', own: r.body.includes('canonical'), listed: list.includes(`/t/${id}`), leak: /Bobbie|only for you/.test(r.body + list) }; };
    await pub(false); expect(await seen()).toEqual({ hidden: true, own: false, listed: false, leak: false });
    await pub(true); expect(await seen()).toEqual({ hidden: false, own: true, listed: true, leak: false });
    await pub(false); expect(await seen()).toMatchObject({ hidden: true, listed: false });
  });
  it('can be dressed again by its maker, and by nobody else', async () => {
    const app = buildApp({ db }), { id } = (await post(app, { ...mix, hue: 20 })).json(), page = async () => /preview\.png\?v=(\w+)/.exec((await app.inject(`/t/${id}`)).body)?.[1];
    const look = (as: string, body = {}) => app.inject({ method: 'PUT', url: `/api/mixtapes/${id}/look`, payload: { words: 'New name', hue: 200, clear: 5, sticker: false, tracks: ['X9'], ...body }, headers: { cookie: as } });
    const before = await page();
    expect((await look('')).statusCode).toBe(404);
    expect((await look(cookie, { words: '' })).statusCode).toBe(400);
    expect((await look(cookie)).statusCode).toBe(204);
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ words: 'New name', hue: 200, clear: 5, sticker: false, style: null, tracks: mix.tracks });
    if (before) expect(await page()).not.toBe(before);
  });
  it('one song for a friend and a mixtape sent on never become public', async () => {
    const app = buildApp({ db }), one = (await make(app)).json(), pub = (await post(app, { ...mix, public: true })).json().id;
    const on = (await app.inject({ method: 'POST', url: `/api/mixtapes/${pub}/send`, payload: { fromName: 'Eta', toName: 'Sam', ageConfirmed: true } })).json();
    for (const t of [one, on]) expect((await app.inject({ method: 'PUT', url: `/api/mixtapes/${t.id}/public`, payload: { public: true }, headers: { 'x-tape-key': t.key } })).statusCode).toBe(409);
  });
  it('forgets recordings no mixtape has anymore after a day, and only those', async () => {
    const app = buildApp({ db }), [kept, lost, fresh, sent] = await Promise.all([1, 2, 3, 4].map(async (n) => (await say(app, n)).json().id as string));
    await app.inject({ method: 'PUT', url: '/api/me/drafts/d1', payload: { at: Date.now(), data: { songs: ['aaa'], title: '', nick: '', voices: [{ id: kept, secs: 1, after: 0 }] } }, headers: { cookie } });
    await post(app, { ...mix, voices: [{ id: sent, after: 0 }] });
    for (const id of [kept, lost, sent]) await db.update(schema.voices).set({ createdAt: new Date(Date.now() - 2 * 864e5) }).where(eq(schema.voices.id, id));
    const there = async (id: string) => (await get(app, `/api/me/voices/${id}`)).statusCode === 200;
    await buildApp({ db }).ready(); // cleans up at start
    await expect.poll(() => there(lost)).toBe(false);
    expect([await there(kept), await there(fresh), await there(sent)]).toEqual([true, true, true]);
    await app.inject({ method: 'DELETE', url: '/api/me/drafts/d1', headers: { cookie } });
    expect(await there(kept)).toBe(false); // deleted with its unfinished mixtape, right away
  });
  it('one switched off leaves the list', async () => {
    const app = buildApp({ db }), b = (await post(app, { ...mix, public: true })).json();
    await db.update(schema.tapes).set({ status: 'disabled' }).where(eq(schema.tapes.id, b.id));
    expect(await listed(app, b.id)).toBeUndefined();
  });
  it('one-song tapes have no list of songs', async () => {
    const app = buildApp({ db }), { id } = (await make(app)).json();
    expect((await app.inject(`/api/tapes/${id}`)).json()).toMatchObject({ tracks: [], public: false });
  });
});

describe('dressed tapes', () => {
  const style = { design: 'sunset', hand: 'bold', pen: 'marker', ink: 'pink', title: true, paper: 'kraft', draw: [{ c: 'red', w: 'gel', p: [300, 620, 340, 640, 380, 610] }] };
  it('keeps the label, the handwriting and the drawing, and draws them on the link picture', async () => {
    const app = buildApp({ db }), { id } = (await make(app, { ...tape, style })).json();
    expect((await app.inject(`/api/tapes/${id}`)).json().style).toEqual(style);
    const pic = await app.inject(`/api/tapes/${id}/preview.png`), plain = await app.inject(`/api/tapes/${(await make(app)).json().id}/preview.png`);
    expect(pic.statusCode).toBe(200);
    expect(pic.rawPayload.equals(plain.rawPayload)).toBe(false);
  }, 20_000); // two pictures, 2-3 s each
  it('has none unless the sender dressed it', async () => {
    const app = buildApp({ db });
    expect((await app.inject(`/api/tapes/${(await make(app)).json().id}`)).json().style).toBeNull();
  });
  it('refuses unknown designs, colours and points, and too much drawing', async () => {
    const app = buildApp({ db }), line = { c: 'red', w: 'gel', p: [1, 2, 3, 4] };
    for (const bad of [{ design: '"/><script>' }, { hand: 'x' }, { paper: 'x' }, { draw: [{ ...line, c: 'url(#x)' }] }, { draw: [{ ...line, p: [1, 2, 3] }] }, { draw: [{ ...line, p: ['1"', 2] }] }, { draw: [{ ...line, p: [1, 9999] }] }, { draw: Array(81).fill(line) }, { draw: Array(6).fill({ ...line, p: Array(1200).fill(5) }) }])
      expect((await make(app, { ...tape, style: { ...style, ...bad } })).statusCode).toBe(400);
  });
});
