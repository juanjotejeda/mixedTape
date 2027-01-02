// Promotion: pick a song, send its artist a tape, keep what they answered. Titles, names and licenses come live from Audius, never from our database.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Pic } from '../home/Listen';
import { anyPile, getJSON, newList, NO_COVER, store, streamUrl, urlFor, type Track } from '../pile/audius';
import { photoHue } from '../pile/Case';
import { useTracks } from '../pile/mix';
import { Card } from './charts';
import { isCopy, isFree, messages, profileOf } from './outreach';

const Clip = lazy(() => import('./Clip'));

type Said = { reply: string; channel: string; day: string; owns: boolean; nobodyElse: boolean; claim: boolean; file: boolean };
export type PromoSong = { trackId: string; why: string; free: boolean; checkedAt: string | null; state: 'picked' | 'sent' | 'silent' | 'yes' | 'no'; tapeId: string | null; sentAt: string | null; createdAt: string; said: Said; clip: boolean; startAt: number; clipAt: string | null };
export type Promo = { songs: PromoSong[]; known: string[]; ideas: string[] };
type Act = (method: string, url: string, body?: unknown) => Promise<boolean>;
const WEEK = 5; // tapes to send a week

const confirmed = (s: Said) => s.owns && s.nobodyElse && s.claim;
type Todo = { song?: PromoSong; what: string; text?: 'first' | 'second' | 'file' };
/** What waits for us, the nearest to done first. */
export function todosOf(p: Promo | null): Todo[] {
  if (!p) return [];
  const all = p.songs.flatMap((song): Todo[] => song.clip ? (song.clipAt ? [] : [{ song, what: 'Make the video' }]) : song.state === 'yes' && !song.free && !confirmed(song.said) ? [{ song, what: 'Ask for the three confirmations', text: 'second' }]
    : song.state === 'yes' && !song.said.file ? [{ song, what: 'Ask for the song file', text: 'file' }] : song.state === 'picked' ? [{ song, what: 'Send the tape', text: 'first' }] : []);
  const fresh = p.songs.filter((s) => Date.now() - Date.parse(s.createdAt) < 7 * 864e5).length;
  return fresh < WEEK ? [...all, { what: fresh ? `Pick songs for this week, ${fresh} of ${WEEK} so far` : 'Pick songs for this week' }] : all;
}
const status = (s: PromoSong) => s.clip ? (s.clipAt ? 'Video made' : 'Ready for the video') : s.state === 'picked' ? 'Tape made, not sent yet' : s.state === 'sent' ? 'Sent, waiting for an answer' : s.state === 'silent' ? 'No answer, closed' : s.state === 'no' ? 'No, closed'
  : !s.free && !confirmed(s.said) ? 'Yes, confirmations missing' : 'Yes, song file missing';

/** One song plays at a time. */
function useListen() {
  const audio = useRef<HTMLAudioElement>(null), [on, setOn] = useState('');
  useEffect(() => () => audio.current?.pause(), []);
  const flip = (id: string) => {
    const a = (audio.current ??= new Audio()); a.onended = a.onerror = () => setOn('');
    if (on === id) { a.pause(); return setOn(''); }
    a.src = streamUrl(id); setOn(id); void a.play().catch(() => {});
  };
  return { on, flip };
}
function Copy({ text, children, main }: { text?: string; children: ReactNode; main?: boolean }) {
  const [said, setSaid] = useState('');
  const copy = () => void navigator.clipboard.writeText(text!).then(() => setSaid('Copied'), () => setSaid('Couldn’t copy')).then(() => setTimeout(() => setSaid(''), 2000));
  return <button type="button" className={`ad-btn${main ? ' go' : ''}`} disabled={!text} onClick={copy} aria-live="polite">{said || children}</button>;
}
const Badge = ({ free }: { free: boolean }) => <em className={`pr-badge${free ? ' free' : ''}`}>{free ? 'Free to use' : 'Ask first'}</em>;
const Name = ({ t, wait, children, href }: { t?: Track; wait: boolean; children?: ReactNode; href?: string }) => <span className="ad-face"><Pic src={t?.art} mirrors={t?.mirrors} none={NO_COVER} width={44} height={44} loading="lazy" />
  <span>{href ? <a className="ad-link" href={href}>{t?.title ?? (wait ? 'Loading…' : 'No longer on Audius')}</a> : <b>{t?.title ?? (wait ? 'Loading…' : 'No longer on Audius')}</b>}<small>{t?.artist}{children}</small></span></span>;
