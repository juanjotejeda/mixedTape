// The home page and the artist pages. One player for both: going from one to the other keeps the tape playing.
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { MOODS } from '@mixedtape/shared';
import { cookieSettings } from '../Consent';
import { copyText } from '../copy';
import { getJSON, newList, NO_COVER, store, urlFor, type Artist, type Track } from '../pile/audius';
import { Case, Cassette, nextMirror } from '../pile/Case';
import { insertAfter, primeSounds } from '../pile/insert';
import { mins, secsOf, songCount, useTracks } from '../pile/mix';
import { labelFor, useCoverPalette } from '../pile/palette';
import { TapeDeck, Ticker, usePhone, type Wind } from '../pile/Pile';
import { spineLook } from '../pile/spines';
import logo from '../pile/logo-retro.webp';
import { lookOfTape, usePlayer } from '../tape/common';
import { whirr } from '../tape/Player';
import { count, Report } from '../tape/Tape';
import { getUsers, shelves, support, useArtist, useLikes, webUrl, type Mix, type User } from './data';
import meter from './meter.webp';
import './home.css';

const LIVE = /(^|\.)mymixtape\.fun$/.test(location.hostname);
const ICONS = {
  home: 'M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z', tape: 'M5 6h14a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6.700 11.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M13.700 11.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M8 18.500l1-2.500h6l1 2.500',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.500 10-7.500 10z', plus: 'M12 5v14M5 12h14', user: 'M8.200 8.500a3.800 3.800 0 1 0 7.600 0a3.800 3.800 0 1 0-7.600 0M4.500 20c.8-4 3.800-5.800 7.500-5.800s6.700 1.800 7.500 5.800',
  go: 'M7 17L17 7M8.500 7H17v8.500', left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7', send: 'M20.500 3.500L10 14M20.500 3.500l-6.500 17-4-6.500-6.500-4z', find: 'M4.500 11a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0M16 16l4.500 4.500',
  globe: 'M3.500 12a8.500 8.500 0 1 0 17 0a8.500 8.500 0 1 0-17 0M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17', cam: 'M8.500 4h7A4.500 4.500 0 0 1 20 8.500v7a4.500 4.500 0 0 1-4.500 4.500h-7A4.500 4.500 0 0 1 4 15.500v-7A4.500 4.500 0 0 1 8.500 4zM8.300 12a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0',
  tiktok: 'M13 4v11.500a3.500 3.500 0 1 1-3.500-3.500M13 4c.3 2.800 2 4.500 5 4.800', x: 'M5 5l14 14M19 5L5 19',
};
const Ic = ({ n, s = 22 }: { n: keyof typeof ICONS; s?: number }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>;
const Tri = ({ s = 15 }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 20 20" fill="currentColor"><path d="M6 3.5l10 6.500-10 6.500z" /></svg>;
const Pill = ({ children, ...a }: { children: ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a className="pill" {...a}>{children}<span><Ic n="go" s={20} /></span></a>;
const len = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What's in the player: a public mixtape, or one song. */
type Now = { key: string; title: string; by: string; ids: string[]; mix?: Mix };
const ofMix = (m: Mix): Now => ({ key: m.id, title: m.title, by: m.by, ids: m.tracks, mix: m });
const ofSong = (t: Track): Now => ({ key: `s:${t.id}`, title: t.title, by: t.artist, ids: [t.id] });

type Loc = { artist?: string; see: string; q: string };
const where = (): Loc => { const p = new URLSearchParams(location.search); return { artist: /^\/artist\/(\w{1,32})\/?$/.exec(location.pathname)?.[1], see: p.get('see') ?? '', q: p.get('q') ?? '' }; };

/** A cassette as its maker dressed it. Empty until its cover's colours are known, so it never changes colour on screen. */
function Tape({ now, wait }: { now: Now; wait?: boolean }) {
  const m = now.mix, cover = store.byId.get(now.ids[0]), pal = useCoverPalette(cover?.art);
  const look = m ? lookOfTape({ ...m, words: m.title, toName: '' }) : lookOfTape({ shell: 'cover', words: now.title, toName: '' });
  return <span className="hm-tape" style={{ opacity: wait && !cover && m?.hue == null ? 0 : 1 }}><Cassette solo photo lazy shell={look.sh} colours={pal} art={cover?.art} words={look.tape} decor={look.decor} label={look.label ?? labelFor(pal)}
    hue={(m ? m.hue : cover && spineLook(cover.i).colours.h) ?? undefined} clear={m?.clear} sticker={m?.sticker} dress={m?.style} /></span>;
}

export function Listen() {
  const phone = usePhone();
  // ---- Where we are ----
  const [loc, setLoc] = useState(where);
  useEffect(() => { const f = () => setLoc(where()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const go = (href: string) => { history.pushState(null, '', href); setLoc(where()); scrollTo(0, 0);
    if (innerWidth <= 820 && href.includes('?')) setTimeout(() => document.querySelector('.hm-top')?.scrollIntoView()); // lists sit under the player on phones
  };
  /** Links to these pages change the page without stopping the music. */
  const follow = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.('a'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute('href')!; if (/^\/(\?(see|q)=|artist\/|$)/.test(href)) { e.preventDefault(); go(href); }
  };

  // ---- The public mixtapes ----
  const [list, setList] = useState<Mix[] | null>(); // null: no answer
  const load = () => { setList(undefined); fetch('/api/mixtapes').then((r) => (r.ok ? r.json() : null), () => null).then(setList); };
  useEffect(load, []);
  const { today, trending, worth } = useMemo(() => shelves(list ?? [], !LIVE), [list]);
  const shown = useMemo(() => (loc.see || loc.q ? list ?? [] : [...today, ...trending.slice(0, 6), ...worth.slice(0, 3)]), [list, today, trending, worth, loc.see, loc.q]);
  // Whole tapes for what's on the page (their length, their artists); in the long lists only the covers.
  const want = useMemo(() => [...new Set(loc.see || loc.q ? shown.map((m) => m.trackId) : shown.flatMap((m) => m.tracks))], [shown, loc.see, loc.q]);
  const known = useTracks(want);
  const { likes, flip } = useLikes();

  // ---- The player ----
  const [picked, setPicked] = useState<Now>();
  const now = picked ?? (today[0] && ofMix(today[0]));
  const tape = useTracks(now?.ids ?? NONE), songs = tape.songs.filter((t) => !!t);
  const [at, setAt] = useState<string>();
  const song = songs.find((t) => t.id === at) ?? songs[0];
  const [preview, setPreview] = useState(false), [going, setGoing] = useState(false), [wind, setWind] = useState<Wind>(null);
  const near = (by: number) => { const to = songs[songs.indexOf(song!) + by]; if (to) setAt(to.id); return to?.id; };
  const player = usePlayer(song?.id ?? now?.ids[0], undefined, undefined, () => (preview ? undefined : near(1)));
  const live = useRef(player); live.current = player;
  const insert = useRef<(() => void) | null>(null), timer = useRef(0), resume = useRef(false), deck = useRef<HTMLElement>(null), first = useRef<HTMLButtonElement>(null);
  const halt = () => { insert.current?.(); insert.current = null; clearTimeout(timer.current); resume.current = false; setWind(null); setGoing(false); player.stop(); setPreview(false); };
  useEffect(() => { primeSounds(); return () => { insert.current?.(); clearTimeout(timer.current); }; }, []);
  /** Puts a tape in: the cassette's clunk, then the music. The sound is started, and held, inside the click, so iPhones let it play. */
  const put = (n: Now, id = n.ids.find((x) => store.byId.has(x)) ?? n.ids[0], short = false) => {
    halt(); setPicked(n); setAt(id); setPreview(short); setGoing(true);
    player.load(id, false); void player.probe();
    insert.current = insertAfter(reduced() ? 0 : 350, () => { insert.current = null; setGoing(false); void live.current.playReady(); });
    if (innerWidth <= 820 && !loc.artist) deck.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); // the player is further up
  };
  const pick = (t: Track) => { if (on && t.id === song?.id && !preview) return halt(); halt(); setPicked(now); setAt(t.id); player.load(t.id, true); };
  const on = player.playing || going;
  const is = (key: string) => on && now?.key === key;
  const toggle = () => { if (on) halt(); else if (now) { setPicked(now); void player.play(); } };
  // FF and REW go to the next or previous song; on a single song they skip 15 s.
  const skip = (dir: 'ff' | 'rw') => {
    if (insert.current) halt();
    if (player.playing) { resume.current = true; player.stop(); }
    setPicked(now); setPreview(false);
    if (songs.length > 1) { const to = near(dir === 'ff' ? 1 : -1) ?? (dir === 'rw' ? song?.id : undefined); if (to) player.load(to, false); } else player.seek(player.time + (dir === 'ff' ? 15 : -15));
    try { whirr(dir === 'ff'); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setWind(null); if (resume.current) { resume.current = false; void live.current.play(); } }, 700);
  };
  useEffect(() => { if (preview && player.playing && player.time >= 30) halt(); }, [preview, player.playing, player.time]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (now?.mix && player.playing && !preview && player.time > 3) count(now.mix.id, 'played'); }, [now?.key, player.playing, preview, player.time > 3]); // eslint-disable-line react-hooks/exhaustive-deps
  // Audius didn't answer: ask again by itself.
  const down = tape.state === 'down' || known.state === 'down';
  useEffect(() => { if (!down) return; const id = setTimeout(() => { if (tape.state === 'down') tape.retry(); if (known.state === 'down') known.retry(); }, 15000); return () => clearTimeout(id); }, [down]); // eslint-disable-line react-hooks/exhaustive-deps

  const say = !now ? 'mymixtape.fun' : tape.state === 'down' ? 'THE MUSIC IS TAKING A BREAK. WE KEEP TRYING' : tape.state === 'ok' && !songs.length ? 'THESE SONGS ARE NO LONGER ON AUDIUS'
    : player.buffering ? 'LOADING…' : !on || !song ? `${now.title} – press play` : preview ? `Preview 0:30 – ${song.title}` : `${songs.length > 1 ? `${songs.indexOf(song) + 1}/${songs.length} ` : ''}${song.title} – ${song.artist}`;
  const reels = `reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`;

  // ---- Sending the tape on: its link, copied (phones: their own share sheet) ----
  const [sent, setSent] = useState('');
  const share = async (m: Mix) => {
    const url = `${location.origin}/t/${m.id}`;
    try { if (phone && navigator.share) await navigator.share({ title: `${m.title}, a mixtape by ${m.by}`, url }); else if (await copyText(url)) { setSent(m.id); setTimeout(() => setSent(''), 4000); } else prompt('Copy this link and send it to a friend', url); }
    catch { return; } // they closed the share sheet
    void fetch(`/api/tapes/${m.id}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"type":"delivered"}' }).catch(() => {});
  };

  // Mixtapes are made on computers for now; a phone offers a song instead.
  const make = phone ? { href: '/songs?send=1', children: 'Send a song' } : { href: '/songs?make=1', children: 'Make a mixtape' };
  const p: Shelf = { is, preview, put, likes, flip, stop: halt };
  const find = <Search key={loc.q} q={loc.q} go={go} />;
  const player2 = { reels, say, on, toggle, skip, wind };
  return (
    <div className="hm" onClick={follow}>
      <div className="hm-page">
        <a href="/" className="hm-mlogo" aria-label="mymixtape.fun, home"><img src={logo} alt="" /></a>
        <Rail loc={loc} phone={phone} />
        {loc.artist ? <ArtistPage key={loc.artist} id={loc.artist} mixes={list ?? []} find={find} make={make} p={p} playSong={(t) => (is(`s:${t.id}`) || (on && song?.id === t.id) ? halt() : put(ofSong(t)))} nowSong={on ? song?.id : undefined}>
          {now && <Rack ref={deck} now={now} {...player2} />}
        </ArtistPage> : <>
          <section className="hm-deck" aria-label="Player" ref={deck}>
            <p className="hm-by">{!now ? list === undefined ? 'Loading today’s mixtape…' : 'The player' : `${now.mix ? today.some((m) => m.id === now.key) ? 'Today’s mixtape' : 'Mixtape' : 'Song'}, by ${now.by}`}</p>
            <h1>{now?.title ?? (list === undefined ? '\u00a0' : 'No tape in yet')}</h1>
            <div className="m-deck">
              <TapeDeck t={song ?? BLANK} first={first} playing={on} wind={wind} onToggle={toggle} onSkip={skip} songs={songs.length > 1} say={say} className={reels} recTip={phone ? 'Send a song with your own message' : 'Record a message on your own mixtape'}>
                {now && <div className="slot" key={now.key}><Tape now={now} wait /></div>}
                {now && <span className="dshade" aria-hidden="true" />}
              </TapeDeck>
            </div>
            <div className="hm-meters" aria-hidden="true"><img src={meter} alt="" /><img src={meter} alt="" /></div>
            {now && <div className="hm-send">{now.mix ? <button type="button" className="pill" onClick={() => void share(now.mix!)}><b aria-live="polite">{sent === now.key ? 'Link copied' : 'Send this tape'}</b><span><Ic n="go" s={20} /></span></button>
              : <Pill href={`/songs?song=${now.ids[0]}`}>Send this song</Pill>}</div>}
            {now?.mix && <><h2>On this tape</h2>
              <ol>{tape.songs.map((t, i) => t ? <Row key={t.id} t={t} on={on && t.id === song?.id} play={() => pick(t)} /> : <li key={now.ids[i]} className="hm-row gone"><span>{tape.state === 'ok' ? 'This song is no longer on Audius' : tape.state === 'down' ? 'Waiting for the music…' : '\u00a0'}</span></li>)}</ol></>}
            {now && <div className="hm-small">{song && <a href={song.url} target="_blank" rel="noopener">View this song on Audius</a>}{now.mix && <Report key={now.key} id={now.mix.id} />}</div>}
          </section>
          <main>
            <div className="hm-top">{find}<div><Pill {...make} /><a className="hm-you" href="/tapes" aria-label="Your tapes" title="Your tapes"><Ic n="user" /></a></div></div>
            {list === null ? <p className="hm-say">The mixtapes didn’t load. <button type="button" onClick={load}>Try again</button></p>
              : loc.q ? <Results key={loc.q} q={loc.q} list={list} p={p} />
              : loc.see ? <All see={loc.see} list={list} trending={trending} worth={worth} p={p} />
              : list && !list.length ? <p className="hm-say">No public mixtapes yet. <a href={make.href}>{make.children}</a></p>
              : <Shelves today={today} trending={trending} worth={worth} p={p} />}
          </main>
        </>}
      </div>
      <Foot make={make} />
    </div>
  );
}
const NONE: string[] = [], BLANK = { id: '', title: '', artist: '' } as Track;
type Shelf = { is: (key: string) => boolean; preview: boolean; put: (n: Now, id?: string, short?: boolean) => void; likes: string[]; flip: (id: string) => void; stop: () => void };

function Rail({ loc, phone }: { loc: Loc; phone: boolean }) {
  const home = !loc.artist && !loc.see && !loc.q;
  const all: [keyof typeof ICONS, string, string, boolean][] = [['home', 'Home', '/', home], ['tape', 'Mixtapes', '/?see=mixtapes', loc.see === 'mixtapes'], ['heart', 'Artists you like', '/?see=likes', loc.see === 'likes'],
    ...(phone ? [] : [['plus', 'Make a mixtape', '/songs?make=1', false] as [keyof typeof ICONS, string, string, boolean]]), ['send', 'Send a song', '/songs?send=1', false]];
  return <nav aria-label="Main" className="hm-rail"><a href="/" aria-label="mymixtape.fun, home" className="mark"><img src={logo} alt="" /></a>
    {all.map(([n, name, href, here]) => <a key={n} href={href} aria-label={name} title={name} aria-current={here ? 'page' : undefined}><Ic n={n} /></a>)}</nav>;
}

function Search({ q, go }: { q: string; go: (href: string) => void }) {
  const find = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('find') ?? '').trim(); go(v ? `/?${new URLSearchParams({ q: v })}` : '/'); };
  return <form role="search" className="hm-find" onSubmit={find}><Ic n="find" s={20} /><input name="find" type="search" maxLength={80} defaultValue={q} placeholder="Mood, artist or mixtape" aria-label="Search for a mood, artist or mixtape" autoComplete="off" /></form>;
}

/** A song: the round button and the row play it, the artist's name goes to their page. */
function Row({ t, on, play, sub }: { t: Track; on: boolean; play: () => void; sub?: ReactNode }) {
  return <Line title={t.title} time={len(t.secs)} on={on} play={play}>{sub ?? (t.by ? <a href={`/artist/${t.by.id}`}>{t.artist}</a> : t.artist)}</Line>;
}
const Line = ({ title, time, on, play, children }: { title: string; time: string; on: boolean; play: () => void; children: ReactNode }) => (
  <li className="hm-row"><button type="button" className="dot" aria-label={`${on ? 'Stop' : 'Play'} ${title}`} aria-pressed={on} onClick={play}><Tri /></button><span><b>{title}</b><i>{children}</i></span><span className="time">{time}</span></li>
);

const Head = ({ title, all, children }: { title: string; all?: string; children?: ReactNode }) => <div className="hm-head"><h2>{title}</h2>{children ?? (all && <a href={all}>See all</a>)}</div>;
/** How long a tape is, once its songs are in; until then how many there are. */
const long = (m: Mix) => { const l = m.tracks.map((id) => store.byId.get(id)); return l.every((t) => !!t) ? `${mins(secsOf(l as Track[]))} min` : songCount(m.tracks.length); };
const times = (n: number) => `Sent ${n} ${n === 1 ? 'time' : 'times'}`;

const Tile = ({ m, p }: { m: Mix; p: Shelf }) => <button type="button" className="hm-tile" aria-label={`Play ${m.title}, a mixtape by ${m.by}`} onClick={() => p.put(ofMix(m))}><Tape now={ofMix(m)} wait /><b>{m.title}</b><i>{m.by}, {long(m)}</i></button>;
/** The box with its tape half out. */
function Box({ m, p, i }: { m: Mix; p: Shelf; i: number }) {
  const cover = store.byId.get(m.trackId), playing = p.is(m.id) && p.preview;
  const c = { ...(cover ?? { ...BLANK, i, art: NO_COVER, mirrors: [], url: '', secs: 0, genre: '' }), title: m.title, artist: m.by };
  return <li className="hm-case"><button type="button" className="pull" aria-label={`Play ${m.title}`} onClick={() => p.put(ofMix(m))}><span className="peek"><Tape now={ofMix(m)} /></span><span className="box-in"><Case key={c.art} t={c} /></span></button>
    <div><b>{m.title}</b><i><span>{m.by}</span>{m.sent > 0 ? times(m.sent) : long(m)}</i><button type="button" className="prev" onClick={() => (playing ? p.stop() : p.put(ofMix(m), undefined, true))}><span><Tri s={12} /></span>{playing ? 'Stop preview' : 'Preview 30 sec'}</button></div></li>;
}
const Face = ({ a, p }: { a: Artist; p: Shelf }) => { const liked = p.likes.includes(a.id); return <li><a href={`/artist/${a.id}`}><img src={a.pic || NO_COVER} data-mirrors={a.mirrors.join(' ')} onError={nextMirror} alt="" loading="lazy" /><b>{a.name}</b></a>
  <button type="button" className="heart" aria-pressed={liked} aria-label={`Like ${a.name}`} onClick={() => p.flip(a.id)}><span><Ic n="heart" s={17} /></span></button></li>; };
const artistsOf = (l: Mix[]) => [...new Map(l.flatMap((m) => m.tracks).map((id) => store.byId.get(id)?.by).filter((a) => !!a).map((a) => [a.id, a])).values()];
const Trending = ({ list, p }: { list: Mix[]; p: Shelf }) => <ol className="hm-list">{list.map((m) => <Line key={m.id} title={m.title} time={long(m)} on={p.is(m.id)} play={() => (p.is(m.id) ? p.stop() : p.put(ofMix(m)))}>by {m.by}{m.sent > 0 && `, ${times(m.sent).toLowerCase()}`}</Line>)}</ol>;

function Shelves({ today, trending, worth, p }: { today: Mix[]; trending: Mix[]; worth: Mix[]; p: Shelf }) {
  const [at, setAt] = useState(0), turn = () => setAt(at + 4 >= today.length ? 0 : at + 4);
  const artists = artistsOf([...today, ...trending, ...worth]).slice(0, 6);
  return <>
    <Head title="Today’s mixes">{today.length > 4 && <span className="hm-arrows"><button type="button" aria-label="Earlier mixtapes" onClick={turn}><Ic n="left" s={20} /></button><button type="button" aria-label="More mixtapes" onClick={turn}><Ic n="right" s={20} /></button></span>}</Head>
    <div className="hm-tiles">{today.length ? today.slice(at, at + 4).map((m) => <Tile key={m.id} m={m} p={p} />) : [0, 1, 2, 3].map((i) => <span key={i} className="hm-blank" />)}</div>
    <div className="hm-two">
      {trending.length > 0 && <section><Head title="Trending" all="/?see=trending" /><Trending list={trending.slice(0, 6)} p={p} /></section>}
      {worth.length > 0 && <section><Head title="Worth a listen" all="/?see=worth" /><ul className="hm-cases">{worth.slice(0, 3).map((m, i) => <Box key={m.id} m={m} i={i} p={p} />)}</ul></section>}
    </div>
    {artists.length > 0 && <section className="hm-artists"><Head title="Artists on today’s tapes" all="/?see=artists" /><ul className="hm-faces">{artists.map((a) => <Face key={a.id} a={a} p={p} />)}</ul></section>}
  </>;
}

const toArtist = (u: User): Artist => ({ id: u.id, name: u.name, pic: u.profile_picture?.['480x480'], mirrors: u.profile_picture?.mirrors ?? [] });
/** One shelf in full. */
function All({ see, list, trending, worth, p }: { see: string; list?: Mix[]; trending: Mix[]; worth: Mix[]; p: Shelf }) {
  const people = useTracks(useMemo(() => (see === 'artists' ? [...new Set((list ?? []).slice(0, 24).flatMap((m) => m.tracks))] : NONE), [see, list]));
  const [liked, setLiked] = useState<User[] | null>(), ids = p.likes.join();
  useEffect(() => { if (see === 'likes') void (ids ? getUsers(`/users?${ids.split(',').map((id) => `id=${id}`).join('&')}`) : Promise.resolve([])).then(setLiked); }, [see, ids]);
  if (see === 'likes') return <><Head title="Artists you like" />{liked?.length ? <ul className="hm-faces">{liked.filter((u) => p.likes.includes(u.id)).map((u) => <Face key={u.id} a={toArtist(u)} p={p} />)}</ul>
    : <p className="hm-say">{liked === undefined ? 'Loading…' : liked === null ? 'Audius didn’t answer. Try again in a moment.' : 'Tap the heart on an artist and they show up here. The list stays in this browser.'}</p>}</>;
  if (see === 'artists') return <><Head title="Artists on our tapes" /><ul className="hm-faces">{artistsOf(list ?? []).map((a) => <Face key={a.id} a={a} p={p} />)}</ul>{people.state !== 'ok' && <p className="hm-say">{people.state === 'down' ? 'Audius didn’t answer. Try again in a moment.' : 'Loading…'}</p>}</>;
  if (see === 'trending') return <><Head title="Trending" /><Trending list={trending} p={p} /></>;
  if (see === 'worth') return <><Head title="Worth a listen" /><ul className="hm-cases wide">{worth.map((m, i) => <Box key={m.id} m={m} i={i} p={p} />)}</ul></>;
  return <><Head title="Mixtapes" /><div className="hm-tiles">{list?.map((m) => <Tile key={m.id} m={m} p={p} />)}</div></>;
}

/** Mixtapes by title, maker or artist; artists; and songs (of a mood, when the word is one). */
function Results({ q, list, p }: { q: string; list?: Mix[]; p: Shelf }) {
  const word = q.toLowerCase(), mood = MOODS.find((m) => m.toLowerCase() === word);
  const [got, set] = useState<{ songs: Track[] | null; users: User[] }>();
  useEffect(() => {
    let gone = false;
    void Promise.all([getJSON(urlFor(mood ? `mood:${mood}` : `q:${q}`, 12), 2), mood ? [] : getUsers(`/users/search?${new URLSearchParams({ query: q, limit: '6' })}`)]).then(([raw, users]) => {
      const L = newList(); store.shape(raw ?? [], L); if (!gone) set({ songs: raw && L.tracks, users: (users ?? []).filter((u) => u.track_count) });
    });
    return () => { gone = true; };
  }, [q, mood]);
  const mixes = (list ?? []).filter((m) => `${m.title}\n${m.by}\n${m.tracks.map((id) => store.byId.get(id)?.artist ?? '').join('\n')}`.toLowerCase().includes(word));
  return <>
    {mixes.length > 0 && <section><Head title="Mixtapes" /><div className="hm-tiles">{mixes.slice(0, 8).map((m) => <Tile key={m.id} m={m} p={p} />)}</div></section>}
    {!!got?.users.length && <section className="hm-artists"><Head title="Artists" /><ul className="hm-faces">{got.users.map((u) => <Face key={u.id} a={toArtist(u)} p={p} />)}</ul></section>}
    {!!got?.songs?.length && <section className="hm-artists"><Head title={mood ? `${mood} songs` : 'Songs'} /><ol className="hm-list">{got.songs.map((t) => <Row key={t.id} t={t} on={p.is(`s:${t.id}`)} play={() => (p.is(`s:${t.id}`) ? p.stop() : p.put(ofSong(t)))} />)}</ol></section>}
    {!got ? <p className="hm-say">Looking for “{q}”…</p> : got.songs === null ? <p className="hm-say">Audius didn’t answer, so songs and artists are missing here. Try again in a moment.</p> : !mixes.length && !got.users.length && !got.songs.length && <p className="hm-say">Nothing found for “{q}”. Try a mood like Melancholy or an artist’s name.</p>}
  </>;
}

type Bar = { now: Now; reels: string; say: string; on: boolean; toggle: () => void; skip: (d: 'ff' | 'rw') => void; ref: React.Ref<HTMLElement> };
/** The slim player along the bottom of an artist's page. */
function Rack({ now, reels, say, on, toggle, skip, ref }: Bar) {
  const key = (name: string, d: string, act: () => void, pressed?: boolean) => <button type="button" aria-label={name} aria-pressed={pressed} onClick={act}><svg aria-hidden="true" height="13" viewBox="0 0 30 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d={d} /></svg></button>;
  return <section aria-label="Player" className="hm-rack" ref={ref}>
    <span className={`t ${reels}`}><Tape now={now} /></span>
    <div className="words"><p className="strip"><Ticker text={say} /></p><p>{now.title}, by {now.by}</p></div>
    <div className="hm-meters" aria-hidden="true"><img src={meter} alt="" /><img src={meter} alt="" /></div>
    <div className="keys">{key('Back', 'M14 2 3 8l11 6zM26 2 15 8l11 6z', () => skip('rw'))}{key('Stop', 'M9 2h12v12H9z', () => on && toggle())}{key('Play', 'M9 2l13 6-13 6z', () => !on && toggle(), on)}{key('Next', 'M4 2l11 6-11 6zM16 2l11 6-11 6z', () => skip('ff'))}</div>
  </section>;
}

function ArtistPage({ id, mixes, find, make, p, playSong, nowSong, children }: { id: string; mixes: Mix[]; find: ReactNode; make: { href: string; children: string }; p: Shelf; playSong: (t: Track) => void; nowSong?: string; children: ReactNode }) {
  const got = useArtist(id), u = got?.user, [more, setMore] = useState(false), [every, setEvery] = useState(false), [whole, setWhole] = useState(false);
  const theirs = useMemo(() => new Set(got?.songs.map((t) => t.id)), [got]);
  const on = mixes.filter((m) => m.tracks.some((t) => theirs.has(t) || store.byId.get(t)?.by?.id === id));
  useTracks(useMemo(() => [...new Set(on.flatMap((m) => m.tracks))], [on.map((m) => m.id).join()])); // eslint-disable-line react-hooks/exhaustive-deps
  const name = u?.name ?? store.byId.get(on.flatMap((m) => m.tracks).find((t) => store.byId.get(t)?.by?.id === id) ?? '')?.artist;
  useEffect(() => { document.title = `${name ?? 'Artist'} · mymixtape.fun`; return () => { document.title = 'Mixtapes of songs your friends have never heard | mymixtape.fun'; }; }, [name]);
  const cover = u?.cover_photo?.['2000x'] ?? u?.cover_photo?.['640x'], pic = u?.profile_picture?.['480x480'], liked = p.likes.includes(id), help = u && support(u), bio = u?.bio?.trim() ?? '', site = webUrl(u?.website);
  const handle = (h?: string | null) => (h && /^@?[\w.-]{1,40}$/.test(h) ? h.replace(/^@/, '') : ''), insta = handle(u?.instagram_handle), tik = handle(u?.tiktok_handle), tw = handle(u?.twitter_handle);
  const links = u && [site && ['globe', 'Website', site.href], insta && ['cam', 'Instagram', `https://www.instagram.com/${insta}`], tik && ['tiktok', 'TikTok', `https://www.tiktok.com/@${tik}`], tw && ['x', 'X', `https://x.com/${tw}`]].filter((l) => !!l) as [keyof typeof ICONS, string, string][] | undefined;
  return (
    <main className="hm-art">
      <div className={`banner${cover ? '' : ' none'}`}>{cover && <img src={cover} data-mirrors={u?.cover_photo?.mirrors?.join(' ')} onError={(e) => { if (e.currentTarget.dataset.mirrors || e.currentTarget.crossOrigin !== null) nextMirror(e); else e.currentTarget.hidden = true; }} alt="" />}{find}</div>
      <div className="who">
        <img className="pic" src={pic ?? NO_COVER} data-mirrors={u?.profile_picture?.mirrors?.join(' ')} onError={nextMirror} alt="" />
        <div className="name"><h1>{name ?? (got ? 'This artist' : '\u00a0')}</h1><p>{[u?.location?.trim(), on.length > 0 && `On ${on.length} ${on.length === 1 ? 'mixtape' : 'mixtapes'} here`].filter(Boolean).join('. ') || '\u00a0'}</p></div>
        <div className="acts"><button type="button" className="like" aria-pressed={liked} onClick={() => p.flip(id)}><Ic n="heart" s={20} />{liked ? 'Liked' : 'Like'}</button>{help && <Pill href={help.href} target="_blank" rel="noopener nofollow">{help.text}</Pill>}</div>
      </div>
      {got && !u && <p className="hm-say">Audius didn’t answer, so this artist’s details are missing right now. Try again in a moment.</p>}
      <div className="hm-two">
        {(bio || !!links?.length) && <section className="about"><h2>About</h2>{bio && <p className="bio">{whole || bio.length < 320 ? bio : `${bio.slice(0, 280).replace(/\s+\S*$/, '')}… `}{!whole && bio.length >= 320 && <button type="button" onClick={() => setWhole(true)}>Read the rest</button>}</p>}
          {!!links?.length && <div className="links">{links.map(([n, l, href]) => <a key={n} href={href} target="_blank" rel="noopener nofollow" aria-label={l} title={l}><Ic n={n} s={20} /></a>)}</div>}</section>}
        {!!got?.songs.length && <section className="songs2"><Head title="Songs">{got.songs.length > 5 && !more && <button type="button" className="see" onClick={() => setMore(true)}>See all {got.songs.length}</button>}</Head>
          <ol className="hm-list">{(more ? got.songs : got.songs.slice(0, 5)).map((t) => <Row key={t.id} t={t} on={nowSong === t.id} play={() => playSong(t)} sub={t.year ?? t.genre} />)}</ol></section>}
        {got && <section><Head title="On these mixtapes">{on.length > 2 && !every && <button type="button" className="see" onClick={() => setEvery(true)}>See all {on.length}</button>}</Head>
          {on.length ? <ul className="hm-cases">{(every ? on : on.slice(0, 2)).map((m, i) => <Box key={m.id} m={m} i={i} p={p} />)}</ul> : <p className="hm-none">No public mixtape has their songs yet. <a href={make.href}>{make.children === 'Send a song' ? 'Send one to a friend' : 'Make the first one'}</a></p>}</section>}
      </div>
      {children}
    </main>
  );
}

function Foot({ make }: { make: { href: string; children: string } }) {
  const col = (name: string, l: [string, string][], extra?: ReactNode) => <nav aria-label={name}><h2>{name}</h2><ul>{l.map(([t, href]) => <li key={t}><a href={href}>{t}</a></li>)}{extra}</ul></nav>;
  return <footer className="hm-foot"><div>
    <div className="cols"><div className="lead"><a href="/" aria-label="mymixtape.fun, home"><img src={logo} alt="" /></a><p>Make a tape of songs your friends have never heard.</p><Pill {...make} /></div>
      <div className="lists">{col('Listen', [['Mixtapes', '/?see=mixtapes'], ['Trending', '/?see=trending'], ['Worth a listen', '/?see=worth'], ['Artists', '/?see=artists']].filter(([, h]) => !LIVE || !/trending|worth/.test(h)) as [string, string][])}
        {col('Make', [...(make.children === 'Make a mixtape' ? [['Make a mixtape', '/songs?make=1'] as [string, string]] : []), ['Send one song', '/songs?send=1'], ['Your tapes', '/tapes']])}
        {col('About', [['How it works', '/how-it-works'], ['Wishes', '/wishes'], ['Audius', 'https://audius.co']])}
        {col('Legal', [['Privacy', '/privacy'], ['Terms', '/terms'], ['Legal notice', '/imprint']], <li><button type="button" onClick={cookieSettings}>Cookie settings</button></li>)}</div></div>
    <div className="end"><span>Songs and artwork come live from Audius. The music belongs to the artists.</span><span><a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">Audius API Terms</a><a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Audius privacy policy</a></span></div>
  </div></footer>;
}
