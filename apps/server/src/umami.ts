// Visit numbers for the admin page, read from our own Umami (cookie-free, counts every visit).
// Set in Railway: UMAMI_SHARE, the website's share link from Umami (view only, one website).
const URL = 'https://umami-production-ea6561a4.up.railway.app';
type XY = { x: string; y: number };
export type Pair = [string, number];
type Lists = Record<(typeof LISTS)[number][0], Pair[]>;
const LISTS = [['channels', 'channel'], ['sources', 'referrer'], ['devices', 'device'], ['countries', 'country'], ['pages', 'path'], ['cities', 'city'], ['browsers', 'browser'], ['systems', 'os'], ['languages', 'language']] as const;
type Sum = { visitors: number; visits: number; pageviews: number; bounces: number; totaltime: number };
export type Visits = { configured: false } | ({ configured: true; error?: string; days: Pair[]; sum: Sum; before: Sum } & Lists);
/** The same rows under plainer names, added up where two get the same one. No name: left out. */
const renamed = (rows: Pair[], name: (k: string) => string | null): Pair[] => {
  const m = new Map<string, number>();
  for (const [k, n] of rows) { const to = name(k); if (to !== null) m.set(to, (m.get(to) ?? 0) + n); }
  return [...m].sort((a, b) => b[1] - a[1]);
};
/** The secret address of a tape never leaves here: every tape counts as one page. The admin itself isn't a page people visit. */
export const pageNames = (rows: Pair[]) => renamed(rows, (p) => (p.startsWith('/t/') ? 'A shared tape' : p.startsWith('/admin') ? null : p === '/' ? 'Homepage' : p));
/** l.facebook.com, m.facebook.com and facebook.com are one place. */
export const siteNames = (rows: Pair[]) => renamed(rows, (h) => h.replace(/^(www|l|lm|m|out)\./, ''));

/** Umami's [{x, y}] as [label, number] pairs. */
export const pairs = (rows: XY[] = []): Pair[] => rows.map((r) => [String(r.x ?? ''), Number(r.y ?? 0)]);

let share: { websiteId: string; token: string } | null = null;
const cache = new Map<number, { at: number; data: Visits }>(); // per number of days
export async function visits(days: number, env = process.env): Promise<Visits> {
  const slug = env.UMAMI_SHARE?.trim().split('/').pop();
  if (!slug) return { configured: false };
  const had = cache.get(days);
  if (had && Date.now() - had.at < 10 * 60_000) return had.data;
  const none = { visitors: 0, visits: 0, pageviews: 0, bounces: 0, totaltime: 0 };
  const endAt = Date.now(), startAt = Date.parse(new Date(endAt - (days - 1) * 86_400_000).toISOString().slice(0, 10)); // whole days, like our own numbers
  const open = async () => {
    const r = await fetch(`${URL}/api/share/${encodeURIComponent(slug)}`);
    if (!r.ok) throw new Error(r.status === 404 ? 'The Umami share link no longer works: make a new one and put it in UMAMI_SHARE' : `Umami said ${r.status}`);
    return (share = (await r.json()) as { websiteId: string; token: string });
  };
  const get = async (path: string, retry = true): Promise<unknown> => {
    const { websiteId, token } = share ?? (await open());
    const r = await fetch(`${URL}/api/websites/${websiteId}/${path}&startAt=${startAt}&endAt=${endAt}`, { headers: { 'x-umami-share-token': token, 'x-umami-share-context': '1' } });
    if (r.status === 401 && retry) { share = null; return get(path, false); } // token too old: open the link again once
    if (!r.ok) throw new Error(`Umami said ${r.status}`);
    return r.json();
  };
  const metric = async (type: string) => pairs((await get(`metrics?type=${type}&limit=${type === 'path' || type === 'referrer' ? 200 : 8}`)) as XY[]);
  try {
    await open();
    const [daily, stats, ...lists] = await Promise.all([
      get('pageviews?unit=day&timezone=UTC') as Promise<{ sessions?: XY[] }>, get('stats?unit=day') as Promise<Sum & { comparison?: Sum }>, ...LISTS.map(([, type]) => metric(type)),
    ]);
    const got = new Map(pairs(daily.sessions).map(([d, n]) => [d.slice(0, 10), n])); // Umami leaves out days without visits
    const { comparison = none, ...sum } = stats, by = Object.fromEntries(LISTS.map(([k], i) => [k, lists[i]])) as Lists;
    const data: Visits = { configured: true, sum, before: comparison, days: Array.from({ length: days }, (_, i): Pair => { const d = new Date(startAt + i * 86_400_000).toISOString().slice(0, 10); return [d, got.get(d) ?? 0]; }), ...by, sources: siteNames(by.sources).slice(0, 8), pages: pageNames(by.pages).slice(0, 8) };
    cache.set(days, { at: Date.now(), data });
    return data;
  } catch (e) {
    return { configured: true, days: [], sum: none, before: none, ...(Object.fromEntries(LISTS.map(([k]) => [k, []])) as unknown as Lists), error: e instanceof Error ? e.message : 'Umami is not reachable' }; // never cached: next load tries again
  }
}
