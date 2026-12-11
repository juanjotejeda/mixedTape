import type { SyntheticEvent } from 'react';
import type { Track } from './audius';
import { lookOf, shellOf, type Look } from './looks';

// Your cassette drawing (References/cassette.svg), with its colours swapped for the chosen colour set.
const HUB_SPOKES = 'M0-23.7q-.93.03-1.85.14v5.98c0,1.03.83,1.85,1.85,1.85s1.84-.82,1.84-1.85v-6.04Q.92-23.69,0-23.7ZM19.53-13.41l-5.23,3.02c-.89.51-1.19,1.64-.67,2.52.51.89,1.63,1.19,2.52.68l5.23-3.02C20.85-11.32,20.23-12.39,19.53-13.41ZM-19.5-13.39c-.7,1.01-1.32,2.08-1.86,3.19l5.22,3.01c.88.51,2.01.21,2.52-.68.51-.88.2-2.01-.68-2.52ZM-15.09,6.95c-.35-.03-.72.05-1.05.24l-5.22,3.01c.54,1.11,1.16,2.18,1.86,3.19l5.2-3c.88-.52,1.19-1.64.68-2.52C-13.94,7.31-14.5,6.99-15.09,6.95ZM15.09,6.95c-.59.04-1.14.36-1.46.92-.52.88-.22,2,.67,2.52l5.2,3c.7-1.01,1.32-2.08,1.86-3.19l-5.21-3.01C15.81,7,15.45,6.92,15.09,6.95ZM0,15.73c-1.02,0-1.85.83-1.85,1.85v5.98q.92.1,1.85.13t1.84-.13v-5.98C1.84,16.56,1.02,15.73,0,15.73Z';
const Reel = ({ x, hub }: { x: number; hub: string }) => (
  <g transform={`translate(${x} 113.43)`}>
    <g className="reel">
      <circle r="23.7" fill="#141c23" /><circle r="22.14" fill={hub} /><circle r="19.03" fill="#faedcd" />
      <path d={HUB_SPOKES} fill="#141c23" />
    </g>
  </g>
);

export function Cassette({ shell, words = '', solo = false }: { shell: string; words?: string; solo?: boolean }) {
  const [, , body, edge, band, foot, win, hub] = shellOf(shell);
  return (
    <div className={`cass${solo ? ' solo' : ''}`}>
      <svg viewBox="0 0 405.79 250.17" aria-hidden="true">
        <path fill={edge} d="M5.53,141.1h394.73c3.06,0,5.53,2.47,5.53,5.53v63.75c0,3.07-2.47,5.53-5.53,5.53H5.53c-3.06,0-5.530-2.46-5.53-5.53v-63.75C0,143.57,2.47,141.1,5.53,141.1Z" />
        <rect fill={body} x="4.39" y="0" width="397.01" height="250.17" rx="17.03" />
        <path fill={band} d="M43.37,16.22h319.82l24.09,24.09v146.93H19.29V40.31Z" />
        <g fill="#658198">{[[21.07, 17.97], [384.72, 17.97], [21.07, 232.19], [384.72, 232.19]].map(([cx, cy]) => <g key={`${cx}${cy}`}><circle cx={cx} cy={cy} r="6.03" /><rect fill="#3f515f" x={cx - 0.87} y={cy - 5.97} width="1.75" height="11.93" /></g>)}</g>
        <path fill={foot} d="M79.26,197.23c-2.93,0-5.6,2.05-6,4.61l-7.59,48.33h274.45l-7.58-48.33c-.41-2.56-3.08-4.61-6.01-4.61Z" />
        <rect fill={win} x="82.63" y="78" width="240.53" height="70.86" rx="35.43" />
        <Reel x={116.92} hub={hub} /><Reel x={288.87} hub={hub} />
        <g fill={body}><circle cx="94.13" cy="232.68" r="5.44" /><circle cx="315.16" cy="232.68" r="5.44" /><circle cx="202.9" cy="212.87" r="5.44" /><rect x="123.65" y="214.82" width="21.37" height="7.38" rx="3.69" /><rect x="263.88" y="214.82" width="21.37" height="7.38" rx="3.69" /></g>
        <rect fill="#faedcd" x="155.12" y="86.24" width="91.67" height="52.83" />
        <path fill="#552200" d="M155.11,86.24v52.83h14.8c3.76-7.75,5.86-16.45,5.86-25.64,0-9.81-2.41-19.06-6.66-27.19ZM219.8,86.24c-3.32,8.42-5.17,17.59-5.17,27.19,0,9.01,1.61,17.65,4.55,25.64h27.61v-52.83Z" />
        <path fill="#fff" d="M169.25,100.7h3.24v23.9h-3.24ZM181.28,100.7h3.25v23.9h-3.25ZM193.32,100.7h3.24v23.9h-3.24ZM205.35,100.7h3.24v23.9h-3.24ZM217.38,100.7h3.24v23.9h-3.24ZM229.41,100.7h3.25v23.9h-3.25Z" />
        <rect fill="#faedcd" x="49.52" y="25.81" width="305.8" height="42.68" rx="8.92" />
        <rect fill="#faedcd" x="19.29" y="161.5" width="367.99" height="25.73" />
      </svg>
      <span className="ct">{words}</span>
    </div>
  );
}

// A content node can be down: fall back to the artwork mirrors Audius lists.
function nextMirror(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget, [next, ...rest] = (img.dataset.mirrors || '').split(' ').filter(Boolean);
  if (!next) return;
  img.dataset.mirrors = rest.join(' ');
  img.src = next + new URL(img.src).pathname;
}

/** The case (References/case.svg) with the cover art masked into its top, the words below, cassette tucked in from the right. `out` slides the cassette out. */
export function Case({ t, look = lookOf(t), out = false }: { t: Track; look?: Look; out?: boolean }) {
  return (
    <div className={`sleeve${out ? ' out' : ''}`}>
      <Cassette shell={look.sh} words={look.tape} />
      <div className="box">
        <img src={t.art} alt="" loading={out ? 'eager' : 'lazy'} data-mirrors={t.mirrors.join(' ')} onError={nextMirror} />
        <div className="lab"><span className="t">{look.words || t.title}</span><span className="a">by {t.artist}</span></div>
      </div>
    </div>
  );
}
