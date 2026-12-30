import { expect, it } from 'vitest';
import { drawing, HANDS, LABEL_DESIGNS, labelArt, labelLines, LOOKS, PLAIN, STICKERS, styleShape, titleSize, type Hand } from './index';

it('draws every label but the classic, which is a picture', () => {
  for (const id of Object.keys(LABEL_DESIGNS)) expect(!!labelArt(id)).toBe(id !== 'classic');
  expect(labelArt('constructor')).toBe('');
});
it('every ready-made look can be saved', () => {
  for (const l of LOOKS) {
    expect(styleShape.safeParse({ ...PLAIN, ...l.style }).success).toBe(true);
    expect(l.decor.every((d) => (STICKERS as readonly string[]).includes(d.v))).toBe(true);
  }
});
it('a long title still fits the label in every handwriting', () => {
  for (const h of Object.keys(HANDS) as Hand[]) expect(titleSize('m'.repeat(40), h) * 40 * HANDS[h].w).toBeLessThanOrEqual(1151);
});
it('makes room for the maker on every label', () => { for (const id of Object.keys(LABEL_DESIGNS)) if (id !== 'classic') expect(labelArt(id, true)).not.toBe(labelArt(id)); });
it('writes who compiled a mixtape under its title, and leaves a single song alone', () => {
  expect(labelLines('Long way round', 'round').map((l) => l.text)).toEqual(['Long way round']);
  for (const h of Object.keys(HANDS) as Hand[]) {
    const l = labelLines('m'.repeat(30), h, 'w'.repeat(30));
    expect(l.map((x) => x.text)).toEqual(['m'.repeat(30), `compiled by ${'w'.repeat(30)}`]);
    for (const x of l) expect(x.text.length * x.size * HANDS[h].w).toBeLessThanOrEqual(1151);
  }
});
it('draws a dot, a line, and nothing', () => {
  expect(drawing([])).toBe('');
  expect(drawing([{ c: 'red', w: 'gel', p: [5, 6] }])).toContain('M5 6h.1');
  expect(drawing([{ c: 'red', w: 'gel', p: [5, 6, 20, 30] }])).toContain('M5 6L20 30');
});
