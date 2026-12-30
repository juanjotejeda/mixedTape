import { describe, expect, it } from 'vitest';
import { readLikes, shelves, support, webUrl, type Mix, type User } from './data';

const mix = (i: number, plays = 0) => ({ id: `m${i}`, plays, sent: 0 }) as Mix;
const user = (o: Partial<User>) => ({ id: 'a', name: 'A', handle: 'a b', ...o }) as User;

describe('shelves', () => {
  it('stay hidden on the live site until there are enough tapes', () => {
    const few = shelves(Array.from({ length: 12 }, (_, i) => mix(i, 1)), false);
    expect([few.today.length, few.trending.length, few.worth.length]).toEqual([8, 0, 0]);
    const many = shelves(Array.from({ length: 40 }, (_, i) => mix(i, i % 2 ? i : 0)), false);
    expect(many.trending.map((m) => m.id).slice(0, 2)).toEqual(['m39', 'm37']);
    expect(many.trending).toHaveLength(20);
    expect(many.worth[0].plays).toBe(0);
  });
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
