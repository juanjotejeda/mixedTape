import { useEffect, useRef, type Ref, useImperativeHandle } from 'react';
import type { Track } from './audius';
import type { Box } from './boxes';
import { mountCrates, type Crates3D } from './crates3d';

export type CratesHandle = { zoom: (by: number) => void; take: Crates3D['take'] };
/** The home: boxes of tapes in 3D. Passing over a tape raises it a little; clicking it plays it in the cassette player.
 *  The picture can't be read aloud or tabbed through, so every tape is also a (hidden) button that raises it when focused. */
export default function Crates({ boxes, locked, onPick, onFail, ref }: { boxes: Box[]; locked: boolean; onPick: (t: Track) => void; onFail: () => void; ref?: Ref<CratesHandle> }) {
  const host = useRef<HTMLDivElement>(null), three = useRef<Crates3D | null>(null);
  const on = useRef({ onPick, onFail }); on.current = { onPick, onFail };
  useEffect(() => {
    let gone = false;
    mountCrates(host.current!, boxes, {
      onPick: (t) => on.current.onPick(t),
    }).then((c) => { if (gone) c.dispose(); else { three.current = c; if (import.meta.env.DEV || location.hostname === 'localhost') (window as unknown as { crates?: Crates3D }).crates = c; } }, () => { if (!gone) on.current.onFail(); });
    return () => { gone = true; three.current?.dispose(); three.current = null; };
  }, [boxes]);
  useImperativeHandle(ref, () => ({ zoom: (by) => three.current?.zoom(by), take: (t) => three.current?.take(t) ?? null }), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !locked) three.current?.zoom(-1); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [locked]);

  return (
    <div className="crates" inert={locked}>
      <div className="crates-3d" ref={host} />
      <ul className="sr">
        {boxes.flatMap((b, bi) => b.tracks.map((t, i) => {
          const at = boxes.slice(0, bi).reduce((s, x) => s + x.tracks.length, 0) + i;
          return <li key={`${bi}:${t.id}`}><button type="button" onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) three.current?.point(at); }} onBlur={() => three.current?.point(null)} onClick={() => onPick(t)}>{t.title} by {t.artist}, in {b.name}. Open</button></li>;
        }))}
      </ul>
    </div>
  );
}
