import { useEffect, useState } from 'react';
import { CLEAR, talk } from '@mixedtape/shared';
import { arrived, myTapes, useMe } from '../account';
import { copyText } from '../copy';
import { Page, Pill } from '../home/Shell';
import { usePages } from '../Paged';
import { usePhone } from '../phone';
import { store } from '../pile/audius';
import { Cassette } from '../pile/Case';
import { dropDraft, mins, openDraft, secsOf, songCount, useDrafts, useTracks, type Draft } from '../pile/mix';
import { useCoverPalette } from '../pile/palette';
import { forgetTape, sentTapes, type Sent } from '../sentTapes';
import type { SavedTape } from '../tape/common';

const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const edit = () => location.assign('/songs?edit=1');

/** What someone is making and what they've sent. Only with an account: logged out, this is the log-in page. */
export function TapesPage() {
  const me = useMe(), phone = usePhone(), drafts = useDrafts();
  const [here, setHere] = useState(sentTapes), [mine, setMine] = useState<Sent[] | null>(); // null: no answer
  useEffect(() => { if (me) void myTapes().then((l) => { setMine(l); setHere(sentTapes()); }); }, [!!me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me === null) { arrived(); location.replace('/login'); } }, [me]);
  const theirs = new Set(mine?.map((t) => t.id)), all = [...(mine ?? []), ...here.filter((t) => !theirs.has(t.id))].sort((a, b) => b.at - a.at);
  const { shown, numbers } = usePages(all), waiting = mine === undefined;
  const gone = (id: string) => { setMine((l) => l?.filter((t) => t.id !== id)); setHere(forgetTape(id)); };
  if (!me) return null;
  return (
    <Page at="/tapes" title="Your tapes" acts={phone ? <Pill href="/songs?send=1">Send a song</Pill> : <Pill href="/songs?make=new">New mixtape</Pill>}>
      <div className="mine">
        {drafts.length > 0 && <section><h2>Not sent yet</h2><p className="small">{phone ? 'Mixtapes are made on a computer. Open this page there to go on.' : 'You can change everything until you get the link or put it on the homepage.'}</p>
          <ul className="my-tapes">{drafts.map((d) => <Unfinished key={d.id} d={d} phone={phone} />)}</ul></section>}
        {all.length > 0 ? <section><h2>Sent</h2><p className="small">{phone ? 'You can change the look and the title of your mixtapes on a computer.' : 'You can always change the look and the title of your mixtapes. The songs stay as they are: make a copy to change them.'}</p>
          <ul className="my-tapes">{shown.map((s) => <Row key={s.id} s={s} owned={theirs.has(s.id)} phone={phone} onForget={() => gone(s.id)} />)}</ul>{numbers}</section>
          : waiting ? <p className="hm-say">Loading…</p> : !drafts.length && me && mine && <p className="hm-say">Nothing here yet.</p>}
        {mine === null && <p className="err" role="alert">The tapes in your account didn’t load. Reload the page to try again.</p>}
      </div>
    </Page>
  );
}

function Unfinished({ d, phone }: { d: Draft; phone: boolean }) {
  const { songs } = useTracks(d.songs), known = songs.filter((t) => !!t), cover = known[0], pal = useCoverPalette(cover?.art), [sure, setSure] = useState(false), l = d.look;
  return <li>
    <div className="my-cass"><Cassette shell="cover" art={cover?.art} colours={pal} words={d.title || 'My mixtape'} by={d.nick} decor={l?.decor ?? []} hue={l?.hue ?? undefined} clear={l?.clear ?? CLEAR} sticker={l?.sticker ?? true} dress={l?.style ?? null} solo photo /></div>
    <div className="my-info"><h3>{d.title || 'My mixtape'}</h3><p>{songCount(d.songs.length)}{known.length === d.songs.length && known.length > 0 && `, ${mins(secsOf(known) + talk(d.voices))} of 120 min`}</p><p>Changed {day(d.at)}</p>
      <div className="my-btns">{!phone && <button type="button" className="soft" onClick={() => { openDraft(d.id); edit(); }}>Open</button>}
        <button type="button" className="see" onClick={() => (sure ? dropDraft(d.id) : setSure(true))}>{sure ? 'Delete for good?' : 'Delete'}</button></div></div></li>;
}