const textFor = (s: PromoSong, t: Track | undefined, which: 'first' | 'second' | 'file') => t && (which !== 'first' || s.tapeId) ? messages({ artist: t.artist, title: t.title, link: `${location.origin}/t/${s.tapeId}`, free: s.free })[which] : undefined;

export function Promotion({ promo, act }: { promo: Promo | null; act: Act }) {
  const open = () => location.hash.split('/')[1] ?? '', [id, setId] = useState(open);
  useEffect(() => { const turn = () => setId(open()); addEventListener('hashchange', turn); return () => removeEventListener('hashchange', turn); }, []);
  const ids = useMemo(() => promo?.songs.map((s) => s.trackId) ?? [], [promo]), known = useTracks(ids), wait = known.state === 'loading';
  if (!promo) return <p className="ad-dim">Loading…</p>;
  const of = (s: PromoSong) => store.byId.get(s.trackId), song = promo.songs.find((s) => s.trackId === id);
  if (id) return song ? <One key={id} s={song} t={of(song)} wait={wait} act={act} /> : <p className="ad-dim">This song isn’t here. <a className="ad-link" href="#promotion">All songs</a></p>;
  const todos = todosOf(promo);
  return <div className="ad-grid">
    <Card wide title="Your tasks">{<ul className="ad-mail">{todos.map(({ song: s, what, text }, i) => <li key={i}><div>{s ? <Name t={of(s)} wait={wait}>{of(s) && ', '}{what.toLowerCase()}</Name> : <b>{what}</b>}</div>
      <span className="acts">{s && text && <Copy text={textFor(s, of(s), text)}>Copy message</Copy>}<a className="ad-btn" href={s ? `#promotion/${s.trackId}` : '#promotion'} onClick={s ? undefined : (e) => { e.preventDefault(); document.getElementById('ideas')?.scrollIntoView({ behavior: 'smooth' }); }}>{s ? 'Open' : 'Choose songs'}</a></span></li>)}</ul>}{!todos.length && <p className="ad-dim">Nothing right now.</p>}</Card>
    <Card wide title="Songs">{promo.songs.length ? <ul className="ad-mail">{promo.songs.map((s) => <li key={s.trackId} className={s.state === 'no' || s.state === 'silent' ? 'old' : undefined}><div><Name t={of(s)} wait={wait} href={`#promotion/${s.trackId}`} /></div><span className="pr-state">{status(s)}</span><Badge free={s.free} /></li>)}</ul> : <p className="ad-dim">No songs yet. Pick one below.</p>}</Card>
    <Ideas promo={promo} act={act} />
  </div>;
}

