// The admin: everything the site knows about how it's used, and the few things we decide by hand.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { usePages } from '../Paged';
import { getUsers, type User } from '../home/data';
import { Pic } from '../home/Listen';
import { Ic, ICONS } from '../home/Shell';
import logo from '../logo.svg';
import { NO_COVER, type Track } from '../pile/audius';
import { useTracks } from '../pile/mix';
import { ago, Bars, Card, Columns, date, Meter, nice, share, Sheet, Tile, Tiles, type Col, type Pair, type Series } from './charts';
import { Promotion, todosOf, type Promo } from './Promo';
import { waiting, type TeamGot } from './Team';
import './admin.css';

type Call = (method: string, url: string, body?: unknown) => Promise<unknown>;
type Person = { id: string; name: string; at: string; seen: string | null; mixtapes: number; public: number; sent: number; drafts: number; plays: number };
type Tape = { id: string; title: string; by: string; at: string; songs: number; plays: number; sent: number; previews: number };
type Song = { id: string; plays: number; likes: number; mixtapes: number; sent: number };
type Latest = { at: string; what: string; id?: string; title?: string; name?: string };
type Numbers = {
  days: number; audius: { remaining: number; limit: number } | null; level: 'ok' | 'warn' | 'locked'; latest: Latest[]; songs: Song[]; artists: { id: string; likes: number }[];
  series: Record<'accounts' | 'mixtapes' | 'sentOn' | 'songsSent' | 'opened' | 'played' | 'replied' | 'voices' | 'songs' | 'previews' | 'likes' | 'artistLikes', Series>;
  people: { list: Person[]; made: number; started: number; loggedIn: number; noEmails: number; news: number };
  tapes: { mixtapes: number; public: number; drafts: number; songs: number; withVoice: number; stickers: number; drawn: number; noLabel: number; ones: number; onesVoice: number; onesNote: number; onesAccount: number; replies: number; funnel: number[]; list: Tape[] };
  health: { reports: number; messages: number; gone: number; voices: number; voiceMinutes: number; voiceBytes: number; links: { asked: number; used: number }; picks: number };
};
type Sum = { visitors: number; visits: number; pageviews: number; bounces: number; totaltime: number };
type Visits = { configured: false } | ({ configured: true; error?: string; days: Pair[]; sum: Sum; before: Sum } & Record<'channels' | 'sources' | 'devices' | 'countries' | 'pages' | 'cities' | 'browsers' | 'systems' | 'languages', Pair[]>);
type Wish = { id: number; name: string; wish: string; why: string; device: string; at: string };
type Message = { id: number; name: string; email: string; text: string; at: string; handled: boolean };
type Report = { id: number; tapeId: string; reason: string; at: string; handled: boolean; status: string; fromName: string; toName: string; note: string; words: string };
type GoneTape = { id: string; title: string; by: string; public: boolean; songs: number; gone: number };

