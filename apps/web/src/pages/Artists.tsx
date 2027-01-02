// For artists: a free video of their own song in our player. Everything happens in their browser; the song file is never uploaded.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { H, LINES, LOOKS, W, type Look, type Words } from '../admin/film';
import { clock, save, useFilm } from '../admin/useFilm';
import { tally } from '../home/data';
import { Info } from '../home/Info';
import { Pic } from '../home/Listen';
import { Ic } from '../home/Shell';
import { API, getJSON, newList, NO_COVER, store, urlFor, type Raw, type Track } from '../pile/audius';
import { photoHue } from '../pile/Case';
import { APP, AUDIUS_KEY, CLIP_YES } from '@mixedtape/shared';
import { api, stopId } from '../account';
import './artists.css';

const at = (path: string, q: Record<string, string>) => `${API}${path}?${new URLSearchParams({ ...q, app_name: APP, api_key: AUDIUS_KEY })}`;
const shape = (raw: Raw[] | null) => { if (!raw) return null; const L = newList(); store.shape(raw, L); return L.tracks; };
const songsOf = async (artist: string) => shape(await getJSON(at(`/users/${encodeURIComponent(artist)}/tracks`, { limit: '100', sort: 'plays' }), 2));
/** A name, or a link to a song or a profile on Audius. null: Audius didn't answer. */
async function look4(q: string): Promise<Track[] | null> {
  if (!/^(https?:\/\/)?(www\.)?audius\.co\//i.test(q)) return shape(await getJSON(urlFor(`q:${q}`), 2));
  const got = await getJSON(at('/resolve', { url: `https://audius.co/${q.replace(/^.*?audius\.co\//i, '').split(/[?#]/)[0]}` }), 2) as unknown as (Raw & { handle?: string }) | Raw[] | null;
  return !got ? [] : Array.isArray(got) ? [] : got.handle ? songsOf(got.id) : shape([got]);
}

/** The artist lets us post the video too: the yes, then a code in their Audius profile as proof, then the video itself. */
function Offer({ t, words, file }: { t: Track; words: Words; file: File }) {
  const [open, setOpen] = useState(false), [yes, setYes] = useState<boolean[]>(CLIP_YES.map(() => false)), [email, setEmail] = useState(''), [got, setGot] = useState<{ id: string; code: string }>(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(false);
  useEffect(() => { void api<{ open: boolean }>('GET', '/api/clips/open').then((r) => setOpen(!!r.data?.open)); }, []);
  if (!open) return null;
  const ask = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); const r = await api<{ id: string; code: string }>('POST', '/api/clips', { trackId: t.id, email, ...words, yes }); if (r.ok) setGot(r.data); else setErr(r.error!); setBusy(false); };
  const prove = async () => {
    setBusy(true); setErr('');
    const p = await api('POST', `/api/clips/${got!.id}/prove`); if (!p.ok) { setErr(p.error!); return setBusy(false); }
    const r = await fetch(`/api/clips/${got!.id}/video`, { method: 'POST', headers: { 'content-type': 'video/mp4' }, body: file }).catch(() => null);
    if (r?.ok) setDone(true); else setErr((await r?.json().catch(() => null))?.error ?? 'The video didn’t go through. Check your connection and try again.');
    setBusy(false);
  };
  return <section className="f"><h2>5. Want it on our channels too?</h2>
    {done ? <p role="status">Thank you, we have your video. We look at every one first and can’t post all of them. An email is on its way with a link to take your yes back at any time. You can delete the code from your Audius bio now.</p>
    : !got ? <form className="av-offer" onSubmit={ask}><p>We can also post your video on mymixtape.fun’s Instagram, TikTok and YouTube. It’s free, and it’s up to you.</p>
      {CLIP_YES.map((l, i) => <label key={l} className="av-tick"><input type="checkbox" required checked={yes[i]} onChange={(e) => setYes(yes.map((y, j) => (j === i ? e.target.checked : y)))} /><span>{l}</span></label>)}
      <label>Your email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><p className="hint">Only for this video. <a href="/privacy">Privacy</a></p>
      <button className="pill" disabled={busy}>Go on<span><Ic n="go" s={18} /></span></button></form>
    : <><p>One last step, so nobody can offer your song for you. Put this code anywhere in your Audius bio and save your profile:</p><p className="av-text av-code">{got.code}</p>
      <div className="av-row"><a className="soft" href="https://audius.co/settings" target="_blank" rel="noopener">Open Audius</a><button type="button" className="pill" disabled={busy} onClick={() => void prove()}>{busy ? 'Checking…' : 'The code is there'}<span><Ic n="go" s={18} /></span></button></div><p className="hint">Keep this page open. You can delete the code again right after.</p></>}
    {err && <p role="alert">{err}</p>}</section>;
}

