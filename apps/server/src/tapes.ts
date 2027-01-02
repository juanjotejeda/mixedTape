import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { and, asc, count, desc, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { newLook, newMixtape, newTape, sendOn } from '@mixedtape/shared';
import { tellPlayed, whoIs, type Mailing } from './accounts';
import { schema, type Db } from './db';
import { TALLY, tally } from './numbers';
import type { budget } from './budget';
import { renderPreview } from './preview';
import { withMix, type Mix } from './seo';

const { tapes, tapeEvents, reports, voices, wishes, messages } = schema;
const KEEP_VOICE = 60 * 864e5; // only for messages recorded when we promised to delete them after 60 days; the rest stay until their sender deletes them
const fresh = () => new Date(Date.now() - KEEP_VOICE);

/** A recorded message from the make page, or null for none, or a reason it's refused. */
function readVoice(v: unknown): { audio: Buffer; type: string; secs: number } | null | string {
  if (v == null) return null;
  const { data, secs } = v as { data?: unknown; secs?: unknown };
  if (typeof data !== 'string' || data.length > 1_400_000 || typeof secs !== 'number' || !(secs > 0.5 && secs <= 61)) return 'Voice message must be a minute or shorter';
  const audio = Buffer.from(data, 'base64');
  // Trust the bytes, not a label: only the formats browsers record in.
  const type = audio.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) ? 'audio/webm'
    : audio.subarray(4, 8).toString('latin1') === 'ftyp' ? 'audio/mp4'
    : audio.subarray(0, 4).toString('latin1') === 'OggS' ? 'audio/ogg' : '';
  if (!type || audio.length < 1000) return 'That voice message couldn’t be read';
  return { audio, type, secs: Math.round(secs * 10) / 10 };
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ID = /^[A-Za-z0-9_-]{1,32}$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** What anyone with the link may see. Never the emails. A public tape shows nothing meant for one person, except to its maker (`own`). */
/** Every public mixtape, newest first, for search engines. ponytail: the newest 5000; a sitemap file holds 50000. */
export const publicMixes = async (db: Db): Promise<Mix[]> => (await db.select({ id: tapes.id, title: tapes.words, by: tapes.fromName, tracks: tapes.tracks }).from(tapes)
  .where(and(eq(tapes.isPublic, true), eq(tapes.status, 'finished'))).orderBy(desc(tapes.createdAt)).limit(5000)).map(({ tracks, ...m }) => ({ ...m, songs: tracks.length }));

async function publicTape(db: Db, id: string, own = false) {
  if (!ID.test(id)) return null;
  const [t] = await db.select().from(tapes).where(eq(tapes.id, id)).limit(1);
  if (!t || t.status !== 'finished') return null;
  const all = !t.isPublic || own;
  const msgs = all ? (await db.select({ id: voices.id, secs: voices.secs, after: voices.after }).from(voices).where(and(eq(voices.tapeId, id), or(voices.keep, gt(voices.createdAt, fresh())))).orderBy(voices.after, voices.seq)).map((v) => ({ ...v, secs: Math.round(v.secs * 10) / 10 })) : [];
  return { voice: msgs[0]?.secs ?? null, voices: msgs, id: t.id, trackId: t.trackId, tracks: t.tracks, public: t.isPublic, sleeve: t.sleeve, shell: t.shell, words: t.words, note: all ? t.note : '', label: t.label, hue: t.hue, clear: t.clear, sticker: t.sticker, style: t.style, decor: t.decor, fromName: t.fromName, toName: all ? t.toName : '', madeBy: t.madeBy, played: t.firstPlayedAt !== null, ...(t.forArtist && { forArtist: true }) };
}

export async function tapeRoutes(app: FastifyInstance, { db, mail, check, indexHtml }: { db: Db; mail: Mailing; check?: ReturnType<typeof budget>; indexHtml?: string }) {
  // Voice messages with the 60-day promise go once a day (and at start).
  const sweep = () => db.delete(voices).where(and(eq(voices.keep, false), lt(voices.createdAt, fresh()))).catch((e) => app.log.error(e));
  // Messages recorded for a mixtape that was never sent, and that no unfinished mixtape has anymore.
  const lost = () => db.delete(voices).where(and(isNull(voices.tapeId), lt(voices.createdAt, new Date(Date.now() - 864e5)), sql`not exists (select 1 from ${schema.drafts} d where d.account_id = ${voices.accountId} and d.data::text like '%' || ${voices.id} || '%')`)).catch((e) => app.log.error(e));
  const old = () => db.delete(messages).where(lt(messages.at, new Date(Date.now() - 180 * 864e5))).catch((e) => app.log.error(e));
  void sweep(); void lost(); void old();
  setInterval(() => { void sweep(); void lost(); void old(); }, 864e5).unref();

  app.post('/api/tapes', { bodyLimit: 1_500_000, config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    if (check && (await check()).level === 'locked') return reply.status(503).send({ error: 'We’re taking a short break. Try again next month.' });
    const parsed = newTape.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message, field: parsed.error.issues[0].path.join('.') });
    const v = parsed.data;
    const voice = readVoice((req.body as { voice?: unknown }).voice);
    if (typeof voice === 'string') return reply.status(400).send({ error: voice, field: 'voice' });
    const id = randomBytes(12).toString('base64url'), key = randomBytes(24).toString('base64url'); // 16 characters, unguessable
    const answers = v.replyTo ? await publicTape(db, v.replyTo) : null;
    await db.insert(tapes).values({
      id, trackId: v.trackId, sleeve: v.sleeve, shell: v.shell, words: v.words, note: v.note, label: v.label, hue: v.hue ?? null, clear: v.clear ?? null, sticker: v.sticker, style: v.style, decor: v.decor,
      fromName: v.fromName, toName: v.toName, replyTo: answers?.id ?? null, keyHash: sha(key), accountId: (await whoIs(db, req))?.id,
    });
    if (voice) await db.insert(voices).values({ id, tapeId: id, keep: true, ...voice });
    if (answers) await db.insert(tapeEvents).values({ tapeId: answers.id, type: 'replied' });
    return reply.status(201).send({ id, key });
  });

  // A mixtape: several songs, a title and a nickname. Its key goes back once, to the maker's browser; only its hash is kept.
  app.post('/api/mixtapes', { bodyLimit: 1_500_000, config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    if (check && (await check()).level === 'locked') return reply.status(503).send({ error: 'We’re taking a short break. Try again next month.' });
    const maker = await whoIs(db, req);
    if (!maker) return reply.status(401).send({ error: 'You need a free account to make a mixtape. Log in and try again: your mixtape is saved.' });
    const parsed = newMixtape.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message, field: parsed.error.issues[0].path.join('.') });
    const { public: isPublic, voices: msgs, ...v } = parsed.data, ids = msgs.map((m) => m.id);
    const theirs = and(inArray(voices.id, ids), eq(voices.accountId, maker.id), isNull(voices.tapeId));
    if (ids.length && (await db.select({ id: voices.id }).from(voices).where(theirs)).length !== ids.length) return reply.status(409).send({ error: 'One of your voice messages isn’t here anymore. Take it off the tape and record it again.', field: 'voices' });
    const id = randomBytes(12).toString('base64url'), key = randomBytes(24).toString('base64url');
    await db.insert(tapes).values({ ...v, id, trackId: v.tracks[0], isPublic, keyHash: sha(key), accountId: maker.id });
    for (const [seq, m] of msgs.entries()) await db.update(voices).set({ tapeId: id, after: Math.min(m.after, v.tracks.length), seq }).where(and(eq(voices.id, m.id), theirs));
    return reply.status(201).send({ id, key });
  });

  // A public mixtape sent on to a friend: a private copy of it, with the sender's own message. The original counts one more send.
  app.post<{ Params: { id: string } }>('/api/mixtapes/:id/send', { bodyLimit: 1_500_000, config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    if (check && (await check()).level === 'locked') return reply.status(503).send({ error: 'We’re taking a short break. Try again next month.' });
    const parsed = sendOn.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message, field: parsed.error.issues[0].path.join('.') });
    const voice = readVoice((req.body as { voice?: unknown }).voice);
    if (typeof voice === 'string') return reply.status(400).send({ error: voice, field: 'voice' });
    const [t] = ID.test(req.params.id) ? await db.select().from(tapes).where(and(eq(tapes.id, req.params.id), eq(tapes.isPublic, true), eq(tapes.status, 'finished'))).limit(1) : [];
    if (!t) return reply.status(404).send({ error: 'This mixtape isn’t public anymore.' });
    const { trackId, tracks, sleeve, shell, words, label, hue, clear, sticker, style, decor } = t, { fromName, toName, note } = parsed.data;
    const id = randomBytes(12).toString('base64url'), key = randomBytes(24).toString('base64url');
    await db.insert(tapes).values({ trackId, tracks, sleeve, shell, words, label, hue, clear, sticker, style, decor, fromName, toName, note, id, madeBy: t.fromName, keyHash: sha(key), accountId: (await whoIs(db, req))?.id });
    if (voice) await db.insert(voices).values({ id, tapeId: id, keep: true, ...voice });
    await db.insert(tapeEvents).values({ tapeId: t.id, type: 'delivered' });
    return reply.status(201).send({ id, key });
  });

  // The public ones, today's mixes, the ones we recommend and then the newest, with their look, how often they were sent on and how often played this week: what the home page shows, no more.
  app.get('/api/mixtapes', async (_req, reply) => {
    const rows = await db.select({ id: tapes.id, title: tapes.words, by: tapes.fromName, trackId: tapes.trackId, tracks: tapes.tracks, shell: tapes.shell, label: tapes.label, hue: tapes.hue, clear: tapes.clear, sticker: tapes.sticker, style: tapes.style, decor: tapes.decor, pick: tapes.pick, why: tapes.why, at: tapes.createdAt }).from(tapes)
      .where(and(eq(tapes.isPublic, true), eq(tapes.status, 'finished'))).orderBy(sql`${tapes.pick} is null`, asc(tapes.pick), sql`${tapes.why} is null`, desc(tapes.createdAt)).limit(96); // today's mixes first, then the ones we recommend
    const sums = rows.length ? await db.select({ id: tapeEvents.tapeId, type: tapeEvents.type, n: count() }).from(tapeEvents)
      .where(and(inArray(tapeEvents.tapeId, rows.map((r) => r.id)), or(eq(tapeEvents.type, 'delivered'), and(eq(tapeEvents.type, 'played'), gt(tapeEvents.at, new Date(Date.now() - 7 * 864e5)))))).groupBy(tapeEvents.tapeId, tapeEvents.type) : [];
    const sum = (id: string, type: string) => sums.find((s) => s.id === id && s.type === type)?.n ?? 0;
    return reply.header('cache-control', 'no-cache').send(rows.map((r) => ({ ...r, sent: sum(r.id, 'delivered'), plays: sum(r.id, 'played') })));
  });

  /** The tape, if its maker is logged in or the request carries its key. */
  const mine = async (req: FastifyRequest<{ Params: { id: string } }>) => {
    const key = req.headers['x-tape-key'];
    if (!ID.test(req.params.id)) return null;
    const [t] = await db.select().from(tapes).where(eq(tapes.id, req.params.id)).limit(1);
    if (t?.accountId && t.accountId === (await whoIs(db, req))?.id) return t;
    return typeof key === 'string' && t?.keyHash && timingSafeEqual(Buffer.from(t.keyHash), Buffer.from(sha(key))) ? t : null;
  };
  const few = { config: { rateLimit: { max: 60, timeWindow: '1 hour' } } };
  app.put<{ Params: { id: string }; Body: { public?: unknown } }>('/api/mixtapes/:id/public', few, async (req, reply) => {
    const t = await mine(req), on = req.body?.public;
    if (!t || typeof on !== 'boolean') return reply.status(404).send({ error: 'Not found' });
    if (on && (!t.tracks.length || t.madeBy)) return reply.status(409).send({ error: 'Only a mixtape you made yourself can be public.' }); // not one song for a friend, not someone else's sent on
    await db.update(tapes).set({ isPublic: on }).where(eq(tapes.id, t.id));
    return reply.status(204).send();
  });
  // Its maker can always dress it again. The songs and messages stay as they are.
  app.put<{ Params: { id: string } }>('/api/mixtapes/:id/look', few, async (req, reply) => {
    const t = await mine(req);
    if (!t?.tracks.length || t.madeBy) return reply.status(404).send({ error: 'Not found' });
    const got = newLook.safeParse(req.body);
    if (!got.success) return reply.status(400).send({ error: got.error.issues[0].message, field: got.error.issues[0].path.join('.') });
    const { hue = null, clear = null, style = null, ...rest } = got.data;
    await db.update(tapes).set({ ...rest, hue, clear, style }).where(eq(tapes.id, t.id));
    return reply.status(204).send();
  });
  /** The whole tape for its maker, also what a public one keeps to itself. */
  app.get<{ Params: { id: string } }>('/api/me/tapes/:id', async (req, reply) => {
    const t = await mine(req);
    return (t && (await publicTape(db, t.id, true))) || reply.status(404).send({ error: 'Not found' });
  });
  // A copy of its messages, for a new mixtape made from it.
  app.post<{ Params: { id: string } }>('/api/me/tapes/:id/voices', few, async (req, reply) => {
    const t = await mine(req), me = await whoIs(db, req);
    if (!t || !me) return reply.status(404).send({ error: 'Not found' });
    const out = [];
    for (const v of await db.select().from(voices).where(eq(voices.tapeId, t.id)).orderBy(voices.after, voices.seq)) {
      const id = randomBytes(12).toString('base64url');
      await db.insert(voices).values({ id, accountId: me.id, audio: v.audio, type: v.type, secs: v.secs, keep: true });
      out.push({ id, secs: v.secs, after: v.after });
    }
    return out;
  });
  // A message for a mixtape in the making, stored as soon as it's recorded.
  app.post('/api/me/voices', { bodyLimit: 1_500_000, config: { rateLimit: { max: 150, timeWindow: '1 hour' } } }, async (req, reply) => {
    if (check && (await check()).level === 'locked') return reply.status(503).send({ error: 'We’re taking a short break. Try again next month.' });
    const me = await whoIs(db, req);
    if (!me) return reply.status(401).send({ error: 'Log in first' });
    const voice = readVoice(req.body);
    if (!voice || typeof voice === 'string') return reply.status(400).send({ error: voice || 'No voice message' });
    if ((await db.select({ n: count() }).from(voices).where(and(eq(voices.accountId, me.id), isNull(voices.tapeId))))[0].n >= 300) return reply.status(409).send({ error: 'You have 300 voice messages on unfinished mixtapes. Finish or delete one first.' });
    const id = randomBytes(12).toString('base64url');
    await db.insert(voices).values({ id, accountId: me.id, keep: true, ...voice });
    return reply.status(201).send({ id, secs: voice.secs });
  });
  app.delete<{ Params: { id: string } }>('/api/me/voices/:id', { config: { rateLimit: { max: 300, timeWindow: '1 hour' } } }, async (req, reply) => {
    const me = await whoIs(db, req);
    if (me) await db.delete(voices).where(and(eq(voices.id, req.params.id), eq(voices.accountId, me.id), isNull(voices.tapeId)));
    return reply.status(204).send();
  });
  // Its maker listens back, before and after sending.
  app.get<{ Params: { id: string } }>('/api/me/voices/:id', async (req, reply) => {
    const me = await whoIs(db, req);
    const [v] = me && ID.test(req.params.id) ? await db.select({ v: voices, owner: tapes.accountId }).from(voices).leftJoin(tapes, eq(tapes.id, voices.tapeId)).where(eq(voices.id, req.params.id)).limit(1) : [];
    return !v || (v.v.tapeId ? v.owner : v.v.accountId) !== me!.id ? reply.status(404).send({ error: 'No voice message' }) : play(req, reply, v.v);
  });

  app.delete<{ Params: { id: string } }>('/api/mixtapes/:id', few, async (req, reply) => {
    const t = await mine(req);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    await db.delete(tapes).where(eq(tapes.id, t.id));
    return reply.status(204).send();
  });

  app.delete<{ Params: { id: string } }>('/api/mixtapes/:id/voice', few, async (req, reply) => {
    const t = await mine(req);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    await db.delete(voices).where(eq(voices.tapeId, t.id));
    return reply.status(204).send();
  });

  app.get<{ Params: { id: string } }>('/api/tapes/:id', async (req, reply) => {
    const t = await publicTape(db, req.params.id);
    return t ?? reply.status(404).send({ error: 'This tape isn’t here.' });
  });

  // A voice message of a tape (`m`; without it the first one).
  app.get<{ Params: { id: string }; Querystring: { m?: string } }>('/api/tapes/:id/voice', async (req, reply) => {
    const t = await publicTape(db, req.params.id), m = req.query.m ? t?.voices.find((x) => x.id === req.query.m) : t?.voices[0];
    const [v] = m ? await db.select().from(voices).where(eq(voices.id, m.id)).limit(1) : [];
    return v ? play(req, reply, v) : reply.status(404).send({ error: 'No voice message' });
  });
  // With byte ranges: Safari won't play audio without them.
  function play(req: FastifyRequest, reply: FastifyReply, v: { audio: Buffer; type: string }) {
    const all = v.audio.length;
    reply.type(v.type).header('accept-ranges', 'bytes').header('cache-control', 'private, no-cache');
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (!m || (!m[1] && !m[2])) return reply.send(v.audio);
    const start = m[1] ? Number(m[1]) : Math.max(0, all - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), all - 1) : all - 1;
    if (start > end || start >= all) return reply.status(416).header('content-range', `bytes */${all}`).send();
    return reply.status(206).header('content-range', `bytes ${start}-${end}/${all}`).send(v.audio.subarray(start, end + 1));
  }

  // What the friend did with the tape. No IP, no device: just the kind and the time.
  app.post<{ Params: { id: string }; Body: { type?: string } }>('/api/tapes/:id/events', { config: { rateLimit: { max: 60, timeWindow: '1 hour' } } }, async (req, reply) => {
    const type = req.body?.type;
    if (type !== 'opened' && type !== 'played') return reply.status(400).send({ error: 'Unknown event' });
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    const me = await whoIs(db, req);
    if (me && (await db.select({ a: tapes.accountId }).from(tapes).where(eq(tapes.id, t.id)))[0]?.a === me.id) return reply.status(204).send(); // its maker having a look
    await db.insert(tapeEvents).values({ tapeId: t.id, type });
    if (type === 'played' && (await db.update(tapes).set({ firstPlayedAt: new Date() }).where(and(eq(tapes.id, t.id), isNull(tapes.firstPlayedAt))).returning({ id: tapes.id })).length)
      void tellPlayed(db, mail, t.id).catch((e) => req.log.error(e));
    return reply.status(204).send();
  });

  // Anonymous numbers for the admin: this song was played or liked, by nobody in particular.
  app.post<{ Body: { what?: unknown; id?: unknown; off?: unknown } }>('/api/tally', { config: { rateLimit: { max: 300, timeWindow: '1 hour' } } }, async (req, reply) => {
    const { what, id, off } = req.body ?? {}, kind = TALLY.find((k) => k === what);
    if (!kind || typeof id !== 'string' || !/^[\w-]{1,32}$/.test(id)) return reply.status(400).send({ error: 'Nothing to count' });
    await tally(db, kind, id, off === true && (kind === 'like' || kind === 'artist') ? -1 : 1);
    return reply.status(204).send();
  });

  app.post<{ Body: { name?: string; wish?: string; why?: string; device?: string } }>('/api/wishes', { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } }, async (req, reply) => {
    const b = req.body ?? {}, txt = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
    const wish = txt(b.wish, 1000);
    if (!wish) return reply.status(400).send({ error: 'Tell us your wish' });
    const device = ['phone', 'computer', 'both'].includes(String(b.device)) ? String(b.device) : '';
    await db.insert(wishes).values({ name: txt(b.name, 30).split(/\s+/)[0], wish, why: txt(b.why, 1000), device });
    return reply.status(201).send({ ok: true });
  });

  // The contact form on the imprint. Always kept for the admin; an email tells us too, up to 50 a day so nobody can flood us.
  app.post<{ Body: { name?: unknown; email?: unknown; text?: unknown } }>('/api/contact', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (req, reply) => {
    const b = req.body ?? {}, txt = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const email = z.string().trim().max(254).pipe(z.email()).safeParse(b.email), text = txt(b.text, 4000), name = txt(b.name, 60);
    if (!email.success) return reply.status(400).send({ error: 'That doesn’t look like an email address' });
    if (!text) return reply.status(400).send({ error: 'Write us a message' });
    await db.insert(messages).values({ name, email: email.data, text });
    const [{ n }] = await db.select({ n: count() }).from(messages).where(gt(messages.at, new Date(Date.now() - 864e5)));
    if (mail.post && n <= 50) void mail.post({ to: 'hello@mymixtape.fun', subject: 'New message from the contact form', lines: [`From ${name || 'someone'}, ${email.data}`, text], button: ['Write back', `mailto:${email.data}`], end: 'It is also in the admin, under Inbox.' }).catch((e) => req.log.error(e));
    return reply.status(201).send({ ok: true });
  });

  app.post<{ Params: { id: string }; Body: { reason?: string } }>('/api/tapes/:id/report', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (req, reply) => {
    const reason = String(req.body?.reason ?? '').trim().slice(0, 500);
    if (!reason) return reply.status(400).send({ error: 'Tell us what’s wrong' });
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    await db.insert(reports).values({ tapeId: t.id, reason });
    return reply.status(201).send({ ok: true });
  });

  // The picture is cached for good: a new look has a new address (`v`).
  const lookId = (t: NonNullable<Awaited<ReturnType<typeof publicTape>>>) => sha(JSON.stringify([t.words, t.hue, t.clear, t.sticker, t.style, t.decor])).slice(0, 8);
  const pngs = new Map<string, Buffer>(); // ponytail: up to 100 (about 50 MB), then starts over; an LRU if redrawing gets slow
  app.get<{ Params: { id: string } }>('/api/tapes/:id/preview.png', async (req, reply) => {
    const t = await publicTape(db, req.params.id);
    if (!t) return reply.status(404).send({ error: 'Not found' });
    const key = t.id + lookId(t); let png = pngs.get(key);
    if (!png) { if (pngs.size >= 100) pngs.clear(); png = await renderPreview(t); pngs.set(key, png); }
    return reply.type('image/png').header('cache-control', 'public, max-age=31536000, immutable')
      .header('cross-origin-resource-policy', 'cross-origin').send(png); // chat apps load it from their own site
  });

  // The smart link: the web app's page, plus the tags chat apps read for the preview.
  app.get<{ Params: { id: string } }>('/t/:id', async (req, reply) => {
    if (!indexHtml) return reply.callNotFound();
    const t = await publicTape(db, req.params.id);
    if (!t?.public) reply.header('x-robots-tag', 'noindex'); // for one person: names and notes stay out of search engines
    if (!t) return reply.status(404).type('text/html').send(indexHtml);
    const base = `${req.protocol}://${req.host}`;
    const mix = t.tracks.length;
    const title = esc(mix ? `${t.words}, a mixtape by ${t.madeBy ?? t.fromName}` : `A tape for ${t.toName}, from ${t.fromName}`);
    const tags = `<meta property="og:title" content="${title}">
    <meta property="og:description" content="${mix ? `${mix} ${mix === 1 ? 'song' : 'songs'}. Open it to play the tape.` : 'Open it to play the song.'}">
    <meta property="og:image" content="${base}/api/tapes/${t.id}/preview.png?v=9${lookId(t)}">
    <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
    <meta property="og:url" content="${base}/t/${t.id}"><meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">`;
    const html = withTags(indexHtml, tags).replace(/<title>.*<\/title>/, () => `<title>${title}</title>`);
    return reply.type('text/html').send(t.public ? withMix(html, { id: t.id, title: t.words, by: t.fromName, songs: mix }) : html);
  });
}

/** The page with a tape's preview tags in place of the home page's. */
export const withTags = (html: string, tags: string) => html.replace(/<!-- og:[\s\S]*?<!-- \/og -->\n?/, '').replace('</head>', `${tags}\n</head>`);

export const readIndex = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined);
