/** Calls set(true) only while the song's position is actually moving forward, and set(false) as
 *  soon as it pauses, loads, stalls or ends (or stops moving for 700ms). Drives the turning reels,
 *  so they never move before the music. Returns a cleanup function. */
export function watchSound(a: HTMLAudioElement, set: (on: boolean) => void): () => void {
  let last = -1, timer: ReturnType<typeof setTimeout> | undefined;
  const off = () => { clearTimeout(timer); last = -1; set(false); };
  const tick = () => {
    if (a.paused || a.currentTime <= 0 || a.currentTime === last) return;
    last = a.currentTime; set(true);
    clearTimeout(timer); timer = setTimeout(off, 700);
  };
  const stops = ['pause', 'waiting', 'emptied', 'ended', 'error'];
  a.addEventListener('timeupdate', tick);
  stops.forEach((e) => a.addEventListener(e, off));
  return () => { clearTimeout(timer); a.removeEventListener('timeupdate', tick); stops.forEach((e) => a.removeEventListener(e, off)); };
}
