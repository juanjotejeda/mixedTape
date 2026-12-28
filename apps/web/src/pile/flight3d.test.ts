import { expect, it, vi } from 'vitest';
vi.mock('./cassette-photo.webp', () => ({ default: '' }));
import { ease, hueTurn } from './flight3d';

it('moves start and stop gently and stay within 0 and 1', () => {
  expect([ease(0, 1, 2), ease(1, 1, 2), ease(1.5, 1, 2), ease(2, 1, 2), ease(9, 1, 2)]).toEqual([0, 0, 0.5, 1, 1]);
  expect(ease(1.05, 1, 2)).toBeLessThan(0.01);
});
it('turns colours like CSS hue-rotate: none at 0, greys stay grey, red goes green, clear stays clear', () => {
  expect([...hueTurn(new Uint8ClampedArray([163, 18, 27, 255]), 0)]).toEqual([163, 18, 27, 255]);
  const g = hueTurn(new Uint8ClampedArray([120, 120, 120, 90]), 200); expect(Math.max(...g.slice(0, 3)) - Math.min(...g.slice(0, 3))).toBeLessThanOrEqual(1); expect(g[3]).toBe(90);
  const t = hueTurn(new Uint8ClampedArray([163, 18, 27, 255]), 120); expect(t[1]).toBeGreaterThan(t[0]);
});
