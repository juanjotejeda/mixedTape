import { HANDS, inkOn, inOrder, PAPERS, type Msg, type Style } from '@mixedtape/shared';
import { SongTools } from '../home/SongTools';
import type { Track } from './audius';

const len = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** A mixtape's songs in order, with the voice messages (from `by`) between them. Clicking one plays it: its id, or `v:` and the message's. */
export function Songs({ ids, songs, voices, by, now, playing, down, onPick }: { ids: string[]; songs: (Track | undefined)[]; voices?: Msg[]; by?: string; now?: string; playing: boolean; down?: boolean; onPick?: (id: string) => void }) {
  return (
    <ol className="songs">
      {inOrder(ids, voices).map(({ id, msg }) => {
        const i = ids.indexOf(id), t = msg ? undefined : songs[i], title = msg ? `A message from ${by}` : t?.title, words = title ? <><b>{title}</b>{t && <span>{t.artist}</span>}</> : <b>{down ? 'Couldn’t load this song' : 'This song is no longer on Audius'}</b>, on = id === now;
        return <li key={id} aria-current={on && title ? 'true' : undefined} className={title ? undefined : 'lost'}>
          <span className="n" aria-hidden="true">{on && playing ? '▶\uFE0E' : msg ? '' : i + 1}</span>
          {title && onPick ? <button type="button" className="song" onClick={() => onPick(id)} aria-label={`Play ${title}${t ? ` by ${t.artist}` : ''}`}>{words}</button> : <span className="song">{words}</span>}
          {(msg ?? t) && <span className="len">{len((msg ?? t)!.secs)}</span>}
          {t && onPick && <a href={t.url} target="_blank" rel="noopener" aria-label={`View ${t.title} on Audius`}>Audius</a>}
          {t && <SongTools t={t} />}
        </li>;
      })}
    </ol>
  );
}

/** The back of the case: the title and the songs, written on the sender's paper in their handwriting. */
export function CaseBack({ look, title, sub, children }: { look: Style; title: string; sub: React.ReactNode; children: React.ReactNode }) {
  const hand = HANDS[look.hand];
  return (
    <section className={`caseback ${look.paper}`} aria-label="The songs" style={{ '--paper': PAPERS[look.paper][1], '--ink': inkOn(look.ink, look.paper === 'night'), '--hand': `'${hand.font}', 'Indie Flower', cursive`, '--hs': hand.size } as React.CSSProperties}>
      <h1>{title}</h1>
      <p>{sub}</p>
      {children}
    </section>
  );
}
