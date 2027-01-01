// Making a mixtape, on computers: how you feel, the songs, the tape, who can hear it, and then its link (design: "How to make a tape").
// The tape sits in the player on the left the whole time. Everything is saved as it changes, so any step can be left and reopened.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CLEAR, FEELINGS, inOrder, LOOKS, MIX_SECS, MIX_SONGS, MIX_VOICES, NOTE_MAX, PLAIN, takeApart, talk, type DraftData, type Item, type Msg } from '@mixedtape/shared';
import { api, useMe } from '../account';
import { copyText } from '../copy';
import { Coffee, Footer } from '../Footer';
import { usePages } from '../Paged';
import { feelMoods, GENRES, getJSON, newList, store, streamUrl, urlFor, type Track } from '../pile/audius';
import { Cassette, photoHue } from '../pile/Case';
import { insertAfter, primeSounds } from '../pile/insert';
import { clearDraft, getDraft, mins, moved, secsOf, sentDraft, setDraft, songCount, startDraft, useDraft, useTracks } from '../pile/mix';
import { TapeDeck, type Wind } from '../pile/Pile';
import { CaseBack, Songs } from '../pile/Songs';
import { usePlayer, type SavedTape } from '../tape/common';
import { Deck } from '../tape/Deck';
import { whirr } from '../tape/Player';
import { toBase64, useRecorder, type VoiceTake } from '../tape/Voice';
import { windMs } from '../tape/wind';
import { Meters } from './Meters';
import { Ic, Mark } from './Shell';
import logo from '../logo.svg';
import './make.css';

