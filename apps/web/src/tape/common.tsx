import { useEffect, useRef, useState } from 'react';
import { getTrack, store, streamUrl, type Track } from '../pile/audius';
import { Case } from '../pile/Case';
import { shellOf, type Look } from '../pile/looks';
import { readable, useCoverPalette } from '../pile/palette';
import { levels, watchSound, whenReady } from '../pile/sound';
import { labelColour, type DecorItem, type Msg, type Style } from '@mixedtape/shared';

export type SavedTape = { id: string; trackId: string; tracks?: string[]; public?: boolean; sleeve: string; shell: string; words: string; note: string; label?: string; hue?: number | null; clear?: number | null; sticker?: boolean; style?: Style | null; decor?: DecorItem[]; fromName: string; madeBy?: string | null; toName: string; played?: boolean; voice?: number | null; voices?: Msg[] };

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
 *  audio element switches from one to the other, so phones keep playing without another tap.
 *  On a mixtape, `onEnd` moves on to the next song and gives its id (none: the tape is over). `urlOf`: where a song or voice message is played from. */
export function usePlayer(trackId?: string, onFirstPlay?: () => void, intro?: { url: string; secs: number }, onEnd?: () => string | undefined, urlOf = streamUrl) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const first = useRef(onFirstPlay);
  first.current = onFirstPlay;
  const over = useRef(onEnd);
  over.current = onEnd;
  const from = useRef(urlOf); from.current = urlOf;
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
  const [buffering, setBuffering] = useState(false);
  // A newer load (a reload, a skip) cancels the play before it: that's not a failure, the tape keeps playing.
  const failed = (e?: { name?: string }) => { if (e?.name !== 'AbortError') setPlaying(false); };
  const go = (p: 'intro' | 'song') => { part.current = p; setInIntro(p === 'intro'); };
  // The voice message is small (about 360 KB a minute), so it downloads whole as soon as the page opens: phones fetch
  // nothing before the tap, and on a weak signal a message streamed in pieces can stall. Until it's here, stream it.
  const voice = useRef<string | null>(null);
  useEffect(() => {
    if (!intro?.url) return;
    let url: string | null = null, gone = false;
    fetch(intro.url).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b && !gone) voice.current = url = URL.createObjectURL(b); }, () => {});
    return () => { gone = true; voice.current = null; if (url) URL.revokeObjectURL(url); };
  }, [intro?.url]);
  const srcOf = (p: 'intro' | 'song') => (p === 'intro' ? voice.current ?? live.current.intro!.url : from.current(live.current.trackId!));
  // The voice arrives with the tape, after the page starts: a tape that hasn't started yet begins with it.
  useEffect(() => {
    const a = audio.current;
    if (intro && a && !a.src) go('intro');
  }, [intro?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = (audio.current = new Audio());
    a.crossOrigin = 'anonymous'; // lets the reels hear when the music starts
    let heard = false;
    // Weak signal: a tape that should be playing but hasn't moved for 2 s says LOADING; after 10 s, or 1.5 s after a
    // failed download, it loads again from the same second (up to 3 times; a voice message that still won't come
    // skips to the song). Checked by the clock, since browsers don't always say when they're stuck on a first load.
    let tries = 0, retry = 0, last = -1, still = 0;
    const calm = () => { clearTimeout(retry); still = 0; setBuffering(false); };
    const next = () => {
      const id = over.current?.();
      if (id) { live.current.trackId = id; a.src = srcOf('song'); void a.play().catch(failed); }
      return !!id;
    };
    const reload = () => {
      calm();
      if (!live.current.playing) return;
      if (++tries > 3) {
        tries = 0;
        if (part.current === 'intro' && live.current.trackId) { go('song'); a.src = srcOf('song'); void a.play().catch(failed); }
        else if (!next()) setPlaying(false);
        return;
      }
      const at = a.currentTime;
      setBuffering(true);
      a.src = srcOf(part.current);
      if (at) a.addEventListener('loadedmetadata', () => { a.currentTime = at; }, { once: true });
      void a.play().catch(() => {});
    };
    const clock = window.setInterval(() => {
      if (!live.current.playing || a.currentTime !== last) { last = a.currentTime; still = 0; setBuffering(false); return; }
      if (++still >= 2) setBuffering(true);
      if (still >= 10) reload();
    }, 1000);
    a.onerror = () => { if (a.getAttribute('src')) { clearTimeout(retry); retry = window.setTimeout(reload, 1500); } };
    a.onplaying = () => {
      calm(); tries = 0;
      setEnded(false);
      if (!heard && part.current === 'song') { heard = true; first.current?.(); }
    };
    a.onended = () => {
      if (part.current === 'intro' && live.current.trackId) { go('song'); a.src = srcOf('song'); void a.play().catch(failed); return; }
      if (next()) return;
      setPlaying(false); setEnded(true);
    };
    const unwatch = watchSound(a, setSounding);
    a.ontimeupdate = () => setTime((part.current === 'song' ? live.current.lead : 0) + a.currentTime);
    a.ondurationchange = () => { if (part.current === 'song') setSongDur(Number.isFinite(a.duration) ? a.duration : 0); };
    return () => { clearTimeout(retry); clearInterval(clock); unwatch(); a.pause(); a.removeAttribute('src'); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => {
    const a = audio.current!;
    if (playing || !trackId) { a.pause(); setPlaying(false); return Promise.resolve(false); }
    if (!a.src) a.src = srcOf(part.current);
    setPlaying(true);
    return a.play().then(() => { setPlaying(true); return true; }, (e) => { failed(e); return e?.name === 'AbortError'; });
  };
  /** Another song of the mixtape, from its start; `on`: playing (else it waits, wound to there). */
  const load = (id: string, on: boolean) => {
    const a = audio.current!;
    live.current.trackId = id; go('song'); setTime(0); setEnded(false);
    a.src = srcOf('song');
    if (on) { setPlaying(true); void a.play().catch(failed); }
  };
  const stop = () => { audio.current?.pause(); setPlaying(false); };
  /** Asks the browser whether sound may start, without a note of it playing (resolves false: needs a tap first). Then loads the music. */
  const probe = () => {
    const a = audio.current!;
    if (!live.current.trackId) return Promise.resolve(false);
    if (!a.src) a.src = srcOf(part.current);
    const p = a.play(); a.pause();
    return p.then(() => true, (e) => e?.name !== 'NotAllowedError').then((ok) => { if (ok) void whenReady(a, 0); return ok; });
  };
  /** Starts once enough has loaded to play through (at most `ms` of waiting). */
  const playReady = (ms?: number) => whenReady(audio.current!, ms).then(play);
  /** Resolves false when the browser refuses (no tap on the page yet). */
  const play = () => (live.current.playing ? Promise.resolve(true) : toggle()); // live: callers may hold an older render's play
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
      if (on) void a.play().catch(failed);
      return;
    }
    a.currentTime = at;
  };
  const dur = songDur ? lead + songDur : 0;
  return { playing, sounding, buffering, ended, progress: dur ? time / dur : 0, time, dur, lead, inIntro, toggle, stop, play, seek, load, probe, playReady, levels: () => (audio.current ? levels(audio.current) : null) };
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
  <section className="wrap"><h1>{what}</h1><p className="lede"><a href="/">Go to the home page</a></p></section>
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
