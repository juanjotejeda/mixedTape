// The pieces of the admin pages: numbers, small charts and lists. One hue for every chart; text stays in text ink.
import { useMemo, useState, type ReactNode } from 'react';
import { usePages } from '../Paged';

export type Pair = [string, number];
export type Series = { total: number; now: number; before: number; days: Pair[] };

export const nice = (n: number) => n.toLocaleString('en-GB');
export const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–');
/** '2026-12-03' → '3 Dec' */
export const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const date = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** How long ago, in plain words; older than a week: the day. */
export const ago = (d: string, now = Date.now()) => {
  const m = Math.floor((now - new Date(d).getTime()) / 60000);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'Yesterday' : m < 10080 ? `${Math.floor(m / 1440)} days ago` : date(d);
};

/** Columns over time. Point at a day for its number. */
export function Columns({ data, h = 160, axis = true }: { data: Pair[]; h?: number; axis?: boolean }) {
  const top = Math.max(0, ...data.map((d) => d[1])), third = data.length / 3;
  return <figure className="ad-cols">
    {axis && <span className="ad-max">{top ? `Most on one day: ${nice(top)}` : 'Nothing in these days yet'}</span>}
    <div style={{ height: h }} role="img" aria-label={top ? data.filter((d) => d[1]).map(([d, n]) => `${short(d)}: ${n}`).join(', ') : 'Nothing yet'}>
      {data.map(([d, n], i) => <span key={d} className={i < third ? 'l' : i >= 2 * third ? 'r' : undefined} data-tip={`${short(d)}: ${nice(n)}`}><i style={{ height: n ? `max(3px, ${(n / top) * 100}%)` : 0 }} /></span>)}
    </div>
    {axis && data.length > 1 && <figcaption><span>{short(data[0][0])}</span><span>{short(data[data.length - 1][0])}</span></figcaption>}
  </figure>;
}

/** Bars with a name and a number, the longest first. `of`: also the share of this many. */
export function Bars({ data, of }: { data: Pair[]; of?: number }) {
  const top = of ?? Math.max(1, ...data.map((d) => d[1]));
  if (!data.length) return <p className="ad-dim">Nothing yet.</p>;
  return <ul className="ad-bars">{data.map(([k, n]) => <li key={k}><span title={k}>{k || 'Not known'}</span><b>{nice(n)}{of !== undefined && <small>{share(n, of)}</small>}</b><i><i style={{ width: `${top ? (n / top) * 100 : 0}%` }} /></i></li>)}</ul>;
}

/** How full something is, with marks at the warning lines. */
export function Meter({ used, limit, marks }: { used: number; limit: number; marks: number[] }) {
  const p = Math.min(100, (used / limit) * 100);
  return <div className="ad-meter" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label="Audius requests used this month">
    <b>{Math.round(p)}%</b><p>{nice(used)} of {nice(limit)} requests used</p>
    <i><i className={p >= 95 ? 'crit' : p >= 80 ? 'warn' : undefined} style={{ width: `${p}%` }} />{marks.map((m) => <s key={m} style={{ left: `${m}%` }} />)}</i>
  </div>;
}

export const Tiles = ({ children }: { children: ReactNode }) => <div className="ad-tiles">{children}</div>;
/** One number. With a `series`: what happened in these days, in the days before, and ever. */
export function Tile({ name, n, note, series, days = series?.days, href }: { name: string; n?: ReactNode; note?: string; days?: Pair[]; series?: Series; href?: string }) {
  const body = <><span>{name}</span><b>{series ? nice(series.now) : n}</b><small>{series ? `${nice(series.before)} in the ${series.days.length} days before` : note ?? '\u00a0'}{series && <><br />{nice(series.total)} in total</>}</small>{days && <Columns data={days} h={36} axis={false} />}</>;
  return href ? <a className="ad-tile" href={href}>{body}</a> : <div className="ad-tile">{body}</div>;
}
export const Card = ({ title, note, wide, children }: { title: string; note?: ReactNode; wide?: boolean; children: ReactNode }) => <section className={`ad-card${wide ? ' ad-wide' : ''}`}><h2>{title}</h2>{note && <p className="ad-dim">{note}</p>}{children}</section>;

/** A list with columns: a click on a column's name sorts by it. `wide`: its share of the width; the others share the rest. */
export type Col<T> = { name: string; get: (t: T) => string | number; show?: (t: T) => ReactNode; wide?: number };
export function Sheet<T extends { id: string }>({ rows, cols, by, empty, find }: { rows: T[]; cols: Col<T>[]; by: number; empty: string; find?: string }) {
  const [sort, setSort] = useState({ by, up: false }), [q, setQ] = useState('');
  const list = useMemo(() => {
    const { get } = cols[sort.by], word = q.trim().toLowerCase(), way = sort.up ? 1 : -1;
    return rows.filter((r) => !word || cols.some((c) => typeof c.get(r) === 'string' && String(c.get(r)).toLowerCase().includes(word)))
      .sort((a, b) => { const x = get(a), y = get(b); return way * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))); });
  }, [rows, cols, sort, q]);
  const { shown, numbers } = usePages(list);
  if (!rows.length) return <p className="ad-dim">{empty}</p>;
  return <>{find && <input type="search" className="ad-find" value={q} onChange={(e) => setQ(e.target.value)} placeholder={find} aria-label={find} />}
    <div className="ad-scroll"><table className="ad-sheet"><thead><tr>{cols.map((c, i) => <th key={c.name} style={c.wide ? { width: `${c.wide}%` } : undefined} aria-sort={sort.by === i ? (sort.up ? 'ascending' : 'descending') : undefined}><button type="button" onClick={() => setSort((s) => ({ by: i, up: s.by === i ? !s.up : typeof c.get(rows[0]) === 'string' }))}>{c.name}</button></th>)}</tr></thead>
      <tbody>{shown.length ? shown.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c.name}>{c.show ? c.show(r) : typeof c.get(r) === 'number' ? nice(c.get(r) as number) : c.get(r)}</td>)}</tr>) : <tr><td colSpan={cols.length}>Nothing found.</td></tr>}</tbody></table></div>{numbers}</>;
}
