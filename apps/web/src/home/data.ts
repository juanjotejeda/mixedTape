// What the home and artist pages show. Audius details stay in memory (API Terms): only liked artists' ids are kept, in this browser.
import { useEffect, useState } from 'react';
import { API, APP, AUDIUS_KEY, type DecorItem, type Style } from '@mixedtape/shared';
import { getJSON, newList, store, type Raw, type Track } from '../pile/audius';

/** A public mixtape, as the server lists it. `sent` and `plays` (the last 7 days) are counted by us. */
export type Mix = { id: string; title: string; by: string; trackId: string; tracks: string[]; shell: string; label: string; hue: number | null; clear: number | null; sticker: boolean; style: Style | null; decor: DecorItem[]; sent: number; plays: number };

/** Which tapes go where. The live site keeps Trending hidden until 20 tapes were played this week, and Worth a listen until there are 40
 *  (docs/prd); `all` (staging, this computer) shows them right away.
 *  ponytail: today's mixes are the newest; hand-picked from the admin once that exists. */
export function shelves(list: Mix[], all: boolean) {
  const today = list.slice(0, 8), played = list.filter((m) => m.plays > 0);
  const trending = all || played.length >= 20 ? [...(all ? list : played)].sort((a, b) => b.plays - a.plays || b.sent - a.sent) : [];
  const worth = all || list.length >= 40 ? list.filter((m) => !today.includes(m)).sort((a, b) => a.plays - b.plays) : [];
  return { today, trending, worth };
}

export type User = { id: string; name: string; handle: string; bio?: string | null; location?: string | null; website?: string | null; donation?: string | null;
  instagram_handle?: string | null; tiktok_handle?: string | null; twitter_handle?: string | null; track_count?: number; profile_picture?: Pic | null; cover_photo?: Pic | null };
type Pic = Record<string, string> & { mirrors?: string[] };

/** What someone typed as a web address, if it's a normal one. Never javascript:, a login or plain words. */
export function webUrl(raw?: string | null): URL | null {
  const s = (raw ?? '').trim();
  if (!s || /\s/.test(s)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && !u.port && /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname) ? u : null;
  } catch { return null; }
}
const PAY: [RegExp, string][] = [[/(^|\.)patreon\.com$/, 'Patreon'], [/(^|\.)paypal\.(com|me)$/, 'PayPal'], [/(^|\.)ko-fi\.com$/, 'Ko-fi'], [/(^|\.)buymeacoffee\.com$/, 'Buy Me a Coffee'],
  [/(^|\.)bandcamp\.com$/, 'Bandcamp'], [/(^|\.)gofundme\.com$/, 'GoFundMe'], [/(^|\.)liberapay\.com$/, 'Liberapay']];
/** Where the support button goes: a real payment page, else their website, else Audius. */
export function support(u: User): { href: string; text: string } {
  const pay = webUrl(u.donation), name = pay && PAY.find(([re]) => re.test(pay.hostname.toLowerCase()))?.[1];
  if (pay && name) return { href: pay.href, text: `Support on ${name}` };
  const site = webUrl(u.website);
  return site ? { href: site.href, text: 'Visit their website' } : { href: `https://audius.co/${encodeURIComponent(u.handle)}`, text: 'Follow on Audius' };
}

const ask = (path: string) => getJSON(`${API}${path}${path.includes('?') ? '&' : '?'}app_name=${APP}&api_key=${AUDIUS_KEY}`, 2);
export const getUsers = (path: string) => ask(path) as unknown as Promise<User[] | null>;
/** An artist with their songs, the most played first. Undefined: loading. Null: no answer. */
export function useArtist(id?: string) {
  const [got, set] = useState<{ id: string; user: User | null; songs: Track[] }>();
  useEffect(() => {
    if (!id) return;
    let gone = false;
    void Promise.all([ask(`/users/${encodeURIComponent(id)}`) as unknown as Promise<User | null>, ask(`/users/${encodeURIComponent(id)}/tracks?limit=100&sort=plays`)]).then(([user, raw]) => {
      const L = newList(); store.shape((raw ?? []) as Raw[], L);
      if (!gone) set({ id, user: user && 'handle' in user ? user : null, songs: L.tracks });
    });
    return () => { gone = true; };
  }, [id]);
  return got?.id === id ? got : undefined;
}

const LIKES = 'mt-likes';
export function readLikes(raw: string | null): string[] {
  try { const l: unknown = JSON.parse(raw ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && /^\w{1,32}$/.test(x)) : []; } catch { return []; }
}
export function useLikes() {
  const [likes, set] = useState(() => { try { return readLikes(localStorage.getItem(LIKES)); } catch { return []; } });
  const flip = (id: string) => {
    const l = likes.includes(id) ? likes.filter((x) => x !== id) : [id, ...likes].slice(0, 100);
    set(l); try { localStorage.setItem(LIKES, JSON.stringify(l)); } catch { /* blocked: this visit only */ }
  };
  return { likes, flip };
}

/** Audius has some fifty genres; for finding an artist these few are enough. */
const GENRES_OF: Record<string, string[]> = {
  Electronic: ['Ambient', 'Deep House', 'Disco', 'Downtempo', 'Drum & Bass', 'Dubstep', 'Electro', 'Electronic', 'Future Bass', 'Future House', 'Glitch Hop', 'Hardstyle', 'House', 'Hyperpop', 'Jersey Club', 'Jungle', 'Moombahton', 'Progressive House', 'Tech House', 'Techno', 'Trance', 'Tropical House', 'Vaporwave'],
  'Hip-hop': ['Hip-Hop/Rap', 'Trap', 'Lo-Fi'], Pop: ['Pop'], 'R&B and soul': ['R&B/Soul', 'Funk'], 'Rock and metal': ['Rock', 'Metal', 'Punk', 'Alternative'],
  'Folk and acoustic': ['Acoustic', 'Folk', 'Country', 'Blues'], 'Jazz and classical': ['Jazz', 'Classical', 'Soundtrack'], 'Latin and reggae': ['Latin', 'Reggae', 'Dancehall'], World: ['World', 'Devotional'], Other: ['Experimental'],
};
export const KINDS = Object.keys(GENRES_OF);
export const kindOf = (genre: string) => KINDS.find((k) => GENRES_OF[k].includes(genre)) ?? 'Other';
/** Which artists make which kind of music, going by these songs. Someone can be in several. */
export function kindsOf(songs: Track[]) {
  const m = new Map<string, Set<string>>();
  for (const t of songs) if (t.by) { const k = kindOf(t.genre); m.set(k, (m.get(k) ?? new Set()).add(t.by.id)); }
  return m;
}
