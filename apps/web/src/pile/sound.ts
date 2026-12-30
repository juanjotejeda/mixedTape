/** Drives the turning reels: set(true) only once the song is actually heard. A song counts as heard
 *  when its position moves and the sound level is up (not a silent intro, not still loading). After
 *  that the reels keep turning while the position moves, through quiet bars, and stop on pause,
 *  buffering, a 700ms stall, the end, or a new song (which must be heard again). Returns a cleanup. */
export function watchSound(a: HTMLAudioElement, set: (on: boolean) => void, level: () => number | null = meter(a)): () => void {
  let last = -1, heard = false, on = false, stuck = 0;
  const put = (v: boolean) => { if (v !== on) { on = v; set(v); } };
  const tick = () => {
    if (a.paused) return put(false);
    const moved = a.currentTime > 0 && a.currentTime !== last;
    last = a.currentTime;
    if (!moved) { if ((stuck += 100) >= 700) put(false); return; }
    stuck = 0;
    const l = level();
    if (!heard && (l === null || l > 0.02)) heard = true; // null: no meter possible, go by the position
    put(heard);
  };
  const timer = setInterval(tick, 100);
  const off = () => { last = -1; stuck = 0; put(false); };
  const fresh = () => { heard = false; off(); };
  const stops = ['pause', 'waiting', 'ended', 'error'];
  stops.forEach((e) => a.addEventListener(e, off));
  a.addEventListener('emptied', fresh);
  return () => { clearInterval(timer); stops.forEach((e) => a.removeEventListener(e, off)); a.removeEventListener('emptied', fresh); };
}

/** Loudness (RMS, 0–1) of what the element plays: 0 while the meter is still being set up, null if it
 *  can't be (no Web Audio, audio not CORS-enabled, or the browser keeps audio suspended). It is wired on
 *  the first 'playing', i.e. once a CORS-approved stream loaded, so the music is never muted.
 *  ponytail: a later song from a server without CORS would fail to load; all 30 streams tested had it. */
const meters = new WeakMap<HTMLAudioElement, () => number | null>(); // one per element: Web Audio allows only one
const sides = new WeakMap<HTMLAudioElement, () => [number, number] | null>();
/** Loudness of the left and the right side, for the needles. Null: it can't be measured here (phones). */
export const levels = (a: HTMLAudioElement) => sides.get(a)?.() ?? null;
function meter(a: HTMLAudioElement): () => number | null {
  const known = meters.get(a); if (known) return known;
  let an: AnalyserNode | null = null, pair: AnalyserNode[] = [], buf: Uint8Array<ArrayBuffer> | null = null, state: 'pending' | 'on' | 'off' = 'pending';
  a.addEventListener('playing', async () => {
    if (state !== 'pending') return;
    // Phones: never. Once routed, the song only sounds while Web Audio runs, and iPhones pause it (after the
    // microphone, or a trip to another app), leaving the song silent with PLAY still lit. The reels go by position.
    if (typeof AudioContext === 'undefined' || a.crossOrigin !== 'anonymous' || matchMedia('(pointer: coarse)').matches) { state = 'off'; return; }
    try {
      const ctx = new AudioContext();
      await ctx.resume();
      if (ctx.state !== 'running') { ctx.close(); state = 'off'; return; }
      const node = ctx.createAnalyser(); node.fftSize = 1024;
      ctx.createMediaElementSource(a).connect(node).connect(ctx.destination);
      // The two sides apart. A song with one channel counts for both.
      const both = ctx.createGain(); both.channelCount = 2; both.channelCountMode = 'explicit';
      const split = ctx.createChannelSplitter(2); node.connect(both).connect(split);
      pair = [0, 1].map((i) => { const n = ctx.createAnalyser(); n.fftSize = 1024; split.connect(n, i); return n; });
      an = node; buf = new Uint8Array(node.fftSize); state = 'on';
    } catch { state = 'off'; }
  });
  const loud = (an: AnalyserNode) => {
    buf ??= new Uint8Array(an.fftSize); an.getByteTimeDomainData(buf);
    let s = 0; for (const v of buf) { const x = (v - 128) / 128; s += x * x; }
    return Math.sqrt(s / buf.length);
  };
  const off = () => state === 'off' || a.crossOrigin !== 'anonymous';
  const read = () => (off() ? null : an ? loud(an) : 0);
  sides.set(a, () => (off() ? null : pair.length ? [loud(pair[0]), loud(pair[1])] : [0, 0]));
  meters.set(a, read);
  return read;
}

/** Waits until the browser expects to play to the end without stopping (or `ms` passes), so the music doesn't start, run dry and start again. */
export function whenReady(a: HTMLAudioElement, ms = 8000) {
  a.preload = 'auto';
  return new Promise<void>((done) => {
    if (a.readyState >= 4) return done();
    const end = () => { clearTimeout(t); a.removeEventListener('canplaythrough', end); a.removeEventListener('error', end); done(); };
    const t = window.setTimeout(end, ms);
    a.addEventListener('canplaythrough', end); a.addEventListener('error', end);
  });
}

/** Runs while a song should be playing. Not moving for 2 s: `slow(true)`. Failed, or stuck for 10 s (then 20, then 30, for very slow
 *  phones): it loads again from the same second. After 3 times: `stop(true)`. `stop(false)`: the phone paused it itself. Returns a cleanup. */
export function watchLoad(a: HTMLAudioElement, slow: (on: boolean) => void, stop: (failed: boolean) => void): () => void {
  let last = a.currentTime, still = 0, tries = 0;
  const timer = setInterval(() => {
    if (a.currentTime !== last && !a.error) { last = a.currentTime; if (last > 0) { still = tries = 0; slow(false); } return; }
    if (++still < 2) return;
    if (a.paused && !a.error && a.currentTime > 0) { clearInterval(timer); return stop(false); }
    slow(true);
    if (!a.error && still < 10 * (tries + 1)) return;
    if (tries++ >= 3) { clearInterval(timer); return stop(true); }
    const at = a.currentTime || last;
    still = 0;
    a.load();
    if (at) a.addEventListener('loadedmetadata', () => { a.currentTime = at; }, { once: true });
    void a.play().catch(() => { /* the next look finds out why */ });
  }, 1000);
  return () => { clearInterval(timer); slow(false); };
}
