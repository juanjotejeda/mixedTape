import { sentTapes } from '../sentTapes';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { streamUrl, type Track } from '../pile/audius';
import { Cassette } from '../pile/Case';
import { labelFor, useCoverPalette } from '../pile/palette';
import { mins, secsOf, songCount, useTracks } from '../pile/mix';
import { inOrder, PLAIN, talk } from '@mixedtape/shared';
import { CaseBack, Songs } from '../pile/Songs';
import { TapeDeck, type Wind } from '../pile/Pile';
import { SongTools, ToolsAt, useTools } from '../home/SongTools';
import { Mark, Page, Pill, Rail } from '../home/Shell';
import { usePhone } from '../phone';
import { insertAfter, primeSounds } from '../pile/insert';
import cork from './cork.webp';
import { Credits, lookOfTape, Missing, usePlayer, useTape, useTrack } from './common';
import { whirr } from './Player';
import { windMs } from './wind';

const NONE: string[] = [];
const counted = new Set<string>(); // one "opened" and one "played" per page load
export const count = (id: string, type: 'opened' | 'played') => {
  if (counted.has(id + type)) return;
  counted.add(id + type);
  if (sentTapes().some((t) => t.id === id)) return; // its sender having a look isn't the friend playing it
  fetch(`/api/tapes/${encodeURIComponent(id)}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type }), keepalive: true }).catch(() => {});
};

// What the friend sees. Phone first.
export function TapePage({ id }: { id: string }) {
  const tape = useTape(id);
  // A mixtape: its songs, and the one in the player. The cassette wears the first one's cover.
  const ids = tape?.tracks?.length ? tape.tracks : NONE, mix = ids.length > 0;
  const list = useTracks(ids), songs = list.songs.filter((s) => !!s);
  const [nowId, setNow] = useState<string>();
  // What plays, in order: the songs Audius still has, and the voice messages between them (`v:` and the message's id).
  const plays = mix ? inOrder(ids, tape?.voices).filter((x) => x.msg || songs.some((s) => s.id === x.id)).map((x) => x.id) : NONE, cur = nowId ?? plays[0], said = !!cur?.startsWith('v:');
  const winding = useRef(false); // a song was clicked: the tape starts after the winding
  const one = useTrack(tape && !mix ? tape.trackId : null);
  const now = songs.find((s) => s.id === (said ? plays.slice(plays.indexOf(cur)).find((x) => !x.startsWith('v:')) : cur)) ?? songs[0]; // with a message: the song after it
  const t = mix ? now ?? (list.state === 'loading' ? undefined : null) : one;
  const start1 = mix ? t && plays[0] : t?.id; // what the page starts with
  const step = (by: number) => { const to = plays[plays.indexOf(cur) + by]; if (to) setNow(to); return to; };
  const intro = useMemo(() => (tape?.voice && !mix ? { url: `/api/tapes/${encodeURIComponent(tape.id)}/voice`, secs: tape.voice } : undefined), [tape?.id, tape?.voice]);
  // Messages are small, so the one in the player and the next one download whole: on a weak signal, streamed in pieces, they can stall.
  const here = useRef(new Map<string, string>()), msgUrl = (v: string) => `/api/tapes/${encodeURIComponent(id)}/voice?m=${v.slice(2)}`;
  const soon = plays.slice(Math.max(0, plays.indexOf(cur))).filter((x) => x.startsWith('v:')).slice(0, 2).join();
  useEffect(() => { for (const v of soon.split(',')) if (v && !here.current.has(v)) { here.current.set(v, ''); fetch(msgUrl(v)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => here.current.set(v, URL.createObjectURL(b))).catch(() => here.current.delete(v)); } }, [soon]); // eslint-disable-line react-hooks/exhaustive-deps
  const player = usePlayer(mix ? cur : t?.id, () => count(id, 'played'), intro, mix ? () => step(1) : undefined, (x) => (x.startsWith('v:') ? here.current.get(x) || msgUrl(x) : streamUrl(x)));
  useEffect(() => { if (tape) count(tape.id, 'opened'); }, [tape]);
  useEffect(() => primeSounds(), []); // the insert sound is ready before the first tap
  // Play as soon as the page opens. Browsers (iPhones always) refuse sound before the first tap: then the display asks for
  // one, and the first tap or key anywhere starts the tape. That tap is listened for from the start, so a song that is slow
  // to load (its start still pending) also starts on it.
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!t) return;
    // A finished tap ('click') or a key: iPhones don't count a finger landing ('pointerdown') as leave to play sound.
    const kinds = ['click', 'keydown'] as const;
    const on = () => kinds.forEach((k) => addEventListener(k, start, true));
    const off = () => kinds.forEach((k) => removeEventListener(k, start, true));
    // Like the deck at home: the cassette goes in with its clunk, then the tape plays. The sound is started (and held) inside
    // the tap, so iPhones let it carry on after the clunk.
    function begin() {
      return player.probe().then((ok) => {
        if (ok && !gone) {
          insertAfter(0, () => { if (!gone && !winding.current) void player.playReady(); });
        }
        return ok;
      });
    }
    function start() { off(); setWaiting(false); void begin().then((ok) => { if (!ok && !gone) { on(); setWaiting(true); } }); }
    let gone = false;
    on();
    void begin().then((ok) => { if (gone) return; if (ok) off(); else setWaiting(true); });
    return () => { gone = true; off(); };
  }, [start1]); // eslint-disable-line react-hooks/exhaustive-deps
  const phone = usePhone();
  if (tape === undefined || (tape && t === undefined)) return <Page title=""><p className="hm-say">Loading your tape…</p></Page>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  const back = `/songs?${new URLSearchParams({ reply: tape.id })}`;
  return <TapeView tape={tape} t={t} player={player} back={back} phone={phone} waiting={waiting}
    mix={mix ? { ids, songs: list.songs, cover: songs[0], state: list.state, retry: list.retry, at: setNow, step, winding, cur, said, plays } : undefined} />;
}

type Saved = NonNullable<ReturnType<typeof useTape>>;
type Mix = { ids: string[]; songs: (Track | undefined)[]; cover?: Track; state: 'ok' | 'loading' | 'down'; retry: () => void; at: (id: string) => void; winding: React.RefObject<boolean>; step: (by: number) => string | undefined; cur: string; said: boolean; plays: string[] };
type Player = ReturnType<typeof usePlayer>;

/** The deck with the sender's own cassette in it, the note pinned on cork, then the way to send one back.
 *  Phone: stacked, the deck edge to edge. Desktop: the deck beside the cork, the button and report under the cork. */
function TapeView({ tape, t, player, back, phone, waiting, mix }: { mix?: Mix; tape: Saved; t: Track | null | undefined; player: Player; back: string; phone: boolean; waiting: boolean }) {
  const cover = mix ? mix.cover : t;
  const pal = useCoverPalette(cover?.art), { tools, toast } = useTools();
  const look = lookOfTape(tape, tape.forArtist ? t?.artist || 'For you' : cover?.title); // one we made for the song's artist: their name, live from Audius
  const first = useRef<HTMLButtonElement>(null);
  const [wind, setWind] = useState<Wind>(null);
  const timer = useRef(0), resume = useRef(false), live = useRef(player);
  live.current = player;
  // FF / REW skip 15 s like the deck at home: the music stops, the tape whirrs, then carries on.
  const skip = (dir: 'ff' | 'rw') => {
    if (player.playing) { resume.current = true; player.stop(); }
    // A mixtape winds to the next or the previous song or message; back from the first one starts it over.
    if (mix) { const to = mix.step(dir === 'ff' ? 1 : -1) ?? (dir === 'rw' ? mix.cur : undefined); if (to) player.load(to, false); }
    else player.seek(player.time + (dir === 'ff' ? 15 : -15));
    turn(dir, 700);
  };
  const hush = useRef<(() => void) | undefined>(undefined);
  const turn = (dir: 'ff' | 'rw', ms: number) => {
    hush.current?.(); try { hush.current = whirr(dir === 'ff', ms); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setWind(null); if (mix) mix.winding.current = false; if (resume.current) { resume.current = false; void live.current.playReady(); } }, ms);
  };
  // A song or a message clicked in the list: the tape winds to it, further for a song further along, then it plays.
  const pick = (id: string) => {
    const n = mix!.plays.indexOf(id) - mix!.plays.indexOf(mix!.cur);
    if (!n) return void player.play();
    resume.current = true; player.stop(); mix!.at(id);
    player.load(id, false); void player.probe(); // started, and held, inside the tap: iPhones then let it play after the winding
    mix!.winding.current = true; turn(n > 0 ? 'ff' : 'rw', windMs(n));
  };
  const name = tape.fromName;
  const n = mix && t ? `${mix.ids.indexOf(t.id) + 1}/${mix.ids.length} ` : '';
  // Mixtapes are made on computers for now; a phone offers a song instead.
  const own = phone ? { href: '/songs?send=1', text: 'Send a friend a song' } : { href: '/songs?make=1', text: 'Make your own mixtape' };
  const answer = !mix && !tape.forArtist; // a friend sent one song: send one back
  const deck = t && cover ? (
    <TapeDeck t={t} songs={!!mix} playing={player.playing || !!wind} wind={wind} first={first} className={`reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`}
      onToggle={() => { if (wind) { hush.current?.(); clearTimeout(timer.current); setWind(null); if (mix) mix.winding.current = false; resume.current = false; } if (player.playing) player.stop(); else if (!wind) void player.play(); }} onSkip={skip}
      say={waiting ? `TAP ANYWHERE TO PLAY ▶ A TAPE FROM ${name.toUpperCase()}` : player.ended ? (!answer ? (phone ? 'YOUR TURN! SEND A FRIEND A SONG' : 'YOUR TURN! MAKE YOUR OWN MIXTAPE') : `YOUR TURN! SEND ${name.toUpperCase()} A TAPE`) : player.buffering ? 'LOADING…' : player.inIntro || mix?.said ? `A message from ${name}` : mix ? `${n}${t.title} – ${t.artist}` : undefined} recTip={!answer ? own.text : `Send a tape to ${name} with a message`}>
      <div className="slot"><Cassette shell={look.sh} colours={pal} hue={tape.hue ?? undefined} clear={tape.clear} sticker={tape.sticker} dress={tape.style} by={mix && (tape.madeBy ?? tape.fromName)} art={cover.art} words={look.tape} decor={look.decor} label={look.label ?? labelFor(pal)} solo photo /></div>
      <span className="dshade" aria-hidden="true" />
    </TapeDeck>
  ) : <p className="gone">{!mix ? 'This song is no longer available.' : mix.state === 'down' ? <>Audius didn’t answer, so the songs can’t play right now. <button type="button" onClick={mix.retry}>Try again</button></> : 'These songs are no longer on Audius.'}</p>;
  const note = tape.note && (
    <div className="cork">
      <img src={cork} alt="" />
      <div className="paper">
        <Fit text={tape.note} />
        {t && !mix && <p className="aud">“{t.title}” by {t.artist} · <a href={t.url} target="_blank" rel="noopener">View on Audius</a> · <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a></p>}
      </div>
    </div>
  );
  const have = mix?.songs.filter((s) => !!s) ?? [];
  const tracks = mix && (
    <CaseBack look={tape.style ?? PLAIN} title={tape.words} sub={<>by {tape.madeBy ?? name}{tape.toName && `, for ${tape.toName}`}{tape.madeBy && `, sent by ${name}`} · {songCount(mix.ids.length)}{have.length > 0 && `, ${mins(secsOf(have) + talk(tape.voices))} min`}</>}>
      <Songs ids={mix.ids} songs={mix.songs} voices={tape.voices} by={name} now={t ? mix.cur : undefined} playing={player.playing || !!wind} down={mix.state === 'down'} onPick={pick} />
    </CaseBack>
  );
  const foot = (<>
    <Pill href={!answer ? own.href : back}>{!answer ? own.text : `Send ${name} a tape`}</Pill>
    {mix && <p className="credits">Music streams from Audius under the Open Music License. <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Audius Privacy Policy</a></p>}
    {!mix && !tape.note && t && <Credits t={t} />}
    <Report id={tape.id} />
  </>);
  return <ToolsAt value={tools}><div className="hm rcv"><div className="hm-page"><Mark /><Rail />
    <section className="hm-deck" aria-label="Player">
      <p className="hm-by">{mix ? `A mixtape by ${tape.madeBy ?? name}` : `From ${name}`}{tape.toName && `, for ${tape.toName}`}</p>
      <h1>{tape.words || cover?.title || 'A tape for you'}</h1>
      <div className="m-deck">{deck}</div>
      {t && !mix?.said && <SongTools t={t} words />}
    </section>
    <main>{note}{tracks}<div className="foot2">{foot}</div></main>
  </div></div>{toast}</ToolsAt>;
}

/** The note in handwriting, as big as fits on the paper (down to a readable size; past that it scrolls). */
function Fit({ text }: { text: string }) {
  const p = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = p.current!;
    const fit = () => { if (!el.clientWidth) return; let s = 6.4; do { el.style.fontSize = `${s}cqw`; s -= 0.2; } while (el.scrollHeight > el.clientHeight + 1 && s >= 3.4); };
    void document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit); ro.observe(el.parentElement!); // also runs once now, and again whenever the paper changes size
    return () => ro.disconnect();
  }, [text]);
  return <p ref={p} className="hand">{text}</p>;
}

export function Report({ id }: { id: string }) {
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  async function send(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    const r = await fetch(`/api/tapes/${encodeURIComponent(id)}/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason }) }).catch(() => null);
    setState(r?.ok ? 'sent' : 'error');
  }
  if (state === 'sent') return <p className="credits">Thanks. We’ll look at this tape.</p>;
  return (
    <details className="report">
      <summary>Report this tape</summary>
      <form onSubmit={send}>
        <label className="f">What’s wrong with it?<textarea maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        {state === 'error' && <p className="err" role="alert">Couldn’t send. Try again later.</p>}
        <div className="actions"><button type="submit" className="btn ghost" disabled={state === 'busy'}>Send report</button></div>
      </form>
    </details>
  );
}
