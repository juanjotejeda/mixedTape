// Promotion: songs we pick, a tape for the artist, and what they answered. The admin's password is checked in admin.ts.
// From Audius only the song's id is kept; titles, names and licenses are loaded live by the page (API Terms).
import { randomBytes } from 'node:crypto';
import { and, desc, eq, gt, inArray, lt, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PLAIN } from '@mixedtape/shared';
import { schema, type Db } from './db';

const { tapes, tallies, promoSongs, promoPermissions } = schema;
const DAY = 864e5, WAIT = 7 * DAY, FORGET = 182 * DAY; // a week for an answer; half a year after a no, only the id stays
const SONG = z.string().regex(/^[A-Za-z0-9]{1,64}$/);

const pick = z.object({ trackId: SONG, why: z.string().trim().min(1, 'Write one line on why').max(300), free: z.boolean() });
const clip = z.object({ start: z.number().int().min(0).max(36000), made: z.boolean() });
const answer = z.object({
  answer: z.enum(['yes', 'no']).nullable(), reply: z.string().trim().max(4000), channel: z.string().trim().max(40),
  day: z.union([z.literal(''), z.iso.date()]), owns: z.boolean(), nobodyElse: z.boolean(), claim: z.boolean(), file: z.boolean(),
}).refine((a) => a.answer !== 'yes' || (a.reply && a.channel && a.day), 'A yes needs the artist’s reply, where it came from and the date');

type Song = typeof promoSongs.$inferSelect;
type Said = Omit<typeof promoPermissions.$inferSelect, 'trackId' | 'updatedAt'>;
const NOTHING: Said = { reply: '', channel: '', day: '', owns: false, nobodyElse: false, claim: false, file: false };

/** Where a song stands. A week without an answer counts as a no, unless the song is free to use and its file is here. */
export const stateOf = (s: Pick<Song, 'state' | 'sentAt' | 'free'>, a: Said, now = Date.now()) =>
  s.state === 'sent' && s.sentAt && now - s.sentAt.getTime() > WAIT && !(s.free && a.file) ? 'silent' as const : s.state;

/** May this song get a clip? Only with the file from the artist, and either a free license or a complete yes. */
export function mayClip(s: Pick<Song, 'state' | 'sentAt' | 'free'>, a: Said, now = Date.now()) {
  const state = stateOf(s, a, now);
  if (!a.file || state === 'no' || state === 'gone' || state === 'silent') return false;
  return s.free || (state === 'yes' && !!a.reply && !!a.channel && !!a.day && a.owns && a.nobodyElse && a.claim);
}

/** Half a year after a no, or after a message nobody answered: everything goes but the song's id. */
export async function forgetPromo(db: Db, now = Date.now()) {
  const old = new Date(now - FORGET);
  const rows = (await db.select().from(promoSongs).leftJoin(promoPermissions, eq(promoPermissions.trackId, promoSongs.trackId))
    .where(or(and(eq(promoSongs.state, 'no'), lt(promoPermissions.updatedAt, old)), and(eq(promoSongs.state, 'sent'), lt(promoSongs.sentAt, old)))))
    .filter((r) => r.promo_songs.state === 'no' || stateOf(r.promo_songs, r.promo_permissions ?? NOTHING, now) === 'silent').map((r) => r.promo_songs);
  for (const s of rows) await db.transaction(async (tx) => {
    await tx.delete(promoPermissions).where(eq(promoPermissions.trackId, s.trackId));
    await tx.update(promoSongs).set({ state: 'gone', why: '', free: false, checkedAt: null, sentAt: null, startAt: 0, clipAt: null }).where(eq(promoSongs.trackId, s.trackId));
    if (s.tapeId) await tx.delete(tapes).where(eq(tapes.id, s.tapeId));
  });
}

