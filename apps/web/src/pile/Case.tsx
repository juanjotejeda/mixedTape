import type { SyntheticEvent } from 'react';
import type { Track } from './audius';
import { cassetteSvg } from '@mixedtape/shared';
import { lookOf, type Look } from './looks';

/** Your cassette drawing in the chosen colour set (markup from @mixedtape/shared, no user input in it). */
export function Cassette({ shell, words = '', solo = false }: { shell: string; words?: string; solo?: boolean }) {
  return (
    <div className={`cass${solo ? ' solo' : ''}`}>
      <span className="art" dangerouslySetInnerHTML={{ __html: cassetteSvg(shell) }} />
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
