import { useState } from 'react';
import { Missing, Preview, lookOfTape, useTape, useTrack } from './common';
import logo from '../pile/logo.svg';

export function SentPage() {
  const id = new URLSearchParams(location.search).get('id');
  const tape = useTape(id);
  const t = useTrack(tape?.trackId ?? null);
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading…</p></section>;
  if (!tape) return <Missing what="That tape isn’t here" />;

  const link = `${location.origin}/t/${tape.id}`;
  const message = `I sent you a song 📼 ${link}`;
  const copy = async () => { await navigator.clipboard.writeText(link).catch(() => {}); setCopied(true); setTimeout(() => setSent(true), 900); };
  const canShare = typeof navigator.share === 'function';

  // Once the link is on its way (WhatsApp, the share sheet or a copy): a short "done" screen.
  if (sent) return (
    <section className="wrap success">
      <img className="success-logo" src={logo} alt="My Mix Tape .fun" />
      <h1>Your tape is on its way to {tape.toName}</h1>
      <p className="lede">{tape.played ? `${tape.toName} already played it ✓` : `Come back to this page to see when ${tape.toName} plays it.`}</p>
      <a className="btn solid" href="/">Send another one</a>
      <button type="button" className="link" onClick={() => setSent(false)}>Show the link again</button>
    </section>
  );

  return (
    <section className="wrap">
      <div className="eyebrow">MIXEDTAPE · DONE</div>
      <h1>Your tape for {tape.toName} is ready</h1>
      <p className="lede">Send the link however you like. Anyone with it can play the tape.</p>
      <div className="make-grid">
        <div className="pv">{t && <Preview t={t} look={lookOfTape(tape)} />}</div>
        <div className="share">
          <div className="linkbox">
            <input readOnly value={link} aria-label="Link to your tape" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn ghost" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
          <div className="actions">
            <a className="btn solid" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
              href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener" onClick={() => setTimeout(() => setSent(true), 300)}>Send on WhatsApp</a>
            {canShare && <button type="button" className="btn ghost" onClick={() => navigator.share({ title: `A tape for ${tape.toName}`, text: 'I sent you a song 📼', url: link }).then(() => setSent(true), () => {})}>Share…</button>}
          </div>
          <p className="fine" role="status">{tape.played ? `${tape.toName} played it ✓` : `${tape.toName} hasn’t played it yet. Keep this page to check later.`}</p>
          <p className="fine">Opening the link plays the tape. <a href={link}>See what {tape.toName} will see</a> · <a href="/">Make another</a></p>
        </div>
      </div>
    </section>
  );
}
