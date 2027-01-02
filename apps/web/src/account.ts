// Who is logged in, and their unfinished mixtapes kept in the account. Listening and sending a song work without one; making a mixtape needs it.
import { useSyncExternalStore } from 'react';
import { getDraft, leaveDrafts, markSaved, net, setDraft, takeIn, type Draft } from './pile/mix';
import { forgetTape, sentTapes, type Sent } from './sentTapes';

export type Me = { email: string; nickname: string; tellPlayed: boolean; news: boolean };
let me: Me | null | undefined; // undefined: asking
const hear = new Set<() => void>();
export const setMe = (m: Me | null) => { me = m; hear.forEach((f) => f()); };
export const useMe = () => useSyncExternalStore((f) => { hear.add(f); return () => { hear.delete(f); }; }, () => me);
export const myNick = () => me?.nickname ?? '';

/** Kept in this browser for an hour, because the emailed link opens in a new tab. */
const keep = (key: string, v: object | null) => { try { if (v) localStorage.setItem(key, JSON.stringify({ ...v, at: Date.now() })); else localStorage.removeItem(key); } catch { /* blocked */ } };
const kept = <T>(key: string) => { try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v && Date.now() - v.at < 3600_000 ? (v as T) : null; } catch { return null; } };
/** Making a mixtape needs an account. Logging in always ends on the home page: what they started waits there, under "Continue your mixtape". */
export const needAccount = () => location.assign('/signup?mix=1');
export const arrived = () => keep('mt-signup', null);
/** The sign-up form's nickname and whether they want news, until the emailed link is opened. */
export const signingUp = (nickname: string, news: boolean) => keep('mt-signup', { nickname, news });
export const signedNews = () => kept<{ news?: boolean }>('mt-signup')?.news === true;
export const signedUp = () => { const n = kept<{ nickname?: string }>('mt-signup')?.nickname; return typeof n === 'string' ? n : ''; };

/** The secret in the link that takes an artist's yes back. Out of the address at once, like the log-in link below. */
export const stopId = (() => {
  if (location.pathname !== '/artists') return;
  const id = /^[\w-]{20,32}$/.exec(new URLSearchParams(location.search).get('stop') ?? '')?.[0];
  if (id) history.replaceState(null, '', '/artists');
  return id;
})();

/** The secret part of a log-in link. Taken out of the address before anything else on the page can see it. */
export function linkToken() {
  const t = location.pathname === '/login' && /^#[\w-]{43}$/.test(location.hash) ? location.hash.slice(1) : '';
  if (t) history.replaceState(null, '', '/login');
  return t;
}
export const firstToken = linkToken();
/** The same for the link that confirms news by email. */
export const newsToken = location.pathname === '/news' && /^#[\w-]{43}$/.test(location.hash) ? location.hash.slice(1) : '';
if (newsToken) history.replaceState(null, '', '/news');

export async function api<T>(method: string, url: string, body?: unknown): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const r = await fetch(url, { method, ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }).catch(() => null);
  const data = await r?.json().catch(() => undefined);
  return { ok: !!r?.ok, status: r?.status ?? 0, data, error: r?.ok ? undefined : r?.status === 429 && !/link/.test(data?.error ?? '') ? 'Too many tries. Wait a while and try again.' : data?.error || 'That didn’t work. Check your connection and try again.' };
}

let asked: Promise<void> | undefined;
export const loadMe = () => (asked ??= api<{ me: Me | null }>('GET', '/api/me').then(async ({ data }) => {
  setMe(data?.me ?? null);
  if (!me) return;
  if (getDraft().on && !getDraft().nick) setDraft({ nick: me.nickname });
  const l = await api<unknown[]>('GET', '/api/me/drafts');
  if (l.ok && l.data) takeIn(l.data);
}));

// Every change goes to the account a moment later, all at once; also when the page closes in that moment.
const waiting = new Map<string, Draft>(); let timer = 0;
const flush = () => {
  clearTimeout(timer);
  for (const { id, at, on: _on, saved: _saved, ...data } of waiting.values()) {
    const body = JSON.stringify({ at, data });
    void fetch(`/api/me/drafts/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body, keepalive: body.length < 60_000 }).then((r) => { if (r.ok) markSaved(id); }, () => {}); // not saved: tried again on the next visit
  }
  waiting.clear();
};
net.save = (d) => { if (!me) return; waiting.set(d.id, d); clearTimeout(timer); timer = window.setTimeout(flush, 800); };
net.drop = (id) => { waiting.delete(id); if (me) void fetch(`/api/me/drafts/${id}`, { method: 'DELETE', keepalive: true }).catch(() => {}); };
if (typeof addEventListener === 'function') addEventListener('pagehide', flush);

/** The account's tapes. Tapes made in this browser join it first, and then leave the browser's own list. Null: no answer. */
export async function myTapes(): Promise<Sent[] | null> {
  const here = sentTapes().filter((t) => t.key);
  if (here.length) await api('POST', '/api/me/tapes', here.map(({ id, key }) => ({ id, key })));
  const l = await api<Sent[]>('GET', '/api/me/tapes');
  if (!l.ok || !l.data) return null;
  for (const t of l.data) if (here.some((h) => h.id === t.id)) forgetTape(t.id);
  return l.data;
}
/** After logging out or deleting the account: nothing of it stays in this browser. */
export async function leave(method: 'logout' | 'delete') {
  flush();
  const r = method === 'logout' ? await api('POST', '/api/logout') : await api('DELETE', '/api/me');
  if (r.ok) { setMe(null); leaveDrafts(); location.assign('/'); }
  return r;
}
