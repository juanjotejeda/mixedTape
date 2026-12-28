// The mixtape being made. It stays in this browser until it's finished: song ids and the maker's own words, nothing from Audius (API Terms).
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { MIX_SECS } from '@mixedtape/shared';
import { getTracks, store, type Track } from './audius';

/** `on`: making one, even with no songs yet. */
export type Draft = { on: boolean; songs: string[]; title: string; nick: string };
const KEY = 'mt-mix', EMPTY: Draft = { on: false, songs: [], title: '', nick: '' };

export function readDraft(raw: string | null): Draft {
  try {
    const d = JSON.parse(raw ?? 'null') as Partial<Draft> | null;
    if (!d || !Array.isArray(d.songs)) return EMPTY;
    const songs = [...new Set(d.songs.filter((s) => typeof s === 'string' && /^[A-Za-z0-9]{1,64}$/.test(s)))], text = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
    return { on: d.on === true || songs.length > 0, songs, title: text(d.title, 30), nick: text(d.nick, 30) };
  } catch { return EMPTY; }
}
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let draft: Draft | undefined;
const hear = new Set<() => void>();
export const getDraft = () => (draft ??= readDraft(stored()));
export function setDraft(p: Partial<Draft>, keep = true) {
  draft = { ...getDraft(), ...p };
  if (keep) try { if (draft.on) localStorage.setItem(KEY, JSON.stringify(draft)); else localStorage.removeItem(KEY); } catch { /* blocked: this visit only */ }
  hear.forEach((f) => f());
}
/** Finished: a reload starts fresh, but the page still showing it keeps its songs. */
export const forgetStored = () => { try { localStorage.removeItem(KEY); } catch { /* blocked */ } };
export const clearDraft = () => setDraft(EMPTY);
export const useDraft = () => useSyncExternalStore((f) => { hear.add(f); return () => hear.delete(f); }, getDraft);

/** Item `from` moved to place `to`. */
export function moved<T>(l: T[], from: number, to: number) {
  if (from === to || to < 0 || to >= l.length) return l;
  const r = [...l]; r.splice(to, 0, ...r.splice(from, 1));
  return r;
}
export const secsOf = (l: Track[]) => l.reduce((s, t) => s + t.secs, 0);
export const fits = (l: Track[], t: Track) => secsOf(l) + t.secs <= MIX_SECS;
export const mins = (s: number) => Math.round(s / 60);
export const songCount = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

/** The songs behind a list of ids, in order. A song Audius no longer has is undefined; `down`: Audius didn't answer. */
export function useTracks(ids: string[]) {
  const [done, setDone] = useState<{ key: string; ok: boolean } | null>(null), key = ids.join();
  const load = useCallback(() => { setDone(null); void getTracks(store, key ? key.split(',') : []).then((ok) => setDone({ key, ok })); }, [key]);
  useEffect(() => load(), [load]);
  const songs = ids.map((id) => store.byId.get(id)), all = songs.every(Boolean);
  return { songs, state: all ? 'ok' as const : done?.key !== key ? 'loading' as const : done.ok ? 'ok' as const : 'down' as const, retry: load };
}
