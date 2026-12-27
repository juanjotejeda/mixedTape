import { streamUrl, type Track } from './audius';

const REST = 450, LONG = 15000, FADE = 1200; // ms: rest on a tape before it plays, how long it plays, how it ends
/** Where a preview starts (s): past the intro, a fifth in, a minute at most. */
export const previewStart = (secs: number) => (secs < 45 ? 0 : Math.min(60, Math.round(secs / 5)));

/** A bit of a song while its tape is out of the box, on the page's one <audio>. Not counted as a play on Audius (skip_play_count). */
export function previewer(audio: () => HTMLAudioElement | null) {
  let timers: number[] = [], on = false;
  const stop = () => {
    timers.forEach(clearTimeout); timers = [];
    const a = audio(); if (!a) return;
    if (on) { a.pause(); a.removeAttribute('src'); }
    on = false; a.volume = 1;
  };
  const start = (t: Track) => {
    stop();
    timers.push(window.setTimeout(() => {
      const a = audio(); if (!a) return;
      on = true; a.src = `${streamUrl(t.id)}&skip_play_count=true#t=${previewStart(t.secs)}`;
      a.play().then(() => {
        if (!on) return;
        for (let i = 1; i <= 8; i++) timers.push(window.setTimeout(() => { a.volume = 1 - i / 8; }, LONG - FADE + (i * FADE) / 8)); // iPhones ignore volume: there it just stops
        timers.push(window.setTimeout(stop, LONG + 50));
      }, () => { /* no sound allowed yet, or the song is gone: the cover still shows */ });
    }, REST));
  };
  return { start, stop };
}

/** iPhones and Safari only let an <audio> play by itself after it once played inside a tap: a moment of silence, in the tap. */
export function unlock(a: HTMLAudioElement | null) {
  if (!a || a.getAttribute('src')) return;
  const n = 800, d = new DataView(new ArrayBuffer(44 + n)), s = (o: number, x: string) => [...x].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); d.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, 'data'); d.setUint32(40, n, true);
  for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  const url = URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }));
  a.src = url; const done = () => { URL.revokeObjectURL(url); if (a.src === url) a.removeAttribute('src'); };
  a.play().then(() => setTimeout(done, 150), done);
}
