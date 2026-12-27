import { useEffect, useRef, useState, type Ref, useImperativeHandle } from 'react';
import type { Track } from './audius';
import type { Box } from './boxes';
import { mountCrates, type Crates3D } from './crates3d';
import type { Key } from './deck3d';

export type CratesHandle = { zoom: (by: number) => void };
/** The tape in the player on the floor (computers), and what to do with it. */
export type Floor = { t: Track | null; playing: boolean; turning: boolean; wind: 'ff' | 'rw' | null; onKey: (k: Key) => void; onBack: () => void; children: React.ReactNode };
const KEYS: [Key, string][] = [['rw', 'Back 15 seconds'], ['ff', 'Skip ahead 15 seconds'], ['stop', 'Stop'], ['play', 'Play']];
/** The home: boxes of tapes in 3D. Passing over a tape raises it a little; clicking it plays it: in the player on the floor, or on phones in the big one.
 *  The picture can't be read aloud or tabbed through, so every tape is also a (hidden) button that raises it when focused. */
export default function Crates({ boxes, phone, locked, onPick, onFail, floor, ref }: { boxes: Box[]; phone: boolean; locked: boolean; floor: Floor; onPick: (t: Track, ms: number) => void; onFail: () => void; ref?: Ref<CratesHandle> }) {
  const host = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null), three = useRef<Crates3D | null>(null);
  const on = useRef({ onPick, onFail, floor }); on.current = { onPick, onFail, floor };
  const [tip, setTip] = useState(false), tipTimer = useRef(0); // REC was pressed: recording comes on the next step
  const [view, setView] = useState({ box: 0, inside: phone });
  useEffect(() => {
    let gone = false;
    mountCrates(host.current!, boxes, {
      phone,
      onPick: (t, ms) => { setTip(false); on.current.onPick(t, ms); },
      onKey: (k) => { if (k !== 'rec') return on.current.floor.onKey(k); setTip(true); clearTimeout(tipTimer.current); tipTimer.current = window.setTimeout(() => setTip(false), 2500); },
      onBack: () => on.current.floor.onBack(),
      onUnder: (x, y) => { if (under.current) under.current.style.translate = `calc(${x.toFixed(1)}px - 50%) ${y.toFixed(1)}px`; },
      onView: (box, inside) => setView((v) => (v.box === box && v.inside === inside ? v : { box, inside })),
    }).then((c) => { if (gone) c.dispose(); else { three.current = c; c.deck(on.current.floor); if (import.meta.env.DEV || location.hostname === 'localhost') (window as unknown as { crates?: Crates3D }).crates = c; } }, () => { if (!gone) on.current.onFail(); });
    return () => { gone = true; three.current?.dispose(); three.current = null; };
  }, [boxes, phone]);
  useEffect(() => three.current?.deck(floor), [floor.playing, floor.turning, floor.wind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(tipTimer.current), []);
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
      <p className="crates-say">{tip ? 'Record your message on the next step' : `${phone ? 'Tap' : 'Click'} a tape to play it`}</p>
      {!phone && <div className="floor-under" ref={under} hidden={!floor.t}>{floor.children}</div>}
      {!phone && floor.t && <div className="sr" role="group" aria-label={`Cassette player: ${floor.t.title} by ${floor.t.artist}`}>
        {KEYS.map(([k, name]) => <button key={k} type="button" aria-pressed={k === 'play' ? floor.playing : undefined} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) three.current?.focusKey(k); }} onBlur={() => three.current?.focusKey()} onClick={() => floor.onKey(k)}>{name}</button>)}
        <button type="button" onClick={() => three.current?.back()}>Put the tape back</button>
      </div>}
      <ul className="sr">
        {boxes.flatMap((b, bi) => b.tracks.map((t, i) => {
          const at = boxes.slice(0, bi).reduce((s, x) => s + x.tracks.length, 0) + i;
          return <li key={`${bi}:${t.id}`}><button type="button" onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) three.current?.point(at); }} onBlur={() => three.current?.point(null)} onClick={() => (three.current ? three.current.pick(at) : onPick(t, 0))}>{t.title} by {t.artist}, in {b.name}. Play</button></li>;
        }))}
      </ul>
    </div>
  );
}
