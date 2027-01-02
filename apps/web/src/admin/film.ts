// The clip: 15 upright seconds of our player with the artist's own song file, drawn on a canvas and written to an MP4 by the browser.
// The file is read on this device and never uploaded. The sound never comes from Audius (API Terms).
import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } from 'mediabunny';
import deckImg from '../pile/deck.webp';
import keyDown from '../pile/key-down.webp';
import insideImg from '../pile/tape-in.webp';
import hubImg from '../pile/tape-hub.webp';
import driveImg from '../pile/tape-drive.webp';
import shellImg from '../pile/tape-shell.webp';
import labelImg from '../pile/tape-label.webp';
import insertSound from '../pile/cassette-in.m4a?url';
import caseSound from '../pile/case-open.m4a?url';

export type Words = { artist: string; title: string; city: string };
export const CLIPS = [
  { id: 'tiktok-youtube', name: 'TikTok and YouTube', hook: 'You have never heard this song' },
  { id: 'instagram', name: 'Instagram', hook: 'Send this to the friend who always asks what you are listening to' },
] as const;
/** What an artist can open their own video with. */
export const LINES = ['You have never heard this song', 'I put my song on a cassette', 'Send this to the friend who always asks what you are listening to'] as const;
export type Look = 'dark' | 'light' | 'colour';
export const LOOKS: [Look, string][] = [['dark', 'Dark'], ['light', 'Light'], ['colour', 'Colour']];
/** The room round the player: its middle and edge, the words, the city, the last line. */
const roomOf = (look: Look, hue: number) => look === 'light' ? { mid: '#fff', edge: '#d4d4d4', text: '#1a1a1a', soft: '#555', end: '#ff4400' }
  : look === 'colour' ? { mid: `hsl(${hue} 50% 34%)`, edge: `hsl(${hue} 55% 15%)`, text: '#fff', soft: '#ffffffc9', end: '#fff' } : { mid: '#3a3a3b', edge: '#161617', text: '#fff', soft: '#c9c9c9', end: '#ff4400' };
export const W = 1080, H = 1920, LEN = 15, SONG = 10.9; // SONG: how much of the file is heard, in seconds
const LAND = 0.95, PLAY = 1.75, MUSIC = 2, STOP = 12.15, LIFT = 12.55; // the tape sits, play goes down, the music starts, stop goes down, the tape leaves

/** Breaks a text into lines no wider than `max`. */
export function wrap(text: string, max: number, width: (s: string) => number) {
  const out = [''];
  for (const w of text.trim().split(/\s+/)) { const n = `${out.at(-1)} ${w}`.trim(); if (out.at(-1) && width(n) > max) out.push(w); else out[out.length - 1] = n; }
  return out;
}
/** The biggest size that fits: on one line down to `two`, then smaller on two lines. `width`: how wide a text is at size 1. */
export function fit(text: string, big: number, two: number, max: number, width: (s: string) => number) {
  for (let size = big; ; size -= 2) {
    const lines = size > two ? [text.trim()] : wrap(text, max / size, width);
    if (size <= 20 || (lines.length < 3 && lines.every((l) => width(l) * size <= max))) return { size, lines };
  }
}
export const fileName = (w: Words, id: string) => `${[w.artist, w.title].join(' ').normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 60) || 'clip'}-${id}.mp4`;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2), out3 = (x: number) => 1 - (1 - x) ** 3;
const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const pic = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

/** Turns the red plastic to another colour: what CSS hue-rotate does, on the pixels, because Safari's canvas has no filter. */
function turn(img: HTMLImageElement, deg: number) {
  const [c, x] = sheet(1590, 976); x.drawImage(img, 0, 0, 1590, 976);
  const d = x.getImageData(0, 0, 1590, 976), p = d.data, a = (deg * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a);
  const m = [0.213 + C * 0.787 - S * 0.213, 0.715 - C * 0.715 - S * 0.715, 0.072 - C * 0.072 + S * 0.928, 0.213 - C * 0.213 + S * 0.143, 0.715 + C * 0.285 + S * 0.14, 0.072 - C * 0.072 - S * 0.283, 0.213 - C * 0.213 - S * 0.787, 0.715 - C * 0.715 + S * 0.715, 0.072 + C * 0.928 + S * 0.072];
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const r = p[i], g = p[i + 1], b = p[i + 2]; for (let k = 0; k < 3; k++) p[i + k] = m[k * 3] * r + m[k * 3 + 1] * g + m[k * 3 + 2] * b; }
  x.putImageData(d, 0, 0); return c;
}

