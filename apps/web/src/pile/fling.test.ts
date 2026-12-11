import { describe, expect, it } from 'vitest';
import { glide, releaseSpeed } from './fling';

describe('fling (the table keeps gliding after a drag)', () => {
  it('slows smoothly to a stop, travelling about speed × 325 ms', () => {
    let v = 1, dist = 0, last = Infinity, frames = 0;
    while (v) { const s = glide(v, 16); expect(Math.abs(s.v)).toBeLessThan(last); last = Math.abs(s.v); dist += s.d; v = s.v; frames++; }
    expect(dist).toBeGreaterThan(280);
    expect(dist).toBeLessThan(340);
    expect(frames).toBeLessThan(120); // done within ~2 s
  });
  it('keeps its direction', () => {
    expect(glide(-2, 16).d).toBeLessThan(0);
  });
  it('does not fling if the pointer paused before letting go', () => {
    expect(releaseSpeed(1.5, 120)).toBe(0);
    expect(releaseSpeed(1.5, 20)).toBe(1.5);
  });
  it('ignores a tiny flick', () => {
    expect(releaseSpeed(0.05, 10)).toBe(0);
  });
});
