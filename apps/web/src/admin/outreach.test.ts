import { describe, expect, it } from 'vitest';
import { isCopy, isFree, messages, profileOf } from './outreach';

describe('promotion', () => {
  it('calls only CC BY free to use', () => {
    expect(isFree({ license: 'Attribution CC BY' })).toBe(true);
    for (const license of ['Attribution ShareAlike CC BY-SA', 'Attribution-NoDerivs CC BY-ND', 'Attribution-NonCommercial CC BY-NC', 'All rights reserved', '', undefined]) expect(isFree({ license })).toBe(false);
  });
  it('leaves out covers and remixes', () => {
    for (const title of ['Blue (Remix)', 'Hurt - cover', 'Song [bootleg]', 'Ned Flanders - {STWO MIX}']) expect(isCopy({ title })).toBe(true);
    for (const title of ['Discover', 'Night (Original Mix)', 'Mixtape']) expect(isCopy({ title })).toBe(false);
    expect(isCopy({ title: 'Plain', copy: true })).toBe(true);
  });
  it('finds the profile, and keeps the messages short', () => {
    expect(profileOf({ url: 'https://audius.co/zonii/waiting-game' })).toBe('https://audius.co/zonii');
    for (const free of [true, false]) { const m = messages({ artist: 'Some Artist', title: 'A Song', link: 'https://x', free }); for (const t of Object.values(m)) expect(t.split(/\s+/).length).toBeLessThanOrEqual(60); expect(m.first).toContain('https://x'); }
  });
});
