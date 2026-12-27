import { expect, it } from 'vitest';
import { isSlow } from './slow';

it('knows a slow connection, also when the browser says nothing', () => {
  expect(isSlow({ effectiveType: '3g' }, 0)).toBe(true);
  expect(isSlow({ effectiveType: '4g', saveData: true }, 0)).toBe(true);
  expect(isSlow(undefined, 2500)).toBe(true);
  expect(isSlow({ effectiveType: '4g' }, 300)).toBe(false);
  expect(isSlow(undefined, 300)).toBe(false);
});
