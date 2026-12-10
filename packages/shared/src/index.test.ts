import { describe, expect, it } from 'vitest';
import { newTape } from './index';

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
  it('limits words to 40 and note to 500 characters', () => {
    expect(newTape.safeParse({ ...ok, words: 'x'.repeat(41) }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, note: 'x'.repeat(501) }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, note: 'x'.repeat(500) }).success).toBe(true);
  });
  it('refuses unknown colours and bad emails', () => {
    expect(newTape.safeParse({ ...ok, sleeve: 'gold' }).success).toBe(false);
    expect(newTape.safeParse({ ...ok, toEmail: 'nope' }).success).toBe(false);
  });
  it('requires the 16+ confirmation', () => {
    expect(newTape.safeParse({ ...ok, ageConfirmed: false }).success).toBe(false);
  });
});
