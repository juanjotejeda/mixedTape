import { describe, expect, it } from 'vitest';
import { GENRES, MOODS, getJSON, newList, NO_COVER, Store, urlFor, type Raw } from './audius';
import { bounds, ITEM_H, ITEM_W, layout, place } from './layout';

const raw = (id: string, genre = 'Rock', extra: Partial<Raw> = {}): Raw =>
  ({ id, title: `Song ${id}`, genre, duration: 200, permalink: `/a/${id}`, user: { name: 'Ana' }, artwork: { '480x480': `https://x/${id}.jpg` }, ...extra });

describe('Store.shape', () => {
  it('keeps playable tracks once per list; no cover gets the stand-in picture', () => {
    const s = new Store(), L = newList();
    s.shape([raw('1'), raw('1'), raw('2', 'Rock', { artwork: {} }), raw('3', 'Rock', { is_streamable: false })], L);
    expect(L.tracks.map((t) => t.id)).toEqual(['1', '2']);
    expect(L.tracks[1].art).toBe(NO_COVER);
    expect(L.tracks[0]).toMatchObject({ artist: 'Ana', url: 'https://audius.co/a/1', secs: 200 });
  });
  it('gives a song the same identity in every list', () => {
    const s = new Store(), a = newList(), b = newList();
    s.shape([raw('1')], a); s.shape([raw('1')], b);
    expect(a.tracks[0]).toBe(b.tracks[0]);
  });
});

describe('urlFor', () => {
  it('asks trending for a genre and popular search for a mood', () => {
    expect(urlFor('genre:R&B/Soul')).toContain('/tracks/trending?genre=R%26B%2FSoul&time=allTime&limit=100');
    expect(urlFor('mood:Cool')).toContain('/tracks/search?mood=Cool&sort_method=popular&limit=100');
    expect(urlFor('q:daft punk')).toContain('/tracks/search?query=daft+punk&limit=100');
  });
});

describe('getJSON', () => {
  it('retries after "too many requests", then gives the data', async () => {
    let calls = 0;
    const f = (async () => (++calls < 3 ? new Response('', { status: 429 }) : Response.json({ data: [raw('1')] }))) as typeof fetch;
    expect(await getJSON('u', 4, f, 0)).toHaveLength(1);
    expect(calls).toBe(3);
  });
  it('returns null when Audius does not answer', async () => {
    const f = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect(await getJSON('u', 4, f, 0)).toBeNull();
  });
});

describe('layout', () => {
  const s = new Store(), L = newList();
  s.shape([...Array(20)].map((_, i) => raw(`r${i}`, 'Rock')).concat([...Array(5)].map((_, i) => raw(`j${i}`, 'Jazz'))), L);
  const piles = layout(L.tracks);
  it('makes one pile per genre, biggest first', () => {
    expect(piles.map((p) => [p.name, p.ts.length])).toEqual([['Rock', 20], ['Jazz', 5]]);
  });
  it('keeps piles apart', () => {
    const [a, b] = piles;
    expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan(a.r + b.r);
  });
  it('gives each case room so the covers show (pile area at least 2x the cases)', () => {
    for (const p of piles) expect(Math.PI * p.r ** 2).toBeGreaterThanOrEqual(2 * p.ts.length * ITEM_W * ITEM_H);
  });
  it('places every case inside the bounds, and nothing else', () => {
    const items = place(piles[0], 0), b = bounds(piles);
    expect(items).toHaveLength(20);
    expect(items.every((x) => x.t)).toBe(true);
    for (const x of items) { expect(x.x).toBeGreaterThanOrEqual(b.l); expect(x.y).toBeGreaterThanOrEqual(b.t); }
  });
  it('lays the cases out differently on every load', () => {
    const spot = () => Object.fromEntries(place(layout(L.tracks)[0], 0).map((x) => [x.k, `${x.x},${x.y}`]));
    const a = spot(), b = spot();
    expect(Object.keys(a).some((k) => a[k] !== b[k])).toBe(true);
  });
  it('slides every case in from far away', () => {
    for (const x of place(piles[0], 0)) expect(Math.hypot(x.dx, x.dy)).toBeGreaterThanOrEqual(500);
  });
  it('puts the middle of a pile on top', () => {
    const items = place(piles[0], 0);
    expect(items[0].z).toBeGreaterThan(items[items.length - 1].z);
  });
});

import { lightness } from './palette';
describe('lightness', () => {
  it('reads hex and hsl', () => {
    expect(lightness('#ffffff')).toBeCloseTo(1); expect(lightness('#000000')).toBeCloseTo(0);
    expect(lightness('hsl(0 0% 100%)')).toBeCloseTo(1);
    expect(lightness('hsl(45 90% 45%)')).toBeGreaterThan(0.5); // mustard: light enough for dark text
    expect(lightness('hsl(240 80% 30%)')).toBeLessThan(0.3);
  });
});

import { contrast, readable } from './palette';
describe('readable', () => {
  it('darkens a pale colour until it reads on cream (3:1, large text)', () => {
    const c = readable('hsl(50 80% 75%)', '#faedcd');
    expect(contrast(c, '#faedcd')).toBeGreaterThanOrEqual(3);
  });
  it('leaves a dark enough colour alone', () => {
    expect(readable('#2c2c31', '#faedcd')).toBe('#2c2c31');
  });
});

