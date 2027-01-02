// What the home and artist pages show. Audius details stay in memory (API Terms): only the ids of liked artists and songs are kept, in this browser.
import { useEffect, useRef, useState } from 'react';
import { API, APP, AUDIUS_KEY, GENRES, type DecorItem, type Style } from '@mixedtape/shared';
import { getJSON, newList, store, type Artist, type Raw, type Track } from '../pile/audius';

/** A public mixtape, as the server lists it. `sent` and `plays` (the last 7 days) are counted by us. */
export type Mix = { id: string; title: string; by: string; trackId: string; tracks: string[]; shell: string; label: string; hue: number | null; clear: number | null; sticker: boolean; style: Style | null; decor: DecorItem[]; sent: number; plays: number; pick?: number | null; why?: string | null; at?: string };

/** Which tapes go where. The live site keeps Trending hidden until 20 tapes were played this week, and Worth a listen until there are 40
 *  (docs/prd); `all` (staging, this computer) shows them right away.
 *  Today's mixes are the ones chosen in the admin (the server sends them first); none chosen: the newest. */
export function shelves(list: Mix[], all: boolean) {
  const chosen = list.filter((m) => m.pick != null), house = list.filter((m) => m.why), today = chosen.length ? chosen : [...list.filter((m) => !m.why), ...house].slice(0, 6), played = list.filter((m) => m.plays > 0);
  const trending = all || played.length >= 20 ? [...(all ? list : played)].sort((a, b) => b.plays - a.plays || b.sent - a.sent) : [];
  const worth = all || list.length >= 40 ? list.filter((m) => !today.includes(m) && !m.why).sort((a, b) => a.plays - b.plays) : [];
  return { today, trending, worth, house };
}

/** How the Mixtapes page can be sorted; the first is how it opens. Ties: the newest first. */
export const SORTS = [['new', 'Newest'], ['played', 'Most played this week'], ['sent', 'Most sent to friends'], ['long', 'Most songs'], ['az', 'Title, A to Z']] as const;
export function sorted(list: Mix[], by: string) {
  const l = [...list].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
  return by === 'played' ? l.sort((a, b) => b.plays - a.plays) : by === 'sent' ? l.sort((a, b) => b.sent - a.sent) : by === 'long' ? l.sort((a, b) => b.tracks.length - a.tracks.length)
    : by === 'az' ? l.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })) : l;
}
/** The same for the artists you might like. */
export const ARTIST_SORTS = [['best', 'Suggested'], ['fans', 'Most followed'], ['az', 'Name, A to Z']] as const;
export const sortedArtists = (l: Artist[], by: string) => (by === 'fans' ? [...l].sort((a, b) => (b.fans ?? 0) - (a.fans ?? 0)) : by === 'az' ? [...l].sort((a, b) => a.name.trim().localeCompare(b.name.trim(), undefined, { sensitivity: 'base', numeric: true, ignorePunctuation: true })) : l);

export type User = { id: string; name: string; handle: string; bio?: string | null; location?: string | null; website?: string | null; donation?: string | null;
  instagram_handle?: string | null; tiktok_handle?: string | null; twitter_handle?: string | null; track_count?: number; follower_count?: number; profile_picture?: Pic | null; cover_photo?: Pic | null };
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

/** One more for the admin's numbers: a song played, a 30-second listen, a like (`off`: taken back). Only what, never who. */
export const tally = (what: 'song' | 'preview' | 'like' | 'artist' | 'clip' | 'visit', id: string, off = false) => void fetch('/api/tally', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ what, id, off }), keepalive: true }).catch(() => {});

const LIKES = 'mt-likes';
export function readLikes(raw: string | null): string[] {
  try { const l: unknown = JSON.parse(raw ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && /^\w{1,32}$/.test(x)) : []; } catch { return []; }
}
export const liked = (key: string) => { try { return readLikes(localStorage.getItem(key)); } catch { return []; } };
/** Liked artists, or with another `key` liked songs: their Audius ids, the last one first. */
export function useLikes(key = LIKES, max = 100) {
  const [likes, set] = useState(() => liked(key));
  const flip = (id: string) => {
    const l = likes.includes(id) ? likes.filter((x) => x !== id) : [id, ...likes].slice(0, max);
    tally(key === LIKES ? 'artist' : 'like', id, likes.includes(id));
    set(l); try { localStorage.setItem(key, JSON.stringify(l)); } catch { /* blocked: this visit only */ }
  };
  return { likes, flip };
}

