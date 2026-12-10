import { useEffect, useRef, useState } from 'react';
import { getTrack, store, streamUrl, type Track } from '../pile/audius';
import { Case } from '../pile/Case';
import { SHELLS, SLEEVES, type Look } from '../pile/looks';

export type SavedTape = { id: string; trackId: string; sleeve: string; shell: string; words: string; note: string; fromName: string; toName: string; played?: boolean };

export const sleeveHex = (id: string) => SLEEVES.find((s) => s[0] === id)?.[2] ?? SLEEVES[0][2];
export const shellHex = (id: string) => SHELLS.find((s) => s[0] === id)?.[2] ?? SHELLS[0][2];
export const lookOfTape = (t: Pick<SavedTape, 'sleeve' | 'shell' | 'words' | 'toName'>): Look =>
  ({ sl: sleeveHex(t.sleeve), sh: shellHex(t.shell), words: t.words, tape: t.toName ? `For ${t.toName}` : '' });

/** undefined = loading, null = not found. */
export function useTrack(id: string | null) {
  const [t, set] = useState<Track | null | undefined>(id ? store.byId.get(id) : null);
  useEffect(() => { if (id && !store.byId.has(id)) getTrack(store, id).then(set); }, [id]);
  return t;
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
  useEffect(() => {
    const a = (audio.current = new Audio());
    let heard = false;
    a.onplaying = () => { setSounding(true); setEnded(false); if (!heard) { heard = true; first.current?.(); } };
    a.onpause = a.onwaiting = () => setSounding(false);
    a.onended = () => { setPlaying(false); setSounding(false); setEnded(true); };
    a.ontimeupdate = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    return () => { a.pause(); a.removeAttribute('src'); };
  }, []);
  const toggle = () => {
    const a = audio.current!;
    if (playing || !trackId) { a.pause(); setPlaying(false); return; }
    if (!a.src) a.src = streamUrl(trackId);
    a.play().then(() => setPlaying(true), () => setPlaying(false));
    setPlaying(true);
  };
  const stop = () => { audio.current?.pause(); setPlaying(false); };
  return { playing, sounding, ended, progress, toggle, stop };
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
