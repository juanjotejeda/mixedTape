import { describe, expect, it, vi } from 'vitest';
import { watchSound } from './sound';

// A stand-in audio element: just events plus paused/currentTime.
function fakeAudio() {
  const a = new EventTarget() as EventTarget & { paused: boolean; currentTime: number };
  a.paused = true; a.currentTime = 0;
  return a;
}

describe('watchSound (turning reels)', () => {
  it('stays still while the song loads and only turns once its position moves', () => {
    vi.useFakeTimers();
    const a = fakeAudio(), seen: boolean[] = [];
    watchSound(a as unknown as HTMLAudioElement, (on) => seen.push(on));
    a.paused = false;                                  // Play pressed, nothing heard yet
    a.dispatchEvent(new Event('playing'));
    a.dispatchEvent(new Event('timeupdate'));          // position still 0
    expect(seen).not.toContain(true);
    a.currentTime = 0.25; a.dispatchEvent(new Event('timeupdate'));
    expect(seen.at(-1)).toBe(true);
    a.dispatchEvent(new Event('waiting'));             // buffering: stop
    expect(seen.at(-1)).toBe(false);
    a.currentTime = 0.5; a.dispatchEvent(new Event('timeupdate'));
    expect(seen.at(-1)).toBe(true);
    vi.advanceTimersByTime(800);                       // position stuck with no event: stop
    expect(seen.at(-1)).toBe(false);
    vi.useRealTimers();
  });
});
