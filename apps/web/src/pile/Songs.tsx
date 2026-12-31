import { useRef } from 'react';
import { HANDS, inkOn, PAPERS, type Style } from '@mixedtape/shared';
import { SongTools } from '../home/SongTools';
import type { Track } from './audius';

const len = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const chev = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/** A mixtape's songs in order. Clicking one plays it. With `onMove` they can be dragged or moved with the arrows, and with `onRemove` taken off. */
export function Songs({ ids, songs, now, playing, down, onPick, onMove, onRemove }: { ids: string[]; songs: (Track | undefined)[]; now?: string; playing: boolean; down?: boolean; onPick?: (t: Track) => void; onMove?: (from: number, to: number) => void; onRemove?: (i: number) => void }) {
  const drag = useRef<number | null>(null);
  return (
    <ol className="songs">
      {songs.map((t, i) => (
        <li key={ids[i]} aria-current={t && t.id === now ? 'true' : undefined} className={t ? undefined : 'lost'} draggable={!!onMove}
          onDragStart={(e) => { drag.current = i; e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { drag.current = null; }}
          onDragOver={(e) => { if (drag.current === null || !onMove) return; e.preventDefault(); if (drag.current !== i) { onMove(drag.current, i); drag.current = i; } }}>
          <span className="n" aria-hidden="true">{t && t.id === now && playing ? '▶\uFE0E' : i + 1}</span>
          {t && !onPick ? <span className="song"><b>{t.title}</b><span>{t.artist}</span></span> : t && onPick ? <button type="button" className="song" onClick={() => onPick(t)} aria-label={`Play ${t.title} by ${t.artist}`}><b>{t.title}</b><span>{t.artist}</span></button>
            : <span className="song"><b>{down ? 'Couldn’t load this song' : 'This song is no longer on Audius'}</b></span>}
          {t && <span className="len">{len(t.secs)}</span>}
          {t && onPick && !onMove && <a href={t.url} target="_blank" rel="noopener" aria-label={`View ${t.title} on Audius`}>Audius</a>}
          {t && !onMove && <SongTools t={t} />}
          {onMove && onRemove && <span className="tools">
            <button type="button" aria-label={`Move ${t?.title ?? 'song'} up`} disabled={i === 0} onClick={() => onMove(i, i - 1)}>{chev('M6 15l6-6 6 6')}</button>
            <button type="button" aria-label={`Move ${t?.title ?? 'song'} down`} disabled={i === songs.length - 1} onClick={() => onMove(i, i + 1)}>{chev('M6 9l6 6 6-6')}</button>
            <button type="button" aria-label={`Take ${t?.title ?? 'song'} off the tape`} onClick={() => onRemove(i)}>{chev('M7 7l10 10M17 7L7 17')}</button>
          </span>}
        </li>
      ))}
    </ol>
  );
}

/** The back of the case: the title and the songs, written on the sender's paper in their handwriting. */
export function CaseBack({ look, title, sub, children }: { look: Style; title: string; sub: React.ReactNode; children: React.ReactNode }) {
  const hand = HANDS[look.hand];
  return (
    <section className={`caseback ${look.paper}`} aria-label="The songs" style={{ '--paper': PAPERS[look.paper][1], '--ink': inkOn(look.ink, look.paper === 'night'), '--hand': `'${hand.font}', 'Indie Flower', cursive`, '--hs': hand.size } as React.CSSProperties}>
      <h1>{title}</h1>
      <p>{sub}</p>
      {children}
    </section>
  );
}
