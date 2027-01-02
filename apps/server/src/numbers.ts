// Everything the admin shows about how the site is used, counted from our own tables. Days are UTC.
import { and, count, desc, eq, gt, isNotNull, sql, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { schema, type Db } from './db';
import { STAY } from './accounts';

const { accounts, sessions, loginLinks, newsPeople, drafts, tapes, tapeEvents, reports, voices, wishes, goneSongs, tallies, messages } = schema;
const DAY = 864e5;
export const today = (ago = 0) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10);

export async function numbers(db: Db, days: number) {
  const since = today(days - 1), dayOf = (c: PgColumn) => sql<string>`to_char(${c} at time zone 'UTC', 'YYYY-MM-DD')`;
  const per = (t: PgTable, c: PgColumn, where?: SQL) => db.select({ day: dayOf(c), n: count() }).from(t).where(where).groupBy(sql`1`);
  const own = sql`jsonb_array_length(${tapes.tracks}) > 0 and ${tapes.madeBy} is null`;
  const lately = gt(tallies.day, today(days));

  // ponytail: a row per tape, without its texts and drawings, summed here; sum in the database once there are tens of thousands.
  const [all, people, open, unfinished, heard, sums, byDay, gone, spoken, links, [footer]] = await Promise.all([
    db.select({ id: tapes.id, day: dayOf(tapes.createdAt), at: tapes.createdAt, one: tapes.trackId, tracks: tapes.tracks, status: tapes.status, public: tapes.isPublic, madeBy: tapes.madeBy, account: tapes.accountId, title: tapes.words, by: tapes.fromName, played: tapes.firstPlayedAt, replyTo: tapes.replyTo,
      sticker: tapes.sticker, noted: sql<boolean>`${tapes.note} <> ''`, stickers: sql<boolean>`jsonb_array_length(${tapes.decor}) > 0`, drawn: sql<boolean>`coalesce(jsonb_array_length(${tapes.style}->'draw') > 0, false)` }).from(tapes).where(eq(tapes.forArtist, false)), // the ones we make for artists aren't visitors' tapes
    db.select({ id: accounts.id, name: accounts.nickname, at: accounts.createdAt, tell: accounts.tellPlayed, news: accounts.newsAt }).from(accounts).orderBy(desc(accounts.createdAt)),
    db.select({ id: sessions.accountId, until: sql<string>`max(${sessions.expiresAt})` }).from(sessions).where(gt(sessions.expiresAt, new Date())).groupBy(sessions.accountId),
    db.select({ id: drafts.accountId, n: count() }).from(drafts).groupBy(drafts.accountId),
    db.select({ id: tapeEvents.tapeId, type: tapeEvents.type, n: count(), now: sql<number>`count(*) filter (where ${dayOf(tapeEvents.at)} >= ${since})::int` }).from(tapeEvents).groupBy(tapeEvents.tapeId, tapeEvents.type),
    db.select({ what: tallies.what, id: tallies.id, n: sql<number>`sum(${tallies.n})::int` }).from(tallies).where(lately).groupBy(tallies.what, tallies.id),
    db.select({ what: tallies.what, day: tallies.day, n: sql<number>`sum(${tallies.n})::int` }).from(tallies).groupBy(tallies.what, tallies.day),
    db.select({ n: count() }).from(goneSongs),
    db.select({ tape: voices.tapeId, secs: sql<number>`sum(${voices.secs})::float`, bytes: sql<number>`sum(octet_length(${voices.audio}))::float`, n: count() }).from(voices).groupBy(voices.tapeId),
    db.select({ asked: count(), used: count(loginLinks.usedAt) }).from(loginLinks).where(gt(loginLinks.createdAt, new Date(Date.now() - DAY))),
    db.select({ n: count(newsPeople.newsAt) }).from(newsPeople),
  ]);
  const event = (type: 'opened' | 'played' | 'replied') => per(tapeEvents, tapeEvents.at, eq(tapeEvents.type, type));
  const tally = async (what: string) => byDay.filter((t) => t.what === what);
  const rows = {
    accounts: per(accounts, accounts.createdAt), mixtapes: per(tapes, tapes.createdAt, own), sentOn: per(tapes, tapes.createdAt, isNotNull(tapes.madeBy)),
    songsSent: per(tapes, tapes.createdAt, sql`jsonb_array_length(${tapes.tracks}) = 0 and not ${tapes.forArtist}`), opened: event('opened'), played: event('played'), replied: event('replied'),
    voices: per(voices, voices.createdAt, isNotNull(voices.tapeId)), songs: tally('song'), previews: tally('preview'), likes: tally('like'), artistLikes: tally('artist'),
  };
  const list = Array.from({ length: days }, (_, i) => today(days - 1 - i)), prev = today(2 * days - 1);
  const series: Record<string, { total: number; now: number; before: number; days: [string, number][] }> = {};
  for (const [key, q] of Object.entries(rows)) {
    const got = new Map((await q).map((r) => [r.day, r.n])), sum = (ok: (day: string) => boolean) => [...got].reduce((a, [day, n]) => a + (ok(day) ? n : 0), 0);
    series[key] = { total: Math.max(0, sum(() => true)), now: sum((x) => x >= since), before: sum((x) => x >= prev && x < since), days: list.map((x) => [x, Math.max(0, got.get(x) ?? 0)]) };
  }

  const heardOf = (id: string, type: string) => heard.find((h) => h.id === id && h.type === type);
  const mixes = all.filter((t) => t.tracks.length && !t.madeBy), ones = all.filter((t) => !t.tracks.length), fresh = all.filter((t) => t.day >= since), said = new Set(spoken.map((v) => v.tape));
  const n = <T>(l: T[], ok: (t: T) => unknown) => l.filter(ok).length;
  const lastIn = new Map(open.map((o) => [o.id, new Date(new Date(o.until).getTime() - STAY)])); // a log-in lasts STAY, so its end says when it began
  const accountsOut = people.map((a) => {
    const theirs = all.filter((t) => t.account === a.id), made = theirs.filter((t) => t.tracks.length && !t.madeBy);
    return { id: a.id, name: a.name, at: a.at, seen: lastIn.get(a.id) ?? null, mixtapes: made.length, public: n(made, (t) => t.public), sent: theirs.length - made.length, drafts: unfinished.find((u) => u.id === a.id)?.n ?? 0, plays: theirs.reduce((s, t) => s + (heardOf(t.id, 'played')?.n ?? 0), 0) };
  });

  // What happened to each song in these days: played, liked, put on a mixtape, sent by itself.
  const songs = new Map<string, { id: string; plays: number; likes: number; mixtapes: number; sent: number }>();
  const song = (id: string) => songs.get(id) ?? songs.set(id, { id, plays: 0, likes: 0, mixtapes: 0, sent: 0 }).get(id)!;
  for (const t of fresh) { if (t.madeBy) continue; if (t.tracks.length) for (const id of new Set(t.tracks)) song(id).mixtapes++; else song(t.one).sent++; }
  for (const t of sums) if (t.n > 0) { if (t.what === 'song') song(t.id).plays = t.n; if (t.what === 'like') song(t.id).likes = t.n; }

  const latest = [
    ...people.slice(0, 12).map((a) => ({ at: a.at, what: 'account', name: a.name })),
    // A private tape is between two people: what it's called and who it's for stay out of here.
    ...all.map((t) => ({ at: t.at, what: t.madeBy ? 'sentOn' : t.tracks.length ? 'mixtape' : 'song', ...(t.public && t.status === 'finished' && { id: t.id, title: t.title, name: t.by }) })),
    ...(await db.select({ at: tapeEvents.at, what: sql<string>`${tapeEvents.type}::text`, id: tapes.id, title: tapes.words, name: tapes.fromName, public: tapes.isPublic }).from(tapeEvents).innerJoin(tapes, eq(tapes.id, tapeEvents.tapeId)).where(eq(tapeEvents.type, 'played')).orderBy(desc(tapeEvents.at)).limit(12))
      .map(({ public: pub, ...e }) => (pub ? e : { at: e.at, what: e.what })),
    ...(await db.select({ at: wishes.at }).from(wishes).orderBy(desc(wishes.at)).limit(12)).map((w) => ({ ...w, what: 'wish' })),
    ...(await db.select({ at: reports.at }).from(reports).orderBy(desc(reports.at)).limit(12)).map((r) => ({ ...r, what: 'report' })),
    ...(await db.select({ at: messages.at }).from(messages).orderBy(desc(messages.at)).limit(12)).map((m) => ({ ...m, what: 'message' })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 12);

  return {
    days, series, latest,
    people: { list: accountsOut, made: n(accountsOut, (a) => a.mixtapes), started: n(accountsOut, (a) => !a.mixtapes && a.drafts), loggedIn: open.length, noEmails: n(people, (a) => !a.tell), news: n(people, (a) => !!a.news) + footer.n },
    tapes: {
      mixtapes: mixes.length, public: n(mixes, (t) => t.public), drafts: unfinished.reduce((a, u) => a + u.n, 0), songs: mixes.reduce((a, t) => a + t.tracks.length, 0), withVoice: n(mixes, (t) => said.has(t.id)),
      stickers: n(mixes, (t) => t.stickers), drawn: n(mixes, (t) => t.drawn), noLabel: n(mixes, (t) => !t.sticker),
      ones: ones.length, onesVoice: n(ones, (t) => said.has(t.id)), onesNote: n(ones, (t) => t.noted), onesAccount: n(ones, (t) => t.account), replies: n(ones, (t) => t.replyTo),
      // Of the tapes made in these days, how far they got.
      funnel: [fresh.length, n(fresh, (t) => heardOf(t.id, 'opened') || t.played), n(fresh, (t) => t.played), n(fresh, (t) => heardOf(t.id, 'replied'))],
      list: mixes.filter((t) => t.public && t.status === 'finished').map((t) => ({ id: t.id, title: t.title, by: t.by, at: t.at, songs: t.tracks.length, plays: heardOf(t.id, 'played')?.now ?? 0, sent: heardOf(t.id, 'delivered')?.now ?? 0, previews: sums.find((s) => s.what === 'preview' && s.id === t.id)?.n ?? 0 })),
    },
    songs: [...songs.values()].sort((a, b) => b.plays + b.likes + b.mixtapes + b.sent - (a.plays + a.likes + a.mixtapes + a.sent)).slice(0, 100),
    artists: sums.filter((s) => s.what === 'artist' && s.n > 0).sort((a, b) => b.n - a.n).slice(0, 50).map((s) => ({ id: s.id, likes: s.n })),
    health: { messages: (await db.select({ n: count() }).from(messages).where(eq(messages.handled, false)))[0].n, reports: (await db.select({ n: count() }).from(reports).where(eq(reports.handled, false)))[0].n, gone: gone[0].n, voices: spoken.reduce((a, v) => a + v.n, 0), voiceMinutes: spoken.reduce((a, v) => a + v.secs, 0) / 60, voiceBytes: spoken.reduce((a, v) => a + v.bytes, 0), links: links[0],
      picks: (await db.select({ n: count() }).from(tapes).where(and(isNotNull(tapes.pick), eq(tapes.isPublic, true), eq(tapes.status, 'finished'))))[0].n },
  };
}

/** What people do that no tape remembers: play a song, take a 30-second listen, like a song or an artist. A number per day and Audius id, never who. */
export const TALLY = ['song', 'preview', 'like', 'artist', 'clip', 'visit'] as const; // clip: an artist made a video of this song; visit: someone came from one
export async function tally(db: Db, what: (typeof TALLY)[number], id: string, n: 1 | -1) {
  await db.insert(tallies).values({ day: today(), what, id, n }).onConflictDoUpdate({ target: [tallies.what, tallies.day, tallies.id], set: { n: sql`${tallies.n} + ${n}` } });
}
