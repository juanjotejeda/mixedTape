import { expect, it } from 'vitest';
import { belongs, newYear, OCCASIONS, urlFor } from './audius';

it('keeps only songs that say the occasion', () => {
  expect(belongs('for:Birthday', 'Happy Birthday Marcos')).toBe(true);
  expect(belongs('for:Birthday', 'Deep House Mix 4')).toBe(false);
  expect(belongs('for:Miss you', 'Dismissed')).toBe(false);
  expect(belongs('genre:Pop', 'Anything')).toBe(true);
  for (const v of Object.keys(OCCASIONS)) expect(urlFor(`for:${v}`)).toContain('/tracks/search?');
});
it('shows New Year only around New Year', () => {
  expect(newYear(new Date(2026, 11, 27))).toBe(true);
  expect(newYear(new Date(2027, 0, 6))).toBe(true);
  expect(newYear(new Date(2027, 0, 7))).toBe(false);
});
