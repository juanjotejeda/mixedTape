// Free accounts: an email and a nickname. You log in with a link sent by email, so there's no password.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, count, desc, eq, gt, inArray, isNull, lt } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { draftShape, NEWS, nickname } from '@mixedtape/shared';
import { schema, type Db } from './db';
import type { Post } from './mail';

const { accounts, loginLinks, newsPeople, sessions, drafts, tapes, voices } = schema;
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR, LINK = 30 * MIN;
export const STAY = 90 * DAY; // how long a log-in lasts
const PER_DAY = 250, MAX_DRAFTS = 50; // ponytail: a fixed cap on log-in emails a day, so nobody can use up the email service
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ago = (ms: number) => new Date(Date.now() - ms);
const token = () => randomBytes(32).toString('base64url');
const TOKEN = /^[\w-]{43}$/, ID = /^[\w-]{1,32}$/;

const cookie = (req: FastifyRequest) => /(?:^|;\s*)mt_in=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
/** Lax: another site can't make a logged-in browser change anything. */
const setCookie = (req: FastifyRequest, reply: FastifyReply, value: string, ms: number) =>
  reply.header('set-cookie', `mt_in=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ms / 1000}${req.protocol === 'https' ? '; Secure' : ''}`);

/** Who is logged in, or null. */
export async function whoIs(db: Db, req: FastifyRequest) {
  const t = cookie(req);
  if (!t) return null;
  const [r] = await db.select({ a: accounts }).from(sessions).innerJoin(accounts, eq(accounts.id, sessions.accountId)).where(and(eq(sessions.tokenHash, sha(t)), gt(sessions.expiresAt, new Date()))).limit(1);
  return r?.a ?? null;
}

/** `post`: sends the emails. `show`: no emails here, the link comes back to the page instead. Only for the locked test site and tests. `site`: this site's own address, never read from the request. */
export type Mailing = { post?: Post; show?: boolean; site: string };

