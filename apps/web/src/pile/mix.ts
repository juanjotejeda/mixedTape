// The mixtapes someone is making. They stay in this browser, and in their account if they have one (account.ts), until they're sent:
// song ids and the maker's own words and look, nothing from Audius (API Terms).
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { keepPlace, MIX_SECS, talk, type DraftData, type Msg } from '@mixedtape/shared';
import { getTracks, store, type Track } from './audius';

/** `on`: making one, even with no songs yet. `at`: last changed. `saved`: the account has it too. */
export type Draft = DraftData & { id: string; at: number; on: boolean; saved?: boolean };
const KEY = 'mt-mix', LIST = 'mt-drafts', EMPTY: Draft = { id: '', at: 0, on: false, songs: [], title: '', nick: '' };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

export function readDraft(raw: unknown): Draft {
  try {
    const d = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Partial<Draft> | null;
    if (!d || !Array.isArray(d.songs)) return EMPTY;
    const songs = [...new Set(d.songs.filter((s) => typeof s === 'string' && /^[A-Za-z0-9]{1,64}$/.test(s)))], text = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
    return { id: text(d.id, 32) || newId(), at: typeof d.at === 'number' ? d.at : 0, on: d.on === true || songs.length > 0, songs, title: text(d.title, 30), nick: text(d.nick, 30),
      ...(d.saved === true && { saved: true }), ...(d.toName && { toName: text(d.toName, 30) }), ...(d.note && { note: text(d.note, 5000) }), ...(d.open === true && { open: true }), ...(d.look && typeof d.look === 'object' && { look: d.look }),
      ...(d.mood && { mood: text(d.mood, 40) }), ...(d.voices?.length && { voices: readMsgs(d.voices) }) };
  } catch { return EMPTY; }
}
const readMsgs = (v: unknown): Msg[] => (Array.isArray(v) ? v : []).filter((m): m is Msg => typeof m?.id === 'string' && /^[\w-]{1,32}$/.test(m.id) && typeof m.secs === 'number' && Number.isInteger(m.after) && m.after >= 0);
const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, v: unknown) => { try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch { /* blocked: this visit only */ } };

/** What the account does with a change (account.ts). */
export const net = { save: (_d: Draft) => {}, drop: (_id: string) => {} };
let draft: Draft | undefined, list: Draft[] | undefined;
const hear = new Set<() => void>(), tell = () => hear.forEach((f) => f());
const listen = (f: () => void) => { hear.add(f); return () => { hear.delete(f); }; };
const full = (d: Draft) => d.songs.length > 0 || !!d.voices?.length || !!d.title.trim();
const sent = new Set<string>();

/** The one that's open: songs are added to it. */
export const getDraft = () => (draft ??= readDraft(stored(KEY)));
/** All unfinished ones, the last changed first. */
export function getDrafts(): Draft[] {
  if (list) return list;
  let l: unknown; try { l = JSON.parse(stored(LIST) ?? '[]'); } catch { /* damaged */ }
  const m = new Map((Array.isArray(l) ? l.map(readDraft) : []).map((d) => [d.id, d])), d = getDraft();
  if (d.id && !sent.has(d.id)) m.set(d.id, d); // also one from before there was a list
  return (list = [...m.values()].filter(full).sort((a, b) => b.at - a.at));
}
const setList = (l: Draft[]) => { list = l; write(LIST, l.length ? l : null); };

export function setDraft(p: Partial<Draft>) {
  if (p.songs && !p.voices && getDraft().voices) p = { ...p, voices: keepPlace(getDraft().songs, p.songs, getDraft().voices!) }; // messages stay between their songs
  const was = getDraft(), others = getDrafts().filter((d) => d.id !== was.id);
  draft = { ...was, ...p, id: was.id || newId(), at: Math.max(Date.now(), was.at + 1) };
  if (!sent.has(draft.id)) {
    write(KEY, draft.on && draft);
    if (full(draft)) { setList([draft, ...others]); net.save(draft); } else { setList(others); if (was.saved) net.drop(was.id); }
  }
  tell();
}
/** Puts the open one away. It stays among the unfinished ones. */
export function clearDraft() { getDrafts(); draft = EMPTY; write(KEY, null); tell(); }
export function openDraft(id: string) { const d = getDrafts().find((x) => x.id === id); if (d) { draft = { ...d, on: true }; write(KEY, draft); tell(); } }
/** A new one: empty, or a copy of a tape. */
export function startDraft(p: Partial<DraftData> = {}) { const nick = getDraft().nick; clearDraft(); setDraft({ nick, ...p, on: true }); }
export function dropDraft(id: string) {
  const d = getDrafts().find((x) => x.id === id); setList(getDrafts().filter((x) => x.id !== id));
  if (getDraft().id === id) clearDraft(); else tell();
  if (d?.saved) net.drop(id);
}
/** Sent: it's a tape now. The page still showing it keeps its songs. */
export function sentDraft() { const d = getDraft(); sent.add(d.id); setList(getDrafts().filter((x) => x.id !== d.id)); write(KEY, null); net.drop(d.id); }

/** The browser's list and the account's put together: the newest change of each wins, and one the account had but has no more was sent or deleted elsewhere. */
export function together(here: Draft[], there: Draft[]) {
  const mine = new Map(here.map((d) => [d.id, d])), theirs = new Set(there.map((d) => d.id));
  const all = there.map((t) => { const m = mine.get(t.id); return m && m.at > t.at ? m : { ...t, on: true, saved: true }; });
  const fresh = here.filter((d) => !theirs.has(d.id) && !d.saved);
  return { list: [...all, ...fresh].sort((a, b) => b.at - a.at), push: [...fresh, ...all.filter((d) => mine.get(d.id) === d)] };
}
export function takeIn(there: unknown[]) {
  const { list: l, push } = together(getDrafts(), there.map(readDraft).filter((d) => d.id && !sent.has(d.id)));
  const now = getDraft(), d = l.find((x) => x.id === now.id);
  setList(l); if (d) { draft = { ...d, on: true }; write(KEY, draft); } else if (now.saved) { draft = EMPTY; write(KEY, null); }
  tell(); push.forEach((x) => net.save(x));
}
export function markSaved(id: string) {
  if (draft?.id === id) { draft = { ...draft, saved: true }; if (draft.on && !sent.has(id)) write(KEY, draft); }
  setList(getDrafts().map((d) => (d.id === id ? { ...d, saved: true } : d))); tell();
}
/** Logged out: what's in the account leaves this browser. */
export function leaveDrafts() { const mine = getDraft(); setList(getDrafts().filter((d) => !d.saved)); if (mine.saved) clearDraft(); else tell(); }

if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === KEY || e.key === LIST) { list = undefined; if (e.key === KEY) draft = undefined; tell(); } }); // changed in another tab
export const useDraft = () => useSyncExternalStore(listen, getDraft);
export const useDrafts = () => useSyncExternalStore(listen, getDrafts);

/** Item `from` moved to place `to`. */
export function moved<T>(l: T[], from: number, to: number) {
  if (from === to || to < 0 || to >= l.length) return l;
  const r = [...l]; r.splice(to, 0, ...r.splice(from, 1));
  return r;
}
export const secsOf = (l: Track[]) => l.reduce((s, t) => s + t.secs, 0);
/** Does it still fit, with the voice messages on the tape? */
export const fits = (l: Track[], t: Track, msgs?: Msg[]) => secsOf(l) + talk(msgs) + t.secs <= MIX_SECS;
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
