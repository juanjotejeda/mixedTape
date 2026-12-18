// Visit numbers for the admin page, read from our own Umami (cookie-free, counts every visit).
// Set in Railway: UMAMI_USER and UMAMI_PASSWORD of a view-only Umami user.
const URL = 'https://umami-production-ea6561a4.up.railway.app';
const SITE = '71f180cd-b1ce-4a74-bec3-065b47598daf';
type XY = { x: string; y: number };
export type Pair = [string, number];
export type Visits = { configured: false } | { configured: true; error?: string; days: Pair[]; channels: Pair[]; sources: Pair[]; devices: Pair[]; countries: Pair[]; pages: Pair[] };

/** Umami's [{x, y}] as [label, number] pairs. */
export const pairs = (rows: XY[] = []): Pair[] => rows.map((r) => [String(r.x ?? ''), Number(r.y ?? 0)]);

let token = '';
let cache: { at: number; data: Visits } | null = null;
export async function visits(env = process.env): Promise<Visits> {
  const { UMAMI_USER: username, UMAMI_PASSWORD: password } = env;
  if (!username || !password) return { configured: false };
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.data;
  const empty = { configured: true as const, days: [], channels: [], sources: [], devices: [], countries: [], pages: [] };
  const endAt = Date.now(), startAt = endAt - 28 * 86_400_000;
  const get = async (path: string, retry = true): Promise<unknown> => {
    if (!token) {
      const r = await fetch(`${URL}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
      if (!r.ok) throw new Error(r.status === 401 ? 'Umami refused the login: check UMAMI_USER and UMAMI_PASSWORD' : `Umami login failed (${r.status})`);
      token = (await r.json()).token;
    }
    const r = await fetch(`${URL}/api/websites/${SITE}/${path}${path.includes('?') ? '&' : '?'}startAt=${startAt}&endAt=${endAt}`, { headers: { authorization: `Bearer ${token}` } });
    if (r.status === 401 && retry) { token = ''; return get(path, false); } // token expired: log in again once
    if (r.status === 401 || r.status === 403 || r.status === 404) throw new Error('The Umami user can’t see the mymixtape.fun website yet: put the website and the user in the same Umami team');
    if (!r.ok) throw new Error(`Umami said ${r.status}`);
    return r.json();
  };
  const metric = async (type: string) => pairs((await get(`metrics?type=${type}&limit=8`)) as XY[]);
  try {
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
