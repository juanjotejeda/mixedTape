import noCover from './no-cover.webp';
import { mirrorsOf } from './palette';
/** Our own picture for songs with no cover (not Audius artwork). */
export const NO_COVER: string = noCover;
import { API, APP, AUDIUS_KEY as KEY, OCCASIONS } from '@mixedtape/shared';
// Audius: lists for the pile, fetched straight from the browser.
// API Terms: titles, artwork and audio stay in this page's memory only. Nothing is stored or copied.
export { anyPile, API, EMOJI, FEELINGS, feelMoods, GENRES, MOODS, OCCASIONS, urlFor } from '@mixedtape/shared';

/** Who made a song: their Audius id, name and picture. */
export type Artist = { id: string; name: string; pic?: string; mirrors: string[]; fans?: number; kinds?: string[] };
export type Track = {
  id: string; i: number; title: string; artist: string; genre: string; mood?: string;
  art: string; mirrors: string[]; url: string; secs: number;
  by?: Artist; year?: string;
  license?: string; copy?: boolean; // as Audius states it; a cover or a remix
  mix?: string; // a public mixtape in the home's box, not a song: its tape id
};
export type List = { tracks: Track[]; seen: Set<string>; failed: boolean; done?: boolean; part?: boolean };
export type Raw = {
  id: string; title: string; genre?: string; mood?: string; duration?: number; permalink?: string;
  license?: string | null; remix_of?: { tracks?: unknown[] | null } | null; cover_original_song_title?: string | null; cover_original_artist?: string | null;
  is_streamable?: boolean; release_date?: string; user?: { id?: string; name?: string; follower_count?: number; profile_picture?: (Record<string, string> & { mirrors?: string[] }) | null }; artwork?: Record<string, string> & { mirrors?: string[] };
};

/** The genre or mood the server picked for this visit ("genre:House"). It is only there on the home page while the site is open,
 *  and the browser is already fetching that list (see app.ts), so the page neither asks whether it's open nor waits to ask for songs. */
export const START = typeof document === 'undefined' ? undefined : document.querySelector<HTMLMetaElement>('meta[name=start]')?.content;

export const newList = (): List => ({ tracks: [], seen: new Set(), failed: false });
export const labelOf = (key: string) => key.split(/:(.*)/)[1];
export const streamUrl = (id: string) => `${API}/tracks/${encodeURIComponent(id)}/stream?app_name=${APP}&api_key=${KEY}`;

/** Every track seen this visit, so the same song keeps the same look in every view. */
export class Store {
  byId = new Map<string, Track>();
  counter = 0;
  /** Keep tracks that can play, once per list. No cover: NO_COVER. */
  shape(raw: Raw[], L: List) {
    for (const t of raw) {
      const art = t.artwork?.['480x480'] || NO_COVER;
      if (t.is_streamable === false || L.seen.has(t.id)) continue;
      L.seen.add(t.id);
      let x = this.byId.get(t.id);
      if (!x) {
        x = { id: t.id, i: this.counter++, title: t.title, artist: t.user?.name || 'Unknown', genre: t.genre || 'Other', mood: t.mood,
          art, mirrors: t.artwork?.mirrors || [], url: 'https://audius.co' + (t.permalink || ''), secs: t.duration || 0, year: /^(19|20)\d\d/.exec(t.release_date ?? '')?.[0],
          license: t.license ?? undefined, copy: !!(t.remix_of?.tracks?.length || t.cover_original_song_title || t.cover_original_artist),
          by: t.user?.id ? { id: t.user.id, name: t.user.name || 'Unknown', pic: t.user.profile_picture?.['480x480'], mirrors: t.user.profile_picture?.mirrors || [], fans: t.user.follower_count } : undefined };
        this.byId.set(t.id, x);
        if (x.mirrors.length) mirrorsOf.set(art, x.mirrors);
      }
      L.tracks.push(x);
    }
  }
}

/** This visit only, in memory. */
export const store = new Store();

type Fetch = typeof fetch;
/** Audius rate-limits bursts: wait and retry on 429. null = no answer, or none within `patience`. */
export async function getJSON(url: string, tries = 4, f: Fetch = fetch, wait = 1200, patience = 15000): Promise<Raw[] | null> {
  const r = await f(url, { signal: AbortSignal.timeout?.(patience) }).catch(() => null);
  if (r?.status === 429 && tries) {
    await new Promise((ok) => setTimeout(ok, wait));
    return getJSON(url, tries - 1, f, wait, patience);
  }
  const d = r?.ok ? await r.json().catch(() => null) : null;
  return d && ((d.data as Raw[]) || []);
}

/** Fetches the songs of a mixtape that aren't here yet, 50 at a time. False: Audius didn't answer. */
export async function getTracks(store: Store, ids: string[], f: Fetch = fetch): Promise<boolean> {
  const need = ids.filter((id) => !store.byId.has(id)), parts: string[][] = [];
  for (let i = 0; i < need.length; i += 50) parts.push(need.slice(i, i + 50));
  const got = await Promise.all(parts.map((p) => getJSON(`${API}/tracks?${p.map((id) => `id=${encodeURIComponent(id)}`).join('&')}&app_name=${APP}&api_key=${KEY}`, 2, f)));
  got.forEach((raw) => raw && store.shape(raw, newList()));
  return got.every(Boolean);
}

/** One track by id, e.g. for a saved tape. null = gone or unreachable. */
export async function getTrack(store: Store, id: string, f: Fetch = fetch): Promise<Track | null> {
  const r = await f(`${API}/tracks/${encodeURIComponent(id)}?app_name=${APP}&api_key=${KEY}`).catch(() => null);
  if (!r?.ok) return null;
  const L = newList();
  store.shape([(await r.json()).data], L);
  return L.tracks[0] ?? null;
}

/** The Christmas filter shows Dec 1 to Jan 6. */
export const inSeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
/** New Year songs show Dec 26 to Jan 6. */
export const newYear = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 26) || (d.getMonth() === 0 && d.getDate() <= 6);
/** What belongs in a list: searches bring back more than was meant, so an occasion keeps only titles that say it. */
export const belongs = (key: string, title: string) => {
  const [kind, v] = key.split(/:(.*)/);
  return kind === 'xmas' ? isXmas(title) : kind === 'for' ? OCCASIONS[v][2].test(title) : true;
};
/** Audius search also matches "Christian" and the like: keep titles that are clearly Christmas. */
export const isXmas = (title: string) => /christmas|xmas|x-mas|santa|jingle|navidad|no[eë]l|sleigh/i.test(title);
