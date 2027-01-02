// Videos artists offer for our own channels: their yes, the proof that the song is theirs, and the finished video. The song file never comes here.
// From Audius only ids are kept; the names are what the artist typed (API Terms).
import { randomBytes } from 'node:crypto';
import { and, desc, eq, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { API, APP, AUDIUS_KEY, CLIP_YES } from '@mixedtape/shared';
import type { Mailing } from './accounts';
import { schema, type Db } from './db';

const { clips, switches, tallies } = schema;
const DAY = 864e5, MB = 1024 * 1024, ONE = 30 * MB, ALL = 600 * MB; // ponytail: videos sit in the database, so together they may only take 600 MB (about 35); a file store once more wait at a time
const HERE = ['waiting', 'approved'] as const;

export type Ask = (path: string) => Promise<Record<string, unknown> | null>;
/** One thing from Audius, looked at and not kept. null: gone, or no answer. */
export const askAudius: Ask = async (path) => {
  const r = await fetch(`${API}${path}?${new URLSearchParams({ app_name: APP, api_key: AUDIUS_KEY })}`, { signal: AbortSignal.timeout(8000), headers: { 'cache-control': 'no-cache' } }).catch(() => null);
  return r?.ok ? ((await r.json().catch(() => null)) as { data?: Record<string, unknown> } | null)?.data ?? null : null;
};

const offer = z.object({
  trackId: z.string().regex(/^[A-Za-z0-9]{1,32}$/), email: z.string().trim().toLowerCase().max(254).pipe(z.email('That doesn’t look like an email address')),
  artist: z.string().trim().min(1, 'Your name is missing').max(80), title: z.string().trim().min(1, 'The song title is missing').max(120), city: z.string().trim().max(60),
  yes: z.array(z.literal(true)).length(CLIP_YES.length, 'Please tick every box'),
});
const isOpen = async (db: Db) => !!(await db.select().from(switches).where(eq(switches.name, 'clips')).limit(1))[0]?.on;
const isMp4 = (b: unknown): b is Buffer => Buffer.isBuffer(b) && b.length > 50_000 && b.toString('latin1', 4, 8) === 'ftyp';
const stored = async (db: Db) => (await db.select({ n: sql<number>`coalesce(sum(octet_length(${clips.video})), 0)::float` }).from(clips))[0].n;

/** Unfinished offers go after two days, skipped ones after a month. A video is kept for 30 days at most; the yes stays, as our proof. */
export async function sweepClips(db: Db, now = Date.now()) {
  await db.delete(clips).where(and(inArray(clips.state, ['code', 'proven']), lt(clips.changedAt, new Date(now - 2 * DAY))));
  await db.delete(clips).where(and(eq(clips.state, 'skipped'), lt(clips.changedAt, new Date(now - 30 * DAY))));
  await db.update(clips).set({ video: null }).where(and(isNotNull(clips.video), lt(clips.createdAt, new Date(now - 30 * DAY))));
}

/** What the admin sees: the offers, and how many videos were made and visits they brought. */
export async function clipNumbers(db: Db, now = Date.now()) {
  const day = (ago: number) => new Date(now - ago * DAY).toISOString().slice(0, 10), rows = await db.select({ what: tallies.what, id: tallies.id, day: tallies.day, n: tallies.n }).from(tallies).where(and(inArray(tallies.what, ['clip', 'visit']), sql`${tallies.day} > ${day(28)}`));
  const sum = (what: string, since: string) => rows.filter((r) => r.what === what && r.day >= since).reduce((a, r) => a + r.n, 0), of = (what: string) => ({ today: sum(what, day(0)), week: sum(what, day(6)), month: sum(what, day(27)) });
  const best = new Map<string, number>(); for (const r of rows) if (r.what === 'visit') best.set(r.id, (best.get(r.id) ?? 0) + r.n);
  return { open: await isOpen(db), made: of('clip'), came: of('visit'), best: [...best].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ id, n })),
    offers: await db.select({ id: clips.id, trackId: clips.trackId, state: clips.state, email: clips.email, artist: clips.artist, title: clips.title, city: clips.city, at: clips.createdAt, video: sql<boolean>`${clips.video} is not null` }).from(clips).where(inArray(clips.state, [...HERE, 'back'])).orderBy(desc(clips.createdAt)).limit(100) };
}

