import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Credits, lookOfTape, Missing, usePlayer, useTape, useTrack } from './common';
import { labelColour } from '@mixedtape/shared';
import { TapePlayer } from './Player';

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
  // The page takes the colour of the tape's label; the usual grey comes back on leaving.
  useEffect(() => {
    if (!tape) return;
    document.body.style.background = labelColour(tape.label);
    return () => { document.body.style.background = ''; };
  }, [tape]);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading your tape…</p></section>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  const back = `/?${new URLSearchParams({ reply: tape.id, to: tape.fromName, from: tape.toName })}`;
  const letter = (
    <div className="letter">
      <p>{tape.note}</p>
    </div>
  );
  return (
    <section className="wrap gift tape">
      <div className="tape-head">
        <h1 className="ttl">{tape.fromName} sent you a song</h1>
        <a className="btn solid" href={back}>Send one back to {tape.fromName}</a>
      </div>
      <TapePlayer look={lookOfTape(tape, t?.title)} player={player} secs={t?.secs ?? 0} note={letter} song={player.inIntro ? `A message from ${tape.fromName}` : t ? `${t.title} · ${t.artist}` : undefined} off={!t} />
      {t ? <Credits t={t} /> : <p className="lede">This song is no longer available.</p>}
      <Report id={tape.id} />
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