/** Up to 20 songs: what people played, liked or put on tapes first, then a list from Audius. */
function Ideas({ promo, act }: { promo: Promo; act: Act }) {
  const [got, setGot] = useState<Track[]>(), [down, setDown] = useState(false), [at, setAt] = useState(''), [why, setWhy] = useState(''), [busy, setBusy] = useState(false), { on, flip } = useListen();
  const site = useTracks(useMemo(() => promo.ideas.slice(0, 50), [])), known = new Set(promo.known); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let gone = false; void getJSON(urlFor(anyPile()), 2).then((raw) => { const L = newList(); store.shape(raw ?? [], L); if (!gone) { setGot(L.tracks); setDown(!raw); } }); return () => { gone = true; }; }, []);
  const ok = (t: Track | undefined): t is Track => !!t && !known.has(t.id) && !isCopy(t);
  const ours = site.songs.filter(ok).slice(0, 10), ready = site.state !== 'loading' && got;
  const list = ready ? [...ours, ...got.filter((t) => ok(t) && !ours.includes(t))].slice(0, 20) : [];
  const save = async (e: FormEvent, t: Track) => { e.preventDefault(); setBusy(true); if (await act('POST', '/api/admin/promo', { trackId: t.id, why: why.trim(), free: isFree(t) })) { setAt(''); setWhy(''); location.hash = `promotion/${t.id}`; } setBusy(false); };
  return <div id="ideas" className="ad-wide"><Card wide title="Suggestions" note="Songs people played, liked or put on tapes here, then some from Audius. No covers or remixes. Reload the page for others.">
    {!ready ? <p className="ad-dim">Loading…</p> : !list.length ? <p className="ad-dim">{down ? 'Audius didn’t answer. Reload the page to try again.' : 'No songs this time. Reload the page for others.'}</p> : <ul className="ad-mail">{list.map((t) => <li key={t.id}>
      <div><Name t={t} wait={false}>, {t.genre}</Name></div><Badge free={isFree(t)} />
      <span className="acts"><button type="button" aria-pressed={on === t.id} aria-label={`${on === t.id ? 'Stop' : 'Listen to'} ${t.title}`} onClick={() => flip(t.id)}>{on === t.id ? 'Stop' : 'Listen'}</button><button type="button" aria-expanded={at === t.id} aria-label={`Pick ${t.title}`} onClick={() => { setAt(at === t.id ? '' : t.id); setWhy(''); }}>Pick</button></span>
      {at === t.id && <form className="pr-why" onSubmit={(e) => void save(e, t)}><label>Why this song? The artist reads this on the tape.<input className="ad-find" autoFocus maxLength={300} required value={why} onChange={(e) => setWhy(e.target.value)} /></label><button className="ad-btn go" disabled={busy || !why.trim()}>{busy ? 'Making the tape…' : 'Make the tape'}</button></form>}
    </li>)}</ul>}</Card></div>;
}

