import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchLoad, watchSound } from './sound';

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

describe('watchLoad (a song that is slow or fails to load)', () => {
  const setup = () => {
    vi.useFakeTimers();
    const a = Object.assign(new EventTarget(), { paused: false, currentTime: 0, error: null as unknown, src: 'song', loads: 0, plays: 0, load() { a.loads++; a.error = null; a.paused = true; a.currentTime = 0; }, play() { a.plays++; a.paused = false; return Promise.resolve(); } });
    const slow = vi.fn(), stop = vi.fn();
    return { a, slow, stop, off: watchLoad(a as unknown as HTMLAudioElement, slow, stop) };
  };
  afterEach(() => { vi.useRealTimers(); });
  it('says it is loading, and stops saying so once the song moves', () => {
    const { a, slow, off } = setup();
    vi.advanceTimersByTime(2000); expect(slow).toHaveBeenLastCalledWith(true);
    a.currentTime = 1; vi.advanceTimersByTime(1000); expect(slow).toHaveBeenLastCalledWith(false);
    off();
  });
  it('loads a failed song again, from the same second', () => {
    const { a, stop, off } = setup();
    a.currentTime = 30; vi.advanceTimersByTime(1000);
    a.error = {}; vi.advanceTimersByTime(2000);
    expect([a.loads, a.plays]).toEqual([1, 1]);
    a.dispatchEvent(new Event('loadedmetadata')); expect(a.currentTime).toBe(30);
    expect(stop).not.toHaveBeenCalled();
    off();
  });
  it('gives a slow song longer each time, then gives up and says so', () => {
    const { a, stop, off } = setup();
    vi.advanceTimersByTime(9000); expect(a.loads).toBe(0);
    vi.advanceTimersByTime(2000); expect(a.loads).toBe(1);
    vi.advanceTimersByTime(15000); expect(a.loads).toBe(1);
    vi.advanceTimersByTime(120000); expect(a.loads).toBe(3);
    expect(stop).toHaveBeenCalledExactlyOnceWith(true);
    off();
  });
  it('lets go when the phone itself paused the song (a call, headphones out)', () => {
    const { a, stop, off } = setup();
    a.currentTime = 12; vi.advanceTimersByTime(1000);
    a.paused = true; vi.advanceTimersByTime(3000);
    expect(stop).toHaveBeenCalledExactlyOnceWith(false); expect(a.loads).toBe(0);
    off();
  });
});
