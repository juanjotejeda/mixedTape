import { sentTapes } from '../sentTapes';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Track } from '../pile/audius';
import { Cassette } from '../pile/Case';
import { labelFor, useCoverPalette } from '../pile/palette';
import { TapeDeck, usePhone, type Wind, insertAfter, primeSounds } from '../pile/Pile';
import cork from './cork.webp';
import { Credits, lookOfTape, Missing, usePlayer, useTape, useTrack } from './common';
import { whirr } from './Player';

const counted = new Set<string>(); // one "opened" and one "played" per page load
const count = (id: string, type: 'opened' | 'played') => {
  if (counted.has(id + type)) return;
  counted.add(id + type);
  if (sentTapes().some((t) => t.id === id)) return; // its sender having a look isn't the friend playing it
  fetch(`/api/tapes/${encodeURIComponent(id)}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type }), keepalive: true }).catch(() => {});
};

// What the friend sees. Phone first.
export function TapePage({ id }: { id: string }) {
  const tape = useTape(id);
  const t = useTrack(tape?.trackId ?? null);
  const intro = useMemo(() => (tape?.voice ? { url: `/api/tapes/${encodeURIComponent(tape.id)}/voice`, secs: tape.voice } : undefined), [tape?.id, tape?.voice]);
  const player = usePlayer(t?.id, () => count(id, 'played'), intro);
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
          let done = false;
          const go = () => { if (!done && !gone) { done = true; clearTimeout(backup); void player.playReady(); } };
          const backup = window.setTimeout(go, 2500); // the clunk never ended (no Web Audio): play anyway
          insertAfter(0, go);
        }
        return ok;
      });
    }
    function start() { off(); setWaiting(false); void begin().then((ok) => { if (!ok && !gone) { on(); setWaiting(true); } }); }
    let gone = false;
    on();
    void begin().then((ok) => { if (gone) return; if (ok) off(); else setWaiting(true); });
    return () => { gone = true; off(); };
  }, [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const phone = usePhone();
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading your tape…</p></section>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  const back = `/?${new URLSearchParams({ reply: tape.id })}`;
  return <TapeView tape={tape} t={t} player={player} back={back} phone={phone} waiting={waiting} />;
}

type Saved = NonNullable<ReturnType<typeof useTape>>;
type Player = ReturnType<typeof usePlayer>;

/** The deck with the sender's own cassette in it, the note pinned on cork, then the way to send one back.
 *  Phone: stacked, the deck edge to edge. Desktop: the deck beside the cork, the button and report under the cork. */
function TapeView({ tape, t, player, back, phone, waiting }: { tape: Saved; t: Track | null | undefined; player: Player; back: string; phone: boolean; waiting: boolean }) {
  const pal = useCoverPalette(t?.art);
  const look = lookOfTape(tape, t?.title);
  const first = useRef<HTMLButtonElement>(null);
  const [wind, setWind] = useState<Wind>(null);
  const timer = useRef(0), resume = useRef(false), live = useRef(player);
  live.current = player;
  // FF / REW skip 15 s like the deck at home: the music stops, the tape whirrs, then carries on.
  const skip = (dir: 'ff' | 'rw') => {
    if (player.playing) { resume.current = true; player.stop(); }
    player.seek(player.time + (dir === 'ff' ? 15 : -15));
    try { whirr(dir === 'ff'); } catch { /* no Web Audio: skip silently */ }
    setWind(dir); clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setWind(null); if (resume.current) { resume.current = false; void live.current.play(); } }, 700);
  };
  const name = tape.fromName;
  const deck = t ? (
    <TapeDeck t={t} playing={player.playing} wind={wind} first={first} className={`reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`}
      onToggle={() => (player.playing ? player.stop() : void player.play())} onSkip={skip}
      say={waiting ? `TAP ANYWHERE TO PLAY ▶ A TAPE FROM ${name.toUpperCase()}` : player.ended ? `YOUR TURN! SEND ${name.toUpperCase()} A TAPE` : player.buffering ? 'LOADING…' : player.inIntro ? `A message from ${name}` : undefined} recTip={`Send a tape to ${name} with a message`}>
      <div className="slot"><Cassette shell={look.sh} colours={pal} hue={tape.hue ?? undefined} clear={tape.clear} sticker={tape.sticker} art={t.art} words={look.tape} decor={look.decor} label={look.label ?? labelFor(pal)} solo photo /></div>
      <span className="dshade" aria-hidden="true" />
    </TapeDeck>
  ) : <p className="gone">This song is no longer available.</p>;
  const note = tape.note && (
    <div className="cork">
      <img src={cork} alt="" />
      <div className="paper">
        <Fit text={tape.note} />
        {t && <p className="aud">“{t.title}” by {t.artist} · <a href={t.url} target="_blank" rel="noopener">View on Audius</a> · <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a></p>}
      </div>
    </div>
  );
  const foot = (<>
    <a className="btn solid send under-case" href={back}>Send {name} a tape</a>
    {!tape.note && t && <Credits t={t} />}
    <Report id={tape.id} />
  </>);
  const h1 = <h1 className="sr">A tape for {tape.toName}, from {name}</h1>;
  if (phone) return <div className="rcv m-deck">{h1}{deck}{note}<div className="m-foot">{foot}</div></div>;
  return (
    <div className="rcv m-deck desk">
      {h1}
      <div className="row"><div className="dcol">{deck}</div><div className="side">{note}{foot}</div></div>
    </div>
  );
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

function Report({ id }: { id: string }) {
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
