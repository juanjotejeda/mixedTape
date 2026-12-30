// Our monthly Audius budget: a warning at 80%, and at 95% the site stops making new tapes until the month resets
// (sent tapes keep playing on what's left). Every browser uses our key, so this counts everyone.
export type Usage = { remaining: number; limit: number } | null;
export type Level = 'ok' | 'warn' | 'locked';

export const level = (u: Usage): Level => {
  if (!u) return 'ok'; // unknown (Audius down or no headers): never lock on a guess
  const used = (u.limit - u.remaining) / u.limit;
  return used >= 0.95 ? 'locked' : used >= 0.8 ? 'warn' : 'ok';
};

/** Asks Audius at most once per 10 minutes (each ask costs one request), only when someone needs the answer.
 *  Audius silent for a second: unknown for now. The home page waits for this, and Audius has hung for minutes. */
export function budget(usage: () => Promise<Usage>, ttl = 600_000) {
  let at = 0, last: Promise<Usage> = Promise.resolve(null);
  return async () => {
    if (Date.now() - at > ttl) { at = Date.now(); last = usage().catch(() => null); }
    const u = await Promise.race([last, new Promise<Usage>((ok) => setTimeout(ok, 1000, null))]);
    return { usage: u, level: level(u) };
  };
}

/** First day of next month (UTC), when the count starts again. */
export const nextMonth = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
