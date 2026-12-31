import { expect, it } from 'vitest';
import { getTracks, Store, type Track } from './audius';
import { fits, moved, readDraft, together, type Draft } from './mix';

const song = (secs: number) => ({ secs }) as Track;
it('moves a song up and down, and not off the ends', () => {
  expect(moved(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  expect(moved(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b']);
  expect(moved(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  expect(moved(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
});
it('holds 120 minutes, no more', () => {
  expect(fits([song(7000)], song(200))).toBe(true);
  expect(fits([song(7000)], song(201))).toBe(false);
});
it('survives a damaged draft and drops repeats', () => {
  expect(readDraft('{oops').songs).toEqual([]);
  expect(readDraft(null).on).toBe(false);
  expect(readDraft('{"songs":["a","a",3,"b/c"],"title":5}')).toMatchObject({ on: true, songs: ['a'], title: '', nick: '' });
});
it('puts the browser’s and the account’s unfinished mixtapes together', () => {
  const d = (id: string, at: number, more = {}) => ({ id, at, on: true, songs: ['a'], title: '', nick: '', ...more }) as Draft;
  const { list, push } = together([d('new', 5), d('mine', 9, { saved: true }), d('old', 1, { saved: true }), d('gone', 8, { saved: true })], [d('mine', 3), d('old', 4), d('other', 2)]);
  expect(list.map((x) => [x.id, x.at])).toEqual([['mine', 9], ['new', 5], ['old', 4], ['other', 2]]); // gone: sent or deleted on another computer
  expect(push.map((x) => x.id)).toEqual(['new', 'mine']);
});
it('asks Audius once for all songs, and says when it did not answer', async () => {
  const urls: string[] = [], s = new Store();
  const ok = await getTracks(s, ['a', 'b'], (async (u: string) => { urls.push(u); return new Response(JSON.stringify({ data: [{ id: 'a', title: 'A' }] })); }) as unknown as typeof fetch);
  expect([ok, urls.length, s.byId.has('a'), s.byId.has('b')]).toEqual([true, 1, true, false]);
  expect(await getTracks(new Store(), ['a'], (async () => new Response('', { status: 503 })) as unknown as typeof fetch)).toBe(false);
});
