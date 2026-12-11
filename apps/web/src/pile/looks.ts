import type { Track } from './audius';

// Tape colour sets. Ids match @mixedtape/shared SHELLS (saved tapes store the id, so ids never change;
// 'clear' is shown as Grape). [id, name, body, edge, band, foot, window, hub]
export const SHELLS = [
  ['smoke', 'Smoke', '#8e9099', '#6c6e77', '#e0a526', '#a6a8b0', '#dcdee3', '#2d2f36'],
  ['clear', 'Grape', '#b07bb5', '#89608d', '#c2185b', '#be93c2', '#e5c8ea', '#4a1d5a'],
  ['black', 'Black', '#2c2c31', '#18181b', '#e4572e', '#3c3c42', '#5a5a61', '#0e0e10'],
  ['cherry', 'Cherry', '#d64550', '#a8303a', '#f4c430', '#e06a73', '#f6c9cc', '#5a1217'],
  ['ocean', 'Ocean', '#3f7fc9', '#2c5f9a', '#ff8c42', '#6a9ed8', '#cfe1f5', '#15325a'],
  ['lime', 'Lime', '#9cc43a', '#77982a', '#6a2c8c', '#b4d461', '#e6f2c4', '#2f4210'],
] as const;
export type Shell = (typeof SHELLS)[number];
export const shellOf = (id: string): Shell => SHELLS.find((s) => s[0] === id) ?? SHELLS[1];

/** Stable pseudo-random number in [0, 1) for item i and purpose k. */
export const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** sh is a SHELLS id. */
export type Look = { sh: string; words: string; tape: string };
export const lookOf = (t: Track): Look => ({
  sh: SHELLS[Math.floor(rnd(t.i, 22) * SHELLS.length)][0],
  words: t.title,
  tape: '',
});
export const tilt = (k: number, sideways: boolean) => {
  const r = (rnd(k, 1) - 0.5) * 40;
  return Math.round(sideways && rnd(k, 13) > 0.8 ? r + (rnd(k, 14) > 0.5 ? 90 : -90) : r);
};
