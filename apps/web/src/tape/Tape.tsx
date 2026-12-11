import { useEffect, useState, type FormEvent } from 'react';
import { Credits, lookOfTape, Missing, Preview, usePlayer, useTape, useTrack } from './common';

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
  const player = usePlayer(t?.id, () => count(id, 'played'));
  useEffect(() => { if (tape) count(tape.id, 'opened'); }, [tape]);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading your tape…</p></section>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  const back = `/?${new URLSearchParams({ reply: tape.id, to: tape.fromName, from: tape.toName })}`;
  return (
    <section className="wrap gift">
      <a className="home" href="/">← Back to the pile</a>
      <div className="make-grid">
        <div className="pv">
          {t ? <Preview t={t} look={lookOfTape(tape)} spin={player.sounding} /> : <p className="lede">This song is no longer available.</p>}
          {t && <>
            <button type="button" className="btn solid listen" onClick={player.toggle}>
              {player.playing ? '❚❚ Pause' : player.ended ? '↺ Play again' : '▶ Tap to play'}
            </button>
            <progress className="prog" value={player.progress} max={1} aria-label="How far the song has played" />
            <Credits t={t} />
          </>}
        </div>
        <div className="done">
          <h1 className="ttl">{tape.fromName} sent you a song</h1>
          <div className="letter">
            <div className="hand">Hi {tape.toName},</div>
            <p>{tape.note}</p>
            <div className="hand">— {tape.fromName}</div>
          </div>
          <div className="actions"><a className="btn solid" href={back}>Send one back to {tape.fromName}</a></div>
          <Report id={tape.id} />
        </div>
      </div>
    </section>
  );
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