// The player's measures: the same shares of its width and height as in pile.css.
const DW = 960, DH = 1000, CW = DW * 0.7692, CH = (CW * 976) / 1590, CX = DW * 0.1275, CY = DH * 0.1244, EDGE = 100, DENSE = 1.4;
const KEY = { top: 0.7949, high: 0.1545, icon: 0.698 };
const FF = { x: 0.2449, w: 0.1437, at: 0.352, wide: 0.373, box: 54, d: 'M1.5 1.5 27 14.5 1.5 27.5ZM27 1.5 52.5 14.5 27 27.5Z' };
const STOPKEY = { x: 0.4312, w: 0.1609, at: 0.39, wide: 0.226, box: 36, d: 'M1.5 1.5h33v25h-33Z' }, PLAYKEY = { x: 0.6053, w: 0.1457, at: 0.382, wide: 0.285, box: 41, d: 'M1.5 1.5 39.5 15 1.5 28.5Z' };
function icon(g: CanvasRenderingContext2D, k: typeof FF, colour: string) {
  const s = (DW * k.w * k.wide) / k.box;
  g.save(); g.translate(DW * (k.x + k.w * k.at), DH * (KEY.top + KEY.high * KEY.icon)); g.scale(s, s); g.lineWidth = 2.6; g.lineJoin = 'round'; g.strokeStyle = colour; g.stroke(new Path2D(k.d)); g.restore();
}

const parts = () => Promise.all([...[deckImg, keyDown, insideImg, hubImg, driveImg, shellImg, labelImg].map(pic)]);
let loaded: ReturnType<typeof parts> | undefined;
const fonts = (w: Words) => Promise.all([`700 32px Doto`, `92px "Indie Flower"`, '400 56px Inter', '500 92px Inter'].map((f) => document.fonts.load(f, `Aa${w.artist}${w.title}${w.city}`)));

