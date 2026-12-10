import { Credits, lookOfTape, Missing, Preview, usePlayer, useTape, useTrack } from './common';

// What the friend sees. Part 3 adds "Send one back" and the play counts.
export function TapePage({ id }: { id: string }) {
  const tape = useTape(id);
  const t = useTrack(tape?.trackId ?? null);
  const player = usePlayer(t?.id);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading your tape…</p></section>;
  if (!tape) return <Missing what="This tape isn’t here anymore" />;
  return (
    <section className="wrap">
      <div className="eyebrow">MIXEDTAPE</div>
      <h1>{tape.fromName} made you a tape</h1>
      <div className="make-grid">
        <div className="pv">
          {t ? <Preview t={t} look={lookOfTape(tape)} /> : <p className="lede">This song is no longer available.</p>}
          {t && <button type="button" className="btn solid" onClick={player.toggle}>{player.playing ? '■ Stop' : '▶ Play'}</button>}
        </div>
        <div className="done">
          <div className="letter">
            <div className="hand">Hi {tape.toName},</div>
            <p>{tape.note}</p>
            <div className="hand">— {tape.fromName}</div>
          </div>
          {t && <Credits t={t} />}
          <p className="fine"><a href="/">Make your own tape</a></p>
        </div>
      </div>
    </section>
  );
}
