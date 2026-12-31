import { inArray } from 'drizzle-orm';
import { API, APP, AUDIUS_KEY } from '@mixedtape/shared';
import { schema, type Db } from './db';

const { tapes, goneSongs } = schema;
/** Which of these Audius can still play; null: it didn't answer. Looking songs up isn't a play. */
export type Ask = (ids: string[]) => Promise<string[] | null>;
const ask: Ask = async (ids) => {
  const r = await fetch(`${API}/tracks?${ids.map((id) => `id=${encodeURIComponent(id)}`).join('&')}&app_name=${APP}&api_key=${AUDIUS_KEY}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const data = r?.ok ? ((await r.json().catch(() => null)) as { data?: { id: string; is_streamable?: boolean }[] } | null)?.data : null;
  return Array.isArray(data) ? data.filter((t) => t.is_streamable !== false).map((t) => t.id) : null;
};

/** Looks up every song on every tape and keeps the ids of those that no longer play. One that's back is taken off. */
export async function checkSongs(db: Db, can: Ask = ask) {
  const rows = await db.select({ one: tapes.trackId, all: tapes.tracks }).from(tapes);
  const ids = [...new Set(rows.flatMap((r) => (r.all.length ? r.all : [r.one])))];
  for (let i = 0; i < ids.length; i += 50) {
    const some = ids.slice(i, i + 50), ok = await can(some);
    if (!ok || (!ok.length && some.length > 5)) continue; // no answer, or an empty one: that's Audius having trouble, not every song gone
    const gone = some.filter((id) => !ok.includes(id));
    if (ok.length) await db.delete(goneSongs).where(inArray(goneSongs.trackId, ok));
    if (gone.length) await db.insert(goneSongs).values(gone.map((trackId) => ({ trackId }))).onConflictDoNothing();
  }
}
