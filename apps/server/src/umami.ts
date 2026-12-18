// Visit numbers for the admin page, read from our own Umami (cookie-free, counts every visit).
// Set in Railway: UMAMI_SHARE, the website's share link from Umami (view only, one website).
const URL = 'https://umami-production-ea6561a4.up.railway.app';
type XY = { x: string; y: number };
export type Pair = [string, number];
export type Visits = { configured: false } | { configured: true; error?: string; days: Pair[]; channels: Pair[]; sources: Pair[]; devices: Pair[]; countries: Pair[]; pages: Pair[] };

/** Umami's [{x, y}] as [label, number] pairs. */
export const pairs = (rows: XY[] = []): Pair[] => rows.map((r) => [String(r.x ?? ''), Number(r.y ?? 0)]);

let share: { websiteId: string; token: string } | null = null;
let cache: { at: number; data: Visits } | null = null;
export async function visits(env = process.env): Promise<Visits> {
  const slug = env.UMAMI_SHARE?.trim().split('/').pop();
  if (!slug) return { configured: false };
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.data;
  const empty = { configured: true as const, days: [], channels: [], sources: [], devices: [], countries: [], pages: [] };
  const endAt = Date.now(), startAt = endAt - 28 * 86_400_000;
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
  const metric = async (type: string) => pairs((await get(`metrics?type=${type}&limit=8`)) as XY[]);
  try {
    await open();
    const [daily, channels, sources, devices, countries, pages] = await Promise.all([
      get('pageviews?unit=day&timezone=UTC') as Promise<{ sessions?: XY[] }>,
      metric('channel'), metric('referrer'), metric('device'), metric('country'), metric('path'),
    ]);
    const days = pairs(daily.sessions).map(([d, n]): Pair => [d.slice(0, 10), n]);
    cache = { at: Date.now(), data: { ...empty, days, channels, sources, devices, countries, pages } };
    return cache.data;
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : 'Umami is not reachable' }; // never cached: next load tries again
  }
}