/** The songs of a genre played most this month, or ever. Null: no answer. */
async function heard(genre: string, time: 'month' | 'allTime', limit: number): Promise<Track[] | null> {
  const raw = await ask(`/tracks/trending?${new URLSearchParams({ genre, time, limit: String(limit) })}`), L = newList();
  store.shape(raw ?? [], L); return raw && L.tracks;
}
/** Artists on Audius who make this kind of music: the ones played most this month, then the most played ever,
 *  added behind as they come in. Undefined: loading. Null: no answer.
 *  Last the most followed ones. ponytail: 200 of those; Audius has more behind a higher offset. */
export function useKind(genre?: string) {
  const [got, set] = useState<{ genre: string; artists: Artist[] | null }>();
  useEffect(() => {
    if (!genre) return;
    let gone = false;
    const month = heard(genre, 'month', 100), ever = heard(genre, 'allTime', 100);
    void month.then((l) => { if (!gone && l) set({ genre, artists: inTurn([l], 200) }); });
    void Promise.all([month, ever, followed(genre, 0), followed(genre, 100)]).then(([a, b, ...fans]) => { const all = [...(a ?? []), ...(b ?? []), ...fans.flat()]; if (!gone) set({ genre, artists: a || b || all.length ? inTurn([all]) : null }); });
    return () => { gone = true; };
  }, [genre]);
  return got?.genre === genre ? got?.artists : undefined;
}

/** The genres these artists make most, at most three. `songs`: a list per artist. Each artist counts the same, however many songs they have. */
export function tasteOf(songs: { genre?: string }[][]): string[] {
  const m = new Map<string, number>();
  for (const l of songs) for (const t of l) if (GENRES.includes(t.genre ?? '')) m.set(t.genre!, (m.get(t.genre!) ?? 0) + 1 / l.length);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
}
/** The artists behind these lists of songs, one list after the other in turn, nobody twice. */
export function inTurn(lists: { by?: Artist }[][], max = Infinity): Artist[] {
  const m = new Map<string, Artist>();
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) { const a = l[i]?.by; if (a && !m.has(a.id)) m.set(a.id, a); }
  return [...m.values()].slice(0, max);
}
export const toArtist = (u: User): Artist => ({ id: u.id, name: u.name, pic: u.profile_picture?.['480x480'], mirrors: u.profile_picture?.mirrors ?? [], fans: u.follower_count });
/** The most followed artists of a genre who have songs and a name one can read (not Audius itself), a hundred from `offset`. */
const followed = async (genre: string, offset: number) => ((await getUsers(`/users/genre/top?${new URLSearchParams({ genre, limit: '100', offset: String(offset) })}`)) ?? []).filter((u) => u.track_count && u.handle !== 'Audius' && /[\p{L}\p{N}\p{S}]/u.test(u.name)).map((u) => ({ by: toArtist(u) }));
/** These artists, each with the genres they were found under. `lists`: one per genre, in the same order. */
export function withKinds(artists: Artist[], genres: string[], lists: { by?: Artist }[][]): Artist[] {
  const ids = lists.map((l) => new Set(l.map((t) => t.by?.id)));
  return artists.map((a) => ({ ...a, kinds: genres.filter((_, i) => ids[i].has(a.id)) }));
}
/** Artists like the ones someone likes: whose songs are played most this month, in the genres of the liked ones.
 *  Behind them, as they come in, the most followed artists of those genres.
 *  Audius' own "related" list isn't used: half of the people on it have no songs. Chosen once per visit to the page, so nothing jumps
 *  when one of them gets a heart. Undefined: loading. ponytail: only the six newest likes count, and 200 followed artists per genre; Audius has more behind a higher offset. */
export function useSimilar(likes: string[], on: boolean) {
  const [got, set] = useState<Artist[]>(), any = on && likes.length > 0, now = useRef(likes);
  now.current = likes;
  useEffect(() => {
    if (!any) return;
    let gone = false; const from = now.current;
    void (async () => {
      const songs = await Promise.all(from.slice(0, 6).map((id) => ask(`/users/${encodeURIComponent(id)}/tracks?limit=50&sort=plays`)));
      const taste = tasteOf(songs.map((l) => l ?? [])), fresh = (lists: { by?: Artist }[][]) => inTurn(lists.map((l) => l.filter((t) => !from.includes(t.by?.id ?? ''))));
      const month = await Promise.all(taste.map(async (g) => (await heard(g, 'month', 100)) ?? [])), first = fresh(month);
      if (gone) return;
      if (first.length) set(withKinds(first, taste, month));
      const fans = await Promise.all(taste.map(async (g) => (await Promise.all([0, 100].map((o) => followed(g, o)))).flat()));
      if (!gone) set(withKinds(inTurn([[...first, ...fresh(fans)].map((by) => ({ by }))]), taste, taste.map((_, i) => [...month[i], ...fans[i]])));
    })();
    return () => { gone = true; set(undefined); };
  }, [any]);
  return got;
}
