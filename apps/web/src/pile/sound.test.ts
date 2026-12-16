import { describe, expect, it, vi } from 'vitest';
import { watchSound } from './sound';

// A stand-in audio element: just events plus paused/currentTime.
function fakeAudio() {
  const a = new EventTarget() as EventTarget & { paused: boolean; currentTime: number };
  a.paused = true; a.currentTime = 0;
  return a;
}

describe('watchSound (turning reels)', () => {
  it('waits for audible sound, not just a moving position', () => {
    vi.useFakeTimers();
    const a = fakeAudio(), seen: boolean[] = [];
    let loud = 0;
    watchSound(a as unknown as HTMLAudioElement, (on) => seen.push(on), () => loud);
    a.paused = false; a.dispatchEvent(new Event('play'));
    a.currentTime = 0.4; vi.advanceTimersByTime(300);  // playing, but silent intro
    expect(seen).not.toContain(true);
    loud = 0.2; a.currentTime = 0.6; vi.advanceTimersByTime(150);
    expect(seen.at(-1)).toBe(true);                     // music heard: reels turn
    loud = 0; a.currentTime = 0.9; vi.advanceTimersByTime(150);
    expect(seen.at(-1)).toBe(true);                     // a quiet bar mid-song keeps them turning
    a.paused = true; a.dispatchEvent(new Event('pause'));
    expect(seen.at(-1)).toBe(false);
    a.dispatchEvent(new Event('emptied'));              // next song: must be heard again
    a.paused = false; a.currentTime = 0.3; vi.advanceTimersByTime(300);
    expect(seen.at(-1)).toBe(false);
    vi.useRealTimers();
  });

  it('stops when the position stops moving', () => {
    vi.useFakeTimers();
    const a = fakeAudio(), seen: boolean[] = [];
    watchSound(a as unknown as HTMLAudioElement, (on) => seen.push(on), () => 0.5);
    a.paused = false; a.currentTime = 0.2; vi.advanceTimersByTime(150);
    expect(seen.at(-1)).toBe(true);
    vi.advanceTimersByTime(800);                        // stuck, no event
    expect(seen.at(-1)).toBe(false);
    vi.useRealTimers();
  });
});

describe('the sound meter on phones', () => {
  it('never routes the music through Web Audio on a touch screen (iPhones pause it, which silences the song)', async () => {
    const made = vi.fn();
    vi.stubGlobal('AudioContext', class { constructor() { made(); } });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }));
    const a = fakeAudio() as unknown as HTMLAudioElement & { crossOrigin: string };
    a.crossOrigin = 'anonymous';
    const set = vi.fn();
    const off = watchSound(a, set);
    a.dispatchEvent(new Event('playing'));
    await Promise.resolve();
    expect(made).not.toHaveBeenCalled();
    off(); vi.unstubAllGlobals();
  });
});
