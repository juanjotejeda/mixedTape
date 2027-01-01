import { expect, it } from 'vitest';
import { inOrder, keepPlace, takeApart, type Msg } from './order';

const m = (id: string, after: number): Msg => ({ id, secs: 10, after }), ids = (l: ReturnType<typeof inOrder>) => l.map((x) => x.id).join(' ');
it('puts messages between the songs and takes them apart again', () => {
  const msgs = [m('a', 0), m('b', 2), m('c', 2), m('d', 9)], all = inOrder(['x', 'y', 'z'], msgs);
  expect(ids(all)).toBe('v:a x y v:b v:c z v:d');
  expect(ids(inOrder(takeApart(all).songs, takeApart(all).voices))).toBe(ids(all));
});
it('keeps a message behind its songs when songs come and go', () => {
  const was = ['x', 'y', 'z'], msgs = [m('a', 0), m('b', 2), m('c', 3)], after = (now: string[]) => ids(inOrder(now, keepPlace(was, now, msgs)));
  expect(after(['y', 'z'])).toBe('v:a y v:b z v:c');
  expect(after(['x', 'y', 'z', 'n'])).toBe('v:a x y v:b z v:c n');
  expect(after([])).toBe('v:a v:b v:c');
});