export function promoRoutes(app: FastifyInstance, db: Db, limit: object) {
  const forget = () => void forgetPromo(db).catch((e) => app.log.error(e));
  app.addHook('onReady', async () => { forget(); });
  setInterval(forget, DAY).unref();

  // Our songs, and the ids of others people played, liked or put on tapes lately, the newest first.
  app.get('/api/admin/promo', limit, async () => {
    const [rows, heard, made] = await Promise.all([
      db.select().from(promoSongs).leftJoin(promoPermissions, eq(promoPermissions.trackId, promoSongs.trackId)).orderBy(desc(promoSongs.createdAt)),
      db.select({ id: tallies.id, day: sql<string>`max(${tallies.day})` }).from(tallies).where(and(inArray(tallies.what, ['song', 'like']), gt(tallies.n, 0))).groupBy(tallies.id).orderBy(desc(sql`max(${tallies.day})`)).limit(200),
      db.select({ one: tapes.trackId, all: tapes.tracks, day: sql<string>`to_char(${tapes.createdAt} at time zone 'UTC', 'YYYY-MM-DD')` }).from(tapes).where(and(eq(tapes.forArtist, false), eq(tapes.status, 'finished'))).orderBy(desc(tapes.createdAt)).limit(100),
    ]);
    const ours = new Set(rows.map((r) => r.promo_songs.trackId)), last = new Map<string, string>();
    for (const { id, day } of [...heard, ...made.flatMap((t) => (t.all.length ? t.all : [t.one]).map((id) => ({ id, day: t.day })))]) if (!ours.has(id) && day > (last.get(id) ?? '')) last.set(id, day);
    return {
      songs: rows.filter((r) => r.promo_songs.state !== 'gone').map(({ promo_songs: s, promo_permissions: p }) => {
        const { trackId: _t, updatedAt: _u, ...said } = p ?? { trackId: '', updatedAt: null, ...NOTHING };
        return { ...s, state: stateOf(s, said), said, clip: mayClip(s, said) };
      }),
      known: [...ours], // never suggested again
      ideas: [...last].sort((a, b) => b[1].localeCompare(a[1])).slice(0, 100).map(([id]) => id),
    };
  });

  // Picked: its tape is made right away, for the artist. Only the link opens it.
  app.post('/api/admin/promo', limit, async (req, reply) => {
    const got = pick.safeParse(req.body);
    if (!got.success) return reply.status(400).send({ error: got.error.issues[0].message });
    const { trackId, why, free } = got.data, id = randomBytes(12).toString('base64url');
    const ok = await db.transaction(async (tx) => {
      if (!(await tx.insert(promoSongs).values({ trackId, why, free }).onConflictDoNothing().returning({ id: promoSongs.trackId })).length) return false;
      // "you": the link preview says "A tape for you"; the page itself writes the artist's name.
      await tx.insert(tapes).values({ id, trackId, sleeve: 'kraft', shell: 'cover', note: why, style: PLAIN, fromName: 'mymixtape.fun', toName: 'you', forArtist: true });
      await tx.update(promoSongs).set({ tapeId: id }).where(eq(promoSongs.trackId, trackId));
      return true;
    });
    return ok ? reply.status(201).send({ tapeId: id }) : reply.status(409).send({ error: 'You already picked this song' });
  });

  app.post<{ Params: { id: string } }>('/api/admin/promo/:id/sent', limit, async (req, reply) => {
    const r = await db.update(promoSongs).set({ state: 'sent', sentAt: new Date() }).where(and(eq(promoSongs.trackId, req.params.id), eq(promoSongs.state, 'picked'))).returning({ id: promoSongs.trackId });
    return reply.status(r.length ? 204 : 404).send();
  });

  app.put<{ Params: { id: string } }>('/api/admin/promo/:id/answer', limit, async (req, reply) => {
    const got = answer.safeParse(req.body);
    if (!got.success) return reply.status(400).send({ error: got.error.issues[0].message });
    const { answer: yes, ...said } = got.data, trackId = req.params.id;
    const ok = await db.transaction(async (tx) => {
      const [s] = await tx.select().from(promoSongs).where(eq(promoSongs.trackId, trackId)).limit(1);
      if (!s || s.state === 'gone') return false;
      await tx.update(promoSongs).set({ state: yes ?? (s.sentAt ? 'sent' : 'picked') }).where(eq(promoSongs.trackId, trackId));
      await tx.insert(promoPermissions).values({ trackId, ...said }).onConflictDoUpdate({ target: promoPermissions.trackId, set: { ...said, updatedAt: new Date() } });
      return true;
    });
    return reply.status(ok ? 204 : 404).send();
  });

  // Asked right before a video is made (made: false) and again when it's there. The video and the song file never come here.
  app.put<{ Params: { id: string } }>('/api/admin/promo/:id/clip', limit, async (req, reply) => {
    const got = clip.safeParse(req.body), trackId = req.params.id;
    if (!got.success) return reply.status(400).send({ error: got.error.issues[0].message });
    const [r] = await db.select().from(promoSongs).leftJoin(promoPermissions, eq(promoPermissions.trackId, promoSongs.trackId)).where(eq(promoSongs.trackId, trackId)).limit(1);
    if (!r) return reply.status(404).send({ error: 'This song isn’t here any more' });
    if (!mayClip(r.promo_songs, r.promo_permissions ?? NOTHING)) return reply.status(409).send({ error: 'This song may not have a video: the yes or the song file is missing' });
    await db.update(promoSongs).set({ startAt: got.data.start, ...(got.data.made && { clipAt: new Date() }) }).where(eq(promoSongs.trackId, trackId));
    return reply.status(204).send();
  });

  // Picked by mistake: the song, the answer and the tape go.
  app.delete<{ Params: { id: string } }>('/api/admin/promo/:id', limit, async (req, reply) => {
    const ok = await db.transaction(async (tx) => {
      const [s] = await tx.delete(promoSongs).where(eq(promoSongs.trackId, req.params.id)).returning({ tapeId: promoSongs.tapeId });
      if (s?.tapeId) await tx.delete(tapes).where(eq(tapes.id, s.tapeId));
      return !!s;
    });
    return reply.status(ok ? 204 : 404).send();
  });
}
