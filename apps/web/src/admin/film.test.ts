import { describe, expect, it } from 'vitest';
import { fileName, fit, wrap } from './film';

const width = (s: string) => s.length * 0.5; // every letter half as wide as it is high
describe('clip', () => {
  it('breaks a text into lines that fit', () => {
    expect(wrap('You have never heard this song', 8, width)).toEqual(['You have never', 'heard this song']);
    expect(wrap('Supercalifragilistic', 2, width)).toEqual(['Supercalifragilistic']);
    expect(wrap('', 8, width)).toEqual(['']);
  });
  it('makes a long name smaller, then puts it on two lines, and it always fits', () => {
    expect(fit('Noah Guy', 92, 68, 940, width)).toEqual({ size: 92, lines: ['Noah Guy'] });
    for (const name of ['The Extraordinarily Long Named Orchestra of Bartholomew Etanislao van Dijk', 'Supercalifragilisticexpialidocious']) {
      const f = fit(name, 92, 68, 940, width);
      expect(f.lines.length).toBeLessThan(3);
      for (const l of f.lines) expect(width(l) * f.size).toBeLessThanOrEqual(940);
    }
  });
  it('names the file after the song', () => {
    expect(fileName({ artist: 'Siavosh', title: 'So High [Live] / 2', city: '' }, 'instagram')).toBe('siavosh-so-high-live-2-instagram.mp4');
    expect(fileName({ artist: '///', title: '', city: '' }, 'instagram')).toBe('clip-instagram.mp4');
  });
});
