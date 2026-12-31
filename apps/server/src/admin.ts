import { createHash, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, inArray, isNotNull, ne, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { AUDIUS_KEY } from '@mixedtape/shared';
import type { Usage, budget } from './budget';
import { schema, type Db } from './db';
import { visits } from './umami';

const { tapes, tapeEvents, reports, wishes, goneSongs } = schema;
const MIXES = 6, HOUSE = 4; // how many the home page has room for
// One CSV cell: quoted when needed; a leading = + - @ is defused so spreadsheets don't run it.
const cell = (v: string) => { const s = /^[=+\-@]/.test(v) ? `'${v}` : v; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const sha = (s: string) => createHash('sha256').update(s).digest();

/** Our monthly Audius budget, read from the headers Audius sends back. */
export async function audiusUsage(): Promise<Usage> {
  const r = await fetch(`https://api.audius.co/v1/tracks/trending?limit=1&app_name=mixedtape&api_key=${AUDIUS_KEY}`).catch(() => null);
  const remaining = Number(r?.headers.get('x-ratelimit-remaining-month')), limit = Number(r?.headers.get('x-ratelimit-limit-month'));
  return remaining >= 0 && limit > 0 ? { remaining, limit } : null;
}

/** Distinct tapes per period: made, opened, played, sent back. Newest first. */
async function funnel(db: Db, unit: 'day' | 'week', since: Date) {
  const period = (col: typeof tapes.createdAt | typeof tapeEvents.at) => sql<string>`to_char(date_trunc(${unit}, ${col}), 'YYYY-MM-DD')`;
  const made = await db.select({ period: period(tapes.createdAt), n: sql<number>`count(*)::int` }).from(tapes)
    .where(gt(tapes.createdAt, since)).groupBy(sql`1`);
  const evs = await db.select({ period: period(tapeEvents.at), type: tapeEvents.type, n: sql<number>`count(distinct ${tapeEvents.tapeId})::int` })
    .from(tapeEvents).where(gt(tapeEvents.at, since)).groupBy(sql`1`, tapeEvents.type);
  const rows = new Map<string, { period: string; made: number; opened: number; played: number; replied: number; delivered: number }>();
  const row = (p: string) => rows.get(p) ?? rows.set(p, { period: p, made: 0, opened: 0, played: 0, replied: 0, delivered: 0 }).get(p)!;
  for (const m of made) row(m.period).made = m.n;
  for (const e of evs) row(e.period)[e.type] = e.n;
  return [...rows.values()].sort((a, b) => b.period.localeCompare(a.period));
}

export async function adminRoutes(app: FastifyInstance, { db, password, check }: { db: Db; password?: string; check: ReturnType<typeof budget> }) {
  const want = password ? sha(password) : null;
  app.addHook('onRequest', async (req, reply) => {
    if (!want) return reply.status(503).send({ error: 'Admin is off: set ADMIN_PASSWORD in Railway' });
    const got = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!got || !timingSafeEqual(sha(got), want)) return reply.status(401).send({ error: 'Wrong password' });
  });
  const limit = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };
  const day = 86_400_000;

  app.get('/api/admin/stats', limit, async () => ({
    days: await funnel(db, 'day', new Date(Date.now() - 14 * day)),
    weeks: await funnel(db, 'week', new Date(Date.now() - 8 * 7 * day)),
    audius: (await check()).usage,
    level: (await check()).level,
  }));

  app.get('/api/admin/visits', limit, () => visits());

  app.get('/api/admin/reports', limit, async () =>
    db.select({ id: reports.id, tapeId: reports.tapeId, reason: reports.reason, at: reports.at, handled: reports.handled,
      status: tapes.status, fromName: tapes.fromName, toName: tapes.toName, note: tapes.note, words: tapes.words })
      .from(reports).innerJoin(tapes, eq(reports.tapeId, tapes.id)).orderBy(desc(reports.at)).limit(50));

  app.post<{ Params: { id: string } }>('/api/admin/tapes/:id/disable', limit, async (req, reply) => {
    const r = await db.update(tapes).set({ status: 'disabled' }).where(eq(tapes.id, req.params.id)).returning({ id: tapes.id });
    return reply.status(r.length ? 204 : 404).send();
  });

  app.delete<{ Params: { id: string } }>('/api/admin/tapes/:id', limit, async (req, reply) => {
    const r = await db.delete(tapes).where(eq(tapes.id, req.params.id)).returning({ id: tapes.id }); // events and reports go with it
    return reply.status(r.length ? 204 : 404).send();
  });

  app.post<{ Params: { id: string } }>('/api/admin/reports/:id/handled', limit, async (req, reply) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return reply.status(404).send();
    const r = await db.update(reports).set({ handled: true }).where(eq(reports.id, id)).returning({ id: reports.id });
    return reply.status(r.length ? 204 : 404).send();
  });

  // Today's mixes: which public mixtapes, in which order. They stay until others are chosen; none ever chosen: the home page shows the newest.
  const pub = and(eq(tapes.isPublic, true), eq(tapes.status, 'finished'));
  app.get('/api/admin/mixtapes', limit, async () =>
    (await db.select({ id: tapes.id, title: tapes.words, by: tapes.fromName, tracks: tapes.tracks, at: tapes.createdAt, pick: tapes.pick, why: tapes.why }).from(tapes).where(pub).orderBy(desc(tapes.createdAt)).limit(500)).map(({ tracks, ...t }) => ({ ...t, songs: tracks.length })));
  app.put<{ Body: { ids?: unknown } }>('/api/admin/picks', limit, async (req, reply) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > MIXES || new Set(ids).size !== ids.length || !ids.every((i) => typeof i === 'string' && i.length <= 32)) return reply.status(400).send({ error: 'Choose 1 to 6 mixtapes' });
    await db.transaction(async (tx) => {
      await tx.update(tapes).set({ pick: null }).where(sql`${tapes.pick} is not null`);
      for (const [i, id] of ids.entries()) await tx.update(tapes).set({ pick: i }).where(and(eq(tapes.id, id), pub));
    });
    return reply.status(204).send();
  });

  // House recommendations: a public mixtape with our line on why. An empty line takes it off.
  app.put<{ Params: { id: string }; Body: { why?: unknown } }>('/api/admin/mixtapes/:id/why', limit, async (req, reply) => {
    const why = typeof req.body?.why === 'string' ? req.body.why.trim() : null;
    if (why === null || why.length > 140) return reply.status(400).send({ error: 'Write up to 140 letters' });
    if (why && (await db.select({ id: tapes.id }).from(tapes).where(and(pub, isNotNull(tapes.why), ne(tapes.id, req.params.id)))).length >= HOUSE) return reply.status(409).send({ error: `Recommend up to ${HOUSE}. Take one off first.` });
    const r = await db.update(tapes).set({ why: why || null }).where(why ? and(eq(tapes.id, req.params.id), pub) : eq(tapes.id, req.params.id)).returning({ id: tapes.id });
    return reply.status(r.length ? 204 : 404).send();
  });

  // Tapes with songs that no longer play, as the weekly check left them.
  app.get('/api/admin/gone', limit, async () => {
    const gone = new Set((await db.select({ id: goneSongs.trackId }).from(goneSongs)).map((g) => g.id));
    if (!gone.size) return [];
    const list = [...gone];
    return (await db.select({ id: tapes.id, title: tapes.words, by: tapes.fromName, one: tapes.trackId, all: tapes.tracks, public: tapes.isPublic, at: tapes.createdAt }).from(tapes)
      .where(and(eq(tapes.status, 'finished'), or(inArray(tapes.trackId, list), sql`exists (select 1 from jsonb_array_elements_text(${tapes.tracks}) x join gone_songs g on g.track_id = x)`))).orderBy(desc(tapes.isPublic), desc(tapes.createdAt)).limit(200))
      .map(({ one, all, ...t }) => { const l = all.length ? all : [one]; return { ...t, songs: l.length, gone: l.filter((id) => gone.has(id)).length }; });
  });

  const allWishes = () => db.select().from(wishes).orderBy(desc(wishes.at));
  app.get('/api/admin/wishes', limit, allWishes);
  app.get('/api/admin/wishes.csv', limit, async (_req, reply) => {
    const rows = (await allWishes()).map((w) => [w.at.toISOString(), w.name, w.wish, w.why, w.device].map(cell).join(','));
    return reply.type('text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="wishes.csv"')
      // BOM so Excel reads accents right
      .send('\uFEFF' + ['When,First name,Wish,Why,Device', ...rows].join('\r\n') + '\r\n');
  });
}
