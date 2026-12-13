import { useEffect, useRef, useState } from 'react';
import { getTrack, store, streamUrl, type Track } from '../pile/audius';
import { Case } from '../pile/Case';
import { shellOf, type Look } from '../pile/looks';
import { readable, useCoverPalette } from '../pile/palette';
import { watchSound } from '../pile/sound';
import { labelColour, type DecorItem } from '@mixedtape/shared';

export type SavedTape = { id: string; trackId: string; sleeve: string; shell: string; words: string; note: string; label?: string; decor?: DecorItem[]; fromName: string; toName: string; played?: boolean; voice?: number | null };

/** The tape's name goes on the cassette label: the song's title until the sender names it. */
export const lookOfTape = (t: Pick<SavedTape, 'shell' | 'words' | 'toName' | 'decor' | 'label'>, song?: string): Look =>
  ({ sh: t.shell === 'cover' ? 'cover' : shellOf(t.shell)[0], words: '', tape: t.words || song || (t.toName ? `For ${t.toName}` : ''), decor: t.decor ?? [], label: t.label });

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
 *  `sounding` is true only while sound actually comes out (not while loading), for the turning reels.
 *  With an `intro` (a voice message), the tape is the voice then the song, with one clock: the same
 *  audio element switches from one to the other, so phones keep playing without another tap. */
export function usePlayer(trackId?: string, onFirstPlay?: () => void, intro?: { url: string; secs: number }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const first = useRef(onFirstPlay);
  first.current = onFirstPlay;
  const lead = intro?.secs ?? 0; // seconds of voice before the song
  const live = useRef({ trackId, intro, lead, playing: false });
  const part = useRef<'intro' | 'song'>(intro ? 'intro' : 'song');
  const [inIntro, setInIntro] = useState(!!intro);
  const [playing, setPlaying] = useState(false);
  const [sounding, setSounding] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [songDur, setSongDur] = useState(0);
  live.current = { trackId, intro, lead, playing };
  const go = (p: 'intro' | 'song') => { part.current = p; setInIntro(p === 'intro'); };
  const srcOf = (p: 'intro' | 'song') => (p === 'intro' ? live.current.intro!.url : streamUrl(live.current.trackId!));
  // The voice arrives with the tape, after the page starts: a tape that hasn't started yet begins with it.
  useEffect(() => {
    const a = audio.current;
    if (intro && a && !a.src) go('intro');
  }, [intro?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = (audio.current = new Audio());
    a.crossOrigin = 'anonymous'; // lets the reels hear when the music starts
    let heard = false;
    a.onplaying = () => { setEnded(false); if (!heard && part.current === 'song') { heard = true; first.current?.(); } };
    a.onended = () => {
      if (part.current === 'intro' && live.current.trackId) { go('song'); a.src = srcOf('song'); void a.play().catch(() => setPlaying(false)); return; }
      setPlaying(false); setEnded(true);
    };
    const unwatch = watchSound(a, setSounding);
    a.ontimeupdate = () => setTime((part.current === 'song' ? live.current.lead : 0) + a.currentTime);
    a.ondurationchange = () => { if (part.current === 'song') setSongDur(Number.isFinite(a.duration) ? a.duration : 0); };
    return () => { unwatch(); a.pause(); a.removeAttribute('src'); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => {
    const a = audio.current!;
    if (playing || !trackId) { a.pause(); setPlaying(false); return Promise.resolve(false); }
    if (!a.src) a.src = srcOf(part.current);
    setPlaying(true);
    return a.play().then(() => { setPlaying(true); return true; }, () => { setPlaying(false); return false; });
  };
  const stop = () => { audio.current?.pause(); setPlaying(false); };
  /** Resolves false when the browser refuses (no tap on the page yet). */
  const play = () => (playing ? Promise.resolve(true) : toggle());
  /** Jump to a second on the whole tape (voice + song), clamped. Crossing the start of the song switches the sound. */
  const seek = (s: number) => {
    const a = audio.current;
    const { trackId: id, intro: v, lead: l } = live.current;
    const on = !!a && !a.paused; // FF/REW pause first, so this is what's really happening
    if (!a || !id) return;
    const total = l + (songDur || 0);
    s = Math.max(0, total ? Math.min(s, total - 0.1) : s);
    const p = v && s < l ? 'intro' : 'song';
    const at = p === 'intro' ? s : s - l;
    setTime(s);
    if (p !== part.current || !a.src) {
      go(p);
      a.src = srcOf(p);
      a.addEventListener('loadedmetadata', () => { a.currentTime = at; }, { once: true });
      if (on) void a.play().catch(() => setPlaying(false));
      return;
    }
    a.currentTime = at;
  };
  const dur = songDur ? lead + songDur : 0;
  return { playing, sounding, ended, progress: dur ? time / dur : 0, time, dur, lead, inIntro, toggle, stop, play, seek };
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

/** The page takes the colour of the tape's label (no label: the usual grey, which also comes back on leaving). */
export function usePageColour(label?: string | null) {
  useEffect(() => {
    if (label === undefined || label === null) return;
    document.body.style.background = labelColour(label);
    return () => { document.body.style.background = ''; };
  }, [label]);
}

/** Headlines take the colour of the cassette's face (round the reels) (the cover's when the tape is 'cover'): sets --shell on the page. */
export function useShellColour(shell?: string, art?: string, label?: string) {
  const cover = useCoverPalette(shell === 'cover' ? art : undefined);
  const c = !shell ? undefined : shell === 'cover' ? cover?.[2] : shellOf(shell)[4]; // the face round the reels, like the send button
  useEffect(() => {
    if (!c) return;
    document.body.style.setProperty('--shell', readable(c, labelColour(label))); // darkened if too pale for the page
    return () => { document.body.style.removeProperty('--shell'); };
  }, [c, label]);
}
