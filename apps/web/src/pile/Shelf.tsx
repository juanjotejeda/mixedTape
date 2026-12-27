import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Track } from './audius';
import { lettersOf, spineLook } from './spines';
import '@fontsource/anton/400.css';
import '@fontsource/righteous/400.css';
import '@fontsource/shrikhand/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/audiowide/400.css';
import '@fontsource/abril-fatface/400.css';
import { Footer } from '../Footer';
import shelfTop from './shelf-top.webp';
import spineCase from './spine-case.webp';

/** Phones, and computers on a slow connection (a phone-wide column in the middle): the tapes as a stack of cases seen edge-on, under a wooden shelf with the list's name taped on.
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
          {tracks.map((t, i) => <Spine key={`${t.id}:${i}`} t={t} width={width} onOpen={(hue) => onOpen(t, hue)} xmas={xmas} />)}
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

const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const useWidth = () => {
  const now = () => Math.min(innerWidth, innerWidth > 600 ? 520 : innerWidth); // pile.css: --sw
  const [w, setW] = useState(now);
  useEffect(() => { const f = () => setW(now()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return w;
};

// The case picture is 1149 × 210; its spine (the coloured part) runs 49–1100 across and 36–172 down.
const SPINE_W = 1051 / 1149, PAD = 14, TIME = 40, ART = 62, MIN = 12; // on the right: the song's length, and before it the stripes
let ctx: CanvasRenderingContext2D | null | undefined;
/** The biggest size (up to max) at which the title fits beside the stripes; a long one takes their place too. */
function fit(text: string, font: string, max: number, caseW: number) {
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx) return { size: MIN, long: false };
  ctx.font = font.replace('1px', '100px') + ', Inter, sans-serif';
  const room = caseW * SPINE_W - PAD * 2 - TIME, at = (w: number) => Math.min(max, Math.floor((w / ctx!.measureText(text).width) * 1000) / 10);
  const long = at(room - ART) < MIN;
  return { size: Math.max(MIN, at(long ? room : room - ART)), long };
}

function Spine({ t, width, onOpen, xmas }: { t: Track; width: number; onOpen: (hue: number) => void; xmas: boolean }) {
  const { design, colours: c, dark, shift } = spineLook(t.i, xmas); // by the song's number this visit, so it looks the same in every list
  const [, ready] = useState(0);
  useEffect(() => { void document.fonts?.load(design.font.replace('1px', '20px'), lettersOf(t.title)).then(() => ready(1)); }, [design, t.title]); // measure with the real type, not the fallback
  const { size, long } = fit(t.title, design.font, design.max, width - 8);
  return (
    <li>
      <button type="button" className={`spine d-${design.name}${dark ? ' dark' : ''}${long ? ' long' : ''}`} aria-label={`${t.title} by ${t.artist}. Open`} onClick={() => onOpen(c.h)}
        style={{ '--a': c.a, '--b': c.b, '--c': c.c, '--ink': c.ink, '--on': c.on, left: shift } as React.CSSProperties}>
        <span className="card">
          <i />
          <span className="tt"><b style={{ font: design.font.replace('1px', `${size}px/1.15`) + ', Inter, sans-serif' }}>{t.title}</b><small>{t.artist}</small></span>
          {t.secs > 0 && <time>{Math.floor(t.secs / 60)}:{String(Math.floor(t.secs % 60)).padStart(2, '0')}</time>}
        </span>
        <img src={spineCase} alt="" draggable={false} />
      </button>
    </li>
  );
}
