// Step 5 of a song: its two videos, made in this browser.
import { useEffect, useRef, useState } from 'react';
import { able, CLIPS, fileName, film, H, painter, preview, readSong, SONG, W, type Paint, type Words } from './film';

type Made = { id: string; name: string; url: string; file: File };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const session = (type: 'playback' | 'auto') => { const n = navigator as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; }; // an iPhone on silent would play nothing

/** `allow` asks the server, right before a video is made, if the song may still have one; `done` says the videos exist. */
export default function Clip({ first, hue, from: was, free, allow, done }: { first: Words; hue: number; from: number; free: boolean; allow: (start: number) => Promise<boolean>; done: (start: number) => void }) {
  const [words, setWords] = useState(first), [song, setSong] = useState<AudioBuffer>(), [name, setName] = useState(''), [from, setFrom] = useState(was), [paint, setPaint] = useState<{ it: Paint }>();
  const [busy, setBusy] = useState<'' | 'reading' | 'play' | 'make'>(''), [say, setSay] = useState(''), [made, setMade] = useState<Made[]>([]), [step, setStep] = useState(0), [can, setCan] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null), job = useRef<AbortController>(null), last = song ? Math.max(0, Math.floor(song.duration - SONG)) : 0;
  const clear = () => setMade((m) => { m.forEach((v) => URL.revokeObjectURL(v.url)); return []; });
  useEffect(() => { void able().then(setCan, () => setCan(false)); return () => job.current?.abort(); }, []);
  // The picture follows what is typed, a moment later.
  useEffect(() => {
    let gone = false;
    const id = setTimeout(() => void painter(words, hue).then((it) => { if (gone) return; setPaint({ it }); it(canvas.current!.getContext('2d', { alpha: false })!, 7, CLIPS[0].hook); }, () => { if (!gone) setSay('The pictures didn’t load. Reload the page to try again.'); }), 300);
    return () => { gone = true; clearTimeout(id); };
  }, [words, hue]);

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
    try { await go(ctl.signal); } catch (e) { if (!ctl.signal.aborted) { console.warn(e); setSay(what === 'make' ? 'The video didn’t work. Keep this page open and try again, or make it on your computer.' : 'The preview didn’t work. Try again.'); } }
    setBusy(''); setStep(0); if (canvas.current) paint?.it(canvas.current.getContext('2d', { alpha: false })!, 7, CLIPS[0].hook);
  };
  const common = (stop: AbortSignal) => ({ canvas: canvas.current!, paint: paint!.it, song: song!, from, stop });
  const play = () => {
    if (busy === 'play') return job.current?.abort();
    session('playback'); const ac = new AudioContext(), awake = ac.resume(), away = () => { if (document.hidden) job.current?.abort(); }; // in the tap itself, or an iPhone stays silent
    document.addEventListener('visibilitychange', away);
    void start('play', async (stop) => { await awake; await preview({ ...common(stop), ac, hook: CLIPS[0].hook }); }).finally(() => { document.removeEventListener('visibilitychange', away); session('auto'); void ac.close(); });
  };
  const make = () => void start('make', async (stop) => {
    clear();
    const lock = await navigator.wakeLock?.request('screen').catch(() => undefined); // the screen stays on
    try {
      if (!(await allow(from))) return;
      for (const [i, c] of CLIPS.entries()) {
        const blob = await film({ ...common(stop), hook: c.hook, told: (share) => setStep((i + share) / CLIPS.length) }), file = new File([blob], fileName(words, c.id), { type: 'video/mp4' });
        setMade((m) => [...m, { id: c.id, name: c.name, file, url: URL.createObjectURL(file) }]);
      }
      done(from);
    } finally { void lock?.release(); }
  });
  const save = (v: Made) => {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [v.file] })) return void navigator.share({ files: [v.file] }).catch(() => {}); // phones: "Save Video" puts it in Photos
    const a = document.createElement('a'); a.href = v.url; a.download = v.file.name; a.click();
  };
  const set = (p: Partial<Words>) => { clear(); setWords({ ...words, ...p }); }, off = !!busy, ready = !!song && !!paint && !!words.artist.trim() && !!words.title.trim();
  if (!can) return <p>This browser can’t make MP4 videos. Update it, or open this page in Chrome on a computer.</p>;
  return <div className="pr-clip">
    <canvas ref={canvas} width={W} height={H} role="img" aria-label="Preview of the video" />
    <div className="pr-form">
      <div><label htmlFor="clip-file">The song file the artist sent you</label><div className="pr-row"><input id="clip-file" className="pr-file" type="file" accept="audio/*,.mp3,.wav,.m4a" disabled={off} onChange={(e) => void read(e.target.files?.[0])} /><label htmlFor="clip-file" className="ad-btn">{song ? 'Choose another file' : 'Choose the file'}</label><span className="ad-dim">{busy === 'reading' ? 'Reading…' : name}</span></div><p className="ad-dim">It stays on this device and isn’t uploaded.</p></div>
      {song && <label>The music starts at {clock(from)}<input type="range" min={0} max={last} step={1} value={from} disabled={off} aria-valuetext={clock(from)} onChange={(e) => { clear(); setFrom(+e.target.value); }} /></label>}
      <label>Artist<input maxLength={80} value={words.artist} disabled={off} onChange={(e) => set({ artist: e.target.value })} /></label>
      <label>Song<input maxLength={120} value={words.title} disabled={off} onChange={(e) => set({ title: e.target.value })} /></label>
      <label>City<input maxLength={60} value={words.city} disabled={off} placeholder="Leave empty if you don’t know it" onChange={(e) => set({ city: e.target.value })} /></label>
      <div className="pr-row"><button type="button" className="ad-btn" disabled={!ready || (off && busy !== 'play')} onClick={play}>{busy === 'play' ? 'Stop' : 'Play preview'}</button>
        {busy === 'make' ? <button type="button" className="ad-btn" onClick={() => job.current?.abort()}>Cancel</button> : <button type="button" className="ad-btn go" disabled={!ready || off} onClick={make}>{made.length ? 'Make them again' : 'Make both videos'}</button>}</div>
      <p role="status">{busy === 'make' ? `Making the videos, ${Math.round(step * 100)}%. Keep this page open.` : say}</p>
      {made.length > 0 && <div className="pr-two">{made.map((v) => <figure key={v.id}><figcaption>{v.name}</figcaption><video src={v.url} controls playsInline preload="metadata" /><button type="button" className="ad-btn go" onClick={() => save(v)}>Save video</button></figure>)}</div>}
      {made.length > 0 && <p className="ad-dim">Save them now: they’re gone when you leave this page. In your post, write the artist’s name and profile link{free ? ', and the license: CC BY' : ''}.</p>}
    </div>
  </div>;
}
