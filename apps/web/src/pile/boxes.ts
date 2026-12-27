import type { Track } from './audius';

export type Box = { name: string; tracks: Track[] };
/** Two columns of 16. */
export const PER_BOX = 32;
/** One list as up to three boxes. */
export const intoBoxes = (name: string, tracks: Track[]): Box[] => {
  const n = Math.min(3, Math.ceil(tracks.length / PER_BOX));
  return Array.from({ length: n }, (_, i) => ({ name: n > 1 ? `${name} ${i + 1}` : name, tracks: tracks.slice(i * PER_BOX, (i + 1) * PER_BOX) }));
};
