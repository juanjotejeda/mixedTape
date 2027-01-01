import { useRef, useState, type ReactNode } from 'react';
import { useCoverPalette } from '../pile/palette';
import { Cassette } from '../pile/Case';
import type { Look } from '../pile/looks';
import type { usePlayer } from './common';
import './player.css';

/** Player colours per tape colour, picked to contrast with the tape (References/player.svg):
 *  [body, tray, door, ink (slots, icons, text on light bodies), well]. */
const PAIRS: Record<string, readonly [string, string, string, string, string]> = {
  smoke: ['#d9a43a', '#a97c22', '#e8c170', '#4a3410', '#2e2008'], // mustard
  clear: ['#2f8f83', '#1f6b62', '#5fb3a8', '#123f39', '#0b2a26'], // teal (the Grape tape)
  black: ['#e9dcc0', '#c9b896', '#f3ead6', '#5c4f36', '#3a3226'], // sand
  cherry: ['#2f6b4f', '#1f4d38', '#4f8c6e', '#123323', '#0b2117'], // forest green
  ocean: ['#f08a3c', '#c26a26', '#f5a96b', '#5a2a08', '#3a1b05'], // tangerine
  lime: ['#6a2c8c', '#4c1d66', '#8e55ad', '#2a0f3a', '#1a0826'], // plum
};
/** A cover-coloured tape: the player takes the opposite hue, like the fixed pairs above. */
function opposite(body: string) {
  const h = (Number(body.match(/hsl\(([\d.]+)/)?.[1] ?? 0) + 180) % 360;
  return [`hsl(${h} 45% 42%)`, `hsl(${h} 45% 32%)`, `hsl(${h} 40% 56%)`, `hsl(${h} 50% 14%)`, `hsl(${h} 50% 9%)`] as const;
}
const LIGHT = new Set(['smoke', 'black', 'ocean']); // light bodies: dark times instead of cream

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

type Player = ReturnType<typeof usePlayer>;

let ctx: AudioContext | undefined;
/** The winding sound of a deck on FF / REW: a key clunk, motor hum and tape hiss sweeping up (FF) or down (REW). Made on the fly, no file. Gives a way to cut it short. */
export function whirr(ff: boolean, ms = 700) {
  ctx ??= new AudioContext();
  const c = ctx, t = c.currentTime, len = ms / 1000;
  const [lo, hi] = ff ? [0, 1] : [1, 0];
  const out = c.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.3, t + 0.04);
  out.gain.setValueAtTime(0.3, t + len - 0.15); out.gain.linearRampToValueAtTime(0, t + len); out.connect(c.destination);
  const noise = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = c.createBufferSource(); hiss.buffer = noise;
  const band = c.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = 4;
  band.frequency.setValueAtTime([600, 1800][lo], t); band.frequency.linearRampToValueAtTime([600, 1800][hi], t + len);
  hiss.connect(band).connect(out); hiss.start(t);
  const motor = c.createOscillator(); motor.type = 'sawtooth';
  motor.frequency.setValueAtTime([80, 200][lo], t); motor.frequency.linearRampToValueAtTime([80, 200][hi], t + len);
  const mg = c.createGain(); mg.gain.value = 0.12; motor.connect(mg).connect(out); motor.start(t); motor.stop(t + len);
  const key = c.createOscillator(); key.type = 'square'; key.frequency.value = 120; // the clunk of the key going down
  const kg = c.createGain(); kg.gain.setValueAtTime(0.25, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  key.connect(kg).connect(c.destination); key.start(t); key.stop(t + 0.06);
  return () => out.disconnect();
}

/** The cassette deck the friend plays the tape in: the tape in the well, REW / FF / STOP / PLAY,
 *  the note where the counter was, the progress bar with times under it. Stacks on phones. */
export function TapePlayer({ look, art, player, secs, note, song, off }: { look: Look; art?: string; player: Player; secs: number; note: ReactNode; song?: string; off?: boolean }) {
  const cover = useCoverPalette(look.sh === 'cover' ? art : undefined);
  const [body, tray, door, ink, well] = cover ? opposite(cover[0]) : PAIRS[look.sh] ?? PAIRS.clear;
  const vars = { '--p1': body, '--p2': tray, '--p3': door, '--p4': ink, '--p5': well, '--txt': !cover && LIGHT.has(look.sh) ? ink : '#faedcd' } as React.CSSProperties;
  const dur = player.dur || player.lead + secs;
  const [wind, setWind] = useState<'' | ' ff' | ' rw'>('');
  const timer = useRef(0);
  const resume = useRef(false); // the music was on when FF / REW was pressed: carry on after the whirr
  const live = useRef(player); live.current = player; // the timer needs the player as it is then, not at the click
  const skip = (by: number) => {
    if (player.playing) { resume.current = true; player.stop(); }
    player.seek(player.time + by);
    try { whirr(by > 0); } catch { /* no Web Audio: skip silently */ }
    setWind(by > 0 ? ' ff' : ' rw');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setWind('');
      if (resume.current) { resume.current = false; void live.current.play(); }
    }, 700);
  };
  const stop = () => { resume.current = false; player.stop(); };
  const t = Math.min(player.time, dur);
  return (
    <div className="deckp" style={vars}>
      {['tl', 'tr', 'bl', 'br'].map((c) => <i key={c} className={`screw ${c}`} />)}
      <div className="door">
        <div className="bar"><i className="screw" />{song && <span className="song" title={song}>{song}</span>}<i className="screw" /></div>
        <div className={`well reels${player.sounding ? ' on' : ''}${wind}`}>
          <Cassette shell={look.sh} art={art} words={look.tape} decor={look.decor} label={look.label} solo />
        </div>
        <div className="slots"><i /><i /><i /></div>
      </div>
      <div className="keys">
        <button type="button" aria-label="Back 15 seconds" disabled={off} onClick={() => skip(-15)}>
          <svg viewBox="0 0 24 16"><path d="M12 1v14L2 8zM22 1v14L12 8z" /></svg></button>
        <button type="button" aria-label="Forward 15 seconds" disabled={off} onClick={() => skip(15)}>
          <svg viewBox="0 0 24 16"><path d="M2 1v14l10-7zM12 1v14l10-7z" /></svg></button>
        <button type="button" className="gap" aria-label="Stop" disabled={off} onClick={stop}>
          <svg viewBox="0 0 24 16"><rect x="6" y="2" width="12" height="12" rx="1.5" /></svg></button>
        <button type="button" aria-label="Play" aria-pressed={player.playing} disabled={off} onClick={player.play}>
          <svg viewBox="0 0 24 16"><path d="M7 0v16l13-8z" /></svg></button>
      </div>
      {note && <div className="note">{note}</div>}
      <div className="seek">
        <input type="range" min={0} max={Math.max(1, Math.floor(dur))} step={1} value={Math.floor(t)} disabled={off}
          style={{ '--f': `${dur ? (t / dur) * 100 : 0}%` } as React.CSSProperties}
          onChange={(e) => player.seek(+e.target.value)} aria-label="Where in the song" aria-valuetext={`${mmss(t)} of ${mmss(dur)}`} />
        {player.lead > 0 && dur > 0 && <i className="mark" style={{ left: `${(player.lead / dur) * 100}%` }} title="The song starts here" />}
        <div className="times"><span>{mmss(t)}</span><span>{mmss(dur)}</span></div>
      </div>
    </div>
  );
}
