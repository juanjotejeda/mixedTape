import { describe, expect, it } from 'vitest';
import { cassetteSvg, LABELS, newTape, STICKERS } from './index';

const ok = { trackId: 'abc', sleeve: 'kraft', shell: 'smoke', fromName: 'Juan', toName: 'Sam', ageConfirmed: true };

describe('newTape', () => {
  it('accepts a minimal tape without emails', () => {
    expect(newTape.safeParse(ok).success).toBe(true);
  });
  it('refuses a last name', () => {
    const r = newTape.safeParse({ ...ok, toName: 'Sam Smith' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('First name only, no last name');
  });
  it('limits words to 40 and note to 300 characters (what fits on the sticky note)', () => {
    expect(newTape.safeParse({ ...ok, words: 'x'.repeat(41) }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, note: 'x'.repeat(301) }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, note: 'x'.repeat(300) }).success).toBe(true);
  });
  it('refuses unknown colours and bad emails', () => {
    expect(newTape.safeParse({ ...ok, sleeve: 'gold' }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, toEmail: 'nope' }).success).toBe(false);
  });
  it('requires the 16+ confirmation', () => {
    expect(newTape.safeParse({ ...ok, ageConfirmed: false }).success).toBe(false);
  });
  it('keeps stickers and words placed on the cassette', () => {
    const decor = [{ k: 's', v: STICKERS[0], x: 20, y: 40, r: -10, s: 1.5 }, { k: 't', v: 'for the road', x: 60, y: 80, r: 5, s: 1 }];
    const r = newTape.safeParse({ ...ok, decor });
    expect(r.success).toBe(true);
    expect(r.data?.decor).toEqual(decor);
    expect(newTape.safeParse(ok).data?.decor).toEqual([]);
  });
  it('refuses unknown stickers, long words, off-cassette spots and too many pieces', () => {
    const one = { k: 's', v: STICKERS[0], x: 50, y: 50, r: 0, s: 1 };
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, v: '<img>' }] }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, v: '❤️' }] }).success).toBe(false); // old emoji: shown on old tapes, not offered
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, k: 't', v: 'x'.repeat(31) }] }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, k: 't', v: '   ' }] }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, x: 101 }] }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, decor: [{ ...one, s: 9 }] }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, decor: Array(25).fill(one) }).success).toBe(false);
  });
  it('offers the fifteen drawn stickers, in one list', () => {
    expect(STICKERS).toEqual(['star', 'love', 'fire', 'bolt', 'note', 'smile', 'tape', 'palm', 'skull', 'sun', 'rainbow', 'peace', 'flower', 'phones', 'vinyl']);
  });
  it('keeps a label colour, cream by default, known colours only', () => {
    expect(newTape.safeParse(ok).data?.label).toBe('cream');
    expect(newTape.safeParse({ ...ok, label: 'mint' }).data?.label).toBe('mint');
    expect(newTape.safeParse({ ...ok, label: '"/><script>' }).success).toBe(false);
  });
  it('paints the cassette label in the chosen colour', () => {
    expect(cassetteSvg('ocean', undefined, 'mint')).toContain(`fill="${LABELS.mint[1]}" x="49.52"`);
    expect(cassetteSvg('ocean')).toContain('fill="#faedcd" x="49.52"');
  });
});
