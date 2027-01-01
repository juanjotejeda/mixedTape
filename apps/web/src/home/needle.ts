/** Where the needle points (degrees from upright) for a loudness (RMS, 0–1). 0 dB on the dial is a loud song's usual level, -10 dB below full. */
export const REST = -49;
const SCALE = [[-60, REST], [-40, -45], [-30, -36], [-20, -27], [-10, -14], [-7, -7], [-5, -1], [-3, 5], [0, 15], [3, 30], [5, 43], [8, 46]];
/** Loudness as the dial reads it: 0 is a loud song's usual level. */
export const dbOf = (rms: number) => 20 * Math.log10(Math.max(rms, 1e-6)) + 10;
export function angleOf(rms: number, db = dbOf(rms)) {
  const i = SCALE.findIndex(([d]) => db < d);
  if (i === 0) return REST;
  if (i < 0) return 46;
  const [[a, x], [b, y]] = [SCALE[i - 1], SCALE[i]];
  return x + ((db - a) / (b - a)) * (y - x);
}
