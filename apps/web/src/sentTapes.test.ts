import { beforeEach, expect, it, vi } from 'vitest';
import { forgetTape, rememberTape, sentTapes } from './sentTapes';

const box = new Map<string, string>();
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) }); });
const t = (id: string) => ({ id, to: 'Sam', from: 'Juan', at: 1 });

it('keeps the newest first, once each, and forgets', () => {
  rememberTape(t('a')); rememberTape(t('b')); rememberTape(t('a'));
  expect(sentTapes().map((x) => x.id)).toEqual(['a', 'b']);
  expect(forgetTape('a').map((x) => x.id)).toEqual(['b']);
  forgetTape();
  expect(box.size).toBe(0);
});
it('survives a damaged list', () => {
  box.set('mt-tapes', '{oops'); expect(sentTapes()).toEqual([]);
  box.set('mt-tapes', '[null,1,{"id":"x","to":"Sam"}]'); expect(sentTapes()).toHaveLength(1);
});
