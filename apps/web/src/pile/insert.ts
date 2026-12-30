import insertSound from './cassette-in.m4a?url'; // the user's 'Vhs Player Inserting Cassette Starting2'
import caseSound from './case-open.m4a?url'; // Stormwave Audio, 'Closing Plastic Cassette Box 2'

const bufs = new Map<string, Promise<AudioBuffer>>();
function load(url: string) {
  let b = bufs.get(url);
  if (!b) { bufs.set(url, b = fetch(url).then((r) => r.arrayBuffer()).then((d) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(d))); b.catch(() => bufs.delete(url)); }
  return b;
}
/** Fetches and decodes both sounds ahead of the first tap. */
export function primeSounds() {
  try { void load(insertSound).catch(() => {}); void load(caseSound).catch(() => {}); } catch { /* no Web Audio */ }
}
/** An iPhone on silent plays songs but mutes Web Audio, unless the page says it's playing media. Only while the sounds
 *  last: left on 'playback', the microphone is refused. */
const session = (type: 'playback' | 'auto') => { const n = navigator as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; };

/** Plays the insert sound `ms` after now and calls `done` when it ends; returns a cancel. With `click`, the plastic case clicks
 *  open first (0.1 s in). Call it inside the tap, so iPhones let the audio start. Phones can take seconds to wake their sound
 *  (Bluetooth, after another app): the sound waits for that, and `done` waits for the sound. Not awake 2.5 s after `ms`: `done` without it.
 *  A new context every time: an old one can come back from another app frozen. */
export function insertAfter(ms: number, done: () => void, click = false): () => void {
  const t0 = performance.now(), left = (s: number) => Math.max(0, s - (performance.now() - t0) / 1000), srcs: AudioBufferSourceNode[] = [];
  let off = false, c: AudioContext | undefined;
  const over = () => { off = true; clearTimeout(backup); session('auto'); setTimeout(() => void c?.close().catch(() => {}), 1000); }; // later: Bluetooth plays the last bit late
  const end = () => { if (!off) { over(); done(); } };
  let backup = setTimeout(end, ms + 2500);
  try {
    session('playback');
    const ctx = c = new AudioContext();
    const play = (buffer: AudioBuffer, s: number, vol: number) => {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buffer; g.gain.value = vol; src.connect(g); g.connect(ctx.destination);
      src.start(ctx.currentTime + left(s)); srcs.push(src);
      return src;
    };
    const awake = ctx.resume();
    if (click) void Promise.all([load(caseSound), awake]).then(([b]) => { if (!off && left(0.8)) play(b, 0.1, 0.7); }).catch(() => { /* no click */ });
    Promise.all([load(insertSound), awake]).then(([b]) => {
      if (off) return;
      clearTimeout(backup); backup = setTimeout(end, (left(ms / 1000) + b.duration) * 1000 + 1500);
      play(b, ms / 1000, 1).onended = end;
    }).catch(() => setTimeout(end, left(ms / 1000) * 1000));
  } catch { setTimeout(end, ms); }
  return () => { if (!off) { over(); srcs.forEach((s) => s.stop()); } };
}