const KEY = 'mt-admin'; // the password, kept for this browser tab only
// The sections: address, name, icon, and whether the days can be chosen there.
const SECTIONS = [
  ['overview', 'Overview', ICONS.home, true], ['promotion', 'Promotion', 'M4 10v4h3l8 4V6l-8 4zM18 9.500c1.200 1.500 1.200 3.500 0 5M7.500 14.500l1.500 5h2.500l-1.200-4', false], ['people', 'People', ICONS.user, true], ['tapes', 'Mixtapes', ICONS.tape, true], ['songs', 'Music', 'mix', true],
  ['visitors', 'Visitors', ICONS.globe, true], ['homepage', 'Homepage', 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', false],
  ['inbox', 'Inbox', 'M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17V7A1.500 1.500 0 0 1 5 5.500zM4 7l8 6 8-6', false], ['health', 'Health', 'M3 12h4l2.500-6 5 12 2.500-6h4', false],
] as const;
type At = (typeof SECTIONS)[number][0];
const OLD: Record<string, At> = { usage: 'overview', marketing: 'visitors', mixes: 'homepage' }; // addresses from before
const where = (): At => { const h = location.hash.slice(1).split('/')[0]; return SECTIONS.find(([k]) => k === h)?.[0] ?? OLD[h] ?? 'overview'; };
const Icon = ({ d }: { d: string }) => d === 'mix' ? <Ic n="mix" /> : <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a className="ad-link" href={href} target="_blank" rel="noopener">{children}</a>;

const namer = (type: 'region' | 'language') => { const names = new Intl.DisplayNames(['en'], { type }); return ([k, n]: Pair): Pair => { try { return [names.of(k) ?? k, n]; } catch { return [k, n]; } }; };
// Umami's ids in plain words: organicSocial → Organic social, crios → Chrome on iPhone.
const plain = ([k, n]: Pair): Pair => [k && k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase(), n];
const BROWSERS: Record<string, string> = { crios: 'Chrome on iPhone', ios: 'Safari on iPhone', 'ios-webview': 'Inside an iPhone app', 'chromium-webview': 'Inside an Android app', fxios: 'Firefox on iPhone', 'edge-chromium': 'Edge' };

export function AdminPage() {
  const [pw, setPw] = useState(() => sessionStorage.getItem(KEY) ?? ''), [days, setDays] = useState(28), [at, setAt] = useState(where);
  const [got, setGot] = useState<Numbers | null>(null), [visits, setVisits] = useState<Visits | null>(null), [reports, setReports] = useState<Report[]>([]), [wishes, setWishes] = useState<Wish[]>([]), [gone, setGone] = useState<GoneTape[]>([]), [messages, setMessages] = useState<Message[]>([]), [promo, setPromo] = useState<Promo | null>(null), [team, setTeam] = useState<TeamGot | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { const turn = () => { setAt(where()); scrollTo(0, 0); }; addEventListener('hashchange', turn); return () => removeEventListener('hashchange', turn); }, []);

  const call: Call = async (method, url, body) => {
    const r = await fetch(url, { method, headers: { authorization: `Bearer ${pw}`, ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
    if (r?.status === 401) { sessionStorage.removeItem(KEY); setGot(null); setErr('Wrong password.'); return null; }
    if (!r?.ok) { setErr(r ? (await r.json().catch(() => null))?.error ?? `Error ${r.status}` : 'No connection.'); return null; }
    setErr('');
    return r.status === 204 ? true : r.json();
  };
  // Everything at once, so a section is there the moment it's opened. What's on the page stays until the new numbers are in.
  const load = async (span = days) => {
    setBusy(true);
    const s = await call('GET', `/api/admin/numbers?days=${span}`) as Numbers | null;
    if (s) {
      sessionStorage.setItem(KEY, pw); setGot(s); setDays(span);
      const [v, r, w, g, m, p, t] = await Promise.all(['visits?days=' + span, 'reports', 'wishes', 'gone', 'messages', 'promo', 'clips'].map((p) => call('GET', `/api/admin/${p}`)));
      setVisits(v as Visits | null); setReports((r ?? []) as Report[]); setWishes((w ?? []) as Wish[]); setGone((g ?? []) as GoneTape[]); setMessages((m ?? []) as Message[]); setPromo(p as Promo | null); setTeam(t as TeamGot | null);
    }
    setBusy(false);
  };
  useEffect(() => { if (pw) void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (method: string, url: string, ask?: string) => { if (ask && !confirm(ask)) return false; const ok = await call(method, url); if (ok) void load(); return !!ok; };

  const promote = async (method: string, url: string, body?: unknown) => { if (!(await call(method, url, body))) return false; const [p, t] = await Promise.all([call('GET', '/api/admin/promo'), call('GET', '/api/admin/clips')]); setPromo(p as Promo | null); setTeam(t as TeamGot | null); return true; };
  const film = async (url: string) => { const r = await fetch(url, { headers: { authorization: `Bearer ${pw}` } }).catch(() => null); if (r?.ok) return r.blob(); setErr('The video didn’t load. Try again.'); return null; };

  if (!got) return <div className="hm ad-door"><form onSubmit={(e) => { e.preventDefault(); void load(); }}>
    <img src={logo} alt="mymixtape.fun" /><h1>Admin</h1>
    <label>Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
    <p className="err" role="alert">{err}</p><button className="ad-go" disabled={busy}>{busy ? 'Opening…' : 'Open'}</button></form></div>;

  const todo: Partial<Record<At, number>> = { inbox: got.health.reports + got.health.messages, promotion: todosOf(promo).length + waiting(team) }, [, name, , span] = SECTIONS.find(([k]) => k === at)!;
  return <div className="hm ad">
    <nav className="ad-rail" aria-label="Admin"><a className="mark" href="/" aria-label="mymixtape.fun, to the site"><img src={logo} alt="" /></a>
      {SECTIONS.map(([k, n, d]) => <a key={k} href={`#${k}`} aria-label={n} aria-current={k === at ? 'page' : undefined}><Icon d={d} /><span>{n}</span>{!!todo[k] && <em aria-label={`${todo[k]} to look at`}>{todo[k]}</em>}</a>)}
      <button type="button" aria-label="Log out" onClick={() => { sessionStorage.removeItem(KEY); location.reload(); }}><Icon d="M13.500 4H6.500a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7M11 12h9.500M17 8.500l3.500 3.500-3.500 3.500" /><span>Log out</span></button></nav>
    <main className="ad-main" aria-busy={busy}>
      <header className="ad-top"><h1>{name}</h1>{span && <div className="ad-days" role="group" aria-label="Which days">{[7, 28, 90].map((d) => <button key={d} type="button" aria-pressed={d === days} disabled={busy} onClick={() => void load(d)}>{d} days</button>)}</div>}</header>
      {at === 'overview' ? <Overview got={got} visits={visits} /> : at === 'promotion' ? <Promotion promo={promo} team={team} act={promote} load={film} /> : at === 'people' ? <People got={got} /> : at === 'tapes' ? <Tapes got={got} /> : at === 'songs' ? <Songs got={got} /> : at === 'visitors' ? <Visitors v={visits} days={days} />
        : at === 'homepage' ? <Mixes call={call} /> : at === 'inbox' ? <Inbox messages={messages} reports={reports} wishes={wishes} act={act} pw={pw} fail={setErr} /> : <Health got={got} gone={gone} />}
    </main>
    {err && <p className="hm-toast" role="alert"><span>{err}</span></p>}
  </div>;
}

const said = ({ what, id, title, name }: Latest): ReactNode => {
  const tape = id && <Out href={`/t/${id}`}>{title}</Out>;
  switch (what) {
    case 'account': return <>{name} created an account</>;
    case 'mixtape': return tape ? <>{name} made {tape}</> : 'Someone made a private mixtape';
    case 'song': return 'Someone sent a song to a friend';
    case 'sentOn': return 'Someone sent a mixtape on to a friend';
    case 'played': return tape ? <>{tape} was played</> : 'A private tape was played';
    case 'message': return <a className="ad-link" href="#inbox">Someone wrote to you</a>;
    case 'wish': return <a className="ad-link" href="#inbox">Someone sent a wish</a>;
    default: return <a className="ad-link" href="#inbox">Someone reported a tape</a>;
  }
};
function Overview({ got, visits }: { got: Numbers; visits: Visits | null }) {
  const { series: s, health: h } = got, v = visits?.configured && !visits.error ? visits : null;
  const look: ReactNode[] = [
    got.level === 'locked' && <><b>New tapes are paused until next month.</b> The Audius limit is almost used up. Tapes already sent still play.</>, got.level === 'warn' && <><b>Over 80% of the Audius limit is used.</b> At 95% new tapes pause until next month.</>,
    h.messages > 0 && <a className="ad-link" href="#inbox">{h.messages === 1 ? '1 message to answer' : `${h.messages} messages to answer`}</a>, h.reports > 0 && <a className="ad-link" href="#inbox">{h.reports === 1 ? '1 report to look at' : `${h.reports} reports to look at`}</a>, h.gone > 0 && <a className="ad-link" href="#health">{h.gone === 1 ? '1 song no longer plays' : `${h.gone} songs no longer play`}</a>,
    !h.picks && <a className="ad-link" href="#homepage">No mixes chosen for today. The homepage shows the newest ones.</a>, visits?.configured && visits.error && <a className="ad-link" href="#visitors">The visitor numbers didn’t load</a>,
  ].filter(Boolean);
  return <><Tiles>
    <Tile name="Visitors" href="#visitors" {...(v ? { n: nice(v.sum.visitors), note: `${nice(v.before.visitors)} in the ${got.days} days before`, days: v.days } : { n: '–', note: !visits ? 'Loading…' : visits.configured ? 'Didn’t load' : 'Not connected here' })} />
    <Tile name="New accounts" href="#people" series={s.accounts} /><Tile name="Mixtapes made" href="#tapes" series={s.mixtapes} /><Tile name="Songs sent to a friend" href="#tapes" series={s.songsSent} />
    <Tile name="Times a tape was played" href="#tapes" series={s.played} /><Tile name="Times a song was played" href="#songs" series={s.songs} /><Tile name="Likes for songs" href="#songs" series={s.likes} /><Tile name="Likes for artists" href="#songs" series={s.artistLikes} />
  </Tiles><div className="ad-grid top">
    <Card title="Latest">{got.latest.length ? <ul className="ad-news">{got.latest.map((l, i) => <li key={i}><span>{said(l)}</span><time dateTime={l.at}>{ago(l.at)}</time></li>)}</ul> : <p className="ad-dim">Nothing has happened yet.</p>}</Card>
    <Card title="Needs a look">{look.length ? <ul className="ad-news">{look.map((l, i) => <li key={i}><span>{l}</span></li>)}</ul> : <p className="ad-dim">Nothing right now.</p>}</Card>
  </div></>;
}

const PEOPLE: Col<Person>[] = [
  { name: 'Nickname', get: (a) => a.name, wide: 32 }, { name: 'Joined', get: (a) => Date.parse(a.at), show: (a) => date(a.at) }, { name: 'Last log-in', get: (a) => (a.seen ? Date.parse(a.seen) : 0), show: (a) => (a.seen ? date(a.seen) : 'Logged out') },
  { name: 'Mixtapes', get: (a) => a.mixtapes, show: (a) => <>{a.mixtapes}{a.public > 0 && <small>{a.public} public</small>}</> }, { name: 'Unfinished', get: (a) => a.drafts }, { name: 'Sent', get: (a) => a.sent }, { name: 'Plays', get: (a) => a.plays },
];
function People({ got: { people: p, series: s } }: { got: Numbers }) {
  const all = p.list.length, quiet = all - p.made - p.started;
  return <><Tiles><Tile name="Accounts" n={nice(all)} note={`${nice(s.accounts.now)} new in these days`} /><Tile name="Made a mixtape" n={nice(p.made)} note={all ? `${share(p.made, all)} of all accounts` : 'No accounts yet'} /><Tile name="Logged in now" n={nice(p.loggedIn)} note="A log-in lasts 90 days" /><Tile name="Want news by email" n={nice(p.news)} note={`${nice(p.noEmails)} switched off the email about the first play`} /></Tiles>
    <div className="ad-grid"><Card title="New accounts per day"><Columns data={s.accounts.days} /></Card><Card title="How far people get"><Bars of={all} data={[['Finished a mixtape', p.made], ['Only started one', p.started], ['No mixtape yet', quiet]]} /></Card>
      <Card wide title="Everyone" note="Since the beginning. “Sent” is songs and mixtapes sent to a friend, “Plays” is how often their tapes were played."><Sheet rows={p.list} cols={PEOPLE} by={1} empty="No accounts yet." find="Nickname" /></Card></div></>;
}

const TAPES: Col<Tape>[] = [
  { name: 'Title', get: (t) => t.title, show: (t) => <Out href={`/t/${t.id}`}>{t.title}</Out>, wide: 29 }, { name: 'By', get: (t) => t.by, wide: 19 }, { name: 'Made', get: (t) => Date.parse(t.at), show: (t) => date(t.at) }, { name: 'Songs', get: (t) => t.songs },
  { name: 'Plays', get: (t) => t.plays }, { name: '30 seconds', get: (t) => t.previews }, { name: 'Sent on', get: (t) => t.sent },
];
function Tapes({ got: { tapes: t, series: s } }: { got: Numbers }) {
  const [made, opened, played, back] = t.funnel;
  return <><Tiles><Tile name="Mixtapes" n={nice(t.mixtapes)} note={`${nice(t.public)} public, ${nice(t.mixtapes - t.public)} private`} /><Tile name="Unfinished mixtapes" n={nice(t.drafts)} note="Being made right now" /><Tile name="Songs on a mixtape" n={t.mixtapes ? (t.songs / t.mixtapes).toLocaleString('en-GB', { maximumFractionDigits: 1 }) : '–'} note="On average" /><Tile name="Songs sent to a friend" n={nice(t.ones)} note={`${nice(t.replies)} of them sent back as an answer`} /></Tiles>
    <div className="ad-grid"><Card title="Mixtapes made per day"><Columns data={s.mixtapes.days} /></Card><Card title="Songs sent per day"><Columns data={s.songsSent.days} /></Card>
      <Card title="How far tapes get" note="All tapes made in these days, mixtapes and single songs."><Bars of={made} data={[['Made', made], ['Opened', opened], ['Played', played], ['Got a tape back', back]]} /></Card>
      <Card title="Times a tape was played, per day"><Columns data={s.played.days} /></Card>
      <Card title="What people put on their mixtapes" note="All mixtapes so far."><Bars of={t.mixtapes} data={[['A voice message', t.withVoice], ['Stickers', t.stickers], ['A drawing', t.drawn], ['No label', t.noLabel]]} /></Card>
      <Card title="Songs sent to a friend" note="All songs sent so far."><Bars of={t.ones} data={[['With a note', t.onesNote], ['With a voice message', t.onesVoice], ['Sent with an account', t.onesAccount]]} /></Card>
      <Card wide title="Public mixtapes" note="Plays, 30-second listens and sent on: in these days. Private mixtapes are counted above but not listed."><Sheet rows={t.list} cols={TAPES} by={4} empty="No public mixtapes yet." find="Title or nickname" /></Card></div></>;
}

type Named = Song & { t?: Track };
type Maker = { id: string; name: string; pic?: string; mirrors: string[]; likes: number; plays: number; songs: number };
const Face = ({ src, mirrors, none, children, sub }: { src?: string; mirrors?: string[]; none?: string; children: ReactNode; sub?: ReactNode }) => <span className="ad-face"><Pic src={src} mirrors={mirrors} none={none} width={44} height={44} loading="lazy" /><span>{children}{sub && <small>{sub}</small>}</span></span>;
const MAKERS: Col<Maker>[] = [
  { name: 'Artist', get: (a) => a.name, show: (a) => <Face src={a.pic} mirrors={a.mirrors}><Out href={`/artist/${a.id}`}>{a.name}</Out></Face>, wide: 40 }, { name: 'Likes', get: (a) => a.likes }, { name: 'Song plays', get: (a) => a.plays }, { name: 'Songs on tapes', get: (a) => a.songs },
];
function Songs({ got }: { got: Numbers }) {
  // Titles, artists and covers come from Audius each time, never from our own database.
  const { series: s } = got, ids = useMemo(() => got.songs.map((x) => x.id), [got.songs]), known = useTracks(ids), wait = known.state === 'loading';
  const rows = got.songs.map((x, i): Named => ({ ...x, t: known.songs[i] })), [users, setUsers] = useState<User[]>([]);
  const cols: Col<Named>[] = [
    { name: 'Song', get: (x) => (x.t ? `${x.t.title} ${x.t.artist}` : ''), wide: 46, show: ({ t }) => (t ? <Face src={t.art} mirrors={t.mirrors} none={NO_COVER} sub={t.by ? <Out href={`/artist/${t.by.id}`}>{t.artist}</Out> : t.artist}><Out href={t.url}>{t.title}</Out></Face> : <Face none={NO_COVER}>{wait ? 'Loading…' : known.state === 'down' ? 'Audius didn’t answer' : 'No longer on Audius'}</Face>) },
    { name: 'Plays', get: (x) => x.plays }, { name: 'Likes', get: (x) => x.likes }, { name: 'On mixtapes', get: (x) => x.mixtapes }, { name: 'Sent', get: (x) => x.sent },
  ];
  useEffect(() => { let left = false; if (got.artists.length) void getUsers(`/users?${got.artists.map((a) => `id=${a.id}`).join('&')}`).then((l) => { if (!left) setUsers(l ?? []); }); return () => { left = true; }; }, [got.artists]);
  const makers = new Map<string, Maker>(), kinds = new Map<string, number>();
  for (const { t, plays, mixtapes, sent } of rows) if (t) {
    const kind = t.genre?.split(',')[0]; // some artists write a whole list there
    if (kind) kinds.set(kind, (kinds.get(kind) ?? 0) + plays + mixtapes + sent);
    if (t.by) { const m = makers.get(t.by.id) ?? { ...t.by, likes: 0, plays: 0, songs: 0 }; m.plays += plays; if (mixtapes + sent) m.songs++; makers.set(m.id, m); }
  }
  for (const { id, likes } of got.artists) { const u = users.find((x) => x.id === id), m = makers.get(id); if (m) m.likes = likes; else if (u) makers.set(id, { id, name: u.name, pic: u.profile_picture?.['150x150'], mirrors: (u.profile_picture?.mirrors ?? []).slice(), likes, plays: 0, songs: 0 }); }
  return <><Tiles><Tile name="Times a song was played" series={s.songs} /><Tile name="Likes for songs" series={s.likes} /><Tile name="Likes for artists" series={s.artistLikes} /><Tile name="30-second listens" series={s.previews} /></Tiles>
    <div className="ad-grid"><Card title="Songs played per day" note="A song counts after 10 seconds."><Columns data={s.songs.days} /></Card>
      <Card title="Kinds of music" note="From the songs below: plays, mixtapes and songs sent."><Bars data={[...kinds].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 6)} /></Card>
      <Card wide title="Songs" note="The 100 songs with the most going on in these days. Click a column to sort by it."><Sheet rows={rows} cols={cols} by={1} empty="No songs in these days yet." find="Song or artist" /></Card>
      <Card wide title="Artists" note="The artists of those songs, and the ones people liked."><Sheet rows={[...makers.values()]} cols={MAKERS} by={1} empty={wait ? 'Loading…' : 'No artists in these days yet.'} find="Artist" /></Card></div></>;
}

function Visitors({ v, days }: { v: Visits | null; days: number }) {
  const preview = <Card title="Link preview" note="What WhatsApp, Facebook and others show when someone shares the homepage."><div className="ad-link-card"><img src="/og.jpg" alt="The picture people see when the homepage is shared" /></div><p><Out href="https://developers.facebook.com/tools/debug/?q=https%3A%2F%2Fwww.mymixtape.fun%2F">Refresh it on Facebook</Out></p></Card>;
  if (!v) return <p className="ad-dim">Loading…</p>;
  if (!v.configured) return <div className="ad-grid"><Card title="Visitors aren’t connected on this site"><ol className="ad-steps"><li>In Umami, click the pencil next to the mymixtape.fun website.</li><li>Under Share, click Add, type a name and save. Copy the link.</li><li>In Railway, open mixedTape and add <code>UMAMI_SHARE</code> with that link.</li></ol></Card>{preview}</div>;
  if (v.error) return <div className="ad-grid"><Card title="The visitor numbers didn’t load"><p className="err" role="alert">{v.error}</p></Card>{preview}</div>;
  const { sum: s, before: b } = v, was = (n: string) => `${n} in the ${days} days before`, stay = (x: Sum) => { const t = x.visits ? Math.round(x.totaltime / x.visits) : 0; return `${Math.floor(t / 60)} min ${t % 60} s`; };
  const list = (title: string, data: Pair[]) => <Card title={title}><Bars data={data} /></Card>;
  return <><Tiles><Tile name="Visitors" n={nice(s.visitors)} note={was(nice(b.visitors))} /><Tile name="Pages looked at" n={nice(s.pageviews)} note={was(nice(b.pageviews))} /><Tile name="Time on the site" n={stay(s)} note="Per visit, on average" /><Tile name="Left after one page" n={share(s.bounces, s.visits)} note={`Of ${nice(s.visits)} visits`} /></Tiles>
    <div className="ad-grid"><Card wide title="Visitors per day"><Columns data={v.days} /></Card>
      {list('How people find us', v.channels.map(plain))}{list('Where they come from', v.sources)}{list('Pages', v.pages)}{list('Countries', v.countries.map(namer('region')))}{list('Cities', v.cities)}{list('Languages', v.languages.map(namer('language')))}
      {list('Devices', v.devices.map(plain))}{list('Systems', v.systems)}{list('Browsers', v.browsers.map(([k, n]) => (BROWSERS[k] ? [BROWSERS[k], n] : plain([k, n]))))}{preview}</div></>;
}

function Inbox({ messages, reports, wishes, act, pw, fail }: { messages: Message[]; reports: Report[]; wishes: Wish[]; act: (method: string, url: string, ask?: string) => Promise<boolean>; pw: string; fail: (why: string) => void }) {
  const m = usePages(messages), r = usePages(reports), w = usePages(wishes), [del, setDel] = useState('');
  const csv = async () => {
    const got = await fetch('/api/admin/wishes.csv', { headers: { authorization: `Bearer ${pw}` } }).catch(() => null);
    if (!got?.ok) return fail('Couldn’t download the wishes.');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await got.blob()), download: `wishes-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  };
  const remove = (e: FormEvent) => {
    e.preventDefault(); const id = del.trim().split('/').pop()!.split('?')[0];
    void act('DELETE', `/api/admin/tapes/${encodeURIComponent(id)}`, `Delete tape ${id} for good? This can’t be undone.`).then((ok) => ok && setDel(''));
  };
  return <div className="ad-grid"><Card wide title="Messages" note="From the contact form on the imprint. They go after six months.">{messages.length ? <ul className="ad-mail">{m.shown.map((x) => <li key={x.id} className={x.handled ? 'old' : undefined}><div><b>{x.name || x.email}</b><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.text}</p><small>{ago(x.at)}{x.name && `, ${x.email}`}{x.handled && ', done'}</small></div>
      <span className="acts"><a className="ad-btn" href={`mailto:${x.email}?subject=${encodeURIComponent('Your message to mymixtape.fun')}`}>Answer</a>{!x.handled && <button type="button" onClick={() => void act('POST', `/api/admin/messages/${x.id}/handled`)}>Mark done</button>}<button type="button" onClick={() => void act('DELETE', `/api/admin/messages/${x.id}`, 'Delete this message for good?')}>Delete</button></span></li>)}</ul> : <p className="ad-dim">No messages.</p>}{m.numbers}</Card>
    <Card wide title="Reports">{reports.length ? <ul className="ad-mail">{r.shown.map((x) => <li key={x.id} className={x.handled ? 'old' : undefined}><div><b>{x.reason}</b><p>From {x.fromName}{x.toName && ` to ${x.toName}`}{x.words && `, “${x.words}”`}</p>{x.note && <p>{x.note}</p>}<small>{ago(x.at)}{x.status !== 'finished' && ', switched off'}{x.handled && ', done'}</small></div>
      <span className="acts"><a className="ad-btn" href={`/t/${x.tapeId}`} target="_blank" rel="noopener">Open</a>{!x.handled && <button type="button" onClick={() => void act('POST', `/api/admin/reports/${x.id}/handled`)}>Mark done</button>}
        {x.status === 'finished' && <button type="button" onClick={() => void act('POST', `/api/admin/tapes/${x.tapeId}/disable`, 'Switch this tape off? The link will stop working.')}>Switch off</button>}<button type="button" onClick={() => void act('DELETE', `/api/admin/tapes/${x.tapeId}`, 'Delete this tape for good? This can’t be undone.')}>Delete</button></span></li>)}</ul> : <p className="ad-dim">No reports.</p>}{r.numbers}</Card>
    <Card wide title="Wishes">{wishes.length ? <><ul className="ad-mail">{w.shown.map((x) => <li key={x.id}><div><b>{x.wish}</b>{x.why && <p>{x.why}</p>}<small>{ago(x.at)}, {x.name || 'no name'}{x.device && `, ${x.device === 'both' ? 'phone and computer' : x.device}`}</small></div></li>)}</ul>{w.numbers}<p><button type="button" className="ad-btn" onClick={() => void csv()}>Download as a table</button></p></> : <p className="ad-dim">No wishes yet.</p>}</Card>
    <Card wide title="Delete a tape" note="For someone who asks for their data to be deleted, or for test tapes."><form className="ad-del" onSubmit={remove}><input className="ad-find" aria-label="Tape link" placeholder="Paste the link of the tape" value={del} onChange={(e) => setDel(e.target.value)} required /><button className="ad-btn">Delete</button></form></Card></div>;
}

const GONE: Col<GoneTape>[] = [{ name: 'Title', get: (t) => t.title, show: (t) => (t.public ? <Out href={`/t/${t.id}`}>{t.title}</Out> : t.title), wide: 36 }, { name: 'By', get: (t) => t.by }, { name: 'Shown on', get: (t) => (t.public ? 'The homepage' : 'Only by link') }, { name: 'Gone', get: (t) => t.gone, show: (t) => `${t.gone} of ${t.songs}` }];
function Health({ got: { audius, health: h, series: s }, gone }: { got: Numbers; gone: GoneTape[] }) {
  return <><Tiles><Tile name="Voice messages kept" n={nice(h.voices)} note={`${nice(Math.round(h.voiceMinutes))} min, ${(h.voiceBytes / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 1 })} MB`} /><Tile name="Log-in emails asked for" n={nice(h.links.asked)} note={`Last 24 hours, ${nice(h.links.used)} used`} /><Tile name="Songs that no longer play" n={nice(h.gone)} note="Checked once a week" /><Tile name="Tapes sent on" n={nice(s.sentOn.total)} note="Copies of public mixtapes" /></Tiles>
    <div className="ad-grid"><Card wide title="Audius this month" note="At 80% you get a warning here. At 95% new tapes pause until next month.">{audius ? <Meter used={audius.limit - audius.remaining} limit={audius.limit} marks={[80, 95]} /> : <p>Audius didn’t say how much is used.</p>}</Card>
      <Card wide title="Tapes with songs that no longer play" note="The player skips these songs."><Sheet rows={gone} cols={GONE} by={3} empty="Every song on every tape still plays, as far as the last weekly check knows." /></Card></div></>;
}

type PublicMix = { id: string; title: string; by: string; songs: number; at: string; pick: number | null; why: string | null };
/** Which public mixtapes the homepage shows as Today's mixes, in which order. Each click is saved right away. */
function Mixes({ call }: { call: Call }) {
  const [all, setAll] = useState<PublicMix[]>(), [ids, setIds] = useState<string[]>([]), [q, setQ] = useState('');
  useEffect(() => { void call('GET', '/api/admin/mixtapes').then((l) => { if (!Array.isArray(l)) return; setAll(l); setIds((l as PublicMix[]).filter((m) => m.pick !== null).sort((a, b) => a.pick! - b.pick!).map((m) => m.id)); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next: string[]) => { const was = ids; setIds(next); if (!(await call('PUT', '/api/admin/picks', { ids: next }))) setIds(was); };
  const swap = (i: number, to: number) => { const l = [...ids]; [l[i], l[to]] = [l[to], l[i]]; void save(l); };
  const recommend = async (m: PublicMix, why: string) => { if (await call('PUT', `/api/admin/mixtapes/${m.id}/why`, { why })) setAll((l) => l?.map((x) => (x.id === m.id ? { ...x, why: why.trim() || null } : x))); };
  const house = (all ?? []).filter((m) => m.why);
  const word = q.trim().toLowerCase(), rest = usePages((all ?? []).filter((m) => !ids.includes(m.id) && `${m.title} ${m.by}`.toLowerCase().includes(word)));
  const info = (m: PublicMix) => <><td><a href={`/t/${m.id}`} target="_blank" rel="noopener">{m.title}</a></td><td>{m.by}</td><td>{m.songs}</td><td>{date(m.at)}</td></>;
  const head = <thead><tr><th>Title</th><th>By</th><th>Songs</th><th>Made</th><th /></tr></thead>;
  if (!all) return <p className="ad-dim">Loading…</p>;
  return <>
    <Card wide title="Today’s mixes" note={ids.length ? ids.length === 1 ? 'The homepage shows this one, also in the player. Choose up to 6. It stays until you choose others.' : `The homepage shows these ${ids.length}, in this order. The first one is in the player. Up to 6. They stay until you choose others.` : 'Nothing chosen, so the homepage shows the 6 newest public mixtapes. Choose some below.'}>
    {ids.length > 0 && <div className="ad-scroll"><table className="ad-sheet picks">{head}<tbody>{ids.map((id, i) => { const m = all.find((x) => x.id === id)!; return <tr key={id}>{info(m)}<td className="acts">
      <button type="button" disabled={!i} aria-label={`Move ${m.title} up`} onClick={() => swap(i, i - 1)}>↑</button><button type="button" disabled={i === ids.length - 1} aria-label={`Move ${m.title} down`} onClick={() => swap(i, i + 1)}>↓</button>
      <button type="button" disabled={ids.length === 1} title={ids.length === 1 ? 'Choose another one first' : undefined} onClick={() => void save(ids.filter((x) => x !== id))}>Take off</button></td></tr>; })}</tbody></table></div>}</Card>
    <Card wide title="House recommendations" note={house.length ? 'The homepage shows these with your line on why. Up to 4.' : 'None yet. Click Recommend next to a mixtape below and write a line on why.'}>
    {house.length > 0 && <div className="ad-scroll"><table className="ad-sheet picks"><thead><tr><th>Title</th><th>By</th><th>Why</th><th /></tr></thead><tbody>{house.map((m) => <Why key={m.id} m={m} save={(why) => recommend(m, why)} />)}</tbody></table></div>}</Card>
    <Card wide title="All public mixtapes">
    <input type="search" className="ad-find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or nickname" aria-label="Search the mixtapes" />
    <div className="ad-scroll"><table className="ad-sheet picks">{head}<tbody>{rest.shown.length ? rest.shown.map((m) => <tr key={m.id}>{info(m)}<td className="acts"><button type="button" disabled={ids.length >= 6} onClick={() => void save([...ids, m.id])}>Show today</button>{!m.why && <button type="button" disabled={house.length >= 4} onClick={() => { const why = prompt(`Why do you recommend “${m.title}”? One line, up to 140 letters.`)?.trim().slice(0, 140); if (why) void recommend(m, why); }}>Recommend</button>}</td></tr>) : <tr><td colSpan={5}>No other mixtapes.</td></tr>}</tbody></table></div>
    {rest.numbers}</Card>
  </>;
}

/** A recommended mixtape and our line on it, saved when it's changed. */
function Why({ m, save }: { m: PublicMix; save: (why: string) => Promise<void> }) {
  const [text, setText] = useState(m.why ?? ''), same = !text.trim() || text.trim() === m.why;
  return <tr><td><a href={`/t/${m.id}`} target="_blank" rel="noopener">{m.title}</a></td><td>{m.by}</td>
    <td><input className="ad-find" maxLength={140} value={text} onChange={(e) => setText(e.target.value)} aria-label={`Why we recommend ${m.title}`} /></td>
    <td className="acts"><button type="button" disabled={same} onClick={() => void save(text)}>Save</button><button type="button" onClick={() => void save('')}>Take off</button></td></tr>;
}
