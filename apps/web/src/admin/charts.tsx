// Small hand-drawn charts for the admin page. One hue (blue), text stays in text ink.
export type Pair = [string, number];

const nice = (n: number) => n.toLocaleString();
/** '2026-12-03' or '20261203' → 'Dec 3' */
export const short = (d: string) => {
  const s = d.includes('-') ? d : `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return new Date(`${s}T12:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

/** Columns over time. Hover a column for its value. */
export function Columns({ data, h = 120, axis = true }: { data: Pair[]; h?: number; axis?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure className="cols">
      {axis && <span className="cols-max">{nice(max)}</span>}
      <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" style={{ height: h }} role="img" aria-label={data.map((d) => `${short(d[0])}: ${d[1]}`).join(', ')}>
        <line x1="0" x2="100" y1={h - 0.5} y2={h - 0.5} className="base" />
        {data.map(([k, v], i) => {
          const bh = v ? Math.max(2, (v / max) * (h - 4)) : 0;
          return (
            <g key={k}>
              <rect className="hit" x={i * w} y="0" width={w} height={h}><title>{`${short(k)}: ${nice(v)}`}</title></rect>
              {bh > 0 && <rect className="bar" x={i * w + w * 0.15} y={h - bh} width={w * 0.7} height={bh} rx="1"><title>{`${short(k)}: ${nice(v)}`}</title></rect>}
            </g>
          );
        })}
      </svg>
      {axis && data.length > 1 && <figcaption><span>{short(data[0][0])}</span><span>{short(data[data.length - 1][0])}</span></figcaption>}
    </figure>
  );
}

/** Ranked horizontal bars: label, bar, number. */
export function HBars({ data, empty = 'Nothing yet.' }: { data: Pair[]; empty?: string }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  if (!data.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="hbars">
      {data.map(([k, v]) => (
        <li key={k} title={`${k}: ${nice(v)}`}>
          <span className="lbl">{k || '(not set)'}</span>
          <span className="track"><span className="fill" style={{ width: `${(v / max) * 100}%` }} /></span>
          <span className="val">{nice(v)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A big number with a little column chart under it. */
export function Tile({ label, data }: { label: string; data: Pair[] }) {
  return (
    <div className="tile">
      <span className="tile-lbl">{label}</span>
      <b className="tile-num">{nice(data.reduce((a, d) => a + d[1], 0))}</b>
      <Columns data={data} h={40} axis={false} />
    </div>
  );
}

/** Each step as a bar, with the share kept from the step before. */
export function Funnel({ steps }: { steps: Pair[] }) {
  const max = Math.max(1, steps[0]?.[1] ?? 0);
  return (
    <ol className="funnel">
      {steps.map(([k, v], i) => (
        <li key={k}>
          <span className="lbl">{k}</span>
          <span className="track"><span className="fill" style={{ width: `${(v / max) * 100}%` }} /></span>
          <span className="val">{nice(v)}{i > 0 && <small>{steps[i - 1][1] ? ` · ${Math.round((v / steps[i - 1][1]) * 100)}%` : ''}</small>}</span>
        </li>
      ))}
    </ol>
  );
}

/** How full a budget is, with marks at the warning lines. */
export function Meter({ used, limit, marks = [] }: { used: number; limit: number; marks?: number[] }) {
  const p = Math.min(100, (used / limit) * 100);
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label="Audius requests used this month">
      <span className="track"><span className={`fill${p >= 95 ? ' crit' : p >= 80 ? ' warn' : ''}`} style={{ width: `${p}%` }} />
        {marks.map((m) => <i key={m} style={{ left: `${m}%` }} title={`${m}%`} />)}</span>
      <span className="val">{Math.round(p)}% · {nice(used)} of {nice(limit)}</span>
    </div>
  );
}
