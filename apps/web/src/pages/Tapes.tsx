import { useEffect, useState } from 'react';
import { copyText } from '../copy';
import { usePages } from '../Paged';
import { Cassette } from '../pile/Case';
import { songCount } from '../pile/mix';
import { forgetTape, sentTapes, type Sent } from '../sentTapes';
import type { SavedTape } from '../tape/common';

/** The tapes made in this browser: their links, and whether the friend has played them. */
export function TapesPage() {
  const [list, setList] = useState(sentTapes), { shown, numbers } = usePages(list);
  if (!list.length) return (
    <section className="wrap mine">
      <h1>Your tapes</h1>
      <p className="lede">Tapes you send from this browser show up here, so you can find the link again and see when your friend plays it.</p>
      <div className="actions"><a className="btn solid" href="/songs?send=1">Pick a song</a></div>
    </section>
  );
  return (
    <section className="wrap mine">
      <h1>Your tapes</h1>
      <p className="lede">Only this browser keeps this list. The links work even if you clear it, but you can’t hide or delete a mixtape from here afterwards.</p>
      <ul className="my-tapes">{shown.map((s) => <Row key={s.id} s={s} onForget={() => setList(forgetTape(s.id))} />)}</ul>
      {numbers}
      <div className="actions">
        <a className="btn solid" href="/songs?send=1">Send another one</a>
        <button type="button" className="btn ghost" onClick={() => setList(forgetTape())}>Clear the list</button>
      </div>
    </section>
  );
}

function Row({ s, onForget }: { s: Sent; onForget: () => void }) {
  const [t, setT] = useState<SavedTape | null | undefined>(); // undefined: asking, null: deleted
  const [down, setDown] = useState(false);
  const [err, setErr] = useState('');
  const [sure, setSure] = useState(false); // asked before deleting
  const [copied, setCopied] = useState<boolean | null>(null);
  const link = `${location.origin}/t/${s.id}`;
  useEffect(() => {
    fetch(`/api/tapes/${encodeURIComponent(s.id)}`).then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject())).then(setT).catch(() => setDown(true));
  }, [s.id]);
  const status = down ? 'Couldn’t check. Reload to try again.' : t === undefined ? 'Checking…' : !t ? 'This tape was deleted' : t.played ? (s.to ? `▶ ${s.to} played it` : '▶ Played') : 'Not played yet';
  // A mixtape: its maker can show it on the home page (unless it carries something for one person), take it off, or delete it.
  const own = async (method: 'PUT' | 'DELETE', on?: boolean) => {
    setErr('');
    const r = await fetch(`/api/mixtapes/${encodeURIComponent(s.id)}${method === 'PUT' ? '/public' : ''}`, { method, headers: { 'x-tape-key': s.key!, ...(method === 'PUT' && { 'content-type': 'application/json' }) }, body: method === 'PUT' ? JSON.stringify({ public: on }) : undefined }).catch(() => null);
    if (!r?.ok) return setErr('That didn’t work. Try again in a moment.');
    if (method === 'PUT') setT((o) => o && { ...o, public: on }); else onForget();
  };
  const name = s.title ?? `the tape for ${s.to}`;
  return (
    <li>
      <div className="my-cass">{t && <Cassette shell="cover" words={t.words || s.title || `For ${s.to}`} decor={t.decor} hue={t.hue ?? 0} clear={t.clear} sticker={t.sticker} dress={t.style} by={t.tracks ? t.madeBy ?? t.fromName : undefined} solo photo />}</div>
      <div className="my-info">
        <h2>{s.title ?? `For ${s.to}`}</h2>
        {t?.tracks?.length ? <p>{songCount(t.tracks.length)}{s.to && `, for ${s.to}`}. {t.public ? 'On the home page for everyone.' : 'Only with the link.'}</p> : null}
        <p>{new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p className={t?.played ? 'yes' : undefined}>{status}</p>
        <div className="my-btns">
          {t !== null && <button type="button" className="link" onClick={() => void copyText(link).then(setCopied)}>{copied ? 'Copied' : 'Copy link'}</button>}
          {t !== null && <a className="link" href={link}>Open</a>}
          <button type="button" className="link" onClick={onForget} aria-label={`Remove ${name} from this list`}>{s.key ? 'Remove from list' : 'Remove'}</button>
          {t && s.key && (t.public || (!t.toName && !t.note && !t.voice)) && <button type="button" className="link" onClick={() => void own('PUT', !t.public)}>{t.public ? 'Take off the home page' : 'Show on the home page'}</button>}
          {t && s.key && <button type="button" className="link" onClick={() => (sure ? void own('DELETE') : setSure(true))}>{sure ? 'Delete for good? The link stops working' : 'Delete'}</button>}
        </div>
        {err && <p role="alert">{err}</p>}
        {copied === false && <p role="alert">Your browser blocked copying. The link: <span className="raw">{link}</span></p>}
      </div>
    </li>
  );
}
