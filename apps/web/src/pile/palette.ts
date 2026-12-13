import { useEffect, useState } from 'react';
import type { ShellColors } from '@mixedtape/shared';

// Cassette colours picked from a cover: its main colour for the body, a second distinct colour for
// the stripe. Remembered per cover so the opened case matches the one in the pile.
// Kept for the session (sessionStorage) and keyed by the cover's path, not its node, so the make page
// gets the pile's colours even when it can't read the cover itself, or reaches it through another node.
const STORE = 'mt-palettes';
const saved: Record<string, ShellColors> = (() => { try { return JSON.parse(sessionStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
const key = (art: string) => { try { return new URL(art).pathname; } catch { return art; } };
const memo = {
  has: (art: string) => key(art) in saved,
  get: (art: string) => saved[key(art)] as ShellColors | undefined,
  set: (art: string, c: ShellColors) => { saved[key(art)] = c; try { sessionStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* full or blocked: memory only */ } },
};
export const paletteFor = (art: string) => memo.get(art);

type HSL = [number, number, number];
function hsl(r: number, g: number, b: number): HSL {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const css = ([h, s, l]: HSL) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Reads a loaded (CORS-clean) cover and remembers its colours; undefined if it can't be read. */
export function readPalette(img: HTMLImageElement, art: string): ShellColors | undefined {
  if (memo.has(art)) return memo.get(art);
  let px: Uint8ClampedArray;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(img, 0, 0, 32, 32); px = x.getImageData(0, 0, 32, 32).data;
  } catch { return undefined; }
  // 12 hue buckets (30° each), weighted by saturation, plus one grey bucket.
  const bins = Array.from({ length: 13 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < px.length; i += 4) {
    const [h, s, l] = hsl(px[i], px[i + 1], px[i + 2]);
    const colourful = s > 0.25 && l > 0.15 && l < 0.85;
    const bin = bins[colourful ? Math.floor(h / 30) % 12 : 12], w = colourful ? s : 0.3;
    bin.w += w; bin.r += px[i] * w; bin.g += px[i + 1] * w; bin.b += px[i + 2] * w;
  }
  const avg = (k: number): HSL => { const b = bins[k]; return hsl(b.r / b.w, b.g / b.w, b.b / b.w); };
  const order = [...bins.keys()].filter((k) => bins[k].w > 0).sort((a, b) => bins[b].w - bins[a].w);
  const main = order[0];
  // Stripe: the strongest colour at least 60° away from the body's, else the body's hue turned round.
  const far = order.find((k) => k !== 12 && main !== 12 && Math.min(Math.abs(k - main), 12 - Math.abs(k - main)) >= 2)
    ?? order.find((k) => k !== main);
  const [h, s, l0] = avg(main), l = clamp(l0, 0.28, 0.68);
  const band: HSL = far !== undefined && bins[far].w > 8 ? avg(far) : [(h + 150) % 360, Math.max(s, 0.5), 0.5];
  band[2] = clamp(band[2], 0.35, 0.65);
  const colours: ShellColors = [
    css([h, s, l]), css([h, s, l - 0.12]), css(band), css([h, s, l + 0.08]), css([h, s * 0.6, 0.88]), css([h, s, 0.15]),
  ];
  memo.set(art, colours);
  return colours;
}

/** '#rrggbb' or 'hsl(h s% l%)' as [r, g, b] 0–255. */
function toRgb(c: string) {
  let rgb: number[];
  const h = c.match(/hsl\(([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  if (h) {
    const [H, S, L] = [+h[1], +h[2] / 100, +h[3] / 100];
    const f = (n: number) => { const k = (n + H / 30) % 12; return L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    rgb = [f(0), f(8), f(4)].map((v) => v * 255);
  } else {
    const n = parseInt(c.replace('#', '').slice(0, 6), 16);
    rgb = [n >> 16, (n >> 8) & 255, n & 255];
  }
  return rgb;
}

/** 0 (black) to 1 (white), for picking readable text on a colour. */
export function lightness(c: string) {
  const rgb = toRgb(c);
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

const lum = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** WCAG contrast ratio of two colours. */
export const contrast = (a: string, b: string) => ratio(toRgb(a), toRgb(b));

/** The colour as is if it reads on bg (3:1, the bar for large text); else darkened, same hue, just enough. */
export function readable(c: string, bg: string) {
  const back = toRgb(bg);
  let rgb = toRgb(c);
  if (ratio(rgb, back) >= 3) return c;
  for (let i = 0; i < 40 && ratio(rgb, back) < 3; i++) rgb = rgb.map((v) => v * 0.94);
  return `rgb(${rgb.map(Math.round).join(' ')})`;
}

/** The cover's cassette colours, loading the cover if this page hasn't yet. Undefined until read (or if it can't be). */
/** Cover URL -> the other nodes Audius lists for it (filled as tracks arrive). */
export const mirrorsOf = new Map<string, string[]>();

export function useCoverPalette(art?: string) {
  const [c, setC] = useState(() => (art ? memo.get(art) : undefined));
  useEffect(() => {
    if (!art) return setC(undefined);
    if (memo.has(art)) return setC(memo.get(art));
    // A content node can be down: try the mirrors Audius lists for this cover, as the pile does.
    const next = [...(mirrorsOf.get(art) ?? [])];
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => setC(readPalette(img, art));
    img.onerror = () => { const m = next.shift(); if (m) img.src = m + new URL(art).pathname; };
    img.src = art;
  }, [art]);
  return c;
}

/** A light label in the same colour family as the cover's cassette (body hue), so each tape has its own page colour. Grey covers: cream. */
const LABEL_HUES = [['peach', 25], ['mint', 95], ['mint', 145], ['sky', 205], ['lilac', 270], ['pink', 335]] as const;
const SOFT = ['sky', 'mint', 'lilac', 'pink', 'peach'];
/** A light label in the cover's colour family. Lemon only for clear yellows; grey covers get a soft colour by lightness. */
export function labelFor(c?: ShellColors): string {
  const m = c?.[0].match(/hsl\(([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  if (!m) return 'white'; // colours not in yet (or unreadable): white, like the plain grey shell
  const [h, sat, l] = [+m[1], +m[2], +m[3]];
  if (sat < 15) return SOFT[Math.round(l / 7) % SOFT.length];
  if (h >= 46 && h <= 60) return 'lemon';
  const d = (a: number) => Math.min(Math.abs(a - h), 360 - Math.abs(a - h));
  return LABEL_HUES.reduce((a, b) => (d(b[1]) < d(a[1]) ? b : a))[0];
}
