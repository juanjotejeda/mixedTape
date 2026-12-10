import type { Track } from './audius';

// Case and tape colours. Ids match @mixedtape/shared SLEEVES / SHELLS.
export const SLEEVES = [['kraft','Kraft','#e2dccf'],['chalk','Chalk','#f6f5f1'],['ink','Ink','#2a2a2c'],['rose','Rose','#efc7cc'],['sky','Sky','#c4dbef'],['moss','Moss','#cbd4b6']] as const;
export const SHELLS = [['smoke','Smoke','rgb(96 96 108/.62)'],['clear','Clear','rgb(255 255 255/.5)'],['black','Black','#202024'],['cherry','Cherry','rgb(205 40 48/.78)'],['ocean','Ocean','rgb(40 104 200/.7)'],['lime','Lime','rgb(150 200 40/.75)']] as const;

/** Stable pseudo-random number in [0, 1) for item i and purpose k. */
export const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export type Look = { sl: string; sh: string; words: string; tape: string };
export const lookOf = (t: Track): Look => ({
  sl: SLEEVES[Math.floor(rnd(t.i, 21) * SLEEVES.length)][2],
  sh: SHELLS[Math.floor(rnd(t.i, 22) * SHELLS.length)][2],
  words: t.title,
  tape: '',
});
export const tilt = (k: number, sideways: boolean) => {
  const r = (rnd(k, 1) - 0.5) * 40;
  return Math.round(sideways && rnd(k, 13) > 0.8 ? r + (rnd(k, 14) > 0.5 ? 90 : -90) : r);
};
