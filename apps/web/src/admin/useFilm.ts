// Making a video in this browser: read the song file, show the picture, play it, write the MP4. The admin's page and the artists' page are built on it.
import { useEffect, useRef, useState } from 'react';
import { able, fileName, film, painter, preview, readSong, SONG, type Look, type Paint, type Words } from './film';

export type Made = { id: string; name: string; url: string; file: File };
type Kind = { id: string; name: string; hook: string };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const session = (type: 'playback' | 'auto') => { const n = navigator as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; }; // an iPhone on silent would play nothing

export function useFilm(words: Words, hue: number, look: Look, hook: string, was = 0) {
  const [song, setSong] = useState<AudioBuffer>(), [name, setName] = useState(''), [from, setFrom] = useState(was), [paint, setPaint] = useState<{ it: Paint }>();
  const [busy, setBusy] = useState<'' | 'reading' | 'play' | 'make'>(''), [say, setSay] = useState(''), [made, setMade] = useState<Made[]>([]), [step, setStep] = useState(0), [can, setCan] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null), job = useRef<AbortController>(null);
  const clear = () => setMade((m) => { m.forEach((v) => URL.revokeObjectURL(v.url)); return []; });
  const still = (it: Paint) => canvas.current && it(canvas.current.getContext('2d', { alpha: false })!, 7, hook);
  useEffect(() => { void able().then(setCan, () => setCan(false)); return () => job.current?.abort(); }, []);
  // The picture follows what is typed, a moment later.
  useEffect(() => {
    let gone = false;
    const id = setTimeout(() => void painter(words, hue, look).then((it) => { if (gone) return; setPaint({ it }); still(it); }, () => { if (!gone) setSay('The pictures didn’t load. Reload the page to try again.'); }), 200);
    return () => { gone = true; clearTimeout(id); };
  }, [words.artist, words.title, words.city, hue, look]); // eslint-disable-line react-hooks/exhaustive-deps

  const read = async (file?: File) => {
    if (!file) return;
    clear(); setSay(''); setSong(undefined); setName(file.name); setBusy('reading');
    try {
      const b = await readSong(file);
      if (b.duration < SONG) setSay(`This file is too short. The video needs ${Math.ceil(SONG)} seconds of music.`);
      else { setSong(b); setFrom((f) => Math.min(f, Math.floor(b.duration - SONG))); }
    } catch { setSay('This file can’t be read. MP3, WAV and M4A work.'); }
    setBusy('');
  };
  const start = async (what: 'play' | 'make', go: (stop: AbortSignal) => Promise<void>) => {
    const ctl = job.current = new AbortController(); setBusy(what); setSay('');
    try { await go(ctl.signal); } catch (e) { if (!ctl.signal.aborted) { console.warn(e); setSay(what === 'make' ? 'The video didn’t work. Keep this page open and try again, or make it on a computer.' : 'The preview didn’t work. Try again.'); } }
    setBusy(''); setStep(0); if (paint) still(paint.it);
  };
  const common = (stop: AbortSignal) => ({ canvas: canvas.current!, paint: paint!.it, song: song!, from, stop });
  const play = () => {
    if (busy === 'play') return job.current?.abort();
    session('playback'); const ac = new AudioContext(), awake = ac.resume(), away = () => { if (document.hidden) job.current?.abort(); }; // in the tap itself, or an iPhone stays silent
    document.addEventListener('visibilitychange', away);
    void start('play', async (stop) => { await awake; await preview({ ...common(stop), ac, hook }); }).finally(() => { document.removeEventListener('visibilitychange', away); session('auto'); void ac.close(); });
  };
  /** One video for each of `kinds`. `allow`: asked first; `done`: they exist. */
  const make = (kinds: readonly Kind[], done: () => void, allow?: () => Promise<boolean>) => void start('make', async (stop) => {
    clear();
    const lock = await navigator.wakeLock?.request('screen').catch(() => undefined); // the screen stays on
    try {
      if (allow && !(await allow())) return;
      for (const [i, c] of kinds.entries()) {
        const blob = await film({ ...common(stop), hook: c.hook, told: (share) => setStep((i + share) / kinds.length) }), file = new File([blob], fileName(words, c.id), { type: 'video/mp4' });
        setMade((m) => [...m, { id: c.id, name: c.name, file, url: URL.createObjectURL(file) }]);
      }
      done();
    } finally { void lock?.release(); }
  });
  return { canvas, song, name, from, setFrom, last: song ? Math.max(0, Math.floor(song.duration - SONG)) : 0, busy, say, made, step, can, clear, read, play, make, stop: () => job.current?.abort(), ready: !!song && !!paint && !!words.artist.trim() && !!words.title.trim() };
}

export const save = (v: Made) => {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [v.file] })) return void navigator.share({ files: [v.file] }).catch(() => {}); // phones: "Save Video" puts it in Photos
  const a = document.createElement('a'); a.href = v.url; a.download = v.file.name; a.click();
};
