// The home page and the artist pages. One player for both: going from one to the other keeps the tape playing.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { MOODS, PAGES } from '@mixedtape/shared';
import { Footer } from '../Footer';
import { Paged, pageHref, PAGERS } from '../Paged';
import { usePhone } from '../phone';
import { anyPile, belongs, GENRES, getJSON, labelOf, newList, NO_COVER, START, store, streamUrl, urlFor, type Artist, type Track } from '../pile/audius';
import { Case, Cassette, nextMirror, tryNext } from '../pile/Case';
import noArtist from './no-artist.svg';
import { Filters, isPick, MIXES } from '../pile/Filters';
import { insertAfter, primeSounds } from '../pile/insert';
import type { Reply } from '../pile/Finish';
import { mins, secsOf, songCount, useTracks } from '../pile/mix';
import { labelFor, useCoverPalette } from '../pile/palette';
import { TapeDeck, Ticker, type Wind } from '../pile/Pile';
import { spineLook } from '../pile/spines';
import { lookOfTape, usePlayer } from '../tape/common';
import { whirr } from '../tape/Player';
import { windMs } from '../tape/wind';
import { count, Report } from '../tape/Tape';
import { getUsers, shelves, sorted, SORTS, sortedArtists, ARTIST_SORTS, support, useArtist, useKind, useLikes, liked as likedIn, useSimilar, webUrl, tally, toArtist, type Mix, type User } from './data';
import { Meters } from './Meters';
import { Send } from './Send';
import { SongTools, ToolsAt, useTools } from './SongTools';
import { Ic, ICONS, Mark, Pill, Rail, You } from './Shell';
import './home.css';

const Mine = lazy(() => import('./Mine'));