/** Open to everyone: how an artist offers a video. Its id is the secret that lets them go on, or take it back. */
export async function clipRoutes(app: FastifyInstance, { db, mail, ask = askAudius }: { db: Db; mail: Mailing; ask?: Ask }) {
  const sweep = () => void sweepClips(db).catch((e) => app.log.error(e));
  app.addHook('onReady', async () => { sweep(); });
  setInterval(sweep, DAY).unref();
  app.addContentTypeParser('video/mp4', { parseAs: 'buffer', bodyLimit: ONE }, (_req, body, done) => done(null, body));
  const few = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 hour' } } }), find = async (id: string) => (await db.select({ id: clips.id, state: clips.state, code: clips.code, artistId: clips.artistId, trackId: clips.trackId, email: clips.email, title: clips.title }).from(clips).where(eq(clips.id, id)).limit(1))[0];

  app.get('/api/clips/open', async () => ({ open: await isOpen(db) }));

  app.post('/api/clips', few(10), async (req, reply) => {
    const got = offer.safeParse(req.body);
    if (!got.success) return reply.status(400).send({ error: got.error.issues[0].message });
    if (!(await isOpen(db))) return reply.status(409).send({ error: 'We’re not taking videos right now' });
    const { yes: _, ...d } = got.data, t = await ask(`/tracks/${d.trackId}`) as { user?: { id?: string }; remix_of?: { tracks?: unknown[] } | null; cover_original_song_title?: string | null; cover_original_artist?: string | null } | null;
    if (!t?.user?.id) return reply.status(502).send({ error: 'Audius didn’t answer. Try again in a moment.' });
    if (t.remix_of?.tracks?.length || t.cover_original_song_title || t.cover_original_artist) return reply.status(409).send({ error: 'We can’t post covers or remixes, because someone else has rights in them too' });
    if ((await db.select({ id: clips.id }).from(clips).where(and(eq(clips.trackId, d.trackId), inArray(clips.state, HERE))).limit(1)).length) return reply.status(409).send({ error: 'We already have a video of this song' });
    if (await stored(db) > ALL - ONE) return reply.status(409).send({ error: 'We have a lot of videos waiting right now. Try again in a few days.' });
    const id = randomBytes(18).toString('base64url'), code = `mixtape-${randomBytes(4).toString('hex')}`;
    await db.insert(clips).values({ id, code, artistId: t.user.id, ...d, agreed: CLIP_YES.join('\n') });
    return reply.status(201).send({ id, code });
  });

  // The code is in the artist's Audius profile: only they can put it there.
  app.post<{ Params: { id: string } }>('/api/clips/:id/prove', few(40), async (req, reply) => {
    const c = await find(req.params.id);
    if (!c) return reply.status(404).send({ error: 'This took too long. Start again.' });
    if (c.state !== 'code') return reply.status(204).send();
    const u = await ask(`/users/${c.artistId}`);
    if (!u) return reply.status(502).send({ error: 'Audius didn’t answer. Try again in a moment.' });
    if (!String(u.bio ?? '').includes(c.code)) return reply.status(409).send({ error: 'The code isn’t in your Audius bio yet. Save your profile there, wait a minute and try again.' });
    await db.update(clips).set({ state: 'proven', changedAt: new Date() }).where(and(eq(clips.id, c.id), eq(clips.state, 'code')));
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/clips/:id/video', { bodyLimit: ONE, ...few(10) }, async (req, reply) => {
    const c = await find(req.params.id), video = req.body;
    if (!c) return reply.status(404).send({ error: 'This took too long. Start again.' });
    if (c.state !== 'proven') return reply.status(409).send({ error: c.state === 'code' ? 'First show us that the song is yours' : 'We already have this video' });
    if (!(await isOpen(db))) return reply.status(409).send({ error: 'We’re not taking videos right now' });
    if (!isMp4(video)) return reply.status(400).send({ error: 'That isn’t a video from this page' });
    if (await stored(db) + video.length > ALL) return reply.status(409).send({ error: 'We have a lot of videos waiting right now. Try again in a few days.' });
    const ok = await db.update(clips).set({ video, state: 'waiting', changedAt: new Date() }).where(and(eq(clips.id, c.id), eq(clips.state, 'proven'))).returning({ id: clips.id });
    if (ok.length) void mail.post?.({ to: c.email, subject: 'We got your video', lines: [`Thank you for letting us post the video of “${c.title}” on our channels. We look at every video first, so it may take a few days, and we can’t post all of them.`, 'You said yes to this:', ...CLIP_YES, 'Changed your mind? Take your yes back at any time:'], button: ['Take my yes back', `${mail.site}/artists?stop=${c.id}`], end: 'You get this email because someone entered your address on mymixtape.fun/artists.' }).catch((e) => req.log.error(e));
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/clips/:id/stop', few(20), async (req, reply) => {
    // Once approved it may be on our channels, so it stays on the admin's list until it's taken down there. Before that, all of it goes.
    const mine = eq(clips.id, req.params.id), was = await db.update(clips).set({ state: 'back', video: null, email: '', changedAt: new Date() }).where(and(mine, eq(clips.state, 'approved'))).returning({ id: clips.id });
    const gone = was.length ? was : await db.delete(clips).where(and(mine, sql`${clips.state} <> 'back'`)).returning({ id: clips.id });
    return reply.status(gone.length ? 204 : 404).send(gone.length ? undefined : { error: 'This video isn’t here any more' });
  });
}

/** The admin's side; the password is checked in admin.ts. */
export function clipAdmin(app: FastifyInstance, db: Db, limit: object) {
  app.get('/api/admin/clips', limit, () => clipNumbers(db));
  app.get<{ Params: { id: string } }>('/api/admin/clips/:id/video', limit, async (req, reply) => {
    const [c] = await db.select({ video: clips.video }).from(clips).where(eq(clips.id, req.params.id)).limit(1);
    return c?.video ? reply.type('video/mp4').header('cache-control', 'no-store').send(c.video) : reply.status(404).send({ error: 'This video isn’t here any more' });
  });
  app.post<{ Params: { id: string }; Body: { yes?: unknown } }>('/api/admin/clips/:id', limit, async (req, reply) => {
    const yes = req.body?.yes === true;
    const ok = await db.update(clips).set({ changedAt: new Date(), ...(yes ? { state: 'approved' as const } : { state: 'skipped' as const, video: null }) }).where(and(eq(clips.id, req.params.id), inArray(clips.state, yes ? ['waiting'] : [...HERE, 'back']))).returning({ id: clips.id });
    return reply.status(ok.length ? 204 : 404).send();
  });
  app.put<{ Body: { on?: unknown } }>('/api/admin/clips/open', limit, async (req, reply) => {
    const on = req.body?.on === true;
    await db.insert(switches).values({ name: 'clips', on }).onConflictDoUpdate({ target: switches.name, set: { on } });
    return reply.status(204).send();
  });
}
