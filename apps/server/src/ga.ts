import { createSign } from 'node:crypto';

// Google Analytics 4 numbers for the admin page, read with a read-only service account.
// Set in Railway: GA_PROPERTY_ID (the number in GA Admin → Property details) and
// GA_SERVICE_ACCOUNT (the service account's JSON key; that account is a Viewer on the property).
type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
export type Pair = [string, number];
export type Ga = { configured: false } | { configured: true; error?: string; days: Pair[]; channels: Pair[]; sources: Pair[]; devices: Pair[]; countries: Pair[]; pages: Pair[] };

const b64 = (s: string) => Buffer.from(s).toString('base64url');
async function token(key: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }))}`;
  const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}`;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) throw new Error(`Google sign-in failed (${r.status})`);
  return (await r.json()).access_token as string;
}

/** One report's rows as [label, number] pairs. */
export const pairs = (rows: Row[] = []): Pair[] => rows.map((r) => [r.dimensionValues?.[0]?.value ?? '', Number(r.metricValues?.[0]?.value ?? 0)]);

const by = (name: string, limit = 8) => ({
  dateRanges: [{ startDate: '27daysAgo', endDate: 'today' }], dimensions: [{ name }], metrics: [{ name: 'activeUsers' }],
  ...(name === 'date' ? { orderBys: [{ dimension: { dimensionName: 'date' } }] } : { limit, orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] }),
});

let cache: { at: number; data: Ga } | null = null;
export async function gaStats(env = process.env): Promise<Ga> {
  const { GA_PROPERTY_ID: id, GA_SERVICE_ACCOUNT: raw } = env;
  if (!id || !raw) return { configured: false };
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.data;
  const empty = { configured: true as const, days: [], channels: [], sources: [], devices: [], countries: [], pages: [] };
  let key;
  try { key = JSON.parse(raw); } catch { return { ...empty, error: 'GA_SERVICE_ACCOUNT is not valid JSON: paste the whole key file' }; } // no parser message: it can quote the key
  try {
    const t = await token(key);
    const call = async (requests: object[]) => {
      const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(id)}:batchRunReports`, {
        method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify({ requests }),
      });
      if (!r.ok) throw new Error(`Google Analytics said ${r.status}`);
      return ((await r.json()).reports as { rows?: Row[] }[]).map((x) => pairs(x.rows));
    };
    // The API takes at most 5 reports per batch.
    const [[days, channels, sources, devices, countries], [pages]] = await Promise.all([
      call([by('date'), by('sessionDefaultChannelGroup'), by('sessionSource'), by('deviceCategory'), by('country')]),
      call([by('pagePath')]),
    ]);
    cache = { at: Date.now(), data: { ...empty, days, channels, sources, devices, countries, pages } };
    return cache.data;
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : 'Google Analytics is not reachable' }; // never cached: next load tries again
  }
}
