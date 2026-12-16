import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Track } from '../pile/audius';
import { Cassette } from '../pile/Case';
import { labelFor, useCoverPalette } from '../pile/palette';
import { TapeDeck, usePhone, type Wind } from '../pile/Pile';
import cork from './cork.webp';
import { Credits, lookOfTape, Missing, usePageColour, useShellColour, usePlayer, useTape, useTrack } from './common';
import { TapePlayer, whirr } from './Player';

const counted = new Set<string>(); // one "opened" and one "played" per page load
const count = (id: string, type: 'opened' | 'played') => {
  if (counted.has(id + type)) return;
  counted.add(id + type);
  fetch(`/api/tapes/${encodeURIComponent(id)}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type }), keepalive: true }).catch(() => {});
};

// What the friend sees. Phone first.
export function TapePage({ id }: { id: string }) {
  const tape = useTape(id);
  const t = useTrack(tape?.trackId ?? null);
  const intro = useMemo(() => (tape?.voice ? { url: `/api/tapes/${encodeURIComponent(tape.id)}/voice`, secs: tape.voice } : undefined), [tape?.id, tape?.voice]);
  const player = usePlayer(t?.id, () => count(id, 'played'), intro);
  useEffect(() => { if (tape) count(tape.id, 'opened'); }, [tape]);
  // Play as soon as the page opens. Browsers refuse sound before the first tap, so then the first tap or key anywhere starts it.
  useEffect(() => {
    if (!t) return;
    const kinds = ['pointerdown', 'keydown'] as const;
    const off = () => kinds.forEach((k) => removeEventListener(k, start, true));
    function start() { off(); void player.play(); }
    let gone = false;
    void player.play().then((ok) => { if (!ok && !gone) kinds.forEach((k) => addEventListener(k, start, true)); });
    return () => { gone = true; off(); };
  }, [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const phone = usePhone();
  usePageColour(phone ? null : tape ? tape.label ?? '' : undefined); // phones: black, like the deck
  useShellColour(tape?.shell, t?.art, tape?.label);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading your tape…</p></section>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  const back = `/?${new URLSearchParams({ reply: tape.id, to: tape.fromName, from: tape.toName })}`;
  if (phone) return <PhoneTape tape={tape} t={t} player={player} back={back} />;
  const letter = (
    <div className="letter">
      <p>{tape.note}</p>
    </div>
  );
  return (
    <section className="wrap gift tape">
      <div className="tape-head">
        <h1 className="ttl">{tape.fromName} sent you this song</h1>
        <a className="btn solid" href={back}>Send one back to {tape.fromName}</a>
      </div>
      <TapePlayer look={lookOfTape(tape, t?.title)} art={t?.art} player={player} secs={t?.secs ?? 0} note={tape.note ? letter : null} song={player.inIntro ? `A message from ${tape.fromName}` : t ? `${t.title} · ${t.artist}` : undefined} off={!t} />
      {t ? <Credits t={t} /> : <p className="lede">This song is no longer available.</p>}
      <Report id={tape.id} />
    </section>
  );
}

type Saved = NonNullable<ReturnType<typeof useTape>>;
type Player = ReturnType<typeof usePlayer>;

/** Phone: the deck edge to edge with the sender's own cassette in it, the note pinned on cork, then the way to send one back. */
function PhoneTape({ tape, t, player, back }: { tape: Saved; t: Track | null | undefined; player: Player; back: string }) {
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
  return (
    <div className="rcv m-deck">
      {t ? (
        <TapeDeck t={t} playing={player.playing} wind={wind} first={first} className={`reels${player.sounding ? ' on' : ''}${wind ? ` ${wind}` : ''}`}
          onToggle={() => (player.playing ? player.stop() : void player.play())} onSkip={skip}
          say={player.inIntro ? `A message from ${name}` : undefined} recTip={`Send a tape to ${name} with a message`}>
          <div className="slot"><Cassette shell={look.sh} colours={pal} art={t.art} words={look.tape} decor={look.decor} label={look.label ?? labelFor(pal)} solo photo /></div>
          <span className="dshade" aria-hidden="true" />
        </TapeDeck>
      ) : <p className="gone">This song is no longer available.</p>}
      {tape.note && (
        <div className="cork">
          <img src={cork} alt="" />
          <div className="paper">
            <Fit text={tape.note} />
            {t && <p className="aud">“{t.title}” by {t.artist} · <a href={t.url} target="_blank" rel="noopener">View on Audius</a> · <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a></p>}
          </div>
        </div>
      )}
      <div className="m-foot">
        <a className="btn solid send under-case" href={back}>Send {name} a tape</a>
        {!tape.note && t && <Credits t={t} />}
        <Report id={tape.id} />
      </div>
    </div>
  );
}

/** The note in handwriting, as big as fits on the paper (down to a readable size; past that it scrolls). */
function Fit({ text }: { text: string }) {
  const p = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = p.current!;
    const fit = () => { let s = 6.4; do { el.style.fontSize = `${s}cqw`; s -= 0.2; } while (el.scrollHeight > el.clientHeight + 1 && s >= 3.4); };
    fit(); void document.fonts?.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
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
