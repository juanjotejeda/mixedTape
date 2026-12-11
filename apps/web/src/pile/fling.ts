/** Momentum for the table: after a drag, the pile keeps sliding and friction eases it to a stop.
 *  Speeds are px per ms. Same feel as a flick on a phone (decay time constant ~325 ms). */
const TAU = 325, STOP = 0.02;

/** One frame of gliding: how far to move this frame, and the speed left after it (0 once it's stopped). */
export function glide(v: number, dt: number): { d: number; v: number } {
  const k = Math.exp(-dt / TAU), d = v * TAU * (1 - k), nv = v * k;
  return { d, v: Math.abs(nv) < STOP ? 0 : nv };
}

/** Speed to fling with on release: none if the pointer had paused (held still >80 ms) or barely moved. */
export const releaseSpeed = (v: number, sinceLastMove: number) => (sinceLastMove > 80 || Math.abs(v) < 0.1 ? 0 : v);
