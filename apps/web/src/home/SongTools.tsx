// The two buttons every song has: like it, and put it on the open mixtape.
import { createContext, useContext, useEffect, useState } from 'react';
import { MIX_SECS, MIX_SONGS, talk } from '@mixedtape/shared';
import { myNick, needAccount, useMe } from '../account';
import { usePhone } from '../phone';
import type { Track } from '../pile/audius';
import { getDraft, mins, secsOf, setDraft, songCount, useDraft, useTracks } from '../pile/mix';
import { useLikes } from './data';
import { Ic } from './Shell';

/** What every song can do besides play: be liked, and go on the open mixtape (not on phones: those are made on computers). */
type Tools = { liked: (id: string) => boolean; like: (id: string) => void; on: (id: string) => boolean; add?: (t: Track) => void };
const ToolsIn = createContext<Tools | null>(null), NONE: string[] = [];
export const ToolsAt = ToolsIn.Provider;

export function useTools() {
  const me = useMe(), phone = usePhone(), loved = useLikes('mt-songs', 500);
  // The open one, if there is one: songs from anywhere on these pages go on it.
  const draft = useDraft(), mine = useTracks(phone ? NONE : draft.songs), open = !phone && !!me && draft.songs.length > 0;
  const [said, setSaid] = useState<{ text: string; n: number }>(), tellMe = (text: string) => setSaid((o) => ({ text, n: (o?.n ?? 0) + 1 }));
  useEffect(() => { if (!said) return; const id = setTimeout(() => setSaid(undefined), 6000); return () => clearTimeout(id); }, [said]);
  const tools: Tools = { liked: (id) => loved.likes.includes(id), like: loved.flip, on: (id) => !!me && draft.songs.includes(id), add: phone ? undefined : (t) => {
    const l = getDraft().songs, secs = secsOf(mine.songs.filter((x) => !!x)) + talk(getDraft().voices);
    if (!me) { if (!l.includes(t.id) && l.length < MIX_SONGS) setDraft({ on: true, songs: [...l, t.id] }); return needAccount('/songs?edit=1'); } // the song is on it when they come back
    if (l.includes(t.id)) { setDraft({ songs: l.filter((x) => x !== t.id) }); return tellMe(`“${t.title}” is off your mix tape.`); }
    if (secs + t.secs > MIX_SECS || l.length >= MIX_SONGS) return tellMe(`“${t.title}” doesn’t fit anymore: a tape holds 120 minutes.`);
    setDraft({ on: true, songs: [...l, t.id], ...(!l.length && !getDraft().nick && { nick: myNick() }) });
    tellMe(`${l.length ? 'Added to your mix tape' : 'You started a new mix tape'}: ${songCount(l.length + 1)}, ${mins(secs + t.secs)} of 120 min.`);
  } };
  const toast = <p className="hm-toast" role="status" hidden={!said}>{said && <><span>{said.text}</span>{open && <a href="/songs?edit=1">Open it</a>}</>}</p>;
  return { tools, toast, draft, open };
}

/** `words`: with their names beside them, for the song in the player; in a list the name shows on the button being pointed at. */
export function SongTools({ t, words }: { t: Track; words?: boolean }) {
  const at = useContext(ToolsIn); if (!at) return null;
  const { liked, like, on, add } = at, yes = liked(t.id), has = on(t.id), text = has ? 'On my Mix Tape' : 'Add to my Mix Tape';
  return <span className={`sbtns${words ? ' words' : ''}`}><button type="button" className="like1" aria-pressed={yes} aria-label={`Like ${t.title}`} title={yes ? 'Liked' : 'Like this song'} onClick={() => like(t.id)}><Ic n="heart" s={19} />{words && (yes ? 'Liked' : 'Like')}</button>
    {add && <button type="button" className="add1" aria-pressed={has} aria-label={`${text}: ${t.title}`} onClick={() => add(t)}><span>{text}</span><Ic n={has ? 'check' : 'plus'} s={19} /></button>}</span>;
}

