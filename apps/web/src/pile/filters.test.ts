import { expect, test } from 'vitest';
import { isPick } from './Filters';

test('only lists the filters offer are taken from an address', () => {
  for (const k of ['genre:House', 'mood:Peaceful', 'for:Birthday', 'feel:Sad: change it', 'trend:Trending', 'xmas:Xmas songs']) expect(isPick(k), k).toBe(true);
  for (const k of ['', 'genre:Nope', 'mood:Sensual', 'for:toString', 'feel:Sad', 'feel:constructor: change it', 'q:x', 'trend:x', 'genre']) expect(isPick(k), k).toBe(false);
});
