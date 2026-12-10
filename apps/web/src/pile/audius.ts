import { AUDIUS_KEY as KEY, GENRES as G, MOODS as M } from '@mixedtape/shared';
// Audius: lists for the pile, fetched straight from the browser.
// API Terms: titles, artwork and audio stay in this page's memory only. Nothing is stored or copied.
export const API = 'https://api.audius.co/v1';
const APP = 'mixedtape';

export const GENRES: readonly string[] = G;
export const EMOJI: Record<string, string> = {Aggressive:'🤬',Brooding:'🤔',Cool:'😎',Defiant:'😈',Easygoing:'🙂',Empowering:'💪',Energizing:'🤩',Excited:'🎉',Fiery:'🔥',Gritty:'😤',Melancholy:'😢',Peaceful:'🕊️',Romantic:'💕',Rowdy:'🤘',Sentimental:'🥲',Serious:'😐',Sophisticated:'🍷',Stirring:'😮',Tender:'🥰',Upbeat:'😁',Yearning:'🥺',Sensual:'🌹'};
export const MOODS: readonly string[] = M;

export type Track = {
  id: string; i: number; title: string; artist: string; genre: string; mood?: string;
  art: string; mirrors: string[]; url: string; secs: number;
};
export type List = { tracks: Track[]; seen: Set<string>; failed: boolean };
export type Raw = {
  id: string; title: string; genre?: string; mood?: string; duration?: number; permalink?: string;
  is_streamable?: boolean; user?: { name?: string }; artwork?: Record<string, string> & { mirrors?: string[] };
};

export const newList = (): List => ({ tracks: [], seen: new Set(), failed: false });
export const labelOf = (key: string) => {
  const [kind, v] = key.split(/:(.*)/);
  return kind === 'search' ? `“${new URLSearchParams(v).get('text')}”` : v;
};
/** A pile for a description: the person's own words, plus the terms the AI picked if it answered. */
export const searchKey = (text: string, t?: { query: string; genre?: string; mood?: string }) =>
  'search:' + new URLSearchParams(Object.entries({ text, ...(t ?? { query: text }) }).filter(([, v]) => v) as [string, string][]);
const q = (o: Record<string, string | number>) =>
  new URLSearchParams({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])), app_name: APP, api_key: KEY });

export function urlFor(key: string, limit = 100) {
  const [kind, v] = key.split(/:(.*)/);
  if (kind === 'genre') return `${API}/tracks/trending?${q({ genre: v, time: 'allTime', limit })}`;
  if (kind === 'mood') return `${API}/tracks/search?${q({ mood: v, sort_method: 'popular', limit })}`;
  const { text: _, ...terms } = Object.fromEntries(new URLSearchParams(v)); // their words stay here, only the terms go to Audius
  return `${API}/tracks/search?${q({ ...terms, limit })}`;
}
export const streamUrl = (id: string) => `${API}/tracks/${encodeURIComponent(id)}/stream?app_name=${APP}&api_key=${KEY}`;

/** Every track seen this visit, so the same song keeps the same look in every view. */
export class Store {
  byId = new Map<string, Track>();
  counter = 0;
  /** Keep tracks that have a cover and can play, once per list. */
  shape(raw: Raw[], L: List) {
    for (const t of raw) {
      const art = t.artwork?.['480x480'];
      if (!art || t.is_streamable === false || L.seen.has(t.id)) continue;
      L.seen.add(t.id);
      let x = this.byId.get(t.id);
      if (!x) {
        x = { id: t.id, i: this.counter++, title: t.title, artist: t.user?.name || 'Unknown', genre: t.genre || 'Other', mood: t.mood,
          art, mirrors: t.artwork?.mirrors || [], url: 'https://audius.co' + (t.permalink || ''), secs: t.duration || 0 };
        this.byId.set(t.id, x);
      }
      L.tracks.push(x);
    }
  }
}

/** This visit only, in memory. */
export const store = new Store();

type Fetch = typeof fetch;
/** Audius rate-limits bursts: wait and retry on 429. null = no answer. */
export async function getJSON(url: string, tries = 4, f: Fetch = fetch, wait = 1200): Promise<Raw[] | null> {
  const r = await f(url).catch(() => null);
  if (r?.status === 429 && tries) {
    await new Promise((ok) => setTimeout(ok, wait));
    return getJSON(url, tries - 1, f, wait);
  }
  return r?.ok ? ((await r.json()).data as Raw[]) || [] : null;
}

/** One track by id, e.g. for a saved tape. null = gone or unreachable. */
export async function getTrack(store: Store, id: string, f: Fetch = fetch): Promise<Track | null> {
  const r = await f(`${API}/tracks/${encodeURIComponent(id)}?app_name=${APP}&api_key=${KEY}`).catch(() => null);
  if (!r?.ok) return null;
  const L = newList();
  store.shape([(await r.json()).data], L);
  return L.tracks[0] ?? null;
}
