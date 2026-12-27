import type { Track } from './audius';
import { rnd, tilt } from './looks';

export const ITEM_W = 216, ITEM_H = 262;
export type Entry = { t: Track; k: number };
export type Pile = { name: string; ts: Track[]; entries: Entry[]; r: number; cx: number; cy: number };
export type Placed = { t: Track; k: number; x: number; y: number; rot: number; scale: number; z: number; delay: number; dx: number; dy: number; spin: number };

/** One pile per genre, sized by how many tapes it holds, packed row by row. */
export function layout(tracks: Track[]): Pile[] {
  const groups = new Map<string, Track[]>();
  for (const t of tracks) { const g = t.genre || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(t); }
  const ps = [...groups].map(([name, ts]) => {
    // Shuffled on every load, so each visit lays the cases out somewhere new.
    const entries: Entry[] = ts.map((t) => ({ t, k: t.i, o: Math.random() })).sort((a, b) => a.o - b.o).map(({ t, k }) => ({ t, k }));
    return { name, ts, entries, r: 210 * Math.sqrt(entries.length) + 80, cx: 0, cy: 0 };
  }).sort((a, b) => b.ts.length - a.ts.length);
  const GAP = 650, W = Math.sqrt(ps.reduce((s, p) => s + (2 * p.r + GAP) ** 2, 0)) * 1.1;
  let x = 0, y = 0, rowH = 0;
  const seed = Math.random() * 1000;
  ps.forEach((p, j) => {
    const d = 2 * p.r + GAP;
    if (x && x + d > W) { x = 0; y += rowH; rowH = 0; }
    p.cx = Math.round(x + d / 2 + (rnd(j + seed, 31) - 0.5) * GAP * 0.5);
    p.cy = Math.round(y + d / 2 + (rnd(j + seed, 32) - 0.5) * GAP * 0.5);
    x += d; rowH = Math.max(rowH, d);
  });
  return ps;
}

/** Golden-angle scatter, roomy enough that most of each cover shows, middle on top. */
export function place(p: Pile, pi: number): Placed[] {
  const n = p.entries.length;
  return p.entries.map(({ t, k }, i) => {
    const a = i * 2.39996 + rnd(k, 3), d = p.r * Math.sqrt((i + 0.5) / n);
    return {
      t, k,
      x: Math.round(p.cx + Math.cos(a) * d - ITEM_W / 2),
      y: Math.round(p.cy + Math.sin(a) * d - ITEM_H / 2),
      rot: tilt(k, false),
      scale: +(0.92 + rnd(k, 17) * 0.16).toFixed(2),
      z: (pi + 1) * 1000 + n - i,
      delay: Math.min(i, 40) * 35,
      // Thrown in like a card: from 500–800px out in a random direction, turning 20–50° as it slides.
      spin: Math.round((Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 30)),
      ...((s) => ({ dx: Math.round(Math.cos(s) * (500 + Math.random() * 300)), dy: Math.round(Math.sin(s) * (500 + Math.random() * 300)) }))(Math.random() * Math.PI * 2),
    };
  });
}

export function bounds(piles: Pile[]) {
  const b = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  for (const p of piles) {
    b.l = Math.min(b.l, p.cx - p.r - ITEM_W); b.r = Math.max(b.r, p.cx + p.r + ITEM_W);
    b.t = Math.min(b.t, p.cy - p.r - ITEM_H); b.b = Math.max(b.b, p.cy + p.r + ITEM_H);
  }
  return b;
}

/** Desktop grid view: every tape upright in rows, pile after pile, about 1.6 times as wide as tall. */
const CELL_W = ITEM_W + 70, CELL_H = ITEM_H + 60; // room for the shadow and the lift on hover
export function grid(piles: Pile[]) {
  const total = piles.reduce((n, p) => n + p.entries.length, 0);
  // Each genre is a tidy block of rows (a heading over it), and the blocks sit side by side in shelves, like the piles.
  // Blocks are at least 3 tapes wide, so a heading has room to be read when zoomed out.
  const GX = 320, HEAD = 420; // between blocks; above each shelf for the headings (they grow as you zoom out)
  const width = Math.sqrt(total * CELL_W * CELL_H * 5); // about as wide as a desktop screen is wide
  const items: { t: Track; k: Entry['k']; x: number; y: number }[] = [], heads: { name: string; n: number; x: number; y: number; w: number }[] = [];
  let x = 0, y = 0, shelf = 0, right = 0;
  for (const p of piles) {
    const n = p.entries.length, c = Math.max(3, Math.ceil(Math.sqrt(n * 1.3))), w = c * CELL_W, h = Math.ceil(n / c) * CELL_H;
    if (x > 0 && x + w > width) { x = 0; y += shelf + HEAD; shelf = 0; }
    heads.push({ name: p.name, n, x, y, w: w + GX - 40 });
    p.entries.forEach(({ t, k }, i) => items.push({ t, k, x: Math.round(x + (i % c) * CELL_W), y: Math.round(y + 30 + Math.floor(i / c) * CELL_H) }));
    shelf = Math.max(shelf, h); right = Math.max(right, x + w); x += w + GX;
  }
  return { items, heads, box: { l: -40, t: -60, /* the first shelf's headings; zoomed far out they grow past it, into the margin */ r: right, b: y + shelf } };
}