export const Tri = ({ s = 15 }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 20 20" fill="currentColor"><path d="M6 3.5l10 6.500-10 6.500z" /></svg>;
const len = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What's in the player: a mixtape, or one song. `own`: one of your own tapes, and what the player calls it. */
export type Now = { key: string; title: string; by: string; ids: string[]; mix?: Mix; own?: string };
const ofMix = (m: Mix): Now => ({ key: m.id, title: m.title, by: m.by, ids: m.tracks, mix: m });
const ofSong = (t: Track): Now => ({ key: `s:${t.id}`, title: t.title, by: t.artist, ids: [t.id] });

type Loc = { artist?: string; send: boolean; mine: boolean; see: string; q: string; pick: string; kind: string; sort: string };
const where = (): Loc => { const p = new URLSearchParams(location.search), pick = p.get('pick') ?? ''; return { send: /^\/songs\/?$/.test(location.pathname), mine: /^\/tapes\/?$/.test(location.pathname), artist: /^\/artist\/(\w{1,32})\/?$/.exec(location.pathname)?.[1], see: p.get('see') ?? '', q: p.get('q') ?? '', pick: isPick(pick) ? pick : '', kind: p.get('kind') ?? '', sort: p.get('sort') ?? '' }; };

/** A cassette as its maker dressed it. Empty until its cover's colours are known, so it never changes colour on screen. */
export function Tape({ now, wait }: { now: Now; wait?: boolean }) {
  const m = now.mix, cover = store.byId.get(now.ids[0]), pal = useCoverPalette(cover?.art);
  const look = m ? lookOfTape({ ...m, words: m.title, toName: '' }) : lookOfTape({ shell: 'cover', words: now.title, toName: '' });
  return <span className="hm-tape" style={{ opacity: wait && !cover && m?.hue == null ? 0 : 1 }}><Cassette solo photo lazy shell={look.sh} colours={pal} art={cover?.art} words={look.tape} decor={look.decor} label={look.label ?? labelFor(pal)}
    hue={(m ? m.hue : cover && spineLook(cover.i).colours.h) ?? undefined} clear={m?.clear} sticker={m?.sticker} dress={m?.style} by={m?.by} /></span>;
}

export function Listen() {
  const phone = usePhone();
  // ---- Where we are ----
  const [loc, setLoc] = useState(where);
  useEffect(() => { const f = () => setLoc(where()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const go = (href: string) => {
    const was = location.href; history.pushState(null, '', href); setLoc(where());
    const [a, b] = [new URL(was), new URL(location.href)], turned = PAGERS.find((n) => a.searchParams.get(n) !== b.searchParams.get(n));
    const resort = a.searchParams.get('see') === b.searchParams.get('see') && ['sort', 'kind'].some((n) => a.searchParams.get(n) !== b.searchParams.get(n));
    for (const n of [...PAGERS, 'sort', ...(a.searchParams.get('see') === 'likes' ? ['kind'] : [])]) { a.searchParams.delete(n); b.searchParams.delete(n); }
    if (turned && a.href === b.href) return void setTimeout(() => { // another page of the same list: back to its first row
      const el = document.querySelector(`[data-pages=${turned}]`); if (!el) return;
      if (el.getBoundingClientRect().top + scrollY < 400) scrollTo(0, 0); else el.scrollIntoView();
    });
    if (resort && a.href === b.href) return; // the same list in another order: stay where it is
    scrollTo(0, 0);
    if (innerWidth <= 820 && /\?|^\/tapes/.test(href)) setTimeout(() => document.querySelector('.hm-top')?.scrollIntoView()); // lists sit under the player on phones
  };
  /** Links to these pages change the page without stopping the music. */
  const follow = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.('a'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute('href')!; if (/^\/(\?(see|q|pick)=|artist\/|songs\?send=1|tapes$|$)/.test(href)) { e.preventDefault(); go(href); }
  };

  // ---- The public mixtapes ----
  const [list, setList] = useState<Mix[] | null>(); // null: no answer
  const load = () => { setList(undefined); fetch('/api/mixtapes').then((r) => (r.ok ? r.json() : null), () => null).then(setList); };
  useEffect(load, []);
  const { today, trending, worth, house } = useMemo(() => shelves(list ?? [], true), [list]);
  const shown = useMemo(() => (loc.send || loc.mine ? NOMIX : loc.see || loc.q ? list ?? [] : [...today, ...trending.slice(0, 6), ...worth.slice(0, 3), ...house]), [list, today, trending, worth, house, loc.see, loc.q, loc.send, loc.mine]);
  // Whole tapes for what's on the page (their length, their artists); in the long lists only the covers.
  const want = useMemo(() => [...new Set(loc.see || loc.q ? shown.map((m) => m.trackId) : shown.flatMap((m) => m.tracks))], [shown, loc.see, loc.q]);
  const known = useTracks(want);
  const { likes, flip } = useLikes();

  // ---- The player ----
  const [picked, setPicked] = useState<Now>();
  const [top, setTop] = useState<Now>(); // sending a song, or your tapes: the first of the list waits in the player
  // A link from an artist's video: that song waits in the player. Counted once, and never by who.
  const [asked] = useState(() => (loc.artist && /^\w{1,32}$/.exec(new URLSearchParams(location.search).get('song') ?? '')?.[0]) || undefined), wanted = useTracks(useMemo(() => (asked ? [asked] : NONE), [asked])).songs[0];
  useEffect(() => { if (wanted) setPicked((was) => was ?? ofSong(wanted)); }, [wanted]);
  useEffect(() => { const q = new URLSearchParams(location.search); if (asked && q.get('v')) { tally('visit', asked); q.delete('v'); history.replaceState(history.state, '', `${location.pathname}?${q}`); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = picked ?? (loc.send || loc.mine ? top : today[0] && ofMix(today[0]));
  const tape = useTracks(now?.ids ?? NONE), songs = tape.songs.filter((t) => !!t);
  const [at, setAt] = useState<string>();
  const song = songs.find((t) => t.id === at) ?? songs[0];
  const [going, setGoing] = useState(false), [wind, setWind] = useState<Wind>(null);
  const near = (by: number) => { const to = songs[songs.indexOf(song!) + by]; if (to) setAt(to.id); return to?.id; };
  const player = usePlayer(song?.id ?? now?.ids[0], undefined, undefined, () => near(1));
  const live = useRef(player); live.current = player;
  const insert = useRef<(() => void) | null>(null), timer = useRef(0), resume = useRef(false), deck = useRef<HTMLElement>(null), first = useRef<HTMLButtonElement>(null);
  const hush = useRef<(() => void) | undefined>(undefined);
  const halt = () => { insert.current?.(); insert.current = null; hush.current?.(); clearTimeout(timer.current); resume.current = false; setWind(null); setGoing(false); player.stop(); };
  useEffect(() => { primeSounds(); return () => { insert.current?.(); hush.current?.(); clearTimeout(timer.current); }; }, []);
  /** Winds the tape: the reels race with their sound. Then, if it was playing or a song was picked, it plays. */
  const windOn = (dir: 'ff' | 'rw', ms: number) => {
    hush.current?.(); try { hush.current = whirr(dir === 'ff', ms); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setWind(null); setGoing(false); if (resume.current) { resume.current = false; void live.current.playReady(); } }, ms);
  };
  /** Puts a tape in: the cassette's clunk, then the music. The sound is started, and held, inside the click, so iPhones let it play. */
  const put = (n: Now, id = n.ids.find((x) => store.byId.has(x)) ?? n.ids[0]) => {
    halt(); setPicked(n); setAt(id); setGoing(true);
    player.load(id, false); void player.probe();
    insert.current = insertAfter(reduced() ? 0 : 350, () => { insert.current = null; setGoing(false); void live.current.playReady(); });
    if (innerWidth <= 820 && !loc.artist) deck.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); // the player is further up
  };
  /** A song clicked on the list: the tape winds to it, further for a song further along, and then it plays. */
  const pick = (t: Track) => {
    const n = songs.indexOf(t) - songs.indexOf(song!);
    if (!n) return toggle();
    halt(); setPicked(now); setAt(t.id); setGoing(true); resume.current = true;
    player.load(t.id, false); void player.probe(); windOn(n > 0 ? 'ff' : 'rw', windMs(n));
  };
  const on = player.playing || going;
  const is = (key: string) => on && now?.key === key;
  const toggle = () => { if (on) halt(); else if (now) { setPicked(now); void player.play(); } };
  // FF and REW go to the next or previous song; on a single song they skip 15 s.
  const skip = (dir: 'ff' | 'rw') => {
    if (insert.current) halt();
    if (player.playing) { resume.current = true; player.stop(); }
    setPicked(now);
    if (songs.length > 1) { const to = near(dir === 'ff' ? 1 : -1) ?? (dir === 'rw' ? song?.id : undefined); if (to) player.load(to, false); } else player.seek(player.time + (dir === 'ff' ? 15 : -15));
    windOn(dir, 700);
  };
  useEffect(() => { if (now?.mix && !now.own && player.playing && player.time > 3) count(now.mix.id, 'played'); }, [now?.key, player.playing, player.time > 3]); // eslint-disable-line react-hooks/exhaustive-deps
  // Audius didn't answer: ask again by itself.
  const down = tape.state === 'down' || known.state === 'down';
  useEffect(() => { if (!down) return; const id = setTimeout(() => { if (tape.state === 'down') tape.retry(); if (known.state === 'down') known.retry(); }, 15000); return () => clearTimeout(id); }, [down]); // eslint-disable-line react-hooks/exhaustive-deps

  const say = !now ? 'mymixtape.fun' : tape.state === 'down' ? 'THE MUSIC IS TAKING A BREAK. WE KEEP TRYING' : tape.state === 'ok' && !songs.length ? 'THESE SONGS ARE NO LONGER ON AUDIUS'
    : player.buffering ? 'LOADING…' : wind && song ? `${wind === 'ff' ? '▶▶' : '◀◀'} ${song.title}` : !on || !song ? `${now.title} – press play` : `${songs.length > 1 ? `${songs.indexOf(song) + 1}/${songs.length} ` : ''}${song.title} – ${song.artist}`;
  const reels = `reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`;

  // ---- A taste of a tape: 30 seconds from its own button. The player and what's in it stay as they are. ----
  const [taste, setTaste] = useState<{ key: string; at: number }>(), ear = useRef<HTMLAudioElement | null>(null);
  const quiet = () => { ear.current?.pause(); setTaste(undefined); };
  const sample = (m: Mix) => {
    if (taste?.key === m.id) return quiet();
    if (on) halt();
    tally('preview', m.id);
    const a = (ear.current ??= new Audio());
    a.ontimeupdate = () => { if (a.currentTime >= 30) quiet(); else if (!a.paused) setTaste({ key: m.id, at: a.currentTime }); };
    a.onended = a.onerror = quiet;
    a.src = streamUrl(m.tracks.find((id) => store.byId.has(id)) ?? m.trackId); setTaste({ key: m.id, at: 0 });
    void a.play().catch((e) => { if (e?.name !== 'AbortError') quiet(); });
  };
  useEffect(() => { if (on) quiet(); }, [on]);
  useEffect(() => () => ear.current?.pause(), []);

  // ---- Sending what's in the player, right here ----
  const [sending, setSending] = useState<Now>();
  const send = (what: Now) => { halt(); quiet(); history.pushState({ send: 2 }, ''); setSending(what); };

  // "Send one back": the song goes to whoever sent this tape. The names come from the server, so they never sit in an address.
  const [reply, setReply] = useState<Reply | null>(null);
  useEffect(() => {
    const id = loc.send && new URLSearchParams(location.search).get('reply');
    if (id) fetch(`/api/tapes/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((t) => t && setReply({ id: t.id, to: t.fromName, from: t.toName })).catch(() => {}); // unknown tape: a normal visit
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const answered = () => { setReply(null); history.replaceState(history.state, '', '/songs?send=1'); };
  useEffect(() => { if (!loc.artist) document.title = loc.mine ? 'Your tapes · mymixtape.fun' : PAGES[loc.send ? '/songs' : loc.see === 'mixtapes' ? '/?see=mixtapes' : '/'].title; }, [loc.send, loc.mine, loc.artist, loc.see]);
  useEffect(() => { if (loc.mine && innerWidth <= 820) document.querySelector('.hm-top')?.scrollIntoView(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [begin] = useState(() => (START && isPick(START) ? START : anyPile())); // the list the server already asked for, or a surprise

  // Mixtapes are made on computers for now; a phone offers a song instead.
  const { tools, toast, draft, open } = useTools();
  const make = phone ? { href: '/songs?send=1', children: 'Send a song' } : open ? { href: '/songs?edit=1', children: 'Continue your mixtape', title: `${draft.title.trim() || 'My mixtape'}, ${songCount(draft.songs.length)}` } : { href: '/songs?make=1', children: 'Make a mixtape' };
  const p: Shelf = { is, put, likes, flip, stop: halt, sample, taste };
  // While choosing a song to send, the search and the filter stay on that page.
  const goIn = (href: string) => go(loc.send ? href.replace(/^\/\??/, (m) => (m === '/?' ? '/songs?send=1&' : '/songs?send=1')) : href);
  const find = <div className="hm-seek"><Search key={loc.q} q={loc.q} go={goIn} songs={loc.send} /><Filter view={loc.see === 'mixtapes' ? MIXES : loc.pick || (loc.send && !loc.q ? begin : '')} mixes={!loc.send && !!list?.length} go={goIn} /></div>;
  const player2 = { player, reels, say, on, toggle, skip };
  return (<ToolsAt value={tools}>
    <div className="hm" inert={!!sending}>
      <div className={`hm-page${loc.send ? ' choosing' : ''}`} onClick={follow}>
        {loc.mine || loc.send || loc.artist || loc.q || loc.pick || loc.see ? <Mark /> : <div className="hm-hi"><Mark /><div>
          <p>Welcome! Discover music you’ve never heard and send it to a friend, with your own voice on it.</p>
          <p>Scroll down and press play<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff4400" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M6 13l6 6 6-6" /></svg></p></div></div>}
        <Rail at={loc.mine ? '/tapes' : loc.send ? '/songs?send=1' : loc.artist || loc.q || loc.pick ? undefined : loc.see ? `/?see=${loc.see}` : '/'} />
        {loc.artist ? <ArtistPage key={loc.artist} id={loc.artist} mixes={list ?? []} find={find} make={make} p={p} playSong={(t) => (is(`s:${t.id}`) || (on && song?.id === t.id) ? halt() : put(ofSong(t)))} nowSong={on ? song?.id : undefined}>
          {now && <Rack ref={deck} now={now} {...player2} />}
        </ArtistPage> : <>
          <section className="hm-deck" aria-label="Player" ref={deck}>
            <p className="hm-by">{!now ? list === undefined && !loc.send && !loc.mine ? 'Loading today’s mixtape…' : 'The player' : now.own ?? `${now.mix ? today.some((m) => m.id === now.key) ? 'Today’s mixtape' : 'Mixtape' : 'Song'}, by ${now.by}`}</p>
            <h1 title={now?.title}>{now?.title ?? ((list === undefined && !loc.mine) || loc.send ? '\u00a0' : 'No tape in yet')}</h1>
            <div className="m-deck">
              <TapeDeck t={song ?? BLANK} first={first} playing={on} wind={wind} onToggle={toggle} onSkip={skip} songs={songs.length > 1} say={say} className={reels} recTip={phone ? 'Send a song with your own message' : 'Record a message on your own mixtape'}>
                {now && <div className="slot" key={now.key}><Tape now={now} wait /></div>}
                {now && <span className="dshade" aria-hidden="true" />}
              </TapeDeck>
            </div>
            <Meters player={player} />
            {now && song && <div className="hm-send">{[...(now.mix && !now.own ? [['Send this tape', now] as const] : []), ['Send this song', ofSong(song)] as const].map(([text, what]) => <button key={text} type="button" className="pill" title={what.title} onClick={() => send(what)}>{text}<span><Ic n="go" s={18} /></span></button>)}</div>}
            {now && song && <SongTools t={song} words />}
            {now?.mix && <><h2>On this tape</h2>
              <ol>{tape.songs.map((t, i) => t ? <Row key={t.id} t={t} on={on && t.id === song?.id} play={() => pick(t)} /> : <li key={now.ids[i]} className="hm-row gone"><span>{tape.state === 'ok' ? 'This song is no longer on Audius' : tape.state === 'down' ? 'Waiting for the music…' : '\u00a0'}</span></li>)}</ol></>}
            {now && <div className="hm-small">{song && <a href={song.url} target="_blank" rel="noopener">View this song on Audius</a>}{now.mix && !now.own && <Report key={now.key} id={now.mix.id} />}</div>}
          </section>
          <main>
            <div className="hm-top">{find}<div>{!(loc.send && phone) && <Pill {...make} />}<You /></div></div>
            {loc.mine ? <Suspense fallback={<p className="hm-say">Loading…</p>}><Mine p={p} phone={phone} onTop={setTop} /></Suspense>
              : loc.send ? <Choose key={loc.q ? `q:${loc.q}` : loc.pick || begin} pick={loc.q ? `q:${loc.q}` : loc.pick || begin} to={reply?.to} p={p} onTop={(t) => setTop(ofSong(t))} send={(t) => send(ofSong(t))} />
              : list === null ? <p className="hm-say">The mixtapes didn’t load. <button type="button" onClick={load}>Try again</button></p>
              : loc.q ? <Results key={loc.q} q={loc.q} list={list} p={p} />
              : loc.pick ? <Picked key={loc.pick} pick={loc.pick} p={p} />
              : loc.see ? <All see={loc.see} kind={loc.kind} sort={loc.sort} go={go} list={list} trending={trending} worth={worth} p={p} />
              : list && !list.length ? <p className="hm-say">No public mixtapes yet. <a href={make.href}>{make.children}</a></p>
              : <Shelves today={today} trending={trending} worth={worth} house={house} p={p} />}
          </main>
        </>}
      </div>
    </div>
    <div onClick={follow} inert={!!sending}><Footer /></div>
    {sending && store.byId.get(sending.ids[0]) && <Send t={store.byId.get(sending.ids[0])!} mix={sending.mix} hue={sending.mix ? undefined : spineLook(store.byId.get(sending.ids[0])!.i).colours.h} reply={sending.mix ? null : reply} onSent={answered} onClose={() => setSending(undefined)} />}
    {toast}
  </ToolsAt>);
}
export const NONE: string[] = [];
const NOMIX: Mix[] = [], BLANK = { id: '', title: '', artist: '' } as Track;
export type Shelf = { is: (key: string) => boolean; put: (n: Now, id?: string) => void; sample: (m: Mix) => void; taste?: { key: string; at: number }; likes: string[]; flip: (id: string) => void; stop: () => void };

function Search({ q, go, songs }: { q: string; go: (href: string) => void; songs?: boolean }) {
  const find = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('find') ?? '').trim(); go(v ? `/?${new URLSearchParams({ q: v })}` : '/'); };
  return <form role="search" className="hm-find" onSubmit={find}><Ic n="find" s={20} /><input name="find" type="search" maxLength={80} defaultValue={q} placeholder={songs ? 'Song or artist' : 'Mood, artist or mixtape'} aria-label={songs ? 'Search for a song or artist' : 'Search for a mood, artist or mixtape'} autoComplete="off" /></form>;
}

/** The filters, opening down from their button. The search sits right beside it, so the panel has none of its own. */
function Drop({ text, name, d = 'M3 4h18l-7 8.5V19l-4 2v-8.5Z', children }: { text: string; name: string; d?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener('keydown', key); addEventListener('pointerdown', away); addEventListener('focusin', away);
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', away); removeEventListener('focusin', away); };
  }, [open]);
  return <div className="hm-filter" ref={box}>
    <button type="button" className="fbtn" ref={btn} aria-expanded={open} onClick={() => setOpen(!open)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>{text}</button>
    {open && <div className="fpanel" role="dialog" aria-label={name}>{children(() => { setOpen(false); btn.current?.focus({ preventScroll: true }); })}</div>}
  </div>;
}
function Filter({ view, mixes, go }: { view: string; mixes: boolean; go: (href: string) => void }) {
  const pick = (key: string) => go(key === MIXES ? '/?see=mixtapes' : `/?${new URLSearchParams({ pick: key })}`);
  return <Drop text="Filter" name="Filter the songs">{(close) => { const and = (key: string) => { close(); pick(key); }; return <Filters view={view} mixes={mixes} pick={and} random={() => and(anyPile(view))} />; }}</Drop>;
}
/** The artists page: which kind of music. The same button and panel as the filter. */
const Kinds = ({ at, go }: { at?: string; go: (href: string) => void }) => <Drop text={at ?? 'Categories'} name="Kinds of music">{(close) => <><p className="flabel">Kind of music</p>
  <div className="chips">{[undefined, ...GENRES].map((g) => <button key={g ?? ''} type="button" className={`chip ${g === at ? 'sel' : ''}`} aria-pressed={g === at} onClick={() => { close(); go(`/?${new URLSearchParams({ see: 'artists', ...(g && { kind: g }) })}`); }}>{g ?? 'All on our tapes'}</button>)}</div></>}</Drop>;
/** In which order a long list goes: kept in the address, and the list (`pages`: its page number there) starts again at its first page. The first choice is how it opens. */
const pickSort = (sorts: Sorts, at: string) => sorts.find(([k]) => k === at) ?? sorts[0];
type Sorts = readonly (readonly [key: string, text: string])[];
/** `kinds`: genres to choose from as well, and the one chosen. */
const Sort = ({ sorts, at, what, pages, kinds, go }: { sorts: Sorts; at: string; what: string; pages: string; kinds?: { all: readonly string[]; at?: string }; go: (href: string) => void }) => {
  const href = (name: 'sort' | 'kind', v?: string) => { const q = new URLSearchParams(location.search); q.delete(pages); if (v) q.set(name, v); else q.delete(name); return `/?${q}`; }, now = pickSort(sorts, at);
  return <Drop text={kinds?.at ?? `Sort: ${now[1].replace(/ (this week|to friends)$/, '')}`} name={`Sort the ${what}`} d="M7 4v16M3.500 16.500L7 20l3.500-3.500M17 20V4M13.500 7.500L17 4l3.500 3.500">{(close) => <><p className="flabel">Sort by</p>
    <div className="chips">{sorts.map(([k, text]) => <button key={k} type="button" className={`chip ${k === now[0] ? 'sel' : ''}`} aria-pressed={k === now[0]} onClick={() => { close(); go(href('sort', k === sorts[0][0] ? undefined : k)); }}>{text}</button>)}</div>
    {kinds && <label className="fsel"><span className="flabel">Genre</span><select value={kinds.at ?? ''} onChange={(e) => { close(); go(href('kind', e.target.value)); }}><option value="">All genres</option>{kinds.all.map((g) => <option key={g}>{g}</option>)}</select></label>}</>}</Drop>;
};

/** Songs, ten to a page: they end level with the bottom of the player beside them. */
const Songs = ({ songs, row }: { songs: Track[]; row: (t: Track) => ReactNode }) => <Paged as="ol" className="hm-list" rows={10} items={songs} row={row} />;

/** The songs of a filter or a search. null: Audius didn't answer. */
function useSongs(pick: string) {
  const [songs, set] = useState<Track[] | null>(), [again, setAgain] = useState(0);
  useEffect(() => {
    let gone = false; set(undefined);
    void getJSON(urlFor(pick), 2).then((raw) => { const L = newList(); store.shape((raw ?? []).filter((t) => belongs(pick, t.title)), L); if (!gone) set(raw && L.tracks); });
    return () => { gone = true; };
  }, [pick, again]);
  return { songs, retry: () => setAgain(again + 1) };
}
const NoSongs = ({ songs, retry }: ReturnType<typeof useSongs>) => <p className="hm-say">{songs === undefined ? 'Loading…' : songs ? 'Audius has no songs for this one right now. Try another filter.' : <>Audius didn’t answer. <button type="button" onClick={retry}>Try again</button></>}</p>;
const songsOf = (pick: string) => (/^(genre|mood|trend):/.test(pick) ? `${labelOf(pick)} songs` : labelOf(pick));

/** Send one song: a click plays it, Send starts sending it. `to`: who gets it, when it's an answer. */
function Choose({ pick, to, p, onTop, send }: { pick: string; to?: string; p: Shelf; onTop: (t: Track) => void; send: (t: Track) => void }) {
  const got = useSongs(pick), { songs } = got;
  useEffect(() => { if (songs?.[0]) onTop(songs[0]); }, [songs]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="hm-lead"><h2>{to ? `Pick a song for ${to}` : 'Send one song'}</h2><p>Pick a song, add a message if you like, and get a link for your friend. It’s free, and you don’t need an account.</p></div>
    <Head title={pick.startsWith('q:') ? `Songs for “${labelOf(pick)}”` : songsOf(pick)}>{pick.startsWith('q:') && <a href="/songs?send=1">Clear search</a>}</Head>
    {songs?.length ? <Songs songs={songs} row={(t) => <Row key={t.id} t={t} on={p.is(`s:${t.id}`)} play={() => (p.is(`s:${t.id}`) ? p.stop() : p.put(ofSong(t)))} more={<button type="button" className="soft go1" aria-label={`Send ${t.title}`} onClick={() => send(t)}>Send</button>} />} /> : <NoSongs {...got} />}
  </>;
}

/** The songs of a filter. */
function Picked({ pick, p }: { pick: string; p: Shelf }) {
  const got = useSongs(pick), { songs } = got;
  return <>
    <Head title={songsOf(pick)}><a href="/">Clear filter</a></Head>
    {songs?.length ? <Songs songs={songs} row={(t) => <Row key={t.id} t={t} on={p.is(`s:${t.id}`)} play={() => (p.is(`s:${t.id}`) ? p.stop() : p.put(ofSong(t)))} />} />
      : <NoSongs {...got} />}
  </>;
}

/** A song: the round button and the row play it, the artist's name goes to their page. */
function Row({ t, on, play, sub, more = <SongTools t={t} /> }: { t: Track; on: boolean; play: () => void; sub?: ReactNode; more?: ReactNode }) {
  return <Line title={t.title} time={len(t.secs)} on={on} play={play} more={more}>{sub ?? (t.by ? <a href={`/artist/${t.by.id}`}>{t.artist}</a> : t.artist)}</Line>;
}
const Line = ({ title, time, on, play, more, children }: { more?: ReactNode; title: string; time: string; on: boolean; play: () => void; children: ReactNode }) => (
  <li className="hm-row"><button type="button" className="dot" aria-label={`${on ? 'Stop' : 'Play'} ${title}`} aria-pressed={on} onClick={play}><Tri /></button><span><b>{title}</b><i>{children}</i></span><span className="time">{time}</span>{more}</li>
);

export const Head = ({ title, all, children }: { title: string; all?: string; children?: ReactNode }) => <div className="hm-head"><h2>{title}</h2>{children ?? (all && <a href={all}>See all</a>)}</div>;
/** How long a tape is, once its songs are in; until then how many there are. */
const long = (m: Mix) => { const l = m.tracks.map((id) => store.byId.get(id)); return l.every((t) => !!t) ? `${mins(secsOf(l as Track[]))} min` : songCount(m.tracks.length); };
const times = (n: number) => `Sent ${n} ${n === 1 ? 'time' : 'times'}`;

const Tile = ({ m, p }: { m: Mix; p: Shelf }) => <button type="button" className="hm-tile" aria-label={`Play ${m.title}, a mixtape by ${m.by}`} onClick={() => p.put(ofMix(m))}><Tape now={ofMix(m)} wait /><b>{m.title}</b><i>{m.by}, {long(m)}</i></button>;
/** The box with its tape half out. */
function Box({ m, p, i }: { m: Mix; p: Shelf; i: number }) {
  const cover = store.byId.get(m.trackId), at = p.taste?.key === m.id ? p.taste.at : undefined;
  const c = { ...(cover ?? { ...BLANK, i, art: NO_COVER, mirrors: [], url: '', secs: 0, genre: '' }), title: m.title, artist: m.by };
  return <li className="hm-case"><button type="button" className="pull" aria-label={`Play ${m.title}`} onClick={() => p.put(ofMix(m))}><span className="peek"><Tape now={ofMix(m)} /></span><span className="box-in"><Case key={c.art} t={c} /></span></button>
    <div><b>{m.title}</b><i><span>{m.by}</span>{m.sent > 0 ? times(m.sent) : long(m)}</i>{m.why && <p className="why">{m.why}</p>}<button type="button" className="prev" aria-pressed={at !== undefined} aria-label={at === undefined ? `Preview 30 seconds of ${m.title}` : 'Stop the preview'} style={at === undefined ? undefined : { '--part': `${(at / 30) * 100}%` } as React.CSSProperties} onClick={() => p.sample(m)}><span>{at === undefined ? <Tri s={12} /> : <svg aria-hidden="true" width="9" height="9" viewBox="0 0 10 10" fill="currentColor"><path d="M0 0h10v10H0z" /></svg>}</span>{at === undefined ? 'Preview 30 sec' : <time>{len(Math.ceil(30 - at))} left</time>}</button></div></li>;
}
const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; // one see-through dot: the grey behind it shows
/** A picture of an artist. A server that says nothing for 3 s is skipped for the next one; no picture anywhere: `none`. */
export function Pic({ src, mirrors = [], none = noArtist, ...a }: { src?: string; mirrors?: string[]; none?: string } & React.ImgHTMLAttributes<HTMLImageElement>) {
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const el = img.current;
      if (!el || el.complete || el.naturalWidth) return clearInterval(id);
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) tryNext(el, true); // further down it hasn't been asked for yet
    }, 3000);
    return () => clearInterval(id);
  }, [src]);
  return <img key={src} ref={img} src={src || none} data-none={none} data-mirrors={mirrors.join(' ')} onError={nextMirror} alt="" {...a} />;
}
const Face = ({ a, p }: { a: Artist; p: Shelf }) => { const liked = p.likes.includes(a.id); return <li><a href={`/artist/${a.id}`}><Pic src={a.pic} mirrors={a.mirrors} loading="lazy" /><b>{a.name}</b></a>
  <button type="button" className="heart" aria-pressed={liked} aria-label={`Like ${a.name}`} onClick={() => p.flip(a.id)}><span><Ic n="heart" s={17} /></span></button></li>; };
const artistsOf = (l: Mix[], genre?: string) => [...new Map(l.flatMap((m) => m.tracks).map((id) => store.byId.get(id)).filter((t) => t && (!genre || t.genre === genre)).map((t) => t!.by).filter((a) => !!a).map((a) => [a.id, a])).values()];
const TapeRow = ({ m, p }: { m: Mix; p: Shelf }) => <Line title={m.title} time={long(m)} on={p.is(m.id)} play={() => (p.is(m.id) ? p.stop() : p.put(ofMix(m)))}>by {m.by}{m.sent > 0 && `, ${times(m.sent).toLowerCase()}`}</Line>;

function Shelves({ today, trending, worth, house, p }: { today: Mix[]; trending: Mix[]; worth: Mix[]; house: Mix[]; p: Shelf }) {
  const [at, setAt] = useState(0), turn = () => setAt(at + 4 >= today.length ? 0 : at + 4);
  const artists = artistsOf([...today, ...house, ...trending, ...worth]).slice(0, 6);
  return <>
    <Head title="Today’s mixes">{today.length > 4 && <span className="hm-arrows"><button type="button" aria-label="Earlier mixtapes" onClick={turn}><Ic n="left" s={20} /></button><button type="button" aria-label="More mixtapes" onClick={turn}><Ic n="right" s={20} /></button></span>}</Head>
    <div className="hm-tiles">{today.length ? today.slice(at, at + 4).map((m) => <Tile key={m.id} m={m} p={p} />) : [0, 1, 2, 3].map((i) => <span key={i} className="hm-blank" />)}</div>
    {house.length > 0 && <section className="hm-house"><Head title="House recommendations" /><ul className="hm-cases many">{house.map((m, i) => <Box key={m.id} m={m} i={i} p={p} />)}</ul></section>}
    <div className="hm-two">
      {trending.length > 0 && <section><Head title="Trending Mix Tapes" all="/?see=trending" /><ol className="hm-list">{trending.slice(0, 6).map((m) => <TapeRow key={m.id} m={m} p={p} />)}</ol></section>}
      {worth.length > 0 && <section><Head title="Worth a listen" all="/?see=worth" /><ul className="hm-cases">{worth.slice(0, 3).map((m, i) => <Box key={m.id} m={m} i={i} p={p} />)}</ul></section>}
    </div>
    {artists.length > 0 && <section className="hm-artists"><Head title="Artists on today’s tapes" all="/?see=artists" /><ul className="hm-faces">{artists.map((a) => <Face key={a.id} a={a} p={p} />)}</ul></section>}
  </>;
}

/** One shelf in full. */
function All({ see, kind, sort, go, list, trending, worth, p }: { see: string; kind: string; sort: string; go: (href: string) => void; list?: Mix[]; trending: Mix[]; worth: Mix[]; p: Shelf }) {
  const people = useTracks(useMemo(() => (see === 'artists' ? [...new Set((list ?? []).slice(0, 24).flatMap((m) => m.tracks))] : NONE), [see, list]));
  const [liked, setLiked] = useState<User[] | null>(), ids = p.likes.join();
  useEffect(() => { if (see === 'likes') void (ids ? getUsers(`/users?${ids.split(',').map((id) => `id=${id}`).join('&')}`) : Promise.resolve([])).then(setLiked); }, [see, ids]);
  const at = GENRES.find((g) => g === kind), similar = useSimilar(p.likes, see === 'likes')?.filter((a) => !p.likes.includes(a.id));
  // Artists you might like, of one genre: from the list when it has that genre, else the genre's artists on Audius.
  const near = at && similar?.filter((a) => a.kinds?.includes(at)), theirs = useKind(see === 'artists' || (see === 'likes' && near && !near.length) ? at : undefined);
  const might = !at ? similar : near && near.length ? near : theirs?.filter((a) => !p.likes.includes(a.id));
  const [kept] = useState(() => likedIn('mt-songs')), mySongs = useTracks(see === 'likes' ? kept : NONE); // chosen when the page opens, so a song doesn't jump away when its heart is taken off
  if (see === 'likes') return <><Head title="Songs you like" />{mySongs.songs.some((t) => !!t) ? <Paged as="ol" name="tapes" className="hm-list" rows={10} items={mySongs.songs.filter((t) => !!t)} row={(t) => <Row key={t.id} t={t} on={p.is(`s:${t.id}`)} play={() => (p.is(`s:${t.id}`) ? p.stop() : p.put(ofSong(t)))} />} />
    : <p className="hm-say">{!kept.length || mySongs.state === 'ok' ? 'You haven’t liked any songs yet. Tap the heart icon on a song and it will appear here.' : mySongs.state === 'down' ? 'Audius didn’t answer. Try again in a moment.' : 'Loading…'}</p>}
    <section className="hm-artists"><Head title="Artists you like" />{liked?.length ? <Paged className="hm-faces" rows={3} items={liked.filter((u) => p.likes.includes(u.id))} row={(u) => <Face key={u.id} a={toArtist(u)} p={p} />} />
    : <p className="hm-say">{liked === undefined ? 'Loading…' : liked === null ? 'Audius didn’t answer. Try again in a moment.' : 'You haven’t liked any artists yet. Tap the heart icon on an artist and they will appear here.'}</p>}</section>
    {!!similar?.length && ids && <section className="hm-artists"><Head title="Artists you might like"><Sort sorts={ARTIST_SORTS} at={sort} what="artists" pages="artists" kinds={{ all: GENRES, at }} go={go} /></Head>{might?.length ? <Paged key={at} name="artists" className="hm-faces" rows={2} items={sortedArtists(might, sort)} row={(a) => <Face key={a.id} a={a} p={p} />} /> : <p className="hm-say">{theirs === undefined ? 'Loading…' : theirs === null ? 'Audius didn’t answer. Try again in a moment.' : 'No artists of this genre right now.'}</p>}</section>}</>;
  if (see === 'artists') {
    // A kind of music: the artists on our tapes who make it, then the ones on Audius.
    const shown = [...new Map([...artistsOf(list ?? [], at), ...((at && theirs) || [])].map((a) => [a.id, a])).values()];
    const say = (at ? theirs === null : people.state === 'down') ? 'Audius didn’t answer. Try again in a moment.' : (at ? theirs === undefined : people.state !== 'ok') ? 'Loading…' : '';
    return <><Head title={at ? `${at} artists` : 'Artists on our tapes'}><Kinds at={at} go={go} /></Head>
      {shown.length > 0 && <Paged key={at} className="hm-faces" rows={3} items={shown} row={(a) => <Face key={a.id} a={a} p={p} />} />}{say && <p className="hm-say">{say}</p>}</>;
  }
  if (see === 'trending') return <><Head title="Trending Mix Tapes" /><Paged as="ol" className="hm-list" rows={10} items={trending} row={(m) => <TapeRow key={m.id} m={m} p={p} />} /></>;
  if (see === 'worth') return <><Head title="Worth a listen" /><Paged className="hm-cases many" rows={4} items={worth} row={(m) => <Box key={m.id} m={m} i={worth.indexOf(m)} p={p} />} /></>;
  const by = pickSort(SORTS, sort)[0];
  return <><Head title="Mixtapes"><Sort sorts={SORTS} at={by} what="mixtapes" pages="page" go={go} /></Head><Paged key={by} as="div" className="hm-tiles" rows={3} items={sorted(list ?? NOMIX, by)} row={(m) => <Tile key={m.id} m={m} p={p} />} /></>;
}

/** Mixtapes by title, maker or artist; artists; and songs (of a mood, when the word is one). */
function Results({ q, list, p }: { q: string; list?: Mix[]; p: Shelf }) {
  const word = q.toLowerCase(), mood = MOODS.find((m) => m.toLowerCase() === word);
  const [got, set] = useState<{ songs: Track[] | null; users: User[] }>();
  useEffect(() => {
    let gone = false;
    void Promise.all([getJSON(urlFor(mood ? `mood:${mood}` : `q:${q}`), 2), mood ? [] : getUsers(`/users/search?${new URLSearchParams({ query: q, limit: '50' })}`)]).then(([raw, users]) => {
      const L = newList(); store.shape(raw ?? [], L); if (!gone) set({ songs: raw && L.tracks, users: (users ?? []).filter((u) => u.track_count) });
    });
    return () => { gone = true; };
  }, [q, mood]);
  const mixes = (list ?? []).filter((m) => `${m.title}\n${m.by}\n${m.tracks.map((id) => store.byId.get(id)?.artist ?? '').join('\n')}`.toLowerCase().includes(word));
  return <>
    {mixes.length > 0 && <section><Head title="Mixtapes" /><Paged as="div" name="tapes" className="hm-tiles" rows={2} items={mixes} row={(m) => <Tile key={m.id} m={m} p={p} />} /></section>}
    {!!got?.users.length && <section className="hm-artists"><Head title="Artists" /><Paged name="artists" className="hm-faces" rows={1} items={got.users} row={(u) => <Face key={u.id} a={toArtist(u)} p={p} />} /></section>}
    {!!got?.songs?.length && <section className="hm-artists"><Head title={mood ? `${mood} songs` : 'Songs'} /><Songs songs={got.songs} row={(t) => <Row key={t.id} t={t} on={p.is(`s:${t.id}`)} play={() => (p.is(`s:${t.id}`) ? p.stop() : p.put(ofSong(t)))} />} /></section>}
    {!got ? <p className="hm-say">Looking for “{q}”…</p> : got.songs === null ? <p className="hm-say">Audius didn’t answer, so songs and artists are missing here. Try again in a moment.</p> : !mixes.length && !got.users.length && !got.songs.length && <p className="hm-say">Nothing found for “{q}”. Try a mood like Melancholy or an artist’s name.</p>}
  </>;
}

type Bar = { now: Now; player: ReturnType<typeof usePlayer>; reels: string; say: string; on: boolean; toggle: () => void; skip: (d: 'ff' | 'rw') => void; ref: React.Ref<HTMLElement> };
/** The slim player along the bottom of an artist's page. */
function Rack({ now, player, reels, say, on, toggle, skip, ref }: Bar) {
  const key = (name: string, d: string, act: () => void, pressed?: boolean) => <button type="button" aria-label={name} aria-pressed={pressed} onClick={act}><svg aria-hidden="true" height="13" viewBox="0 0 30 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d={d} /></svg></button>;
  return <section aria-label="Player" className="hm-rack" ref={ref}>
    <span className={`t ${reels}`}><Tape now={now} /></span>
    <div className="words"><p className="strip"><Ticker text={say} /></p><p>{now.title}, by {now.by}</p></div>
    <Meters player={player} />
    <div className="keys">{key('Back', 'M14 2 3 8l11 6zM26 2 15 8l11 6z', () => skip('rw'))}{key('Stop', 'M9 2h12v12H9z', () => on && toggle())}{key('Play', 'M9 2l13 6-13 6z', () => !on && toggle(), on)}{key('Next', 'M4 2l11 6-11 6zM16 2l11 6-11 6z', () => skip('ff'))}</div>
  </section>;
}

function ArtistPage({ id, mixes, find, make, p, playSong, nowSong, children }: { id: string; mixes: Mix[]; find: ReactNode; make: { href: string; children: ReactNode }; p: Shelf; playSong: (t: Track) => void; nowSong?: string; children: ReactNode }) {
  const got = useArtist(id), u = got?.user, [whole, setWhole] = useState(false);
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
      <div className={`banner${cover ? '' : ' none'}`}>{cover && <Pic src={cover} mirrors={u?.cover_photo?.mirrors} none={NOTHING} />}{find}</div>
      <div className="who">
        <Pic className="pic" src={pic} mirrors={u?.profile_picture?.mirrors} none={got ? undefined : NOTHING} />
        <div className="name"><h1>{name ?? (got ? 'This artist' : '\u00a0')}</h1><p>{[u?.location?.trim(), on.length > 0 && `On ${on.length} ${on.length === 1 ? 'mixtape' : 'mixtapes'} here`].filter(Boolean).join('. ') || '\u00a0'}</p></div>
        <div className="acts"><button type="button" className="like" aria-pressed={liked} onClick={() => p.flip(id)}><Ic n="heart" s={20} />{liked ? 'Liked' : 'Like'}</button><a className="soft" href={`/artists?artist=${id}`}>Is this you? Get a free video</a>{help && <Pill href={help.href} target="_blank" rel="noopener nofollow">{help.text}</Pill>}</div>
      </div>
      {got && !u && <p className="hm-say">Audius didn’t answer, so this artist’s details are missing right now. Try again in a moment.</p>}
      <div className="hm-two">
        {(bio || !!links?.length) && <section className="about"><h2>About</h2>{bio && <p className="bio">{whole || bio.length < 320 ? bio : `${bio.slice(0, 280).replace(/\s+\S*$/, '')}… `}{!whole && bio.length >= 320 && <button type="button" onClick={() => setWhole(true)}>Read the rest</button>}</p>}
          {!!links?.length && <div className="links">{links.map(([n, l, href]) => <a key={n} href={href} target="_blank" rel="noopener nofollow" aria-label={l} title={l}><Ic n={n} s={20} /></a>)}</div>}</section>}
        {!!got?.songs.length && <section className="songs2"><Head title="Songs" />
          <Songs songs={got.songs} row={(t) => <Row key={t.id} t={t} on={nowSong === t.id} play={() => playSong(t)} sub={t.year ?? t.genre} />} /></section>}
        {got && <section><Head title="On these mixtapes" />
          {on.length ? <Paged name="tapes" className="hm-cases" rows={3} items={on} row={(m) => <Box key={m.id} m={m} i={on.indexOf(m)} p={p} />} /> : <p className="hm-none">No public mixtape has their songs yet. <a href={make.href}>{make.children === 'Send a song' ? 'Send one to a friend' : make.children === 'Make a mixtape' ? 'Make the first one' : 'Put one on yours'}</a></p>}</section>}
      </div>
      {children}
    </main>
  );
}
