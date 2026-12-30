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
      <h1>Paste the link on your favorite messaging app</h1>
      <p className="lede">{tape.toName} is going to love it. <svg className="heart" viewBox="0 0 24 24" aria-hidden="true"><path fill="#e5484d" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.6 1.2 4.4 2.4.8-1.2 2.2-2.4 4.4-2.4 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg></p>
      <a className="btn solid" href="/songs?send=1">Send another one</a>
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
          <p className="fine">Opening the link plays the tape. <a href={link}>See what {tape.toName} will see</a> · <a href="/songs?send=1">Make another</a></p>
        </div>
      </div>
    </section>
  );
}
