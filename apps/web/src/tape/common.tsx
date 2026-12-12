import { useEffect, useRef, useState } from 'react';
import { getTrack, store, streamUrl, type Track } from '../pile/audius';
import { Case } from '../pile/Case';
import { shellOf, type Look } from '../pile/looks';
import { watchSound } from '../pile/sound';
import type { DecorItem } from '@mixedtape/shared';

export type SavedTape = { id: string; trackId: string; sleeve: string; shell: string; words: string; note: string; label?: string; decor?: DecorItem[]; fromName: string; toName: string; played?: boolean };

/** The tape's name goes on the cassette label ("For Sam" until it has one); the case keeps the song title. */
export const lookOfTape = (t: Pick<SavedTape, 'shell' | 'words' | 'toName' | 'decor' | 'label'>): Look =>
  ({ sh: shellOf(t.shell)[0], words: '', tape: t.words || (t.toName ? `For ${t.toName}` : ''), decor: t.decor ?? [], label: t.label });

/** undefined = loading, null = not found. The answer is kept with its id, so a new id reads as loading
 *  (the id arrives with the tape, after the first render), never as "not found". */
export function useTrack(id: string | null) {
  const [got, set] = useState<[string | null, Track | null]>([null, null]);
  useEffect(() => { if (id && !store.byId.has(id)) getTrack(store, id).then((t) => set([id, t])); }, [id]);
  if (!id) return null;
  return store.byId.get(id) ?? (got[0] === id ? got[1] : undefined);
}
export function useTape(id: string | null) {
  const [t, set] = useState<SavedTape | null | undefined>(id ? undefined : null);
  useEffect(() => {
    if (id) fetch(`/api/tapes/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null), () => null).then(set);
  }, [id]);
  return t;
}

/** One audio element per page. The click on Play counts as the go-ahead, so the browser lets it play.
 *  `sounding` is true only while sound actually comes out (not while loading), for the turning reels. */
export function usePlayer(trackId?: string, onFirstPlay?: () => void) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const first = useRef(onFirstPlay);
  first.current = onFirstPlay;
  const [playing, setPlaying] = useState(false);
  const [sounding, setSounding] = useState(false);
  const [ended, setEnded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  useEffect(() => {
    const a = (audio.current = new Audio());
    a.crossOrigin = 'anonymous'; // lets the reels hear when the music starts
    let heard = false;
    a.onplaying = () => { setEnded(false); if (!heard) { heard = true; first.current?.(); } };
    a.onended = () => { setPlaying(false); setEnded(true); };
    const unwatch = watchSound(a, setSounding);
    a.ontimeupdate = () => { setTime(a.currentTime); setProgress(a.duration ? a.currentTime / a.duration : 0); };
    a.ondurationchange = () => setDur(Number.isFinite(a.duration) ? a.duration : 0);
    return () => { unwatch(); a.pause(); a.removeAttribute('src'); };
  }, []);
  const toggle = () => {
    const a = audio.current!;
    if (playing || !trackId) { a.pause(); setPlaying(false); return Promise.resolve(false); }
    if (!a.src) a.src = streamUrl(trackId);
    setPlaying(true);
    return a.play().then(() => { setPlaying(true); return true; }, () => { setPlaying(false); return false; });
  };
  const stop = () => { audio.current?.pause(); setPlaying(false); };
  /** Resolves false when the browser refuses (no tap on the page yet). */
  const play = () => (playing ? Promise.resolve(true) : toggle());
  /** Jump to a second in the song (clamped). Before the first play there is nothing loaded to jump in. */
  const seek = (s: number) => {
    const a = audio.current;
    if (!a?.src || !a.duration) return;
    a.currentTime = Math.min(Math.max(s, 0), a.duration - 0.1);
    setTime(a.currentTime);
  };
  return { playing, sounding, ended, progress, time, dur, toggle, stop, play, seek };
}

export function Preview({ t, look, spin }: { t: Track; look: Look; spin?: boolean }) {
  return <div className={`stage reels${spin ? ' on' : ''}`} style={{ '--k': 1.3 } as React.CSSProperties}><div className="lift"><Case t={t} look={look} out /></div></div>;
}

export function Credits({ t }: { t: Track }) {
  return (
    <p className="credits">
      “{t.title}” by <a href={t.url} target="_blank" rel="noopener">{t.artist} on Audius</a> · © {t.artist}. Music used under the Audius Open Music License.{' '}
      <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">API Terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">Audius Privacy Policy</a>
    </p>
  );
}

export const Missing = ({ what }: { what: string }) => (
  <section className="wrap"><h1>{what}</h1><p className="lede"><a href="/">Go to the pile</a></p></section>
);
