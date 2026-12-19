import { expect, it } from 'vitest';
import { nearest } from './covers';

it('picks the cover nearest the middle of the screen', () => {
  expect(nearest([{ item: 'corner', x: 0, y: 0 }, { item: 'middle', x: 90, y: 110 }, { item: 'far', x: 900, y: 100 }], 100, 100)).toBe('middle');
  expect(nearest([], 0, 0)).toBeUndefined();
});
