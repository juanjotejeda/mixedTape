import { expect, it } from 'vitest';
import { windMs } from '../tape/wind';
import { angleOf, REST } from './needle';

it('rests in silence, points at 0 for a loud song, and never leaves the dial', () => {
  expect(angleOf(0)).toBe(REST);
  expect(angleOf(10 ** (-10 / 20))).toBeCloseTo(15);
  expect(angleOf(1)).toBe(46);
  for (let l = 0, was = REST; l <= 1; l += 0.01) { const a = angleOf(l); expect(a).toBeGreaterThanOrEqual(was); was = a; }
});
it('winds longer to a song further along, but never too long', () => {
  expect(windMs(1)).toBe(700); expect(windMs(3)).toBeGreaterThan(windMs(2)); expect(windMs(40)).toBe(2400);
});
