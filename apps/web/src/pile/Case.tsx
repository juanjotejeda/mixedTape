import type { SyntheticEvent } from 'react';
import type { Track } from './audius';
import { lookOf, type Look } from './looks';

const screws = [{ left: 6, top: 6 }, { right: 6, top: 6 }, { left: 6, bottom: 6 }, { right: 6, bottom: 6 }];

export function Cassette({ shell, words = '', solo = false }: { shell: string; words?: string; solo?: boolean }) {
  return (
    <div className={`cass${solo ? ' solo' : ''}`} style={{ '--sh': shell } as React.CSSProperties}>
      {screws.map((s, i) => <span key={i} className="sc" style={s} />)}
      <div className="cl"><span className="ct">{words}</span><div className="cw"><i /><b /><i /></div></div>
      <span className="cb" />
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

/** The sleeve with cover art and label, cassette tucked in from the right. `out` slides the cassette out. */
export function Case({ t, look = lookOf(t), out = false }: { t: Track; look?: Look; out?: boolean }) {
  return (
    <div className={`sleeve${out ? ' out' : ''}`}>
      <Cassette shell={look.sh} words={look.tape} />
      <div className="box" style={{ '--sl': look.sl } as React.CSSProperties}>
        <img src={t.art} alt="" loading={out ? 'eager' : 'lazy'} data-mirrors={t.mirrors.join(' ')} onError={nextMirror} />
        <div className="lab"><span className="t">{look.words || t.title}</span><span className="a">by {t.artist}</span></div>
      </div>
    </div>
  );
}