const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const CHANNELS = ['Audius', 'Instagram', 'TikTok', 'Email', 'Other'];
/** One song, all its steps from top to bottom. */
function One({ s, t, wait, act }: { s: PromoSong; t?: Track; wait: boolean; act: Act }) {
  const url = `/api/admin/promo/${s.trackId}`, { on, flip } = useListen(), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false);
  const [yes, setYes] = useState<'yes' | 'no' | null>(s.state === 'yes' || s.state === 'no' ? s.state : null), [a, setA] = useState<Said>({ ...s.said, day: s.said.day || day() });
  const set = (p: Partial<Said>) => { setSaved(false); setA({ ...a, ...p }); }, first = textFor(s, t, 'first'), second = textFor(s, t, 'second'), file = textFor(s, t, 'file');
  const tick = (k: 'owns' | 'nobodyElse' | 'claim' | 'file', text: string) => <label className="pr-tick"><input type="checkbox" checked={a[k]} onChange={(e) => set({ [k]: e.target.checked })} />{text}</label>;
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setSaved(await act('PUT', `${url}/answer`, { ...a, answer: yes })); setBusy(false); };
  const remove = async () => { if (confirm('Remove this song? Its tape stops working and the answer is deleted. This can’t be undone.') && await act('DELETE', url)) location.hash = 'promotion'; };
  const say = (text?: string) => <p className="pr-say">{text ?? (wait ? 'Loading…' : !s.tapeId ? 'The tape was deleted, so there is no link to send. Remove this song and pick it again.' : 'Audius didn’t answer, or the song is gone. Reload the page to try again.')}</p>;
  return <div className="ad-grid">
    <p className="ad-wide"><a className="ad-btn" href="#promotion">All songs</a></p>
    <Card wide title="1. The song"><div className="pr-row"><Name t={t} wait={wait} /><Badge free={s.free} /><button type="button" className="ad-btn" disabled={!t} aria-pressed={on === s.trackId} onClick={() => flip(s.trackId)}>{on === s.trackId ? 'Stop' : 'Listen'}</button></div>
      <p><b>{status(s)}</b></p><p>Your reason: {s.why}</p>{t && <p className="ad-dim">{t.license ? `License on Audius: ${t.license}` : 'No license stated on Audius'}{isFree(t) !== s.free && '. It changed since you picked the song'}.</p>}</Card>
    <Card wide title="2. The tape" note="The artist’s name is on the label and your reason is the note. Only people with the link can open it.">{s.tapeId ? <a className="ad-btn" href={`/t/${s.tapeId}`} target="_blank" rel="noopener">Open the tape</a> : <p>The tape was deleted.</p>}</Card>
    <Card wide title="3. The message" note="Send it yourself, from your own account. The site never sends it.">{say(first)}<div className="pr-row"><Copy main text={first}>Copy message</Copy>{t && <a className="ad-btn" href={profileOf(t)} target="_blank" rel="noopener">Open artist profile</a>}
      {s.state === 'picked' && <button type="button" className="ad-btn" disabled={busy} onClick={() => { setBusy(true); void act('POST', `${url}/sent`).finally(() => setBusy(false)); }}>I sent it</button>}{s.sentAt && <span className="ad-dim">Sent on {new Date(s.sentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span>}</div></Card>
    <Card wide title="4. The answer" note="After 7 days without an answer the song closes. You can still save one later."><form className="pr-form" onSubmit={(e) => void save(e)}>
      <div className="ad-days" role="group" aria-label="What did the artist say?">{([['yes', 'Yes'], ['no', 'No'], [null, 'No answer yet']] as const).map(([k, n]) => <button key={n} type="button" aria-pressed={yes === k} onClick={() => { setSaved(false); setYes(k); }}>{n}</button>)}</div>
      {yes && <><label>The artist’s reply<textarea maxLength={4000} required={yes === 'yes'} value={a.reply} onChange={(e) => set({ reply: e.target.value })} placeholder="Paste it here" /></label>
        <div className="pr-two"><label>Where it came from<select required={yes === 'yes'} value={a.channel} onChange={(e) => set({ channel: e.target.value })}><option value="">Choose</option>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></label><label>Date<input type="date" required value={a.day} max={day()} onChange={(e) => set({ day: e.target.value })} /></label></div></>}
      {yes === 'yes' && !s.free && <fieldset><legend>What the artist confirmed</legend>{say(second)}<Copy text={second}>Copy this message</Copy>{tick('owns', 'They own the song and the recording')}{tick('nobodyElse', 'Nobody else has to agree, like a co-writer, a label or GEMA')}{tick('claim', 'They release a YouTube claim on the video')}</fieldset>}
      {yes !== 'no' && (yes || s.free) && <fieldset><legend>The song file</legend>{!a.file && <>{say(file)}<Copy text={file}>Copy this reminder</Copy></>}{tick('file', 'Song file received')}<p className="ad-dim">Keep the file on your phone or computer. It isn’t uploaded here.</p></fieldset>}
      <div className="pr-row"><button className="ad-btn go" disabled={busy}>Save</button><span role="status">{saved && 'Saved'}</span></div></form></Card>
    <Card wide title="5. The video" note={s.clip ? '15 seconds with the artist’s song, made in your browser. One for TikTok and YouTube, one for Instagram.' : undefined}>{s.clip ? wait ? <p className="ad-dim">Loading…</p>
      : <Suspense fallback={<p className="ad-dim">Loading…</p>}><Clip first={{ artist: t?.artist ?? '', title: t?.title ?? '', city: '' }} hue={photoHue(t?.art)} from={s.startAt} free={s.free} allow={(start) => act('PUT', `${url}/clip`, { start, made: false })} done={(start) => void act('PUT', `${url}/clip`, { start, made: true })} /></Suspense> : <p className="ad-dim">{s.free ? 'Needs the song file first.' : 'Needs a yes, the three confirmations and the song file first.'}</p>}</Card>
    <p className="ad-wide"><button type="button" className="ad-btn" onClick={() => void remove()}>Remove this song</button></p>
  </div>;
}
