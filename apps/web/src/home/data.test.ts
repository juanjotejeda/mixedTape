import { describe, expect, it } from 'vitest';
import { pagesOf } from '../Paged';
import type { Track } from '../pile/audius';
import { inTurn, tasteOf, readLikes, shelves, sorted, sortedArtists, withKinds, support, webUrl, type Mix, type User } from './data';

const mix = (i: number, plays = 0) => ({ id: `m${i}`, plays, sent: 0 }) as Mix;
const user = (o: Partial<User>) => ({ id: 'a', name: 'A', handle: 'a b', ...o }) as User;

describe('shelves', () => {
  it('stay hidden on the live site until there are enough tapes', () => {
    const few = shelves(Array.from({ length: 12 }, (_, i) => mix(i, 1)), false);
    expect([few.today.length, few.trending.length, few.worth.length]).toEqual([6, 0, 0]);
    const many = shelves(Array.from({ length: 40 }, (_, i) => mix(i, i % 2 ? i : 0)), false);
    expect(many.trending.map((m) => m.id).slice(0, 2)).toEqual(['m39', 'm37']);
    expect(many.trending).toHaveLength(20);
    expect(many.worth[0].plays).toBe(0);
  });
});
describe('recommended by us', () => {
  it('have their own place and are not under Worth a listen', () => {
    const l = Array.from({ length: 9 }, (_, i) => ({ ...mix(i), why: i === 0 ? 'For late trains.' : null })), s = shelves(l, true);
    expect(s.house.map((m) => m.id)).toEqual(['m0']);
    expect(s.today.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', 'm6']);
    expect(s.worth.map((m) => m.id)).toEqual(['m7', 'm8']);
  });
});
describe('sorting the mixtapes', () => {
  it('goes by date, plays, sends, songs or title, with the newest first when equal', () => {
    const m = (id: string, at: string, title: string, plays: number, sent: number, songs: number) => ({ id, at, title, plays, sent, tracks: Array(songs).fill('x') }) as unknown as Mix;
    const l = [m('a', '2026-12-01', 'été', 2, 0, 3), m('b', '2026-12-03', 'Zebra', 0, 4, 9), m('c', '2026-12-02', 'apples', 2, 0, 3)];
    const by = (k: string) => sorted(l, k).map((x) => x.id).join('');
    expect([by('new'), by('nonsense'), by('played'), by('sent'), by('long'), by('az')]).toEqual(['bca', 'bca', 'cab', 'bca', 'bca', 'cab']);
    expect(l[0].id).toBe('a'); // the list itself stays as it was
  });
});
it('artists can go by followers or name', () => {
  const l = [{ id: 'a', name: 'zed', fans: 5 }, { id: 'b', name: ' Ana' }, { id: 'c', name: '"bo"', fans: 9 }].map((a) => ({ ...a, mirrors: [] })), by = (k: string) => sortedArtists(l, k).map((a) => a.id).join('');
  expect([by('best'), by('fans'), by('az')]).toEqual(['abc', 'cab', 'bca']);
});
it('artists know every genre they were found under', () => {
  const a = { id: 'a', name: 'A', mirrors: [] }, b = { id: 'b', name: 'B', mirrors: [] };
  expect(withKinds([a, b], ['House', 'Techno'], [[{ by: a }], [{ by: b }, { by: a }]]).map((x) => x.kinds)).toEqual([['House', 'Techno'], ['Techno']]);
});
describe('support button', () => {
  it('goes to a payment page, else the website, else Audius', () => {
    expect(support(user({ donation: 'patreon.com/vela', website: 'https://vela.example.com' }))).toEqual({ href: 'https://patreon.com/vela', text: 'Support on Patreon' });
    expect(support(user({ donation: 'vela.sol', website: 'www.vela.com' }))).toEqual({ href: 'https://www.vela.com/', text: 'Visit their website' });
    expect(support(user({ donation: 'https://notpatreon.com/x', website: 'none' }))).toEqual({ href: 'https://audius.co/a%20b', text: 'Follow on Audius' });
  });
  it('never links to anything but a normal web page', () => {
    for (const bad of ['javascript:alert(1)', 'JaVaScript:alert(1)', 'data:text/html,x', 'ask me first', 'https://a:b@evil.com', 'http://localhost', '', null]) expect(webUrl(bad)).toBeNull();
  });
});
it('reads back only artist ids', () => { expect(readLikes('["WgjyZZk",3,"a/b"]')).toEqual(['WgjyZZk']); expect(readLikes('{')).toEqual([]); });
it('shows at most seven page numbers, always the first, the last and the one you are on', () => {
  expect(pagesOf(1, 3)).toEqual([1, 2, 3]);
  expect(pagesOf(5, 10)).toEqual([1, 0, 4, 5, 6, 0, 10]);
  for (let all = 1; all < 13; all++) for (let n = 1; n <= all; n++) { const l = pagesOf(n, all); expect(l.length).toBeLessThanOrEqual(7); for (const k of [1, n, all]) expect(l).toContain(k); }
});
it('finds the genres of the artists someone likes, and other artists in them', () => {
  const l = (...g: string[]) => g.map((genre) => ({ genre }));
  expect(tasteOf([l('Folk', 'Folk', 'Folk', 'Folk', 'Rock'), l('Metal'), l('Indie Rock', 'Rock'), []])).toEqual(['Metal', 'Folk', 'Rock']); // a genre Audius has no list for is left out
  const by = (...ids: string[]) => ids.map((id) => ({ by: { id } }) as Track);
  expect(inTurn([by('a', 'a', 'b'), by('c', 'b')], 9).map((x) => x.id)).toEqual(['a', 'c', 'b']);
  expect(inTurn([], 9)).toEqual([]);
});
