import { useEffect, useState } from 'react';
import { copyText } from '../copy';
import { Cassette } from '../pile/Case';
import { forgetTape, sentTapes, type Sent } from '../sentTapes';
import type { SavedTape } from '../tape/common';

/** The tapes made in this browser: their links, and whether the friend has played them. */
export function TapesPage() {
  const [list, setList] = useState(sentTapes);
  if (!list.length) return (
    <section className="wrap mine">
      <h1>Your tapes</h1>
      <p className="lede">Tapes you send from this browser show up here, so you can find the link again and see when your friend plays it.</p>
      <div className="actions"><a className="btn solid" href="/">Pick a song</a></div>
    </section>
  );
  return (
    <section className="wrap mine">
      <h1>Your tapes</h1>
      <p className="lede">Only this browser keeps this list. Your friends’ links work even if you clear it.</p>
      <ul className="my-tapes">{list.map((s) => <Row key={s.id} s={s} onForget={() => setList(forgetTape(s.id))} />)}</ul>
      <div className="actions">
        <a className="btn solid" href="/">Send another one</a>
        <button type="button" className="btn ghost" onClick={() => setList(forgetTape())}>Clear the list</button>
      </div>
    </section>
  );
}

function Row({ s, onForget }: { s: Sent; onForget: () => void }) {
  const [t, setT] = useState<SavedTape | null | undefined>(); // undefined: asking, null: deleted
  const [down, setDown] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);
  const link = `${location.origin}/t/${s.id}`;
  useEffect(() => {
    fetch(`/api/tapes/${encodeURIComponent(s.id)}`).then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject())).then(setT).catch(() => setDown(true));
  }, [s.id]);
  const status = down ? 'Couldn’t check. Reload to try again.' : t === undefined ? 'Checking…' : !t ? 'This tape was deleted' : t.played ? `▶ ${s.to} played it` : 'Not played yet';
  return (
    <li>
      <div className="my-cass">{t && <Cassette shell="cover" words={t.words || `For ${s.to}`} decor={t.decor} hue={t.hue ?? 0} clear={t.clear} sticker={t.sticker} solo photo />}</div>
      <div className="my-info">
        <h2>For {s.to}</h2>
        <p>{new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p className={t?.played ? 'yes' : undefined}>{status}</p>
        <div className="my-btns">
          {t !== null && <button type="button" className="link" onClick={() => void copyText(link).then(setCopied)}>{copied ? 'Copied' : 'Copy link'}</button>}
          {t !== null && <a className="link" href={link}>Open</a>}
          <button type="button" className="link" onClick={onForget} aria-label={`Remove the tape for ${s.to} from this list`}>Remove</button>
        </div>
        {copied === false && <p role="alert">Your browser blocked copying. The link: <span className="raw">{link}</span></p>}
      </div>
    </li>
  );
}