/** From the email: an artist takes their yes back. */
function Stop({ id }: { id: string }) {
  const [said, setSaid] = useState(''), [busy, setBusy] = useState(false);
  const stop = async () => { setBusy(true); const r = await api('POST', `/api/clips/${id}/stop`); setBusy(false); setSaid(r.ok ? 'Done. We won’t post your video, and if it’s already on our channels, we’ll take it down.' : r.error!); };
  return <Info at="/artists" title="Take your yes back" says="Stop" hue={18}><p className="info-lead" role="status">{said || 'We’ll stop using your video on our channels. The one you saved stays yours.'}</p>{!said && <div className="door-acts"><button type="button" className="pill" disabled={busy} onClick={() => void stop()}>Take my yes back<span><Ic n="go" s={18} /></span></button></div>}</Info>;
}

export function ArtistsPage() { return stopId ? <Stop id={stopId} /> : <Maker />; }

function Maker() {
  const [q, setQ] = useState(''), [list, setList] = useState<Track[] | null>(), [finding, setFinding] = useState(false), [all, setAll] = useState(false), [t, setT] = useState<Track>();
  const [words, setWords] = useState<Words>({ artist: '', title: '', city: '' }), [hue, setHue] = useState(18), [look, setLook] = useState<Look>('dark'), [line, setLine] = useState(0), [mine, setMine] = useState(false), [said, setSaid] = useState('');
  const shown = useMemo(() => (t ? words : { artist: 'Your name', title: 'Your song', city: 'Your city' }), [t, words]);
  const f = useFilm(shown, hue, look, LINES[line]), off = !!f.busy, video = f.made[0];
  useEffect(() => { const id = /^\w{1,32}$/.exec(new URLSearchParams(location.search).get('artist') ?? '')?.[0]; if (id) { setFinding(true); void songsOf(id).then((l) => { setList(l); setFinding(false); }); } }, []);
  const find = async (e: FormEvent) => { e.preventDefault(); if (!q.trim()) return; setFinding(true); setAll(false); setList(await look4(q.trim())); setFinding(false); };
  const choose = (x: Track) => { f.clear(); setT(x); setWords({ artist: x.artist, title: x.title, city: '' }); setHue(photoHue(x.art)); };
  const set = (p: Partial<Words>) => { f.clear(); setWords({ ...words, ...p }); };
  const link = t && `${location.origin}/${t.by ? `artist/${t.by.id}?song=${t.id}&v=1` : ''}`, text = `My song “${words.title}” is on a cassette. Listen to all of it: ${link}\n\nVideo made for free on mymixtape.fun/artists`;
  const copy = () => void navigator.clipboard.writeText(text).then(() => setSaid('Copied'), () => setSaid('Couldn’t copy')).then(() => setTimeout(() => setSaid(''), 2000));

  return <Info at="/artists" title="Get a free video for your song" says="Your song goes here" hue={18}>
    <p className="info-lead">Your song, playing in our cassette player. 15 seconds, upright, ready for TikTok, Reels and Shorts. No account needed.</p>
    <div className="av">
      <canvas ref={f.canvas} width={W} height={H} role="img" aria-label="Preview of your video" />
      <div className="info-form">
        {!f.can && <p role="alert">This browser can’t make MP4 videos. Update your phone or browser, or open this page in Chrome on a computer.</p>}
        {!t ? <section className="f"><h2>1. Find your song</h2>
          <form className="av-find" onSubmit={find}><label htmlFor="av-q">Song or artist name, or the Audius link</label><div><input id="av-q" type="search" maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} /><button className="pill">Search<span><Ic n="find" s={18} /></span></button></div></form>
          <div role="status">{finding ? <p>Looking…</p> : list === null ? <p>Audius didn’t answer. Try again in a moment.</p> : list && !list.length && <p>Nothing found. Your song has to be on Audius first, because that’s where our player gets its music. <a href="https://audius.co/upload" target="_blank" rel="noopener">Upload it there for free</a></p>}</div>
          {!!list?.length && !finding && <><ul className="av-songs">{list.slice(0, all ? 100 : 6).map((x) => <li key={x.id}><button type="button" onClick={() => choose(x)}><Pic src={x.art} mirrors={x.mirrors} none={NO_COVER} width={52} height={52} loading="lazy" /><span><b>{x.title}</b><small>{x.artist}</small></span></button></li>)}</ul>
            {!all && list.length > 6 && <button type="button" className="soft" onClick={() => setAll(true)}>Show more songs</button>}</>}
        </section> : <>
          <section className="f"><h2>1. Your song</h2><div className="av-row"><Pic src={t.art} mirrors={t.mirrors} none={NO_COVER} width={52} height={52} /><span><b>{t.title}</b><small>{t.artist}</small></span><button type="button" className="soft" disabled={off} onClick={() => { f.clear(); setT(undefined); }}>Change</button></div></section>
          <section className="f"><h2>2. Your song file</h2><div className="av-row"><input id="av-file" className="av-file" type="file" accept="audio/*,.mp3,.wav,.m4a" disabled={off} onChange={(e) => void f.read(e.target.files?.[0])} /><label htmlFor="av-file" className="soft">{f.song ? 'Choose another file' : 'Choose the file'}</label><span className="hint av-name">{f.busy === 'reading' ? 'Reading…' : f.name}</span></div>
            <p className="hint">MP3, WAV or M4A. It stays on your device and isn’t uploaded.</p>
            {f.song && <label>The music starts at {clock(f.from)}<input type="range" min={0} max={f.last} step={1} value={f.from} disabled={off} aria-valuetext={clock(f.from)} onChange={(e) => { f.clear(); f.setFrom(+e.target.value); }} /></label>}</section>
          <section className="f"><h2>3. Make it yours</h2>
            <fieldset className="f pick"><legend>Background</legend>{LOOKS.map(([k, n]) => <label key={k}><input type="radio" name="look" checked={look === k} disabled={off} onChange={() => { f.clear(); setLook(k); }} />{n}</label>)}</fieldset>
            <label>Colour of the cassette<input type="range" className="av-hue" min={0} max={359} value={hue} disabled={off} onChange={(e) => { f.clear(); setHue(+e.target.value); }} /></label>
            <label>First words on the screen<select value={line} disabled={off} onChange={(e) => { f.clear(); setLine(+e.target.value); }}>{LINES.map((l, i) => <option key={l} value={i}>{l}</option>)}</select></label>
            <label>Your name<input maxLength={80} value={words.artist} disabled={off} onChange={(e) => set({ artist: e.target.value })} /></label>
            <label>Song title<input maxLength={120} value={words.title} disabled={off} onChange={(e) => set({ title: e.target.value })} /></label>
            <label>Your city (optional)<input maxLength={60} value={words.city} disabled={off} onChange={(e) => set({ city: e.target.value })} /></label></section>
          <label className="av-tick"><input type="checkbox" checked={mine} disabled={off} onChange={(e) => setMine(e.target.checked)} /><span>I made this song, or I’m allowed to use it in a video.</span></label>
          <div className="av-row"><button type="button" className="soft" disabled={!f.ready || (off && f.busy !== 'play')} onClick={f.play}>{f.busy === 'play' ? 'Stop' : 'Play preview'}</button>
            {f.busy === 'make' ? <button type="button" className="soft" onClick={f.stop}>Cancel</button> : <button type="button" className="pill" disabled={!f.ready || !mine || off} onClick={() => f.make([{ id: 'mymixtape', name: 'Your video', hook: LINES[line] }], () => tally('clip', t.id))}>{video ? 'Make it again' : 'Make my video'}<span><Ic n="go" s={18} /></span></button>}</div>
          <p role="status" className="av-say">{f.busy === 'make' ? `Making your video, ${Math.round(f.step * 100)}%. Keep this page open.` : f.say || (!f.song && !off ? 'Choose your song file to go on.' : f.song && !mine && !off ? 'Tick the box above to make the video.' : '')}</p>
          {video && <section className="f"><h2>4. Your video is ready</h2><video src={video.url} controls playsInline preload="metadata" />
            <button type="button" className="pill" onClick={() => save(video)}>Save video<span><Ic n="go" s={18} /></span></button>
            <p>Post it with this text. The link opens your song here, ready to play.</p><p className="av-text">{text}</p><button type="button" className="soft" onClick={copy} aria-live="polite">{said || 'Copy text'}</button></section>}
          {video && <Offer key={video.url} t={t} words={words} file={video.file} />}
        </>}
      </div>
    </div>
  </Info>;
}
