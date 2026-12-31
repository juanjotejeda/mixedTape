import { usePages } from '../Paged';
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Columns, Funnel, HBars, Meter, Tile, type Pair } from './charts';

type Row = { period: string; made: number; opened: number; played: number; replied: number };
type Stats = { days: Row[]; weeks: Row[]; audius: { remaining: number; limit: number } | null; level: 'ok' | 'warn' | 'locked' };
type Wish = { id: number; name: string; wish: string; why: string; device: string; at: string };
type Ga = { configured: false } | { configured: true; error?: string; days: Pair[]; channels: Pair[]; sources: Pair[]; devices: Pair[]; countries: Pair[]; pages: Pair[] };
type Tab = 'marketing' | 'usage' | 'mixes';
type Report = { id: number; tapeId: string; reason: string; at: string; handled: boolean; status: string; fromName: string; toName: string; note: string; words: string };

const KEY = 'mt-admin'; // kept for this browser tab only
/** The last n days, oldest first, with 0 for days without tapes. */
const lastDays = (rows: Row[], n: number, key: keyof Omit<Row, 'period'>): Pair[] => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.now() - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10);
  return [d, rows.find((r) => r.period === d)?.[key] ?? 0];
});
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const region = (c: string) => { try { return names.of(c) ?? c; } catch { return c; } };
// Umami's channel ids in plain words, e.g. organicSocial → Organic social
const channel = (c: string) => c ? (c[0].toUpperCase() + c.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase()) : 'Direct';
const sum = (rows: Row[], key: keyof Omit<Row, 'period'>) => rows.reduce((a, r) => a + r[key], 0);

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const MEGAPHONE = 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12';
const TAPE = 'M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM7 11.500a1.700 1.700 0 1 0 3.400 0a1.700 1.700 0 1 0-3.400 0M13.600 11.500a1.700 1.700 0 1 0 3.400 0a1.700 1.700 0 1 0-3.400 0';
const CHART = 'M4 20V10M10 20V4M16 20v-7M22 20H2';

