import { useState, type FormEvent } from 'react';
import { lookOf, SHELLS, SLEEVES } from '../pile/looks';
import { Credits, lookOfTape, Missing, Preview, usePlayer, useTrack } from './common';

export function MakePage() {
  const trackId = new URLSearchParams(location.search).get('track');
  const t = useTrack(trackId);
  if (t === undefined) return <section className="wrap"><p className="lede">Getting your song from Audius…</p></section>;
  if (!t) return <Missing what="That song isn’t available" />;
  return <MakeForm key={t.id} trackId={t.id} />;
}

function MakeForm({ trackId }: { trackId: string }) {
  const t = useTrack(trackId)!;
  const start = lookOf(t);
  const q = new URLSearchParams(location.search); // "Send one back" arrives with the names swapped
  const replyTo = q.get('reply') ?? undefined;
  const [d, setD] = useState({
    sleeve: SLEEVES.find((s) => s[2] === start.sl)![0] as string,
    shell: SHELLS.find((s) => s[2] === start.sh)![0] as string,
    words: t.title.slice(0, 40), note: '', fromName: q.get('from') ?? '', toName: q.get('to') ?? '', ageConfirmed: false,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const player = usePlayer(t.id);
  const set = (k: keyof typeof d) => (e: { target: { value: string; checked?: boolean; type?: string } }) =>
    setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    const r = await fetch('/api/tapes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ trackId: t.id, ...d, replyTo }) }).catch(() => null);
    const body = await r?.json().catch(() => null);
    if (r?.ok && body?.id) { player.stop(); location.assign(`/sent?id=${encodeURIComponent(body.id)}`); return; }
    setBusy(false);
    setErr(r?.status === 429 ? 'You’ve made a lot of tapes. Try again in an hour.' : body?.error || 'Couldn’t save your tape. Check your connection and try again.');
  }

  const swatches = (name: 'sleeve' | 'shell', list: typeof SLEEVES | typeof SHELLS) => (
    <div className="sws">
      {list.map(([id, label, color]) => (
        <label key={id} className="sw">
          <input type="radio" name={name} value={id} checked={d[name] === id} onChange={set(name)} />
          <span style={{ background: color }} />{label}
        </label>
      ))}
    </div>
  );
  const first = { maxLength: 30, pattern: '[^\\s]+', title: 'First name only, no last name', required: true, autoComplete: 'off' };

  return (
    <section className="wrap">
      <a className="link" href="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>← Pick a different song</a>
      <div className="eyebrow">MIXEDTAPE · STEP 2 OF 2</div>
      <h1>Make it yours</h1>
      <p className="lede">{t.title} by {t.artist}</p>
      <div className="make-grid">
        <div className="pv">
          <Preview t={t} look={lookOfTape(d)} />
          <button type="button" className="btn ghost" onClick={player.toggle}>{player.playing ? '■ Stop' : '▶ Listen'}</button>
          <Credits t={t} />
        </div>
        <form onSubmit={submit} autoComplete="off">
          <fieldset><legend>The cassette</legend>
            <span className="f">Case colour</span>{swatches('sleeve', SLEEVES)}
            <span className="f">Tape colour</span>{swatches('shell', SHELLS)}
            <label className="f">Words on the case<input name="words" type="text" maxLength={40} value={d.words} onChange={set('words')} />
              <span className="hint">Up to 40 characters. The song title until you change it.</span></label>
          </fieldset>
          <fieldset><legend>Your note</legend>
            <label className="f">Write something to your friend<textarea name="note" maxLength={500} required value={d.note} onChange={set('note')} />
              <span className="hint">{500 - d.note.length} characters left</span></label>
          </fieldset>
          <fieldset><legend>Names</legend>
            <div className="row">
              <label className="f">Your first name<input name="fromName" {...first} value={d.fromName} onChange={set('fromName')} /></label>
              <label className="f">Their first name<input name="toName" {...first} value={d.toName} onChange={set('toName')} /></label>
            </div>
          </fieldset>
          <label className="check"><input type="checkbox" required checked={d.ageConfirmed} onChange={set('ageConfirmed')} /> I’m 16 or older.</label>
          <p className="fine">We keep the song, your note and the two first names so the link works. No emails, no accounts. <a href="/privacy">Privacy</a></p>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="actions"><button type="submit" className="btn solid" disabled={busy}>{busy ? 'Wrapping…' : 'Finish tape'}</button></div>
        </form>
      </div>
    </section>
  );
}
