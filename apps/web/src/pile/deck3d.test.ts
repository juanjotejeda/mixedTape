import { expect, it } from 'vitest';
import { GO, keyAt, landsIn } from './deck3d';

it('a click on the floor player finds its key, and nothing between or above them', () => {
  expect([0.15, 0.3, 0.5, 0.68, 0.87].map((x) => keyAt(x, 0.87))).toEqual(['rw', 'ff', 'stop', 'play', 'rec']);
  expect(keyAt(0.405, 0.87)).toBeUndefined();
  expect(keyAt(0.5, 0.4)).toBeUndefined();
});
it('the music waits for the cassette, and longer when another tape has to go back first', () => {
  expect(landsIn(0, [])).toBeCloseTo(2 / GO);
  expect(landsIn(0, [2])).toBeCloseTo(0.65 + 2 / GO);
  expect(landsIn(0, [0.3])).toBeCloseTo(2 / GO);
  expect(landsIn(2, [])).toBe(0);
});
