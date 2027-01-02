// Step 5 of a song: its two videos, made in this browser.
import { useState } from 'react';
import { CLIPS, H, W, type Words } from './film';
import { clock, save, useFilm } from './useFilm';

/** `allow` asks the server, right before a video is made, if the song may still have one; `done` says the videos exist. */
export default function Clip({ first, hue, from: was, free, allow, done }: { first: Words; hue: number; from: number; free: boolean; allow: (start: number) => Promise<boolean>; done: (start: number) => void }) {
  const [words, setWords] = useState(first), { canvas, song, name, from, setFrom, last, busy, say, made, step, can, clear, read, play, make, stop, ready } = useFilm(words, hue, 'dark', CLIPS[0].hook, was);
  const set = (p: Partial<Words>) => { clear(); setWords({ ...words, ...p }); }, off = !!busy;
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
        {busy === 'make' ? <button type="button" className="ad-btn" onClick={stop}>Cancel</button> : <button type="button" className="ad-btn go" disabled={!ready || off} onClick={() => make(CLIPS, () => done(from), () => allow(from))}>{made.length ? 'Make them again' : 'Make both videos'}</button>}</div>
      <p role="status">{busy === 'make' ? `Making the videos, ${Math.round(step * 100)}%. Keep this page open.` : say}</p>
      {made.length > 0 && <div className="pr-two">{made.map((v) => <figure key={v.id}><figcaption>{v.name}</figcaption><video src={v.url} controls playsInline preload="metadata" /><button type="button" className="ad-btn go" onClick={() => save(v)}>Save video</button></figure>)}</div>}
      {made.length > 0 && <p className="ad-dim">Save them now: they’re gone when you leave this page. In your post, write the artist’s name and profile link{free ? ', and the license: CC BY' : ''}.</p>}
    </div>
  </div>;
}
