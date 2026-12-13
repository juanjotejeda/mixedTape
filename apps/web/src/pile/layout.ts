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
export function place(p: Pile, pi: number, holes: Spot[] = []): Placed[] {
  const n = p.entries.length;
  return p.entries.map(({ t, k }, i) => {
    const a = i * 2.39996 + rnd(k, 3), d = p.r * Math.sqrt((i + 0.5) / n);
    const [x, y] = clear(p.cx + Math.cos(a) * d - ITEM_W / 2, p.cy + Math.sin(a) * d - ITEM_H / 2, holes);
    return {
      t, k,
      x: Math.round(x),
      y: Math.round(y),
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

/** The Xmas promo's size in the world, and where it sits (top-left). */
export const PROMO_W = 600, PROMO_H = 280;
export type Spot = { x: number; y: number };
const PAD = 50; // room for a case's tilt and size

/** Push a case straight away from any promo it would cover. The cassette peeks out ~30% to the right of the case. */
function clear(x: number, y: number, holes: Spot[]): [number, number] {
  for (const h of holes) {
    const hx = h.x + PROMO_W / 2, hy = h.y + PROMO_H / 2;
    let dx = x + ITEM_W * 0.65 - hx, dy = y + ITEM_H / 2 - hy;
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    for (let i = 0; i < 400 && x < h.x + PROMO_W + PAD && x + ITEM_W * 1.3 > h.x - PAD && y < h.y + PROMO_H + PAD && y + ITEM_H > h.y - PAD; i++) { x += dx * 10; y += dy * 10; }
  }
  return [x, y];
}

/** One promo where the view opens (the biggest pile's middle), and a second far away when there's room. */
export function promoSpots(ps: Pile[]): Spot[] {
  if (!ps.length) return [];
  const at = (x: number, y: number) => ({ x: Math.round(x - PROMO_W / 2), y: Math.round(y - PROMO_H / 2) });
  const [a] = ps, spots = [at(a.cx, a.cy)];
  const far = ps.slice(1).sort((p, q) => Math.hypot(q.cx - a.cx, q.cy - a.cy) - Math.hypot(p.cx - a.cx, p.cy - a.cy))[0];
  if (far && Math.hypot(far.cx - a.cx, far.cy - a.cy) > 1500) spots.push(at(far.cx, far.cy));
  else if (a.r * 0.7 > 1500) { const t = Math.random() * Math.PI * 2; spots.push(at(a.cx + Math.cos(t) * a.r * 0.7, a.cy + Math.sin(t) * a.r * 0.7)); }
  return spots;
}
