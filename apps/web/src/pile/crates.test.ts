import { expect, it } from 'vitest';
import { intoBoxes, PER_BOX } from './boxes';
import { previewStart } from './preview';
import type { Track } from './audius';

const some = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }) as Track);
it('a list fills up to three boxes, in order, none empty', () => {
  expect(intoBoxes('Jazz', some(0))).toEqual([]);
  expect(intoBoxes('Jazz', some(5)).map((b) => [b.name, b.tracks.length])).toEqual([['Jazz', 5]]);
  expect(intoBoxes('Jazz', some(40)).map((b) => [b.name, b.tracks.length])).toEqual([['Jazz 1', PER_BOX], ['Jazz 2', 8]]);
  expect(intoBoxes('Jazz', some(100)).flatMap((b) => b.tracks.map((t) => t.id))).toEqual(some(96).map((t) => t.id));
});
it('a preview skips the intro, but never starts too near the end', () => {
  expect(previewStart(200)).toBe(40);
  expect(previewStart(3500)).toBe(60);
  expect(previewStart(20)).toBe(0);
  expect(previewStart(0)).toBe(0);
});