import { PROMO_H, PROMO_W, promoSpots } from './layout';
import { inSeason, isXmas } from './audius';
describe('xmas promo', () => {
  const raw = (n: number): Raw[] => Array.from({ length: n }, (_, i) => ({ id: `x${i}`, title: `t${i}`, genre: i % 3 ? 'Pop' : 'Rock' }));
  const overlaps = (a: { x: number; y: number }, s: { x: number; y: number }) =>
    a.x < s.x + PROMO_W && a.x + ITEM_W * 1.3 > s.x && a.y < s.y + PROMO_H && a.y + ITEM_H > s.y;
  it('no tape lies over a promo spot, and two spots are far apart', () => {
    const L = newList(); new Store().shape(raw(120), L);
    const ps = layout(L.tracks), spots = promoSpots(ps);
    expect(spots.length).toBeGreaterThanOrEqual(1);
    for (const [pi, p] of ps.entries()) for (const c of place(p, pi, spots)) for (const s of spots) expect(overlaps(c, s)).toBe(false);
    if (spots.length === 2) expect(Math.hypot(spots[0].x - spots[1].x, spots[0].y - spots[1].y)).toBeGreaterThan(1500);
  });
  it('a big pile (see all) gets several promos at random spots, far apart, none under a tape', () => {
    const L = newList(); new Store().shape(Array.from({ length: 600 }, (_, i) => ({ id: `y${i}`, title: `t${i}`, genre: ['Pop', 'Rock', 'Jazz', 'Folk', 'Lo-Fi', 'Soul'][i % 6] })), L);
    const ps = layout(L.tracks), spots = promoSpots(ps);
    expect(spots.length).toBeGreaterThanOrEqual(3);
    for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1500);
    for (const [pi, p] of ps.entries()) for (const c of place(p, pi, spots)) for (const s of spots) expect(overlaps(c, s)).toBe(false);
    expect(JSON.stringify(promoSpots(ps).slice(1))).not.toBe(JSON.stringify(spots.slice(1)));
  });
  it('shows Dec 1 to Jan 6 only', () => {
    expect(inSeason(new Date(2026, 11, 1))).toBe(true);
    expect(inSeason(new Date(2027, 0, 6))).toBe(true);
    expect(inSeason(new Date(2027, 0, 7))).toBe(false);
    expect(inSeason(new Date(2026, 10, 30))).toBe(false);
  });
  it('keeps only Christmassy titles', () => {
    expect(isXmas('Last Christmas (Remix)')).toBe(true);
    expect(isXmas('"Journeying" by Christian JaLon')).toBe(false);
    expect(urlFor('xmas:Xmas songs')).toContain('query=christmas');
  });
});

import { labelFor } from './palette';
describe('labelFor', () => {
  const c = (body: string) => [body, body, body, body, body, body] as const;
  it('picks a light label in the cover colour family', () => {
    expect(labelFor(c('hsl(210 60% 45%)'))).toBe('sky');
    expect(labelFor(c('hsl(140 50% 40%)'))).toBe('mint');
    expect(labelFor(c('hsl(25 70% 50%)'))).toBe('peach');
    expect(labelFor(c('hsl(52 70% 50%)'))).toBe('lemon');
    expect(labelFor(c('hsl(335 60% 50%)'))).toBe('pink');
    expect(labelFor(c('hsl(275 50% 50%)'))).toBe('lilac');
  });
  it('grey covers get a varied, non-yellow colour (same cover, same colour); none: white', () => {
    const greys = ['hsl(200 5% 50%)', 'hsl(0 0% 20%)', 'hsl(30 8% 70%)', 'hsl(0 0% 85%)', 'hsl(220 10% 35%)', 'hsl(0 0% 50%)'].map((g) => labelFor(c(g)));
    expect(greys.every((l) => !['cream', 'lemon', 'white'].includes(l))).toBe(true);
    expect(new Set(greys).size).toBeGreaterThan(2);
    expect(labelFor(c('hsl(0 0% 20%)'))).toBe(labelFor(c('hsl(0 0% 20%)')));
    expect(labelFor(undefined)).toBe('white');
  });
  it('only clear yellows get lemon; mustard and brown go peach', () => {
    expect(labelFor(c('hsl(38 60% 45%)'))).toBe('peach');
    expect(labelFor(c('hsl(70 50% 45%)'))).toBe('mint');
  });
});

import { cassetteSvg } from '@mixedtape/shared';
it('the reel window is the shell colour', () => {
  const svg = cassetteSvg('cover', ['#a77fb0', '#7a5a80', '#b02f5a', '#b995c0', '#123456', '#4a2560']);
  expect(svg).toContain('<rect fill="#a77fb0" x="82.63"');
  expect(svg).not.toContain('#123456');
});

describe('GENRES', () => {
  it('is in alphabetical order for the dropdown', () => {
    expect(GENRES).toEqual([...GENRES].sort((a, b) => a.localeCompare(b, 'en')));
  });
});

describe('MOODS', () => {
  it('is in alphabetical order for the dropdown', () => {
    expect(MOODS).toEqual([...MOODS].sort((a, b) => a.localeCompare(b, 'en')));
    expect(MOODS[0]).toBe('Aggressive');
  });
});
