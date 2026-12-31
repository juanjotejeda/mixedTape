// Your tapes: the ones you're making and the finished ones, next to the player. A click on a cassette plays it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CLEAR, talk } from '@mixedtape/shared';
import { myTapes } from '../account';
import { copyText } from '../copy';
import { usePages } from '../Paged';
import { Cassette } from '../pile/Case';
import { dropDraft, mins, openDraft, secsOf, songCount, useDrafts, useTracks, type Draft } from '../pile/mix';
import { forgetTape, sentTapes, type Sent } from '../sentTapes';
import type { SavedTape } from '../tape/common';
import type { Mix } from './data';
import { Head, NONE, Tape, Tri, type Now, type Shelf } from './Listen';
import { Ic } from './Shell';

const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
type Top = (n: Now) => void;

export default function Mine({ p, phone, onTop }: { p: Shelf; phone: boolean; onTop: Top }) {
  const drafts = useDrafts();
  const [here, setHere] = useState(sentTapes), [mine, setMine] = useState<Sent[] | null>(); // null: no answer
  useEffect(() => { void myTapes().then((l) => { setMine(l); setHere(sentTapes()); }); }, []);
  const theirs = new Set(mine?.map((t) => t.id)), all = [...(mine ?? []), ...here.filter((t) => !theirs.has(t.id))].sort((a, b) => b.at - a.at);
  const { shown, numbers } = usePages(all, 8);
  const gone = (id: string) => { setMine((l) => l?.filter((t) => t.id !== id)); setHere(forgetTape(id)); };
  const blank = <li className="my-card my-new"><a href={phone ? '/songs?send=1' : '/songs?make=new'}>
    <span className="my-box"><span className="hm-tape"><Cassette solo photo lazy shell="cover" words="" hue={0} clear={100} sticker={false} /></span><span className="dot"><Ic n={phone ? 'share' : 'mix'} s={26} /></span></span>
    <b>{phone ? 'Send a song' : 'Make a new mixtape'}</b><i>{phone ? 'Mixtapes are made on a computer.' : 'Up to 120 minutes of songs and messages.'}</i></a></li>;
  return <>
    <div className="hm-lead"><h2>Your tapes</h2><p>{mine && !all.length && !drafts.length ? `Nothing here yet. ${phone ? 'The songs you send' : 'The mixtapes you make and the songs you send'} will be waiting here.`
      : phone ? 'Tap a tape to play it. You can change your mixtapes on a computer.' : 'Click a tape to play it. You can change its look and title whenever you like. Once it’s finished, the songs stay as they are.'}</p></div>
    {mine === null && <p className="err" role="alert">The tapes in your account didn’t load. Reload the page to try again.</p>}
    {drafts.length > 0 && <section className="my-part"><Head title="Not finished yet" /><ul className="my-cards">{drafts.map((d, i) => <Unfinished key={d.id} d={d} phone={phone} p={p} onTop={i ? undefined : onTop} />)}</ul></section>}
    <section className="my-part">{all.length > 0 && <Head title="Finished" />}
      {mine === undefined && !all.length ? <p className="hm-say">Loading…</p>
        : <ul className="my-cards">{shown.map((s, i) => <Finished key={s.id} s={s} owned={theirs.has(s.id)} phone={phone} p={p} onTop={i || drafts.length ? undefined : onTop} onForget={() => gone(s.id)} />)}{blank}</ul>}{numbers}</section>
  </>;
}

/** One tape: the cassette in its box plays it, one button for what you'd do most, the rest in the menu. */
function Card({ now, title, p, onTop, act, menu, children }: { now?: Now; title: string; p: Shelf; onTop?: Top; act?: ReactNode; menu?: ReactNode; children: ReactNode }) {
  const on = !!now && p.is(now.key);
  useEffect(() => { if (now) onTop?.(now); }, [now, !!onTop]); // eslint-disable-line react-hooks/exhaustive-deps
  return <li className="my-card">
    <button type="button" className="my-box" disabled={!now} aria-label={`${on ? 'Stop' : 'Play'} ${title}`} aria-pressed={on} onClick={() => now && (on ? p.stop() : p.put(now))}>{now && <><Tape now={now} wait /><span className="dot"><Tri s={18} /></span></>}</button>
    <h3>{title}</h3>{children}
    <div className="my-acts">{act}{menu && <More name={title}>{menu}</More>}</div>
  </li>;
}

/** The menu behind the three dots. */
function More({ name, children }: { name: string; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null), [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const shut = () => { if (box.current) box.current.open = false; };
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) shut(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { shut(); box.current?.querySelector('summary')?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('focusin', away); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away); removeEventListener('focusin', away); removeEventListener('keydown', key); };
  }, [open]);
  return <details className="my-more" ref={box} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary aria-label={`More for ${name}`}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><circle cx="4" cy="10" r="1.700" /><circle cx="10" cy="10" r="1.700" /><circle cx="16" cy="10" r="1.700" /></svg></summary>
    {open && <div>{children}</div>}</details>;
}
/** Asks once more before something goes for good. */
function Sure({ ask, onYes, children }: { ask: string; onYes: () => void; children: ReactNode }) {
  const [sure, setSure] = useState(false);
  return <button type="button" className={sure ? 'bad' : undefined} onClick={() => (sure ? onYes() : setSure(true))}>{sure ? ask : children}</button>;
}

