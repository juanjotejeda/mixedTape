// The team: who does what, what artists made, and the videos that wait for us. Agents that need a key are shown as off, never as working.
import { useEffect, useMemo, useState } from 'react';
import { useTracks } from '../pile/mix';
import { store } from '../pile/audius';
import { Card } from './charts';

type Sum = { today: number; week: number; month: number };
type Video = { id: string; trackId: string; state: 'waiting' | 'approved' | 'back'; email: string; artist: string; title: string; city: string; at: string; video: boolean };
export type TeamGot = { open: boolean; made: Sum; came: Sum; best: { id: string; n: number }[]; offers: Video[] };
type Act = (method: string, url: string, body?: unknown) => Promise<boolean>;
export const waiting = (t: TeamGot | null) => t?.offers.filter((o) => o.state !== 'approved').length ?? 0;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One video from an artist. It loads when asked for, because each is about 17 MB. */
function One({ v, act, load }: { v: Video; act: Act; load: (url: string) => Promise<Blob | null> }) {
  const [src, setSrc] = useState(''), [busy, setBusy] = useState(false), url = `/api/admin/clips/${v.id}`;
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const see = async () => { setBusy(true); const b = await load(`${url}/video`); if (b) setSrc(URL.createObjectURL(b)); setBusy(false); };
  const say = async (yes: boolean) => { if (!yes && v.state === 'approved' && !confirm('Remove this video? It can’t be undone.')) return; setBusy(true); await act('POST', url, { yes }); setBusy(false); };
  return <li><div><b>{v.title}</b><small>{v.artist}{v.city && `, ${v.city}`}</small>{v.state === 'back' && <p>The artist took the yes back. If you posted this video, take it down now.</p>}{src && <video src={src} controls playsInline autoPlay />}</div>
    <span className="acts">{v.state === 'back' ? <button type="button" className="ad-btn" disabled={busy} onClick={() => void say(false)}>Done</button> : <>
      {v.video && (src ? <a className="ad-btn" href={src} download={`mymixtape-${v.trackId}.mp4`}>Save video</a> : <button type="button" className="ad-btn" disabled={busy} onClick={() => void see()}>{busy ? 'Loading…' : 'Watch'}</button>)}
      {v.state === 'waiting' && <button type="button" className="ad-btn go" disabled={busy} onClick={() => void say(true)}>Approve</button>}
      <button type="button" className="ad-btn" disabled={busy} onClick={() => void say(false)}>{v.state === 'waiting' ? 'Skip' : 'Remove'}</button></>}</span></li>;
}

export function Team({ got, act, load }: { got: TeamGot; act: Act; load: (url: string) => Promise<Blob | null> }) {
  const todo = got.offers.filter((o) => o.state !== 'approved'), ok = got.offers.filter((o) => o.state === 'approved'), ids = useMemo(() => got.best.map((b) => b.id), [got.best]); useTracks(ids);
  const list = (l: Video[]) => <ul className="ad-mail pr-videos">{l.map((v) => <One key={v.id + v.state} v={v} act={act} load={load} />)}</ul>;
  const team: [name: string, on: boolean, does: string, now: string][] = [
    ['Song checker', got.open, 'Checks that the song belongs to the artist and that the yes is complete', got.open ? (todo.length ? `${count(todo.length, 'video')} for you to look at` : 'Nothing to check right now') : 'Off until you let artists offer videos, below'],
    ['Caption writer', false, 'Writes the text for each channel', 'Off. Needs your Claude API key'],
    ['Publisher', false, 'Posts approved videos through the day', 'Off. Needs your Buffer account and channels'],
    ['Numbers', true, 'Counts videos and the visitors they bring', `${count(got.came.week, 'visitor')} from videos in the last 7 days. The Monday report needs your Claude API key`],
    ['Scout', false, 'Finds places to tell musicians about the page', 'Off. Needs your Claude API key'],
  ];
  return <>
    <p className="ad-wide pr-lead">Artists make videos of their songs on <a className="ad-link" href="/artists" target="_blank" rel="noopener">your artist page</a> and post them. Every video leads to mymixtape.fun. Your team helps them spread.</p>
    <Card wide title="Videos by artists"><dl className="pr-sums">{([['Videos made', got.made], ['Visitors from videos', got.came]] as const).map(([n, s]) => <div key={n}><dt>{n}</dt><dd><b>{s.today}</b> today</dd><dd><b>{s.week}</b> in 7 days</dd><dd><b>{s.month}</b> in 28 days</dd></div>)}</dl>
      {got.best.length > 0 && <p>Most visitors: {got.best.map(({ id, n }) => `${store.byId.get(id)?.title ?? 'a song'} (${n})`).join(', ')}</p>}</Card>
    <Card wide title="Your team"><ul className="pr-team">{team.map(([name, on, does, now]) => <li key={name} className={on ? 'on' : undefined}><div><b>{name}</b><small>{does}</small></div><span>{now}</span></li>)}</ul></Card>
    <Card wide title="Waiting for you" note="Videos artists offered for your own channels. Watch each one before you approve it.">{todo.length ? list(todo) : <p className="ad-dim">{got.open ? 'Nothing right now.' : 'Artists can’t offer videos yet.'}</p>}
      <div className="pr-row pr-gate"><button type="button" className={`ad-btn${got.open ? '' : ' go'}`} onClick={() => { if (got.open || confirm('Has your lawyer checked the permission text on the artist page? Once this is on, artists can send you videos.')) void act('PUT', '/api/admin/clips/open', { on: !got.open }); }}>{got.open ? 'Stop taking videos' : 'Let artists offer videos'}</button></div></Card>
    {ok.length > 0 && <Card wide title="Approved" note="Until the Publisher is on, save a video and post it yourself. Each one is deleted here after 30 days.">{list(ok)}</Card>}
  </>;
}
