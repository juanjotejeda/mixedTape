// Long lists, a page at a time, with the page numbers under them.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './paged.css';

/** The page numbers to show, seven places at most so they fit a phone. 0: a gap. */
export const pagesOf = (n: number, all: number): number[] => {
  if (all <= 7) return Array.from({ length: all }, (_, i) => i + 1);
  if (n <= 4) return [1, 2, 3, 4, 5, 0, all];
  if (n >= all - 3) return [1, 0, all - 4, all - 3, all - 2, all - 1, all];
  return [1, 0, n - 1, n, n + 1, 0, all];
};

/** The lists that can sit on one page: each keeps its own page number in the address. */
export const PAGERS = ['page', 'tapes', 'artists'] as const;
type Name = (typeof PAGERS)[number];
/** This address, with a list at another page. */
export const pageHref = (n: number, name: Name) => { const p = new URLSearchParams(location.search); if (n > 1) p.set(name, String(n)); else p.delete(name); return location.pathname + (p.size ? `?${p}` : ''); };

export function PageNumbers({ n, all, href, onPick }: { n: number; all: number; href?: (k: number) => string; onPick?: (k: number) => void }) {
  if (all < 2) return null;
  return <nav className="pages" aria-label="Pages">{pagesOf(n, all).map((k, i) => k
    ? <a key={i} href={href?.(k) ?? '#'} aria-label={`Page ${k}`} aria-current={k === n ? 'page' : undefined} onClick={onPick && ((e) => { e.preventDefault(); onPick(k); })}>{k}</a> : <span key={i}>…</span>)}</nav>;
}

/** For lists outside the home page: which page is showing is kept here, not in the address. */
export function usePages<T>(items: T[], per = 10) {
  const [at, setAt] = useState(1), all = Math.ceil(items.length / per), n = Math.max(1, Math.min(at, all));
  return { shown: items.slice((n - 1) * per, n * per), numbers: <PageNumbers n={n} all={all} onPick={setAt} /> };
}

/** A list on the home and artist pages. `rows`: how many end level with the player beside it; as many things fit in a row as the screen is wide. */
export function Paged<T>({ items, row, rows, className, name = 'page', as: Tag = 'ul' }: { items: T[]; row: (t: T) => ReactNode; rows: number; className: string; name?: Name; as?: 'ul' | 'ol' | 'div' }) {
  const list = useRef<HTMLElement>(null), [per, setPer] = useState(rows);
  useLayoutEffect(() => {
    const el = list.current!, count = () => setPer(getComputedStyle(el).gridTemplateColumns.split(' ').length * rows * (innerWidth <= 820 && className !== 'hm-list' ? 2 : 1)); // phones have no player beside the list
    count(); const o = new ResizeObserver(count); o.observe(el); return () => o.disconnect();
  }, [rows, className]);
  const all = Math.ceil(items.length / per), n = Math.max(1, Math.min(Math.floor(Number(new URLSearchParams(location.search).get(name))) || 1, all));
  return <div className="paged" data-pages={name}>
    <Tag ref={list as never} className={className}>{items.slice((n - 1) * per, n * per).map(row)}</Tag>
    <PageNumbers n={n} all={all} href={(k) => pageHref(k, name)} />
  </div>;
}
