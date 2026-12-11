import type { Track } from './audius';

import { SHELL_SETS, type DecorItem, type ShellId } from '@mixedtape/shared';

// Tape colour sets: [id, name, body, edge, band, foot, window, hub]. The colours live in @mixedtape/shared.
export const SHELLS = (Object.keys(SHELL_SETS) as ShellId[]).map((id) => [id, ...SHELL_SETS[id]] as const);
export type Shell = (typeof SHELLS)[number];
export const shellOf = (id: string): Shell => SHELLS.find((s) => s[0] === id) ?? SHELLS[1];

/** Stable pseudo-random number in [0, 1) for item i and purpose k. */
export const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** sh is a SHELLS id. */
export type Look = { sh: string; words: string; tape: string; decor?: DecorItem[]; label?: string };
export const lookOf = (t: Track): Look => ({
  sh: SHELLS[Math.floor(rnd(t.i, 22) * SHELLS.length)][0],
  words: t.title,
  tape: '',
});
export const tilt = (k: number, sideways: boolean) => {
  const r = (rnd(k, 1) - 0.5) * 40;
  return Math.round(sideways && rnd(k, 13) > 0.8 ? r + (rnd(k, 14) > 0.5 ? 90 : -90) : r);
};
