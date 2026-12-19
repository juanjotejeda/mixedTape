// The pile holds about 100 covers. Asked for all at once they share the connection and all come in late, so they load
// a few at a time: only those on screen or close to it, nearest the middle first. Moving the pile brings up the rest.
const AT_ONCE = 8;
const HANG = 4000; // a cover server that doesn't answer gives up its place after this
const waiting = new Map<HTMLImageElement, () => void>();
let busy = 0, queued = false;

/** Of these points, the one nearest the middle. */
export const nearest = <T>(items: { item: T; x: number; y: number }[], cx: number, cy: number): T | undefined =>
  items.reduce<{ item?: T; d: number }>((best, { item, x, y }) => {
    const d = Math.hypot(x - cx, y - cy);
    return d < best.d ? { item, d } : best;
  }, { d: Infinity }).item;

function next() {
  queued = false;
  while (busy < AT_ONCE && waiting.size) {
    const img = nearest([...waiting.keys()].map((item) => {
      const r = item.getBoundingClientRect();
      return { item, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }), innerWidth / 2, innerHeight / 2)!;
    const start = waiting.get(img)!;
    waiting.delete(img); busy++;
    const done = () => { clearTimeout(timer); img.removeEventListener('load', done); busy--; next(); };
    const timer = setTimeout(done, HANG);
    img.addEventListener('load', done);
    start();
  }
}

/** Calls `start` when it's this cover's turn. Returns a cancel. */
export function queueCover(img: HTMLImageElement, start: () => void) {
  const seen = new IntersectionObserver((es) => {
    // Moving fast can report out and in at once: only the latest counts.
    if (!es.at(-1)!.isIntersecting) { waiting.delete(img); return; }
    waiting.set(img, () => { seen.disconnect(); start(); });
    if (!queued) { queued = true; queueMicrotask(next); } // once every cover in this round is in line
  }, { root: img.closest('.vp'), rootMargin: '25%' });
  seen.observe(img);
  return () => { seen.disconnect(); waiting.delete(img); };
}
