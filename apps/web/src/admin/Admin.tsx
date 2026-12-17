import { useEffect, useState, type FormEvent } from 'react';

type Row = { period: string; made: number; opened: number; played: number; replied: number };
type Stats = { days: Row[]; weeks: Row[]; audius: { remaining: number; limit: number } | null; level: 'ok' | 'warn' | 'locked' };
type Wish = { id: number; name: string; wish: string; why: string; device: string; at: string };
type Report = { id: number; tapeId: string; reason: string; at: string; handled: boolean; status: string; fromName: string; toName: string; note: string; words: string };

const KEY = 'mt-admin'; // kept for this browser tab only
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');

// Desktop only (PRD I-6). Plain tables.
export function AdminPage() {
  const [pw, setPw] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [err, setErr] = useState('');

  const call = async (method: string, url: string) => {
    const r = await fetch(url, { method, headers: { authorization: `Bearer ${pw}` } }).catch(() => null);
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

  const table = (title: string, rows: Row[]) => (
    <>
      <h2>{title}</h2>
      <table className="adm">
        <thead><tr><th>Starting</th><th>Made</th><th>Opened</th><th>Played</th><th>Played / opened</th><th>Sent back</th><th>Sent back / played</th></tr></thead>
        <tbody>{rows.length ? rows.map((r) => (
          <tr key={r.period}><td>{r.period}</td><td>{r.made}</td><td>{r.opened}</td><td>{r.played}</td><td>{pct(r.played, r.opened)}</td><td>{r.replied}</td><td>{pct(r.replied, r.played)}</td></tr>
        )) : <tr><td colSpan={7}>Nothing yet.</td></tr>}</tbody>
      </table>
    </>
  );

  return (
    <section className="wrap admin">
      <h1>Admin</h1>
      {err && <p className="err" role="alert">{err}</p>}
      {stats.level === 'locked' && <p className="err" role="alert"><b>Audius budget almost gone (95%+): new tapes are paused until next month.</b> Sent tapes still play. Ask Audius for a bigger limit to reopen sooner.</p>}
      {stats.level === 'warn' && <p className="err" role="alert"><b>Audius budget over 80% this month.</b> At 95% new tapes pause until next month.</p>}
      <p className="lede">Counts are tapes, not clicks: a tape opened five times counts once.
        {stats.audius && <> Audius this month: {(stats.audius.limit - stats.audius.remaining).toLocaleString()} of {stats.audius.limit.toLocaleString()} requests used.</>}</p>
      {table('Per day (last 14 days)', stats.days)}
      {table('Per week (last 8 weeks)', stats.weeks)}

      <h2>Reports</h2>
      <table className="adm">
        <thead><tr><th>When</th><th>Reason</th><th>Tape</th><th>Status</th><th /></tr></thead>
        <tbody>{reports.length ? reports.map((r) => (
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

      <h2>Wishes ({wishes.length})</h2>
      <p><button type="button" className="btn ghost" onClick={csv} disabled={!wishes.length}>Download CSV</button></p>
      <table className="adm">
        <thead><tr><th>When</th><th>First name</th><th>Wish</th><th>Why</th><th>Device</th></tr></thead>
        <tbody>{wishes.length ? wishes.map((w) => (
          <tr key={w.id}><td>{new Date(w.at).toLocaleString()}</td><td>{w.name}</td><td>{w.wish}</td><td>{w.why}</td><td>{w.device}</td></tr>
        )) : <tr><td colSpan={5}>No wishes yet.</td></tr>}</tbody>
      </table>

      <h2>Delete a tape</h2>
      <form className="linkbox" onSubmit={deleteTape}>
        <input aria-label="Tape link or id" placeholder="Paste the tape link, e.g. https://www.mymixtape.fun/t/…" value={del} onChange={(e) => setDel(e.target.value)} required />
        <button className="btn ghost">Delete</button>
      </form>
      <p className="credits">For someone who asks for their data to be deleted, or for test tapes.</p>
      <p className="credits"><button type="button" className="link" onClick={() => { sessionStorage.removeItem(KEY); location.reload(); }}>Log out</button></p>
    </section>
  );
}
