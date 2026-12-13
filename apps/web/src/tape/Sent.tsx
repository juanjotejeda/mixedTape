import { useState } from 'react';
import { Missing, Preview, lookOfTape, usePageColour, useShellColour, useTape, useTrack } from './common';
import logo from '../pile/logo.svg';

export function SentPage() {
  const id = new URLSearchParams(location.search).get('id');
  const tape = useTape(id);
  const t = useTrack(tape?.trackId ?? null);
  const [sent, setSent] = useState(false);
  usePageColour(tape ? tape.label ?? '' : undefined);
  useShellColour(tape?.shell, t?.art, tape?.label);
  if (tape === undefined || (tape && t === undefined)) return <section className="wrap"><p className="lede">Loading…</p></section>;
  if (!tape) return <Missing what="That tape isn’t here" />;

  const link = `${location.origin}/t/${tape.id}`;
  const copy = async () => { await navigator.clipboard.writeText(link).catch(() => {}); setTimeout(() => setSent(true), 900); };

  // Once the link is copied: a short "done" screen.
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
      <h1>Your tape for {tape.toName} is ready</h1>
      <p className="lede">Copy the link and share it anywhere. Anyone with it can play the tape.</p>
      <div className="make-grid">
        <div className="pv">{t && <Preview t={t} look={lookOfTape(tape, t?.title)} />}</div>
        <div className="share">
          <div className="linkbox">
            <input readOnly value={link} aria-label="Link to your tape" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn solid" onClick={copy}>Copy link</button>
          </div>
          <p className="fine" role="status">{tape.played ? `${tape.toName} played it ✓` : `${tape.toName} hasn’t played it yet. Keep this page to check later.`}</p>
          <p className="fine">Opening the link plays the tape. <a href={link}>See what {tape.toName} will see</a> · <a href="/">Make another</a></p>
        </div>
      </div>
    </section>
  );
}
