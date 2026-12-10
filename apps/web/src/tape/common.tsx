import { useEffect, useRef, useState } from 'react';
import { getTrack, store, streamUrl, type Track } from '../pile/audius';
import { Case } from '../pile/Case';
import { SHELLS, SLEEVES, type Look } from '../pile/looks';

export type SavedTape = { id: string; trackId: string; sleeve: string; shell: string; words: string; note: string; fromName: string; toName: string };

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

/** One audio element per page. The click on Listen counts as the go-ahead, so the browser lets it play. */
export function usePlayer(trackId?: string) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const a = (audio.current = new Audio());
    a.onended = () => setPlaying(false);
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
  return { playing, toggle, stop };
}

export function Preview({ t, look }: { t: Track; look: Look }) {
  return <div className="stage" style={{ '--k': 1.3 } as React.CSSProperties}><div className="lift"><Case t={t} look={look} out /></div></div>;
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