type Look = NonNullable<DraftData['look']>;
type Preset = (typeof LOOKS)[number];
const lookOf = (l: Preset): Look => ({ hue: l.hue, clear: l.clear, sticker: true, style: { ...PLAIN, ...l.style }, decor: l.decor });
const NO_LOOK: Look = { hue: null, clear: CLEAR, sticker: true, style: null, decor: [] };
const flat = (x: unknown) => JSON.stringify(x, ['hue', 'clear', 'sticker', 'style', 'design', 'hand', 'pen', 'ink', 'title', 'paper', 'draw', 'c', 'w', 'p', 'decor', 'k', 'v', 'x', 'y', 'r', 's']); // the account gives the parts back in another order
/** The ready-made look a tape still wears exactly as it is, if any. */
const presetOf = (l: Look) => LOOKS.find((p) => flat(lookOf(p)) === flat(l))?.name;
/** The tape that fits a feeling. */
const TAPE_FOR: Record<string, string> = { Happy: 'Happy kid', Sad: 'Break-up', Angry: 'Punk demo', Stressed: 'School disco', Tired: 'Late night', 'In love': 'Love letter', Lonely: 'Road trip', Nostalgic: 'Summer 1986' };
const presetFor = (feel: string) => LOOKS.find((l) => l.name === TAPE_FOR[feel])!;
const FEELS = Object.keys(FEELINGS), WAYS = ['stay with it', 'change it'], ANY = 'any music', NOBODY: Msg[] = [], NONE: string[] = [];
const STEPS = ['How you feel', 'Songs', 'Tape', 'Who can hear it'];
const len = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const big = (s: string) => s[0].toUpperCase() + s.slice(1);
const moodSongs = (mood: string) => big(`${feelMoods(mood).join(' and ').toLowerCase()} songs`);
const nameOf = (m: Msg, all: Msg[]) => `Voice message ${m.n ?? all.findIndex((x) => x.id === m.id) + 1}`;
const Chev = ({ d }: { d: string }) => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const Go = ({ children, ...a }: { children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className="pill" {...a}>{children}<span><Ic n="go" s={18} /></span></button>;

const where = () => { const p = new URLSearchParams(location.search); return { step: Math.min(5, Math.max(0, Number(p.get('step')) || 0)), id: /^[\w-]{1,32}$/.exec(p.get('tape') ?? '')?.[0] }; };
const hrefOf = (step: number, id?: string) => `/songs?${id ? `tape=${id}` : 'edit=1'}${step ? `&step=${step}` : ''}`;

export function MakeTape() {
  const me = useMe()!, d = useDraft();
  // ---- Where we are: a tape in the making (its step), or one that's out (`tape` in the address; step 3 dresses it again) ----
  const [loc, setLoc] = useState(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('make') === 'new') startDraft(); else if (!q.has('tape')) setDraft({ on: true });
    const d = getDraft();
    if (!q.has('tape') && !where().step) history.replaceState(null, '', hrefOf(d.songs.length || d.mood ? 2 : 1)); // the step it was left at, more or less
    return where();
  });
  useEffect(() => { const f = () => setLoc(where()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const go = (step: number, id?: string, instead = false) => { history[instead ? 'replaceState' : 'pushState'](null, '', hrefOf(step, id)); setLoc(where()); scrollTo(0, 0); };
  const [out, setOut] = useState<SavedTape | null>(); // the tape that's out; null: not found
  const load = (id: string) => api<SavedTape>('GET', `/api/me/tapes/${id}`).then((r) => setOut(r.data?.tracks?.length && !r.data.madeBy ? r.data : null));
  useEffect(() => { if (loc.id && out?.id !== loc.id) { setOut(undefined); void load(loc.id); } }, [loc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [asked, setAsked] = useState(false); // someone who knows what they want goes straight to the search
  const [draftLook, setDraftLook] = useState<{ look: Look; title: string }>(); // changes to a tape that's out, until they're saved
  useEffect(() => { if (!loc.id || loc.step !== 3) setDraftLook(undefined); }, [loc.id, loc.step]);

  const shared = loc.id ? out : undefined, picked = loc.id ? !!shared : !!d.mood || d.songs.length > 0;
  const step = loc.id ? (loc.step === 3 ? 3 : 5) : !picked ? 1 : Math.min(4, loc.step);
  const songs = loc.id ? shared?.tracks ?? NONE : d.songs, msgs = (loc.id ? shared?.voices : d.voices) ?? NOBODY, items = inOrder(songs, msgs);
  const list = useTracks(songs), known = list.songs.filter((t) => !!t), cover = known[0];
  const secs = secsOf(known) + talk(msgs), left = MIX_SECS - secs, sure = list.state === 'ok';
  const title = draftLook?.title ?? (shared ? shared.words : loc.id ? '' : d.title), nick = shared?.fromName ?? me.nickname, name = title.trim() || 'My mixtape';
  const look: Look = draftLook?.look ?? (shared ? { hue: shared.hue ?? null, clear: shared.clear ?? CLEAR, sticker: shared.sticker ?? true, style: shared.style ?? null, decor: shared.decor ?? [] } : d.look ?? NO_LOOK);
  const hue = look.hue ?? photoHue(cover?.art), open = shared ? !!shared.public : !loc.id && !!d.open;
  const [feel, way] = (d.mood || `Happy: ${WAYS[0]}`).split(': ');
  const tape = (by = true) => <Cassette solo photo shell="cover" words={name} by={by ? nick : undefined} hue={hue} clear={look.clear} sticker={look.sticker} dress={look.style ?? PLAIN} decor={look.decor} />;

  // ---- The player ----
  const [at, setAt] = useState<string>(), cur = at ?? items[0]?.id, [going, setGoing] = useState(false), [wind, setWind] = useState<Wind>(null), [bad, setBad] = useState(false); // bad: it wouldn't load
  const plays = items.filter((x) => x.msg || store.byId.has(x.id)), near = (by: number) => { const i = plays.findIndex((x) => x.id === cur), to = i < 0 ? undefined : plays[i + by]; if (to) setAt(to.id); return to?.id; };
  const player = usePlayer(cur, undefined, undefined, () => near(1), (id) => (id.startsWith('v:') ? `/api/me/voices/${id.slice(2)}` : streamUrl(id)));
  const live = useRef(player); live.current = player;
  const timer = useRef(0), hush = useRef<(() => void) | undefined>(undefined), clunk = useRef<(() => void) | undefined>(undefined), first = useRef<HTMLButtonElement>(null);
  const halt = () => { hush.current?.(); clearTimeout(timer.current); setWind(null); setGoing(false); setBad(false); player.stop(); };
  const begin = () => void live.current.playReady().then((ok) => { if (ok === undefined) return; setGoing(false); setBad(!ok); });
  useEffect(() => { primeSounds(); return () => { hush.current?.(); clunk.current?.(); clearTimeout(timer.current); }; }, []);
  const on = player.playing || going;
  const windOn = (dir: 'ff' | 'rw', ms: number, then: boolean) => {
    hush.current?.(); try { hush.current = whirr(dir === 'ff', ms); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setWind(null); if (then) begin(); else setGoing(false); }, ms);
  };
  /** A song or a message clicked anywhere: it plays, or stops. On the tape, the tape winds to it first. */
  const play = (id: string) => {
    if (id === cur && on) return halt();
    const from = plays.findIndex((x) => x.id === cur), to = plays.findIndex((x) => x.id === id), n = from < 0 || to < 0 || !player.time ? 0 : to - from;
    halt(); setAt(id); setGoing(true); player.load(id, false); void player.probe();
    if (n) windOn(n > 0 ? 'ff' : 'rw', windMs(n), true); else begin();
  };
  const toggle = () => { if (on) halt(); else if (cur) { setBad(false); setAt(cur); void player.play().then((ok) => setBad(!ok)); } };
  const skip = (dir: 'ff' | 'rw') => {
    if (!cur) return;
    const was = player.playing, to = near(dir === 'ff' ? 1 : -1); halt(); if (was) setGoing(true);
    if (to) player.load(to, false); else player.seek(plays.some((x) => x.id === cur) && dir === 'rw' ? 0 : player.time + (dir === 'ff' ? 15 : -15));
    windOn(dir, 700, was);
  };
  const track = cur ? store.byId.get(cur) : undefined, said = cur?.startsWith('v:') ? msgs.find((m) => `v:${m.id}` === cur) : undefined;

  // ---- Changing the tape ----
  const put = (l: Item[]) => setDraft(takeApart(l));
  const add = (t: Track) => { const l = getDraft().songs; if (l.includes(t.id)) setDraft({ songs: l.filter((x) => x !== t.id) }); else if (sure && t.secs <= left && l.length < MIX_SONGS) setDraft({ on: true, songs: [...l, t.id] }); };
  const ol = useRef<HTMLOListElement>(null), many = useRef(items.length);
  useEffect(() => { if (items.length > many.current) ol.current?.scrollTo(0, ol.current.scrollHeight); many.current = items.length; }, [items.length]); // what's new is at the end
  // A message taken off can be put back for a few seconds; then it's deleted for good.
  const [gone, setGone] = useState<{ msg: Msg; name: string }>(), bin = useRef<Msg | undefined>(undefined);
  const empty = () => { const m = bin.current; bin.current = undefined; if (m) void fetch(`/api/me/voices/${m.id}`, { method: 'DELETE', keepalive: true }).catch(() => {}); };
  useEffect(() => { if (!gone) return; const id = setTimeout(() => { empty(); setGone(undefined); }, 7000); return () => clearTimeout(id); }, [gone]);
  useEffect(() => { addEventListener('pagehide', empty); return () => { removeEventListener('pagehide', empty); empty(); }; }, []);
  const off = (x: Item) => {
    if (x.id === cur) { halt(); setAt(undefined); }
    if (x.msg) { empty(); bin.current = x.msg; setGone({ msg: x.msg, name: nameOf(x.msg, msgs) }); }
    put(items.filter((y) => y.id !== x.id));
  };
  const back = () => { const m = bin.current; bin.current = undefined; setGone(undefined); if (m) setDraft({ voices: [...(getDraft().voices ?? []), { ...m, after: Math.min(m.after, getDraft().songs.length) }] }); };
  /** The feeling chooses the tape, unless its maker already changed the look. */
  const pickFeel = (f: string, w = way) => {
    const fresh = !d.look || !!presetOf(d.look);
    if (fresh && f !== (d.mood && feel)) { clunk.current?.(); if (!on) clunk.current = insertAfter(0, () => {}); }
    setDraft({ on: true, nick: me.nickname, mood: `${f}: ${w}`, ...(fresh && { look: lookOf(presetFor(f)) }) });
  };
  // One click can change two things (a label also switches the label on), so each builds on the latest look, not on the one last drawn.
  const dress = (p: Partial<Look>) => (shared ? setDraftLook((v) => ({ title: v?.title ?? title, look: { ...(v?.look ?? look), ...p } })) : setDraft({ look: { ...(getDraft().look ?? look), ...p } }));
  const rename = (t: string) => (shared ? setDraftLook((v) => ({ look: v?.look ?? look, title: t })) : setDraft({ title: t }));

  // ---- Getting the link, and after ----
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => setErr(''), [step, loc.id]);
  const outfit = () => ({ words: name, label: 'white', hue, clear: look.clear, sticker: look.sticker, style: look.style ?? undefined, decor: look.decor });
  const send = async () => {
    if (!d.songs.length) return go(2);
    setBusy(true); setErr('');
    const r = await api<{ id: string }>('POST', '/api/mixtapes', { ...outfit(), sleeve: 'kraft', shell: 'cover', tracks: d.songs, voices: msgs.map(({ id, after }) => ({ id, after })), fromName: me.nickname, toName: d.toName?.trim() ?? '', note: d.note ?? '', public: open });
    if (!r.data?.id) { setBusy(false); return setErr(r.error ?? ''); }
    await load(r.data.id); sentDraft(); clearDraft(); setBusy(false); setAt(undefined); halt(); go(0, r.data.id, true);
  };
  const save = async () => {
    setBusy(true); setErr('');
    const r = await api('PUT', `/api/mixtapes/${loc.id}/look`, outfit());
    if (r.ok) { await load(loc.id!); go(0, loc.id); } else setErr(r.error ?? '');
    setBusy(false);
  };
  const flip = async () => { setErr(''); const r = await api('PUT', `/api/mixtapes/${loc.id}/public`, { public: !open }); if (r.ok) setOut({ ...shared!, public: !open }); else setErr(r.error ?? ''); };
  const again = async () => {
    setErr(''); const r = shared!.voices?.length ? await api<Msg[]>('POST', `/api/me/tapes/${loc.id}/voices`) : { ok: true, data: [] as Msg[], error: '' };
    if (!r.ok) return setErr(r.error ?? '');
    halt(); setAt(undefined); startDraft({ songs: shared!.tracks!, nick: me.nickname, look, voices: r.data!.map((m, i) => ({ ...m, n: i + 1 })) }); go(2);
  };
  const restart = () => { halt(); setAt(undefined); startDraft({ nick: me.nickname }); go(1); };

  if (loc.id && !shared) return <Frame><section className="mk-in"><h1>{shared === null ? 'This tape isn’t in your account' : 'Loading your tape…'}</h1>{shared === null && <p className="mk-sub"><a href="/tapes">Go to your tapes</a></p>}</section></Frame>;
  const deckSays = player.buffering ? 'LOADING…' : wind && (track || said) ? `${wind === 'ff' ? '▶▶' : '◀◀'} ${said ? nameOf(said, msgs) : track!.title}` : on && said ? nameOf(said, msgs) : on && track ? `${track.title} – ${track.artist}`
    : bad ? 'This song won’t load. Try again or pick another' : step === 5 ? `${name} – press play` : !picked ? 'How do you feel?' : d.mood && !songs.length ? `Feeling ${feel.toLowerCase()}` : items.length ? `${name} – press play` : 'Pick your songs';
  const full = !sure ? '' : left < 180 ? 'Your tape is full. Take off a song to add another.' : !songs.length ? 'Play a song to hear it. Add at least one to go on.' : songs.length < 8 ? 'Good tapes often have 8 to 12 songs. You decide.' : 'That is a good length for a tape.';

  return <Frame>
    <section className="hm-deck mk-deck" aria-label="Your tape in the player">
      <p className="hm-by">{songs.length || msgs.length ? `Your mixtape, ${[songs.length > 0 && songCount(songs.length), msgs.length > 0 && `${msgs.length} voice ${msgs.length === 1 ? 'message' : 'messages'}`].filter(Boolean).join(', ')}` : 'Your mixtape'}</p>
      <h2 title={title}>{title.trim() || (picked ? 'Not named yet' : 'An empty player')}</h2>
      <div className="m-deck">
        <TapeDeck t={track ?? cover ?? BLANK} first={first} playing={on} wind={wind} onToggle={toggle} onSkip={skip} songs={items.length > 1} say={deckSays} className={`reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`} recTip="Voice messages are in the last step">
          {picked && <div className="slot" key={loc.id ?? presetOf(look) ?? 'own'}>{tape()}</div>}
          {picked && <span className="dshade" aria-hidden="true" />}
        </TapeDeck>
      </div>
      {!items.length ? <><Meters player={player} /><p className="mk-hint">{picked ? 'Your tape is in. Now it needs songs.' : 'Your tape goes in here.'}</p></> : <>
        <div className="mk-head"><h3>On your tape</h3><span aria-live="polite">{sure ? `${mins(secs)} of 120 min` : list.state === 'down' ? <button type="button" onClick={list.retry}>Load the songs again</button> : ''}</span></div>
        <i className="mk-bar" style={{ '--full': Math.min(1, Math.max(0.02, secs / MIX_SECS)) } as React.CSSProperties} />
        <ol className="mk-list" ref={ol}>{items.map((x, i) => {
          const t = store.byId.get(x.id), text = x.msg ? nameOf(x.msg, msgs) : t?.title ?? (list.state === 'loading' ? '\u00a0' : list.state === 'down' ? 'Couldn’t load this song' : 'This song is no longer on Audius');
          return <li key={x.id}>
            <button type="button" className="mk-song" aria-label={`${x.id === cur && on ? 'Stop' : 'Play'} ${text}`} aria-pressed={x.id === cur && on} disabled={!x.msg && !t} onClick={() => play(x.id)}><b>{text}</b><span>{x.msg ? (open ? 'Not on the public tape' : 'You') : t?.artist ?? '\u00a0'}</span></button>
            <time>{x.msg ? len(x.msg.secs) : t ? len(t.secs) : ''}</time>
            {!loc.id && <><button type="button" className="mk-mv" aria-label={`Move up ${text}`} disabled={!i} onClick={() => put(moved(items, i, i - 1))}><Chev d="M5 15l7-7 7 7" /></button>
              <button type="button" className="mk-mv" aria-label={`Move down ${text}`} disabled={i === items.length - 1} onClick={() => put(moved(items, i, i + 1))}><Chev d="M5 9l7 7 7-7" /></button>
              <button type="button" className="mk-mv" aria-label={`Take off ${text}`} onClick={() => off(x)}><Chev d="M6 6l12 12M18 6L6 18" /></button></>}
          </li>; })}</ol>
      </>}
      {track && at && <a className="mk-aud" href={track.url} target="_blank" rel="noopener">View this song on Audius</a>}
    </section>
    <section className="mk-in">
      {!loc.id && <nav aria-label="Steps" className="mk-steps">{STEPS.map((n, i) => <button key={n} type="button" aria-current={step === i + 1 ? 'step' : undefined} disabled={i > 0 && !picked} onClick={() => go(i + 1)}>{n}</button>)}</nav>}
      {step === 1 && <>
        <h1>Let’s make a mixtape.</h1><p className="mk-sub">First, choose a tape that captures how you feel right now.</p>
        <div className="mk-feels">{FEELS.map((f) => { const l = lookOf(presetFor(f)); return <button key={f} type="button" aria-pressed={!!d.mood && feel === f} onClick={() => pickFeel(f)}><span aria-hidden="true"><Cassette solo photo shell="cover" words={f} hue={l.hue!} clear={l.clear} dress={l.style} decor={l.decor} /></span><b>{f}</b></button>; })}</div>
        {d.mood && <><h2>You feel {feel.toLowerCase()}. What should the music do?</h2>
          <div className="mk-two">{WAYS.map((w) => <button key={w} type="button" className="mk-way" onClick={() => { pickFeel(feel, w); setAsked(false); go(2); }}><span><b>{big(w)}</b><span>{moodSongs(`${feel}: ${w}`)}</span></span><i><Ic n="go" s={18} /></i></button>)}</div></>}
        <p className="mk-end mk-sub">Already know what you want? <button type="button" className="mk-link" onClick={() => { if (!d.mood) pickFeel('Happy'); setAsked(true); go(2); }}>Search for a song or an artist</button></p>
      </>}
      {step === 2 && <SongStep mood={`${feel}: ${way}`} asked={asked} left={sure ? left : -1} mine={songs} playing={on ? cur : undefined} play={play} add={add}
        onFeel={(f, w) => pickFeel(f, w)} fill={(l) => { let room = left; const more = l.filter((t) => t.secs <= room && (room -= t.secs, true)); if (more.length) setDraft({ on: true, songs: [...d.songs, ...more.map((t) => t.id)].slice(0, MIX_SONGS) }); }}
        foot={<><p className="mk-sub">{full}</p><Go onClick={() => songs.length && go(3)} aria-disabled={!songs.length}>Customize the tape</Go></>} />}
      {step === 3 && <>
        <h1>Customize your tape</h1>
        <div className="mk-dress"><Deck shell="cover" art={cover?.art} photo hue={hue} onHue={(h) => dress({ hue: h })} clear={look.clear} onClear={(clear) => dress({ clear })} sticker={look.sticker} onSticker={(sticker) => dress({ sticker })} dress={look.style ?? PLAIN} by={nick} words={name} decor={look.decor} onChange={(decor) => dress({ decor })}
          below={<label className="mk-f">Title<input type="text" maxLength={30} autoComplete="off" placeholder="Give your tape a name" value={title} onChange={(e) => rename(e.target.value)} /></label>}
          rich={{ style: look.style ?? PLAIN, onStyle: (style) => dress({ style }), look: presetOf(look),
            onLook: (l) => dress({ hue: l.hue, clear: l.clear, sticker: true, style: { ...(look.style ?? PLAIN), ...l.style }, ...((!look.decor.length || LOOKS.some((p) => flat(p.decor) === flat(look.decor))) && { decor: l.decor }) }), // never its maker's own stickers
            back: <CaseBack look={look.style ?? PLAIN} title={name} sub={`by ${nick}`}><Songs ids={songs} songs={list.songs} voices={open ? undefined : msgs} by={nick} playing={false} /></CaseBack> }} /></div>
        {err && <p className="mk-err" role="alert">{err}</p>}
        <div className="mk-foot mk-end">{shared ? <><p className="mk-sub">The link shows the new look as soon as you save.</p><Go disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</Go></> : <><span /><Go onClick={() => go(4)}>Choose who can hear it</Go></>}</div>
      </>}
      {step === 4 && <>
        <h1>Who can hear it?</h1>
        <div className="mk-two mk-who">{([['Private', 'Only people with the link can hear it. It never shows up on the site.', false], ['Public', 'It shows up on the homepage and in search engines. Everyone can play it and send it on.', true]] as const).map(([n, text, p]) => <button key={n} type="button" aria-pressed={open === p} onClick={() => setDraft({ open: p })}><b>{n}</b><span>{text}</span></button>)}</div>
        {!open ? <div className="mk-form">
          <label className="mk-f">Who is it for? (optional)<input type="text" maxLength={30} autoComplete="off" placeholder="Their first name" value={d.toName ?? ''} onChange={(e) => setDraft({ toName: e.target.value.replace(/\s/g, '') })} /></label>
          <label className="mk-f">A note (optional)<textarea rows={3} maxLength={NOTE_MAX} value={d.note ?? ''} onChange={(e) => setDraft({ note: e.target.value })} /></label>
          <Talk left={sure ? left : 0} ready={sure && msgs.length < MIX_VOICES} hushed={halt} onSaved={(m) => { const was = getDraft().voices ?? []; setDraft({ on: true, voices: [...was, { ...m, after: getDraft().songs.length, n: Math.max(0, ...was.map((x) => x.n ?? 0)) + 1 }] }); }} />
        </div> : <><h2>How it shows on the homepage</h2>
          <div className="mk-show"><div>{tape()}</div><div><b>{name}</b><span>{nick}, {mins(secsOf(known))} min</span><p>Everyone sees the title, your nickname, the songs and the tape. Voice messages and notes are only for private tapes.</p></div></div></>}
        {err && <p className="mk-err" role="alert">{err}</p>}
        <div className="mk-foot mk-end"><p className="mk-sub">You can switch between private and public later.</p><Go disabled={busy} onClick={() => void send()}>{busy ? 'One moment…' : open ? 'Put it on the homepage' : 'Get the link'}</Go></div>
        <Coffee className="mk-sub mk-coffee" />
      </>}
      {step === 5 && shared && <>
        <h1>{open ? 'Your tape is on the homepage' : 'Your tape is ready to send'}</h1><p className="mk-sub">{open ? 'Anyone can play it now. You can also share the link.' : 'Only people with this link can hear it.'}</p>
        <Link href={`${location.origin}/t/${shared.id}`} />
        <h2 className="mk-yours">It stays your tape</h2>
        <ul className="mk-rows">
          <li><div><b>Look and title</b><span>Change them whenever you want. The link shows the new look.</span></div><button type="button" className="soft" onClick={() => go(3, shared.id)}>Customize</button></li>
          <li><div><b>{open ? 'Public' : 'Private'}</b><span>{open ? 'Everyone can play it from the homepage.' : 'Only people with the link can hear it.'}</span></div><button type="button" className="soft" onClick={() => void flip()}>{open ? 'Make it private' : 'Make it public'}</button></li>
          <li><div><b>Songs and messages</b><span>They stay as they are, so your friend keeps the tape you gave. To change them, make a copy.</span></div><button type="button" className="soft" onClick={() => void again()}>Make a copy</button></li>
        </ul>
        {err && <p className="mk-err" role="alert">{err}</p>}
        <p className="mk-end"><button type="button" className="soft" onClick={restart}>Make another mixtape</button></p>
        <Coffee className="mk-sub mk-coffee" />
      </>}
    </section>
    <p className="hm-toast" role="status" hidden={!gone}>{gone && <><span>{gone.name} is off your tape.</span><button type="button" onClick={back}>Put it back</button></>}</p>
  </Frame>;
}
const BLANK = { id: '', title: '', artist: '' } as Track;
const Frame = ({ children }: { children: ReactNode }) => <><div className="hm mk"><div className="hm-page"><Mark /><nav aria-label="Main" className="hm-rail"><a href="/" aria-label="mymixtape.fun, home" className="mark"><img src={logo} alt="" /></a></nav>{children}</div></div><Footer /></>;

function Link({ href }: { href: string }) {
  const [copied, setCopied] = useState(false), box = useRef<HTMLInputElement>(null);
  return <div className="mk-linkrow"><input ref={box} type="text" readOnly aria-label="Link to your tape" value={href.replace(/^https?:\/\//, '')} onFocus={(e) => e.target.select()} /><button type="button" className="pill bare" onClick={() => void copyText(href).then((ok) => { setCopied(ok); if (!ok) box.current?.select(); })}>{copied ? 'Copied' : 'Copy the link'}</button></div>;
}

/** Songs of a feeling (and a kind of music), or found by name. Kept for this visit, in this page's memory only. */
const found = new Map<string, Track[]>();
function useFound(key: string, url: string) {
  const [, seen] = useState(0), [down, setDown] = useState(''), [again, setAgain] = useState(0), songs = key ? found.get(key) : undefined;
  useEffect(() => {
    if (!key || found.has(key)) return;
    let gone = false; setDown('');
    const id = setTimeout(() => void getJSON(url, 2).then((raw) => { if (raw) { const L = newList(); store.shape(raw, L); found.set(key, L.tracks); } if (!gone) { if (raw) seen((n) => n + 1); else setDown(key); } }), key.startsWith('q:') ? 400 : 0); // typing: ask when it stops
    return () => { gone = true; clearTimeout(id); };
  }, [key, again]); // eslint-disable-line react-hooks/exhaustive-deps
  return { songs, down: down === key && !!key, retry: () => setAgain((n) => n + 1) };
}

function SongStep({ mood, asked, left, mine, playing, play, add, onFeel, fill, foot }: { mood: string; asked: boolean; left: number; mine: string[]; playing?: string; play: (id: string) => void; add: (t: Track) => void; onFeel: (feel: string, way: string) => void; fill: (l: Track[]) => void; foot: ReactNode }) {
  const [feel, way] = mood.split(': '), [genre, setGenre] = useState(ANY), [find, setFind] = useState(asked), [q, setQ] = useState(''), word = find ? q.trim() : '';
  const key = word ? `q:${word}` : `feel:${mood}`, kind = genre === ANY || word ? '' : genre;
  const { songs, down, retry } = useFound(key + (kind && `|${kind}`), urlFor(key) + (kind && `&genre=${encodeURIComponent(kind)}`)), per = find ? 6 : 7;
  const pick = (label: string, value: string, all: string[], set: (v: string) => void) => <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{all.map((v) => <option key={v}>{v}</option>)}</select>;
  // Five to begin with: what's on top of the list, but no hour-long sets, they would eat up the tape.
  const start = songs?.filter((t) => !mine.includes(t.id) && t.secs >= 60 && t.secs <= 600).slice(0, 5) ?? [];
  return <>
    <h1>Pick your songs</h1>
    <div className="mk-say"><span>I feel</span>{pick('How you feel', feel, FEELS, (f) => onFeel(f, way))}<span>and want to</span>{pick('What the music should do', way, WAYS, (w) => onFeel(feel, w))}<span>with</span>{pick('Kind of music', genre, [ANY, ...GENRES], setGenre)}</div>
    {find && <label className="mk-f mk-find">Song or artist<input type="search" maxLength={80} autoComplete="off" autoFocus value={q} onChange={(e) => setQ(e.target.value)} /></label>}
    <div className="mk-top"><h2>{word ? 'Found' : moodSongs(mood)}</h2><button type="button" className="soft" disabled={!start.length || left < 60} onClick={() => fill(start)}>Start me off with 5 songs</button></div>
    <List key={key + kind + per} songs={songs} per={per} say={down ? <>Audius didn’t answer. <button type="button" className="mk-link" onClick={retry}>Try again</button></> : !songs ? 'Loading…' : songs.length ? '' : word ? `Nothing found for “${word}”.` : 'Audius has none of these right now. Try another kind of music.'}
      search={<button type="button" className="soft" aria-expanded={find} onClick={() => { setFind(!find); setQ(''); }}>{find ? 'Close the search' : 'Search'}</button>}
      row={(t) => { const has = mine.includes(t.id), no = !has && left >= 0 && t.secs > left, on = playing === t.id; return <li key={t.id}>
        <button type="button" className="mk-play" aria-label={`${on ? 'Stop' : 'Play'} ${t.title}`} aria-pressed={on} onClick={() => play(t.id)}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="currentColor"><path d={on ? 'M4 4h12v12H4z' : 'M6 3.500l10 6.500-10 6.500z'} /></svg></button>
        <div><b>{t.title}</b><span>{t.by ? <a href={`/artist/${t.by.id}`}>{t.artist}</a> : t.artist}, {t.genre}</span></div><time>{len(t.secs)}</time>
        <button type="button" className="soft mk-add" aria-pressed={has} aria-label={has ? `Take ${t.title} off your tape` : `Add ${t.title}`} disabled={no || (!has && left < 0)} onClick={() => add(t)}>{has ? 'On tape' : no ? 'No room' : 'Add'}</button></li>; }} />
    <div className="mk-foot mk-end">{foot}</div>
  </>;
}
function List({ songs, per, say, search, row }: { songs?: Track[]; per: number; say: ReactNode; search: ReactNode; row: (t: Track) => ReactNode }) {
  const { shown, numbers } = usePages(songs ?? [], per), many = (songs?.length ?? per + 1) > per;
  return <><ol className="mk-found" style={many ? { minHeight: per * 59 } : undefined}>{say ? <li className="mk-none">{say}</li> : shown.map(row)}</ol><div className="mk-pages">{numbers}<span />{search}</div></>;
}

/** Recording a message. It's saved in the account as soon as it ends, then it's on the tape like a song. */
function Talk({ left, ready, hushed, onSaved }: { left: number; ready: boolean; hushed: () => void; onSaved: (m: { id: string; secs: number }) => void }) {
  const [kept, setKept] = useState<VoiceTake>(), [state, setState] = useState<'' | 'saving' | string>(''), max = Math.min(60, left), tight = left < 15; // kept: recorded but not saved yet
  const save = async (t: VoiceTake) => {
    setKept(t); setState('saving');
    const r = await api<{ id: string; secs: number }>('POST', '/api/me/voices', { data: await toBase64(t.blob), secs: t.secs });
    if (r.data?.id) { onSaved(r.data); setKept(undefined); setState(''); } else setState(r.error ?? '');
  };
  const { start, stop, recording, secs, err, mic, mics, micId, pick } = useRecorder((t) => void save(t), max);
  const saving = state === 'saving';
  return <div className="mk-talk"><span className="mk-lab">Voice messages (optional)</span>
    <div><button type="button" className={`soft${recording ? ' on' : ''}`} disabled={!recording && (tight || !ready || saving || !!kept)} onClick={() => { if (recording) return stop(); hushed(); void start(); }}><i />{recording ? 'Stop' : 'Record a voice message'}</button>
      <span className="mk-sub" aria-live="polite">{recording ? `Recording, ${len(secs)} of ${len(max)}` : saving ? 'Saving…' : !ready ? '' : tight ? 'Your tape is full. Take off a song to make room.' : left < 60 ? `Up to ${len(left)}. Take off a song for more room.` : `Up to a minute each. ${Math.floor(left / 60)} min left on your tape.`}</span></div>
    {kept && !saving && <p className="mk-err" role="alert">{state} <button type="button" className="mk-link" onClick={() => void save(kept)}>Save it again</button></p>}
    {err && <p className="mk-err" role="alert">{err === 'silent' ? <>We didn’t hear anything{mic && ` from “${mic}”`}. Check that your microphone isn’t muted, then record again.</> : err}</p>}
    {err === 'silent' && mics.length > 1 && <label className="mk-f">Another microphone<select value={mics.some((m) => m.deviceId === micId) ? micId : ''} onChange={(e) => pick(e.target.value)}><option value="">Browser’s choice</option>{mics.map((m) => <option key={m.deviceId} value={m.deviceId}>{m.label}</option>)}</select></label>}
    <p className="mk-sub">Record as many as you like. They count in the 120 minutes. Move them between the songs with the arrows on your tape. By recording, you agree that we keep them with your tape until you delete them. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></p></div>;
}
