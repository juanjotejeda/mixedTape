import { useEffect, useRef, useState, type Ref, useImperativeHandle } from 'react';
import type { Track } from './audius';
import type { Box } from './boxes';
import { mountCrates, type Crates3D } from './crates3d';

export type CratesHandle = { zoom: (by: number) => void };
/** The home: boxes of tapes in 3D. Pointing at a tape lifts it out and plays a bit of it; clicking takes it.
 *  The picture can't be read aloud or tabbed through, so every tape is also a (hidden) button that lifts it when focused. */
export default function Crates({ boxes, phone, locked, onPoint, onPick, onFail, ref }: { boxes: Box[]; phone: boolean; locked: boolean; onPoint: (t: Track | null) => void; onPick: (t: Track) => void; onFail: () => void; ref?: Ref<CratesHandle> }) {
  const host = useRef<HTMLDivElement>(null), three = useRef<Crates3D | null>(null);
  const on = useRef({ onPoint, onPick, onFail }); on.current = { onPoint, onPick, onFail };
  const [cur, setCur] = useState<Track | null>(null);
  const [view, setView] = useState({ box: 0, inside: phone });
  useEffect(() => {
    let gone = false;
    setCur(null);
    mountCrates(host.current!, boxes, {
      phone,
      onPoint: (t) => { setCur(t); on.current.onPoint(t); },
      onPick: (t) => on.current.onPick(t),
      onView: (box, inside) => setView((v) => (v.box === box && v.inside === inside ? v : { box, inside })),
    }).then((c) => { if (gone) c.dispose(); else { three.current = c; if (import.meta.env.DEV || location.hostname === 'localhost') (window as unknown as { crates?: Crates3D }).crates = c; } }, () => { if (!gone) on.current.onFail(); });
    return () => { gone = true; three.current?.dispose(); three.current = null; on.current.onPoint(null); };
  }, [boxes, phone]);
  useImperativeHandle(ref, () => ({ zoom: (by) => three.current?.zoom(by) }), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !locked) three.current?.zoom(-1); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [locked]);

  const n = boxes.length;
  return (
    <div className="crates" inert={locked}>
      <div className="crates-3d" ref={host} />
      {phone && n > 1 && <div className="crates-nav">
        <button type="button" aria-label="Previous box" disabled={view.box === 0} onClick={() => three.current?.go(view.box - 1)}>‹</button>
        <span>{boxes[view.box]?.name}</span>
        <button type="button" aria-label="Next box" disabled={view.box === n - 1} onClick={() => three.current?.go(view.box + 1)}>›</button>
      </div>}
      {!phone && <p className={`crates-say${cur && view.inside ? ' sr' : ''}`}>{cur ? <><b>{cur.title}</b> by {cur.artist}</> : view.inside ? 'Click a tape to play it in the cassette player' : 'Click a box to look inside'}</p>}
      {phone && (cur ? <button type="button" className="crates-use" onClick={() => { const t = cur; three.current?.point(null); onPick(t); }}>Play this tape</button> : <p className="crates-say">Slide over the tapes, then play one</p>)}
      <ul className="sr">
        {boxes.flatMap((b, bi) => b.tracks.map((t, i) => {
          const at = boxes.slice(0, bi).reduce((s, x) => s + x.tracks.length, 0) + i;
          return <li key={`${bi}:${t.id}`}><button type="button" onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) three.current?.point(at); }} onBlur={() => three.current?.point(null)} onClick={() => onPick(t)}>{t.title} by {t.artist}, in {b.name}. Open</button></li>;
        }))}
      </ul>
    </div>
  );
}