// Desktop only (PRD I-6). Side menu: Marketing and Platform usage.
export function AdminPage() {
  const [pw, setPw] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const someReports = usePages(reports), someWishes = usePages(wishes);
  const [ga, setGa] = useState<Ga | null>(null);
  const [tab, setTab] = useState<Tab>(() => (location.hash === '#marketing' ? 'marketing' : location.hash === '#mixes' ? 'mixes' : 'usage'));
  const go = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${t}`); };
  const [err, setErr] = useState('');

  const call = async (method: string, url: string, body?: unknown) => {
    const r = await fetch(url, { method, headers: { authorization: `Bearer ${pw}`, ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
    if (r?.status === 401) { sessionStorage.removeItem(KEY); setStats(null); setErr('Wrong password.'); return null; }
    if (!r?.ok) { setErr(r ? (await r.json().catch(() => null))?.error ?? `Error ${r.status}` : 'No connection.'); return null; }
    setErr('');
    return r.status === 204 ? true : r.json();
  };
  const load = async () => {
    const s = await call('GET', '/api/admin/stats');
    if (!s) return;
    sessionStorage.setItem(KEY, pw);
    setStats(s);
    setReports((await call('GET', '/api/admin/reports')) ?? []);
    setWishes((await call('GET', '/api/admin/wishes')) ?? []);
    setGa(await call('GET', '/api/admin/visits'));
  };
  useEffect(() => { if (pw) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (method: string, url: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    if (await call(method, url)) load();
  };
  const csv = async () => {
    const r = await fetch('/api/admin/wishes.csv', { headers: { authorization: `Bearer ${pw}` } }).catch(() => null);
    if (!r?.ok) return setErr('Couldn’t download the wishes.');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: `wishes-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const [del, setDel] = useState('');
  const deleteTape = (e: FormEvent) => {
    e.preventDefault();
    const id = del.trim().split('/').pop()!.split('?')[0];
    act('DELETE', `/api/admin/tapes/${encodeURIComponent(id)}`, `Delete tape ${id} for good? This can’t be undone.`).then(() => setDel(''));
  };

  if (!stats) return (
    <section className="wrap">
      <h1>Admin</h1>
      <form className="adm-login" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <label className="f">Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="actions"><button className="btn solid">Open</button></div>
      </form>
    </section>
  );

  const gaOn = ga?.configured ? { ...ga, countries: ga.countries.map(([c, n]): Pair => [region(c), n]), channels: ga.channels.map(([c, n]): Pair => [channel(c), n]) } : null;
  // Until Umami is connected, its cards hide and the setup card shows instead.
  const gaCard = (title: string, body: (g: Extract<Ga, { configured: true }>) => ReactNode, wide = false) => gaOn && (
    <div className={`card${wide ? ' wide' : ''}`}>
      <h3>{title}</h3>
      {gaOn.error ? <p className="err" role="alert">{gaOn.error}</p> : body(gaOn)}
    </div>
  );
  const gaSetup = ga && !ga.configured && (
    <div className="card wide setup">
      <h3>Connect Umami</h3>
      <ol>
        <li>In Umami, click the pencil next to the mymixtape.fun website.</li>
        <li>Under Share, click Add, type a name and save. Copy the link.</li>
        <li>In Railway (mixedTape, production), add <code>UMAMI_SHARE</code> with that link.</li>
      </ol>
    </div>
  );

  const usage = (
    <>
      <h1>Platform usage</h1>
      {stats.level === 'locked' && <p className="err" role="alert"><b>Audius budget almost gone (95%+): new tapes are paused until next month.</b> Sent tapes still play. Ask Audius for a bigger limit to reopen sooner.</p>}
      {stats.level === 'warn' && <p className="err" role="alert"><b>Audius budget over 80% this month.</b> At 95% new tapes pause until next month.</p>}
      <p className="lede">Last 14 days. Counts are tapes, not clicks: a tape opened five times counts once.</p>
      <div className="tiles">
        <Tile label="Made" data={lastDays(stats.days, 14, 'made')} />
        <Tile label="Opened" data={lastDays(stats.days, 14, 'opened')} />
        <Tile label="Played" data={lastDays(stats.days, 14, 'played')} />
        <Tile label="Sent back" data={lastDays(stats.days, 14, 'replied')} />
      </div>
      <div className="grid">
        <div className="card">
          <h3>From made to sent back (8 weeks)</h3>
          <Funnel steps={[['Made', sum(stats.weeks, 'made')], ['Opened', sum(stats.weeks, 'opened')], ['Played', sum(stats.weeks, 'played')], ['Sent back', sum(stats.weeks, 'replied')]]} />
        </div>
        <div className="card">
          <h3>Tapes made per week</h3>
          <Columns data={[...stats.weeks].reverse().map((r): Pair => [r.period, r.made])} />
        </div>
        <div className="card wide">
          <h3>Audius this month</h3>
          {stats.audius ? <Meter used={stats.audius.limit - stats.audius.remaining} limit={stats.audius.limit} marks={[80, 95]} /> : <p className="muted">Audius didn’t say.</p>}
          <p className="muted">At 80% you get a warning, at 95% new tapes pause.</p>
        </div>
        {gaCard('Visits per day (28 days)', (g) => <Columns data={g.days} />, true)}
        {gaCard('Devices (28 days)', (g) => <HBars data={g.devices} />)}
        {gaCard('Countries (28 days)', (g) => <HBars data={g.countries} />)}
        {gaCard('Most visited pages (28 days)', (g) => <HBars data={g.pages} />, true)}
        {gaSetup}
      </div>

      <h2>Reports</h2>
      <table className="adm">
        <thead><tr><th>When</th><th>Reason</th><th>Tape</th><th>Status</th><th /></tr></thead>
        <tbody>{reports.length ? someReports.shown.map((r) => (
          <tr key={r.id} className={r.handled ? 'done' : ''}>
            <td>{new Date(r.at).toLocaleString()}</td>
            <td>{r.reason}</td>
            <td><b>{r.fromName} → {r.toName}</b> “{r.words}”<br />{r.note}</td>
            <td>{r.status}{r.handled && ' · done'}</td>
            <td className="acts">
              <a href={`/t/${r.tapeId}`} target="_blank" rel="noopener">Open</a>
              {r.status === 'finished' && <button type="button" onClick={() => act('POST', `/api/admin/tapes/${r.tapeId}/disable`, 'Switch this tape off? The link will stop working.')}>Disable</button>}
              {!r.handled && <button type="button" onClick={() => act('POST', `/api/admin/reports/${r.id}/handled`)}>Mark done</button>}
              <button type="button" onClick={() => act('DELETE', `/api/admin/tapes/${r.tapeId}`, 'Delete this tape for good? This can’t be undone.')}>Delete</button>
            </td>
          </tr>
        )) : <tr><td colSpan={5}>No reports.</td></tr>}</tbody>
      </table>
      {someReports.numbers}

      <h2>Delete a tape</h2>
      <form className="linkbox" onSubmit={deleteTape}>
        <input aria-label="Tape link or id" placeholder="Paste the tape link, e.g. https://www.mymixtape.fun/t/…" value={del} onChange={(e) => setDel(e.target.value)} required />
        <button className="btn ghost">Delete</button>
      </form>
      <p className="credits">For someone who asks for their data to be deleted, or for test tapes.</p>
    </>
  );

  const played = sum(stats.weeks, 'played'), back = sum(stats.weeks, 'replied');
  const marketing = (
    <>
      <h1>Marketing</h1>
      <div className="grid">
        <div className="card">
          <h3>Link preview</h3>
          <div className="fb">
            <img src="/og.jpg" alt="The picture people see when the home page is shared" />
            <div><small>MYMIXTAPE.FUN</small><b>mymixtape.fun — send a song to a friend</b><span>Pick a song, record a message and send it on a tape.</span></div>
          </div>
          <p className="muted">What Facebook, WhatsApp and others show for www.mymixtape.fun. <a href="https://developers.facebook.com/tools/debug/?q=https%3A%2F%2Fwww.mymixtape.fun%2F" target="_blank" rel="noopener">Refresh it on Facebook</a></p>
        </div>
        <div className="card">
          <h3>Word of mouth (8 weeks)</h3>
          <div className="ring" style={{ '--p': played ? back / played : 0 } as CSSProperties}><b>{played ? `${Math.round((back / played) * 100)}%` : '–'}</b></div>
          <p className="muted">Of {played.toLocaleString()} played tapes, {back.toLocaleString()} got a tape sent back.</p>
        </div>
        {gaCard('How people find us (28 days)', (g) => <HBars data={g.channels} />)}
        {gaCard('Top sources (28 days)', (g) => <HBars data={g.sources} />)}
        {gaSetup}
      </div>

      <h2>Wishes ({wishes.length})</h2>
      <p><button type="button" className="btn ghost" onClick={csv} disabled={!wishes.length}>Download CSV</button></p>
      <table className="adm">
        <thead><tr><th>When</th><th>First name</th><th>Wish</th><th>Why</th><th>Device</th></tr></thead>
        <tbody>{wishes.length ? someWishes.shown.map((w) => (
          <tr key={w.id}><td>{new Date(w.at).toLocaleString()}</td><td>{w.name}</td><td>{w.wish}</td><td>{w.why}</td><td>{w.device}</td></tr>
        )) : <tr><td colSpan={5}>No wishes yet.</td></tr>}</tbody>
      </table>
      {someWishes.numbers}
    </>
  );

  return (
    <div className="admin-shell">
      <nav className="side" aria-label="Admin">
        <b className="side-title">Admin</b>
        <button type="button" aria-current={tab === 'marketing' ? 'page' : undefined} onClick={() => go('marketing')}><Icon d={MEGAPHONE} />Marketing</button>
        <button type="button" aria-current={tab === 'usage' ? 'page' : undefined} onClick={() => go('usage')}><Icon d={CHART} />Platform usage</button>
        <button type="button" aria-current={tab === 'mixes' ? 'page' : undefined} onClick={() => go('mixes')}><Icon d={TAPE} />Today’s mixes</button>
        <button type="button" className="side-out" onClick={() => { sessionStorage.removeItem(KEY); location.reload(); }}>Log out</button>
      </nav>
      <section className="admin">
        {err && <p className="err" role="alert">{err}</p>}
        {tab === 'usage' ? usage : tab === 'mixes' ? <Mixes call={call} /> : marketing}
      </section>
    </div>
  );
}