export async function accountRoutes(app: FastifyInstance, { db, mail: { post, show, site } }: { db: Db; mail: Mailing }) {
  const sweep = async () => { await db.delete(loginLinks).where(lt(loginLinks.createdAt, ago(DAY))); await db.delete(sessions).where(lt(sessions.expiresAt, new Date())); await db.delete(newsPeople).where(and(isNull(newsPeople.newsAt), lt(newsPeople.askedAt, ago(7 * DAY)))); };
  void sweep().catch((e) => app.log.error(e));
  setInterval(() => void sweep().catch((e) => app.log.error(e)), HOUR).unref();
  app.addHook('onRequest', async (_req, reply) => { reply.header('cache-control', 'no-store'); });
  const limit = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 hour' } } });
  const pub = (a: typeof accounts.$inferSelect) => ({ email: a.email, nickname: a.nickname, tellPlayed: a.tellPlayed, news: !!a.newsAt });
  /** News by email: a yes is saved with its time and words, a no clears both. The address is proven by then, from the emailed link. */
  const wants = (yes: boolean) => (yes ? { newsAt: new Date(), newsText: NEWS } : { newsAt: null, newsText: null });
  const bad = (reply: FastifyReply, error: string, status = 400) => reply.status(status).send({ error });

  app.get('/api/me', async (req) => { const a = await whoIs(db, req); return { me: a && pub(a) }; });

  // The answer never says whether this email has an account.
  app.post<{ Body: { email?: unknown } }>('/api/login', limit(10), async (req, reply) => {
    const got = z.string().trim().toLowerCase().max(254).pipe(z.email()).safeParse(req.body?.email);
    if (!got.success) return bad(reply, 'That doesn’t look like an email address');
    if (!post && !show) return bad(reply, 'Logging in isn’t ready yet. Everything else works without an account.', 503);
    const email = got.data, n = async (...w: Parameters<typeof and>) => (await db.select({ n: count() }).from(loginLinks).where(and(...w)))[0].n;
    if (await n(eq(loginLinks.email, email), gt(loginLinks.createdAt, ago(HOUR))) >= 3) return bad(reply, 'We’ve sent three links to this address already. Look in your spam folder, or try again in an hour.', 429);
    if (await n(gt(loginLinks.createdAt, ago(DAY))) >= PER_DAY) return bad(reply, 'Too many people are logging in today. Try again tomorrow.', 503);
    const t = token(), link = `${site}/login#${t}`; // after the #: browsers don't send that part, so it's in no log
    await db.insert(loginLinks).values({ tokenHash: sha(t), email });
    if (!post) return { link };
    try {
      await post({ to: email, subject: 'Your link to log in to mymixtape.fun', lines: ['Here is your link to log in to mymixtape.fun. It works once, for 30 minutes.'], button: ['Log in', link], end: 'You didn’t ask for this? Then ignore this email. Nobody can log in without it.' });
    } catch (e) {
      req.log.error(e); await db.delete(loginLinks).where(eq(loginLinks.tokenHash, sha(t)));
      return bad(reply, 'The email couldn’t be sent. Try again in a few minutes.', 502);
    }
    return {};
  });

  // From a button on the page the link opens, never from opening it: mail programs open links by themselves. A new email picks a nickname first.
  app.post<{ Body: { token?: unknown; nickname?: unknown; ageConfirmed?: unknown; news?: unknown } }>('/api/login/open', limit(30), async (req, reply) => {
    const t = req.body?.token, gone = 'This link doesn’t work anymore. Ask for a new one.';
    if (typeof t !== 'string' || !TOKEN.test(t)) return bad(reply, gone, 410);
    const good = and(eq(loginLinks.tokenHash, sha(t)), isNull(loginLinks.usedAt), gt(loginLinks.createdAt, ago(LINK)));
    const [l] = await db.select().from(loginLinks).where(good).limit(1);
    if (!l) return bad(reply, gone, 410);
    let [a] = await db.select().from(accounts).where(eq(accounts.email, l.email)).limit(1);
    const nick = a ? null : nickname.safeParse(req.body?.nickname);
    if (!a && req.body?.nickname === undefined) return { isNew: true };
    if (nick && !nick.success) return bad(reply, nick.error.issues[0].message);
    if (!a && req.body?.ageConfirmed !== true) return bad(reply, 'You must be 16 or older');
    if (!(await db.update(loginLinks).set({ usedAt: new Date() }).where(good).returning({ h: loginLinks.tokenHash })).length) return bad(reply, gone, 410); // used a moment ago
    if (nick?.success) {
      await db.insert(accounts).values({ id: randomBytes(12).toString('base64url'), email: l.email, nickname: nick.data }).onConflictDoNothing();
      [a] = await db.select().from(accounts).where(eq(accounts.email, l.email)).limit(1);
    }
    if (req.body?.news === true && !a.newsAt) [a] = await db.update(accounts).set(wants(true)).where(eq(accounts.id, a.id)).returning(); // ticked when signing up, and the page behind the link said so again
    const [early] = await db.delete(newsPeople).where(eq(newsPeople.email, a.email)).returning(); // asked for news before having an account: a confirmed yes moves along, so there's one switch
    if (early?.newsAt && !a.newsAt) [a] = await db.update(accounts).set({ newsAt: early.newsAt, newsText: early.newsText }).where(eq(accounts.id, a.id)).returning();
    const s = token();
    await db.insert(sessions).values({ tokenHash: sha(s), accountId: a.id, expiresAt: new Date(Date.now() + STAY) });
    setCookie(req, reply, s, STAY);
    return { me: pub(a) };
  });

  // News without an account. The answer is always the same, so it never says who is on the list.
  app.post<{ Body: { email?: unknown } }>('/api/news', limit(5), async (req, reply) => {
    const got = z.string().trim().toLowerCase().max(254).pipe(z.email()).safeParse(req.body?.email);
    if (!got.success) return bad(reply, 'That doesn’t look like an email address');
    if (!post && !show) return bad(reply, 'This isn’t ready yet. Try again later.', 503);
    const email = got.data, [was] = await db.select().from(newsPeople).where(eq(newsPeople.email, email)).limit(1);
    const [a] = await db.select({ at: accounts.newsAt }).from(accounts).where(eq(accounts.email, email)).limit(1);
    if (was?.newsAt || a?.at || (was && was.askedAt > ago(HOUR))) return {}; // has it already, or was asked a moment ago
    if ((await db.select({ n: count() }).from(newsPeople).where(gt(newsPeople.askedAt, ago(DAY))))[0].n >= PER_DAY) return bad(reply, 'Too many people are signing up today. Try again tomorrow.', 503);
    const t = token(), row = { tokenHash: sha(t), askedAt: new Date(), newsText: NEWS }, link = `${site}/news#${t}`;
    await db.insert(newsPeople).values({ email, ...row }).onConflictDoUpdate({ target: newsPeople.email, set: row });
    if (!post) return { link };
    try {
      await post({ to: email, subject: 'Do you want news from mymixtape.fun?', lines: ['Someone, hopefully you, asked us to send news about mymixtape.fun to this address. Please confirm it.'], button: ['Yes, send me news', link], end: 'It wasn’t you? Then ignore this email: you won’t get any news, and we delete your address after a week. The same link also turns the news off again later.' });
    } catch (e) {
      req.log.error(e); await db.delete(newsPeople).where(eq(newsPeople.tokenHash, row.tokenHash));
      return bad(reply, 'The email couldn’t be sent. Try again in a few minutes.', 502);
    }
    return {};
  });
  // From a button, like logging in. `on: false`: no more news, and the address is gone.
  app.post<{ Body: { token?: unknown; on?: unknown } }>('/api/news/confirm', limit(30), async (req, reply) => {
    const { token: t, on } = req.body ?? {}, gone = 'This link doesn’t work anymore. If you have an account, you can turn news on and off there.';
    if (typeof t !== 'string' || !TOKEN.test(t) || typeof on !== 'boolean') return bad(reply, gone, 410);
    const here = eq(newsPeople.tokenHash, sha(t)), [p] = await db.select().from(newsPeople).where(here).limit(1);
    if (!p) return bad(reply, gone, 410);
    if (!on) await db.delete(newsPeople).where(here);
    else if ((await db.update(accounts).set(wants(true)).where(eq(accounts.email, p.email)).returning({ id: accounts.id })).length) await db.delete(newsPeople).where(here); // has an account by now: its switch takes over
    else if (!p.newsAt) await db.update(newsPeople).set({ newsAt: new Date() }).where(here);
    return reply.status(204).send();
  });

  app.post('/api/logout', limit(60), async (req, reply) => {
    const t = cookie(req);
    if (t) await db.delete(sessions).where(eq(sessions.tokenHash, sha(t)));
    return setCookie(req, reply, '', 0).status(204).send();
  });

  /** Everything below needs someone logged in. */
  const mine = async (req: FastifyRequest, reply: FastifyReply) => { const a = await whoIs(db, req); if (!a) await bad(reply, 'Log in first', 401); return a; };

  app.patch('/api/me', limit(60), async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    const got = z.object({ nickname: nickname.optional(), tellPlayed: z.boolean().optional(), news: z.boolean().optional() }).safeParse(req.body);
    if (!got.success) return bad(reply, got.error.issues[0].message);
    const { news, ...rest } = got.data, set = { ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)), ...(news !== undefined && news !== !!a.newsAt && wants(news)) };
    const [b] = Object.keys(set).length ? await db.update(accounts).set(set).where(eq(accounts.id, a.id)).returning() : [a];
    return { me: pub(b) };
  });

  // Its tapes go too, so their links stop working: the page says so first.
  app.delete('/api/me', limit(10), async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    await db.delete(loginLinks).where(eq(loginLinks.email, a.email));
    await db.delete(newsPeople).where(eq(newsPeople.email, a.email));
    await db.delete(accounts).where(eq(accounts.id, a.id));
    return setCookie(req, reply, '', 0).status(204).send();
  });

  app.get('/api/me/tapes', async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    const l = await db.select({ id: tapes.id, to: tapes.toName, from: tapes.fromName, words: tapes.words, tracks: tapes.tracks, at: tapes.createdAt }).from(tapes).where(eq(tapes.accountId, a.id)).orderBy(desc(tapes.createdAt)).limit(500);
    return l.map(({ words, tracks, at, ...t }) => ({ ...t, at: at.getTime(), ...(tracks.length > 0 && { title: words }) }));
  });
  // Tapes made earlier in this browser join the account: their keys prove whose they are.
  app.post('/api/me/tapes', limit(60), async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    const got = z.array(z.object({ id: z.string().regex(ID), key: z.string().max(64) })).max(50).safeParse(req.body);
    if (!got.success) return bad(reply, 'Not a list of tapes');
    const rows = got.data.length ? await db.select({ id: tapes.id, h: tapes.keyHash }).from(tapes).where(and(inArray(tapes.id, got.data.map((t) => t.id)), isNull(tapes.accountId))) : [];
    const ok = rows.filter((r) => r.h && got.data.some((t) => t.id === r.id && timingSafeEqual(Buffer.from(sha(t.key)), Buffer.from(r.h!)))).map((r) => r.id);
    if (ok.length) await db.update(tapes).set({ accountId: a.id }).where(and(inArray(tapes.id, ok), isNull(tapes.accountId)));
    return { joined: ok.length };
  });

  app.get('/api/me/drafts', async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    return (await db.select().from(drafts).where(eq(drafts.accountId, a.id)).orderBy(desc(drafts.at)).limit(MAX_DRAFTS)).map((d) => ({ ...d.data, id: d.id, at: d.at.getTime() }));
  });
  // The newest change wins, whichever browser it comes from.
  app.put<{ Params: { id: string }; Body: { at?: unknown; data?: unknown } }>('/api/me/drafts/:id', limit(1200), async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    const got = draftShape.safeParse(req.body?.data), at = req.body?.at;
    if (!got.success || !ID.test(req.params.id) || typeof at !== 'number' || !(at > 0)) return bad(reply, 'Not a mixtape');
    const here = and(eq(drafts.accountId, a.id), eq(drafts.id, req.params.id)), when = new Date(Math.min(at, Date.now()));
    if ((await db.update(drafts).set({ data: got.data, at: when }).where(and(here, lt(drafts.at, when))).returning({ id: drafts.id })).length) return reply.status(204).send();
    if ((await db.select({ n: count() }).from(drafts).where(eq(drafts.accountId, a.id)))[0].n >= MAX_DRAFTS && !(await db.select({ id: drafts.id }).from(drafts).where(here)).length) return bad(reply, 'You have 50 unfinished mixtapes. Finish or delete one first.', 409);
    await db.insert(drafts).values({ id: req.params.id, accountId: a.id, data: got.data, at: when }).onConflictDoNothing();
    return reply.status(204).send();
  });
  app.delete<{ Params: { id: string } }>('/api/me/drafts/:id', limit(120), async (req, reply) => {
    const a = await mine(req, reply); if (!a) return reply;
    const [d] = await db.delete(drafts).where(and(eq(drafts.accountId, a.id), eq(drafts.id, req.params.id))).returning();
    const ids = d?.data.voices?.map((v) => v.id) ?? [];
    if (ids.length) await db.delete(voices).where(and(inArray(voices.id, ids), eq(voices.accountId, a.id), isNull(voices.tapeId))); // the ones on a tape by now stay
    return reply.status(204).send();
  });
}

/** One email, the first time a friend plays a tape, if its maker has an account and wants it. */
export async function tellPlayed(db: Db, { post, site }: Mailing, tapeId: string) {
  if (!post) return;
  const [r] = await db.select({ email: accounts.email, on: accounts.tellPlayed, pub: tapes.isPublic, to: tapes.toName, words: tapes.words, mix: tapes.tracks }).from(tapes).innerJoin(accounts, eq(accounts.id, tapes.accountId)).where(eq(tapes.id, tapeId)).limit(1);
  if (!r?.on) return;
  const what = r.mix.length ? `your mixtape “${r.words}”` : `your tape for ${r.to}`, who = (!r.pub && r.to) || 'Someone';
  await post({ to: r.email, subject: `${who} played ${what}`, lines: [`${who} just played ${what} for the first time.`], button: ['See your tapes', `${site}/tapes`], end: `You get this once per tape. Turn these emails off under “Your account”: ${site}/account` });
}
