import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Track } from './audius';
import { useCoverPalette } from './palette';
import { Footer } from '../Footer';
import shelfTop from './shelf-top.webp';
import spineCase from './spine-case.webp';

/** Phones: the tapes as a stack of cases seen edge-on, under a wooden shelf with the list's name taped on.
 *  Tapping a spine opens the tape as before; the yellow button opens the filters on a white screen. */
export function Shelf({ label, tracks, onOpen, filters, xmas = false, locked = false }: { locked?: boolean; xmas?: boolean; label: string; tracks: Track[]; onOpen: (t: Track, hue: number) => void; filters: (close: () => void) => ReactNode }) {
  const [sheet, setSheet] = useState<'' | 'in' | 'out'>('');
  const scroller = useRef<HTMLDivElement>(null);
  const width = useWidth();
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [label, tracks]); // a new list starts at the top
  const close = () => { setSheet('out'); setTimeout(() => setSheet(''), REDUCED() ? 0 : 420); };
  return (
    <>
      <div className="shelf" ref={scroller} inert={locked}>
        <div className="shelf-top"><img src={shelfTop} alt="" draggable={false} /><span>{label}</span></div>
        <ul className="spines">
          {tracks.map((t, i) => <Spine key={`${t.id}:${i}`} t={t} width={width} onOpen={(hue) => onOpen(t, hue)} xmas={xmas ? XMAS[i % 3] : undefined} />)}
        </ul>
        {tracks.length > 0 && <Footer page />}{/* not while a list is still loading: only the loader then */}
      </div>
      {sheet && <div className={`sheet ${sheet}`} role="dialog" aria-modal="true" aria-label="Filter the tapes">{filters(close)}</div>}
      <button type="button" disabled={locked} className={`fab${sheet === 'in' ? ' x' : ''}`} aria-label={sheet === 'in' ? 'Close the filters' : 'Filter the tapes'}
        aria-expanded={sheet === 'in'} onClick={() => (sheet === 'in' ? close() : setSheet('in'))}>
        <i /><i /><i />
      </button>
    </>
  );
}

/** The cover's colour made deep, so the white type reads: never grey, never yellow. Grey covers get a deep colour of their own. */
function deepHue(c: string | undefined, id: string) {
  const m = c?.match(/hsl\(([\d.]+)\s+([\d.]+)%/);
  let h = m && +m[2] >= 18 ? +m[1] : [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
  if (h >= 42 && h <= 78) h = h < 60 ? 28 : 95; // yellows → deep amber or olive green
  return h;
}
const deep = (h: number) => `hsl(${h} 55% ${h >= 180 && h <= 300 ? 30 : 24}%)`;

/** Christmas songs: spines only in red, green and gold, in turn. */
const XMAS = [{ c: '#8e1a22', h: 356 }, { c: '#17532a', h: 137 }, { c: '#7a5c10', h: 43 }];
const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const useWidth = () => {
  const [w, setW] = useState(innerWidth);
  useEffect(() => { const f = () => setW(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return w;
};

// The case picture is 1149 × 210; its spine (the coloured part) runs 49–1100 across and 36–172 down.
const SPINE_W = 1051 / 1149, PAD = 14, MAX = 26, MIN = 11;
let ctx: CanvasRenderingContext2D | null | undefined;
/** The biggest size (up to MAX) at which the name fits along the spine, so it never runs off it. */
function fit(text: string, caseW: number) {
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx) return MIN;
  ctx.font = "700 100px Inter, sans-serif";
  const room = caseW * SPINE_W - PAD * 2;
  return Math.max(MIN, Math.min(MAX, Math.floor((room / ctx.measureText(text).width) * 100 * 10) / 10));
}

function Spine({ t, width, onOpen, xmas }: { t: Track; width: number; onOpen: (hue: number) => void; xmas?: { c: string; h: number } }) {
  const li = useRef<HTMLLIElement>(null);
  const [seen, setSeen] = useState(false); // read the cover's colour only once the case is near the screen
  useEffect(() => {
    const el = li.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '600px 0px' });
    io.observe(el); return () => io.disconnect();
  }, []);
  const pal = useCoverPalette(seen && !xmas ? t.art : undefined);
  const hue = xmas?.h ?? deepHue(pal?.[0], t.id), bg = xmas?.c ?? deep(hue); // the cassette inside takes the same hue
  const [, ready] = useState(0);
  useEffect(() => { void document.fonts?.load("700 20px Inter").then(() => ready(1)); }, []); // measure with Inter, not the fallback
  const name = `${t.title} – ${t.artist}`;
  return (
    <li ref={li}>
      <button type="button" className="spine" aria-label={`${t.title} by ${t.artist}. Open`} onClick={() => onOpen(hue)}
        style={{ '--c': bg, fontSize: fit(name, width - 8) } as React.CSSProperties}>
        <img src={spineCase} alt="" draggable={false} />
        <span>{name}</span>
      </button>
    </li>
  );
}
