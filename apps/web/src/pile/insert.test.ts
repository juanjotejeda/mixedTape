import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { insertAfter } from './insert';

// A stand-in for the phone's sound system: it takes `wake` ms to start after the tap.
let wake = 0, played: { at: number; dur: number }[] = [], stopped = 0;
class Ctx {
  state = 'suspended'; born = 0; destination = {};
  get currentTime() { return this.state === 'running' ? (performance.now() - this.born) / 1000 : 0; }
  resume() { return new Promise<void>((ok) => setTimeout(() => { this.state = 'running'; this.born = performance.now(); ok(); }, wake)); }
  close() { return Promise.resolve(); }
  createGain() { return { gain: { value: 1 }, connect: (d: unknown) => d }; }
  createBufferSource() {
    const s = { buffer: { duration: 0 }, onended: null as null | (() => void), connect: (d: unknown) => d, stop: () => { stopped++; },
      start: (t: number) => { const wait = Math.max(0, t - this.currentTime) * 1000; played.push({ at: Math.round(performance.now() + wait), dur: s.buffer.duration }); setTimeout(() => s.onended?.(), wait + s.buffer.duration * 1000); } };
    return s;
  }
  decodeAudioData() { return Promise.resolve({ duration: 1.7 }); }
}
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(0); played = []; stopped = 0;
  vi.stubGlobal('AudioContext', Ctx); vi.stubGlobal('OfflineAudioContext', Ctx);
  vi.stubGlobal('fetch', async () => ({ arrayBuffer: async () => new ArrayBuffer(1) }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

for (const [name, ms, lands] of [['at once', 10, 1150], ['late', 3000, 3000]] as const)
  it(`plays the whole clunk before the music when the phone's sound starts ${name}`, async () => {
    wake = ms;
    const t0 = performance.now(), done = vi.fn(() => performance.now() - t0);
    insertAfter(1150, done);
    await vi.advanceTimersByTimeAsync(8000);
    expect(played.length).toBe(1);
    expect(played[0].at - t0).toBeGreaterThanOrEqual(lands - 5); expect(played[0].at - t0).toBeLessThan(lands + 50);
    expect(done).toHaveBeenCalledOnce();
    expect(done.mock.results[0].value).toBeGreaterThanOrEqual(lands + 1690);
  });
it('starts the music anyway when the sound never wakes up', async () => {
  wake = 1e7;
  const done = vi.fn();
  insertAfter(1150, done);
  await vi.advanceTimersByTimeAsync(4000);
  expect(done).toHaveBeenCalledOnce(); expect(played).toEqual([]);
});
it('stays silent once cancelled', async () => {
  wake = 500;
  const done = vi.fn();
  insertAfter(1150, done)();
  await vi.advanceTimersByTimeAsync(8000);
  expect(done).not.toHaveBeenCalled(); expect(played).toEqual([]);
});