/** Everything that stays the same is drawn once; gives back the drawing of one moment. */
export async function painter(w: Words, hue: number, look: Look = 'dark') {
  const room = roomOf(look, hue);
  loaded ??= parts(); loaded.catch(() => { loaded = undefined; });
  const [[deck, down, inside, hub, drive, shell, label]] = await Promise.all([loaded, fonts(w)]);
  const artist = w.artist.trim(), title = w.title.trim(), city = w.city.trim();
  const [top, tx] = sheet(1590, 976);
  tx.globalAlpha = 0.96; tx.drawImage(turn(shell, hue), 0, 0); tx.globalAlpha = 1; tx.drawImage(turn(label, hue), 0, 0); // 0.96: the usual tint, plastic() in shared
  tx.fillStyle = '#1c1b19'; tx.textAlign = 'center'; tx.font = '100px "Indie Flower"'; tx.font = `${Math.min(92, 112000 / Math.max(1, tx.measureText(artist).width))}px "Indie Flower"`; tx.fillText(artist, 795, 226);
  const [lifted, lx] = sheet(1790, 1176); // the insides with a shadow, for the tape in the air
  lx.shadowColor = '#000b'; lx.shadowBlur = 90; lx.shadowOffsetY = 55; lx.drawImage(inside, 100, 100, 1590, 976);
  const [body, bx] = sheet((DW + 2 * EDGE) * DENSE, (DH + 2 * EDGE) * DENSE);
  bx.scale(DENSE, DENSE); bx.translate(EDGE, EDGE); bx.shadowColor = '#000a'; bx.shadowBlur = 50 * DENSE; bx.shadowOffsetY = 24 * DENSE; bx.drawImage(deck, 0, 0, DW, DH); bx.shadowColor = 'transparent';
  for (const k of [FF, STOPKEY, PLAYKEY]) icon(bx, k, '#141414');
  const [back, kx] = sheet(W, H), glow = kx.createRadialGradient(540, 950, 100, 540, 950, 1100);
  glow.addColorStop(0, room.mid); glow.addColorStop(1, room.edge); kx.fillStyle = glow; kx.fillRect(0, 0, W, H);
  const [shade, sx] = sheet(W, 520), fade = sx.createLinearGradient(0, 0, 0, 520); // the room again, over the falling tape, so the words stay readable
  sx.drawImage(back, 0, 0); fade.addColorStop(0, '#000e'); fade.addColorStop(0.72, '#000a'); fade.addColorStop(1, '#0000'); sx.globalCompositeOperation = 'destination-in'; sx.fillStyle = fade; sx.fillRect(0, 0, W, 520);

  type Line = { text: string; size: number; weight: number; colour: string };
  const [, ruler] = sheet(1, 1), wide = (weight: number) => (s: string) => { ruler.font = `${weight} 100px Inter`; return ruler.measureText(s).width / 100; };
  const lines = (text: string, big: number, two: number, weight: number, colour: string): Line[] => { const f = fit(text, big, two, 940, wide(weight)); return f.lines.map((l) => ({ text: l, size: f.size, weight, colour })); };
  const about = [...lines(artist, 92, 68, 500, room.text), ...lines(title, 56, 44, 400, room.text), ...(city ? lines(city, 44, 30, 400, room.soft) : [])];
  const end: Line[] = [{ text: 'Full song on', size: 64, weight: 400, colour: room.text }, { text: 'mymixtape.fun', size: 108, weight: 500, colour: room.end }];
  const hooks = new Map<string, Line[]>();
  const hookOf = (hook: string) => { if (!hooks.has(hook)) { const long = hook.length > 40, size = long ? 68 : 88; hooks.set(hook, wrap(hook, (long ? 900 : 800) / size, wide(500)).map((text) => ({ text, size, weight: 500, colour: room.text }))); } return hooks.get(hook)!; };
  const say = (g: CanvasRenderingContext2D, ls: Line[], alpha: number, dy = 0) => {
    if (alpha <= 0) return;
    let y = 292 - ls.reduce((n, l) => n + l.size * 1.18, 0) / 2 + dy; // always round the middle of the free room above the player
    g.globalAlpha = alpha; g.textAlign = 'center';
    for (const l of ls) { g.font = `${l.weight} ${l.size}px Inter`; g.fillStyle = l.colour; g.fillText(l.text, 540, y + l.size * 0.92); y += l.size * 1.18; }
    g.globalAlpha = 1;
  };
  const song = `${title} – ${artist}`.toUpperCase();

  return (g: CanvasRenderingContext2D, t: number, hook: string) => {
    g.drawImage(back, 0, 0);
    const near = ease(span(t, 1.7, 3)), far = ease(span(t, 12, 13)), z = 1 + 0.34 * near + 0.05 * span(t, 3, 12.1) - 0.39 * far;
    const bump = t > LAND && t < LAND + 0.35 ? 7 * Math.exp(-(t - LAND) * 12) * Math.cos((t - LAND) * 45) : 0;
    g.save(); g.translate(540, 900 + 70 * near - 70 * far + bump); g.scale(z, z); g.translate(-DW / 2, -(CY + CH / 2));
    g.drawImage(body, -EDGE, -EDGE, DW + 2 * EDGE, DH + 2 * EDGE);
    for (const [on, k] of [[t >= PLAY - 0.08 && t < STOP, PLAYKEY], [t >= STOP - 0.02 && t < STOP + 0.3, STOPKEY]] as const) if (on) { g.drawImage(down, DW * k.x, DH * KEY.top, DW * k.w, DH * KEY.high); icon(g, k, '#e2e2e2'); }
    g.save(); g.beginPath(); g.rect(DW * 0.13, DH * 0.0428, DW * 0.7433, DH * 0.0457); g.clip(); // the display
    g.font = '700 32px Doto'; g.fillStyle = '#f2a91d'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const shown = t < PLAY ? 'INSERT TAPE' : t < STOP ? song : 'MYMIXTAPE.FUN', sw = g.measureText(shown).width, run = sw > DW * 0.72 ? sw + 90 : 0, off = run ? ((t - PLAY) * 70) % run : 0;
    for (const k of run ? [0, 1] : [0]) g.fillText(shown, DW * 0.14 - off + k * run, DH * 0.0675);
    g.restore(); g.textBaseline = 'alphabetic';
    const fall = clamp(t / LAND), up = out3(span(t, LIFT - 0.15, LIFT + 0.2)), go = ease(span(t, LIFT + 0.1, LIFT + 0.95)); // the tape
    if (go < 1) {
      const s = (CW / 1590) * (1 + 0.06 * up + 0.1 * (1 - fall));
      g.save(); g.translate(CX + CW / 2 + go * 1250, CY + CH / 2 - (1 - fall ** 2.2) * 1200 - up * 26); g.rotate((1 - fall) * -0.16 + go * 0.12); g.scale(s, s); g.translate(-795, -488);
      if (fall < 1 || up > 0) g.drawImage(lifted, -100, -100); else g.drawImage(inside, 0, 0, 1590, 976);
      const spun = t < PLAY ? 0 : t < STOP ? t - PLAY : STOP - PLAY + 0.12 * out3(span(t, STOP, STOP + 0.3)), d = 1590 * 0.1944;
      for (const x of [0.1916, 0.6041]) { g.save(); g.translate(1590 * x + d / 2, 976 * 0.2899 + d / 2); g.rotate((-spun / 1.8) * 2 * Math.PI); g.drawImage(hub, -d / 2, -d / 2, d, d); if (fall === 1 && up < 0.5) g.drawImage(drive, -d / 2, -d / 2, d, d); g.restore(); }
      g.drawImage(top, 0, 0); g.restore();
    }
    g.restore();
    g.drawImage(shade, 0, 0);
    const inn = out3(span(t, 2.3, 2.7)), last = span(t, 12.2, 12.6);
    say(g, hookOf(hook), 1 - span(t, 2, 2.3)); say(g, about, span(t, 2.3, 2.7) * (1 - span(t, 11.9, 12.15)), 18 * (1 - inn)); say(g, end, last, 18 * (1 - out3(last)));
  };
}
export type Paint = Awaited<ReturnType<typeof painter>>;

