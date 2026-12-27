import { expect, it } from 'vitest';
import { contrast } from './palette';
import { caseLook, COLOURS, spineLook, XMAS } from './spines';

it('every colour set can be read, on the card and on its band', () => {
  for (const c of [...COLOURS, ...XMAS]) {
    expect(contrast(c.ink, c.a), c.a).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.on, c.b), c.b).toBeGreaterThanOrEqual(4.5);
  }
});
it('neighbours share neither design nor colours', () => {
  for (const x of [false, true]) for (let n = 0; n < 100; n++) {
    const a = spineLook(n, x), b = spineLook(n + 1, x);
    expect(a.design).not.toBe(b.design);
    expect(a.colours).not.toBe(b.colours);
  }
});
it('every case wears a tape colour its title reads on, never the plain grey or cream', () => {
  for (let n = 0; n < 84; n++) {
    const c = caseLook(n, 'My Downfall'), k = spineLook(n).colours;
    expect([k.a, k.b]).toContain(c.card);
    expect(contrast(c.ink, c.card), c.card).toBeGreaterThanOrEqual(4.5);
    expect(c.font).toContain(spineLook(n).design.font.split('1px ')[1]);
  }
});