const BARE = { sent: 0, plays: 0 };
function Unfinished({ d, phone, p, onTop }: { d: Draft; phone: boolean; p: Shelf; onTop?: Top }) {
  const known = useTracks(d.songs).songs.filter((t) => !!t), title = d.title || 'My mixtape', l = d.look;
  const now = useMemo((): Now | undefined => {
    if (!d.songs.length) return undefined;
    const mix: Mix = { ...BARE, id: d.id, title, by: d.nick, trackId: d.songs[0], tracks: d.songs, shell: 'cover', label: '', hue: l?.hue ?? null, clear: l?.clear ?? CLEAR, sticker: l?.sticker ?? true, style: l?.style ?? null, decor: l?.decor ?? [] };
    return { key: d.id, title, by: d.nick, ids: d.songs, mix, own: 'Your mixtape, not finished yet' };
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Card now={now} title={title} p={p} onTop={onTop} act={!phone && <button type="button" className="soft" onClick={() => { openDraft(d.id); location.assign('/songs?edit=1'); }}>Continue</button>}
    menu={<Sure ask="Delete it for good?" onYes={() => { if (p.is(d.id)) p.stop(); dropDraft(d.id); }}>Delete</Sure>}>
    <p>{songCount(d.songs.length)}{known.length > 0 && known.length === d.songs.length && `, ${mins(secsOf(known) + talk(d.voices))} of 120 min`}</p><p>Changed {day(d.at)}</p>
  </Card>;
}

function Finished({ s, owned, phone, p, onTop, onForget }: { s: Sent; owned: boolean; phone: boolean; p: Shelf; onTop?: Top; onForget: () => void }) {
  const [t, setT] = useState<SavedTape | null | undefined>(); // undefined: asking, null: deleted
  const [down, setDown] = useState(false), [err, setErr] = useState(''), [copied, setCopied] = useState<boolean | null>(null);
  useEffect(() => {
    fetch(`/api/tapes/${encodeURIComponent(s.id)}`).then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject())).then(setT).catch(() => setDown(true));
  }, [s.id]);
  const link = `${location.origin}/t/${s.id}`, can = owned || !!s.key, mix = !!t?.tracks?.length, title = s.title ?? `For ${s.to}`;
  const ids = useMemo(() => (t ? (t.tracks?.length ? t.tracks : [t.trackId]) : NONE), [t]), known = useTracks(ids).songs.filter((x) => !!x);
  const now = useMemo((): Now | undefined => {
    if (!t) return undefined;
    const by = t.madeBy ?? t.fromName, m: Mix = { ...BARE, id: t.id, title: t.words || title, by: mix ? by : '', trackId: ids[0], tracks: ids, shell: t.shell, label: t.label ?? '', hue: t.hue ?? null, clear: t.clear ?? null, sticker: t.sticker ?? true, style: t.style ?? null, decor: t.decor ?? [] };
    return { key: t.id, title, by, ids, mix: m, own: mix ? t.madeBy ? `A mixtape by ${t.madeBy}, for ${s.to}` : 'Your mixtape' : 'The song you sent' };
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  // Its maker can show a mixtape on the home page, take it off, or delete it or its voice messages.
  const own = async (method: 'PUT' | 'DELETE', path: string, body?: unknown) => {
    setErr('');
    const r = await fetch(`/api/mixtapes/${encodeURIComponent(s.id)}${path}`, { method, headers: { ...(s.key && { 'x-tape-key': s.key }), ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) setErr('That didn’t work. Try again in a moment.');
    return !!r?.ok;
  };
  const many = (t?.voices?.length ?? 0) > 1;
  return <Card now={now} title={title} p={p} onTop={onTop}
    act={t === null ? <button type="button" className="soft" onClick={onForget}>Remove from this list</button> : <button type="button" className="soft" onClick={() => void copyText(link).then(setCopied)}>{copied ? 'Copied' : 'Copy link'}</button>}
    menu={t !== null && <>
      <a href={link}>{s.to && !t?.public ? `See it like ${s.to} does` : 'Open its page'}</a>
      {mix && owned && !t!.madeBy && !phone && <a href={`/songs?tape=${s.id}`}>Change the look, or copy it</a>}
      {mix && can && !t!.madeBy && <button type="button" onClick={() => void own('PUT', '/public', { public: !t!.public }).then((ok) => ok && setT({ ...t!, public: !t!.public }))}>{t!.public ? 'Take it off the homepage' : 'Show it on the homepage'}</button>}
      {t?.voice && can && <Sure ask={`Delete ${many ? 'all your messages' : 'your message'} for good?`} onYes={() => void own('DELETE', '/voice').then((ok) => ok && setT({ ...t, voice: null, voices: [] }))}>{many ? 'Delete voice messages' : 'Delete voice message'}</Sure>}
      {t && can && <Sure ask="Delete it for good? The link stops working" onYes={() => void own('DELETE', '').then((ok) => { if (ok) { if (p.is(s.id)) p.stop(); onForget(); } })}>Delete</Sure>}
      {!owned && !s.key && <button type="button" onClick={onForget}>Remove from this list</button>}</>}>
    {t && <p>{mix ? <>{songCount(ids.length)}{known.length === ids.length && `, ${mins(secsOf(known) + talk(t.voices))} min`}. {t.public ? 'On the homepage' : s.to ? `For ${s.to}` : 'Only with the link'}</> : known[0] ? known[0].title : '\u00a0'}</p>}
    <p>{down ? 'Couldn’t check this one. Reload to try again.' : t === undefined ? 'Loading…' : !t ? 'This tape was deleted' : <>{day(s.at)}. {t.played ? <span className="yes">{s.to && !t.public ? `${s.to} played it` : 'Played'}</span> : 'Not played yet'}</>}</p>
    {err && <p className="err" role="alert">{err}</p>}
    {copied === false && <p role="alert">Your browser blocked copying. The link: <span className="raw">{link}</span></p>}
  </Card>;
}