const decode = (data: ArrayBuffer) => new OfflineAudioContext(2, 1, 48000).decodeAudioData(data);
export const readSong = async (file: File) => decode(await file.arrayBuffer());
const sound = async (url: string) => decode(await (await fetch(url)).arrayBuffer());
let clicks: Promise<[AudioBuffer, AudioBuffer]> | undefined;
const clickSounds = () => { clicks ??= Promise.all([sound(insertSound), sound(caseSound)]); clicks.catch(() => { clicks = undefined; }); return clicks; };

const VIDEO = { codec: 'avc', bitrate: 10e6 } as const, AUDIO = { codec: 'aac', bitrate: 192e3 } as const, FPS = 30, RATE = 48000;
/** Can this browser write the MP4 all three channels take? */
export const able = async () => typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined' && (await canEncodeVideo('avc', { width: W, height: H, bitrate: VIDEO.bitrate })) && canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: AUDIO.bitrate });

/** The clip's whole sound, from second `t0` of `ac` on: the tape goes in, the song, the tape comes out. */
async function soundtrack(ac: BaseAudioContext, song: AudioBuffer, from: number, when: () => number) {
  const [insert, click] = await clickSounds(), t0 = when(), all: AudioBufferSourceNode[] = [];
  const play = (buffer: AudioBuffer, at: number, vol: number, off = 0, dur?: number) => { const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = buffer; v.gain.value = vol; s.connect(v).connect(ac.destination); s.start(t0 + at, off, dur); all.push(s); return v.gain; };
  play(insert, 0, 0.9, 1.45 - LAND); // its clack is 1.45 s in
  const v = play(song, MUSIC, 0, from, SONG), on = t0 + MUSIC;
  v.setValueAtTime(0, on); v.linearRampToValueAtTime(0.85, on + 0.08); v.setValueAtTime(0.85, t0 + 11.4); v.linearRampToValueAtTime(0, t0 + 12.6);
  play(click, LIFT - 0.32, 0.32);
  return { t0, stop: () => all.forEach((s) => s.stop()) };
}
type Job = { canvas: HTMLCanvasElement; paint: Paint; hook: string; song: AudioBuffer; from: number; stop: AbortSignal };
const brush = (c: HTMLCanvasElement) => c.getContext('2d', { alpha: false })!;

/** Plays the clip on the page, with sound, until its end or `stop`. */
export async function preview({ ac, canvas, paint, hook, song, from, stop }: Job & { ac: AudioContext }) {
  const s = await soundtrack(ac, song, from, () => ac.currentTime + 0.06), g = brush(canvas);
  try {
    await new Promise<void>((done, fail) => {
      const step = () => { if (stop.aborted) return; const t = ac.currentTime - s.t0; paint(g, clamp(t, 0, LEN - 0.001), hook); if (t < LEN) requestAnimationFrame(step); else done(); };
      if (stop.aborted) return fail(stop.reason);
      stop.addEventListener('abort', () => fail(stop.reason), { once: true }); requestAnimationFrame(step);
    });
  } finally { s.stop(); }
}

/** Writes one clip, picture by picture, so nothing can stutter and sound and picture always match, however slow the phone.
 *  Not MediaRecorder: it starts late now and then, and the picture then runs up to a second behind the sound. */
export async function film({ canvas, paint, hook, song, from, stop, told }: Job & { told: (share: number) => void }) {
  const off = new OfflineAudioContext(2, LEN * RATE, RATE); await soundtrack(off, song, from, () => 0);
  const sound = await off.startRendering(), g = brush(canvas), target = new BufferTarget();
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), pictures = new CanvasSource(canvas, VIDEO), heard = new AudioBufferSource(AUDIO);
  out.addVideoTrack(pictures, { frameRate: FPS }); out.addAudioTrack(heard);
  try {
    await out.start(); await heard.add(sound); heard.close();
    for (let i = 0; i < LEN * FPS; i++) {
      if (i % 15 === 0) { told(i / (LEN * FPS)); await new Promise((r) => setTimeout(r)); } // lets the page show how far it is, and take a tap on Cancel
      stop.throwIfAborted();
      paint(g, i / FPS, hook); await pictures.add(i / FPS, 1 / FPS);
    }
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return new Blob([target.buffer!], { type: 'video/mp4' });
}