type PublicMix = { id: string; title: string; by: string; songs: number; at: string; pick: number | null; why: string | null };
type GoneTape = { id: string; title: string; by: string; public: boolean; songs: number; gone: number };
/** Which public mixtapes the home page shows as Today's mixes, in which order. Each click is saved right away. */
function Mixes({ call }: { call: (method: string, url: string, body?: unknown) => Promise<unknown> }) {
  const [all, setAll] = useState<PublicMix[]>(), [bad, setBad] = useState<GoneTape[]>([]), [ids, setIds] = useState<string[]>([]), [q, setQ] = useState('');
  useEffect(() => { void call('GET', '/api/admin/mixtapes').then((l) => { if (!Array.isArray(l)) return; setAll(l); setIds((l as PublicMix[]).filter((m) => m.pick !== null).sort((a, b) => a.pick! - b.pick!).map((m) => m.id)); }); void call('GET', '/api/admin/gone').then((l) => Array.isArray(l) && setBad(l)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next: string[]) => { const was = ids; setIds(next); if (!(await call('PUT', '/api/admin/picks', { ids: next }))) setIds(was); };
  const swap = (i: number, to: number) => { const l = [...ids]; [l[i], l[to]] = [l[to], l[i]]; void save(l); };
  const recommend = async (m: PublicMix, why: string) => { if (await call('PUT', `/api/admin/mixtapes/${m.id}/why`, { why })) setAll((l) => l?.map((x) => (x.id === m.id ? { ...x, why: why.trim() || null } : x))); };
  const house = (all ?? []).filter((m) => m.why), badOnes = usePages(bad);
  const word = q.trim().toLowerCase(), rest = usePages((all ?? []).filter((m) => !ids.includes(m.id) && `${m.title} ${m.by}`.toLowerCase().includes(word)));
  const info = (m: PublicMix) => <><td><a href={`/t/${m.id}`} target="_blank" rel="noopener">{m.title}</a></td><td>{m.by}</td><td>{m.songs}</td><td>{new Date(m.at).toLocaleDateString('en-GB')}</td></>;
  const head = <thead><tr><th>Title</th><th>By</th><th>Songs</th><th>Made</th><th /></tr></thead>;
  if (!all) return <p>Loading…</p>;
  return <>
    <h1>Today’s mixes</h1>
    <p>{ids.length ? ids.length === 1 ? 'The home page shows this one, also in the player. Choose up to 6. It stays until you choose others.' : `The home page shows these ${ids.length}, in this order. The first one is in the player. Up to 6. They stay until you choose others.` : 'Nothing chosen, so the home page shows the 6 newest public mixtapes. Choose some below.'}</p>
    {ids.length > 0 && <table className="adm">{head}<tbody>{ids.map((id, i) => { const m = all.find((x) => x.id === id)!; return <tr key={id}>{info(m)}<td className="acts">
      <button type="button" disabled={!i} aria-label={`Move ${m.title} up`} onClick={() => swap(i, i - 1)}>↑</button><button type="button" disabled={i === ids.length - 1} aria-label={`Move ${m.title} down`} onClick={() => swap(i, i + 1)}>↓</button>
      <button type="button" disabled={ids.length === 1} title={ids.length === 1 ? 'Choose another one first' : undefined} onClick={() => void save(ids.filter((x) => x !== id))}>Take off</button></td></tr>; })}</tbody></table>}
    <h2>House recommendations</h2>
    <p>{house.length ? 'The home page shows these with your line on why. Up to 4.' : 'None yet. Click Recommend next to a mixtape below and write a line on why.'}</p>
    {house.length > 0 && <table className="adm"><thead><tr><th>Title</th><th>By</th><th>Why</th><th /></tr></thead><tbody>{house.map((m) => <Why key={m.id} m={m} save={(why) => recommend(m, why)} />)}</tbody></table>}
    <h2>All public mixtapes</h2>
    <input type="search" className="adm-find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or nickname" aria-label="Search the mixtapes" />
    <table className="adm">{head}<tbody>{rest.shown.length ? rest.shown.map((m) => <tr key={m.id}>{info(m)}<td className="acts"><button type="button" disabled={ids.length >= 6} onClick={() => void save([...ids, m.id])}>Show today</button>{!m.why && <button type="button" disabled={house.length >= 4} onClick={() => { const why = prompt(`Why do you recommend “${m.title}”? One line, up to 140 letters.`)?.trim().slice(0, 140); if (why) void recommend(m, why); }}>Recommend</button>}</td></tr>) : <tr><td colSpan={5}>No other mixtapes.</td></tr>}</tbody></table>
    {rest.numbers}
    <h2>Songs that no longer play</h2>
    <p>{bad.length ? 'The player skips these songs. Checked once a week.' : 'Every song on every tape still plays, as far as the last weekly check knows.'}</p>
    {bad.length > 0 && <table className="adm"><thead><tr><th>Title</th><th>By</th><th>Shown on</th><th>Gone</th></tr></thead><tbody>{badOnes.shown.map((t) => <tr key={t.id}><td><a href={`/t/${t.id}`} target="_blank" rel="noopener">{t.title || 'One song'}</a></td><td>{t.by}</td><td>{t.public ? 'The home page' : 'Only by link'}</td><td>{t.gone} of {t.songs}</td></tr>)}</tbody></table>}
    {badOnes.numbers}
  </>;
}

/** A recommended mixtape and our line on it, saved when it's changed. */
function Why({ m, save }: { m: PublicMix; save: (why: string) => Promise<void> }) {
  const [text, setText] = useState(m.why ?? ''), same = !text.trim() || text.trim() === m.why;
  return <tr><td><a href={`/t/${m.id}`} target="_blank" rel="noopener">{m.title}</a></td><td>{m.by}</td>
    <td><input className="adm-find" maxLength={140} value={text} onChange={(e) => setText(e.target.value)} aria-label={`Why we recommend ${m.title}`} /></td>
    <td className="acts"><button type="button" disabled={same} onClick={() => void save(text)}>Save</button><button type="button" onClick={() => void save('')}>Take off</button></td></tr>;
}