function Row({ s, owned, phone, onForget }: { s: Sent; owned: boolean; phone: boolean; onForget: () => void }) {
  const [t, setT] = useState<SavedTape | null | undefined>(); // undefined: asking, null: deleted
  const [down, setDown] = useState(false), [err, setErr] = useState(''), [sure, setSure] = useState<'tape' | 'voice'>(); // asked before deleting
  const [copied, setCopied] = useState<boolean | null>(null);
  const link = `${location.origin}/t/${s.id}`, can = owned || !!s.key;
  useEffect(() => {
    fetch(`/api/tapes/${encodeURIComponent(s.id)}`).then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject())).then(setT).catch(() => setDown(true));
  }, [s.id]);
  const status = down ? 'Couldn’t check. Reload to try again.' : t === undefined ? 'Checking…' : !t ? 'This tape was deleted' : t.played ? (s.to && !t.public ? `${s.to} played it` : 'Played') : 'Not played yet';
  // Its maker can show a mixtape on the home page, take it off, or delete it or its voice messages.
  const own = async (method: 'PUT' | 'DELETE', path: string, body?: unknown) => {
    setErr('');
    const r = await fetch(`/api/mixtapes/${encodeURIComponent(s.id)}${path}`, { method, headers: { ...(s.key && { 'x-tape-key': s.key }), ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) setErr('That didn’t work. Try again in a moment.');
    return !!r?.ok;
  };
  const cover = t?.tracks?.[0] ? store.byId.get(t.tracks[0]) : undefined, mix = !!t?.tracks?.length;
  return (
    <li>
      <div className="my-cass">{t && <Cassette shell="cover" art={cover?.art} words={t.words || s.title || `For ${s.to}`} decor={t.decor} hue={t.hue ?? 0} clear={t.clear} sticker={t.sticker} dress={t.style} by={mix ? t.madeBy ?? t.fromName : undefined} solo photo />}</div>
      <div className="my-info">
        <h3>{s.title ?? `For ${s.to}`}</h3>
        {mix ? <p>{songCount(t.tracks!.length)}{s.to && !t.public && `, for ${s.to}`}. {t.public ? 'On the homepage for everyone.' : 'Only with the link.'}</p> : null}
        <p>{day(s.at)}. <span className={t?.played ? 'yes' : undefined}>{status}</span></p>
        <div className="my-btns">
          {t !== null && <button type="button" className="soft" onClick={() => void copyText(link).then(setCopied)}>{copied ? 'Copied' : 'Copy link'}</button>}
          {t !== null && <a className="see" href={link}>Open</a>}
          {mix && owned && !t.madeBy && !phone && <a className="see" href={`/songs?tape=${s.id}`}>Customize or copy</a>}
          {mix && can && !t.madeBy && <button type="button" className="see" onClick={() => void own('PUT', '/public', { public: !t.public }).then((ok) => ok && setT({ ...t, public: !t.public }))}>{t.public ? 'Make it private' : 'Make it public'}</button>}
          {t?.voice && can && <button type="button" className="see" onClick={() => (sure === 'voice' ? void own('DELETE', '/voice').then((ok) => ok && setT({ ...t, voice: null, voices: [] })) : setSure('voice'))}>{sure === 'voice' ? `Delete ${t.voices && t.voices.length > 1 ? 'all your messages' : 'your message'} for good?` : `Delete voice message${t.voices && t.voices.length > 1 ? 's' : ''}`}</button>}
          {t && can && <button type="button" className="see" onClick={() => (sure === 'tape' ? void own('DELETE', '').then((ok) => ok && onForget()) : setSure('tape'))}>{sure === 'tape' ? 'Delete for good? The link stops working' : 'Delete'}</button>}
          {!owned && (!t || !s.key) && <button type="button" className="see" onClick={onForget}>Remove from this list</button>}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        {copied === false && <p role="alert">Your browser blocked copying. The link: <span className="raw">{link}</span></p>}
      </div>
    </li>
  );
}
